create table if not exists public.entitlements (
    user_id    uuid primary key references auth.users (id) on delete cascade,
    pro_until  timestamptz,
    source     text not null default 'code' check (source in ('code', 'stripe', 'manual')),
    updated_at timestamptz not null default now()
);

create table if not exists public.promo_codes (
    code        text primary key check (code = upper(btrim(code)) and char_length(code) between 4 and 40),
    grant_days  integer not null check (grant_days between 1 and 366),
    max_uses    integer not null default 1 check (max_uses > 0),
    uses        integer not null default 0 check (uses >= 0),
    expires_at  timestamptz,
    created_at  timestamptz not null default now(),
    check (uses <= max_uses)
);

create table if not exists public.promo_redemptions (
    user_id      uuid not null references auth.users (id) on delete cascade,
    code         text not null references public.promo_codes (code) on delete cascade,
    redeemed_at  timestamptz not null default now(),
    primary key (user_id, code)
);

create table if not exists public.promo_attempts (
    user_id  uuid not null references auth.users (id) on delete cascade,
    at       timestamptz not null default now()
);

create index if not exists promo_attempts_user_at_idx on public.promo_attempts (user_id, at);

alter table public.entitlements enable row level security;
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;
alter table public.promo_attempts enable row level security;

revoke all on public.entitlements from anon, authenticated;
revoke all on public.promo_codes from anon, authenticated;
revoke all on public.promo_redemptions from anon, authenticated;
revoke all on public.promo_attempts from anon, authenticated;

create or replace function public.get_my_plan()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
    select jsonb_build_object(
        'plan', case when e.pro_until is not null and e.pro_until > now() then 'pro' else 'free' end,
        'pro_until', e.pro_until
    )
    from (select (select auth.uid()) as uid) u
    left join public.entitlements e on e.user_id = u.uid;
$$;

create or replace function public.redeem_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user  uuid := (select auth.uid());
    v_code  text := upper(btrim(coalesce(p_code, '')));
    v_row   public.promo_codes%rowtype;
    v_until timestamptz;
begin
    if v_user is null then
        raise exception 'not_authenticated' using errcode = '28000';
    end if;

    if (select count(*) from public.promo_attempts where user_id = v_user and at > now() - interval '1 hour') >= 10 then
        return jsonb_build_object('ok', false, 'reason', 'too_many_attempts');
    end if;

    delete from public.promo_attempts where user_id = v_user and at < now() - interval '1 day';
    insert into public.promo_attempts (user_id) values (v_user);

    select * into v_row from public.promo_codes where code = v_code for update;
    if not found then
        return jsonb_build_object('ok', false, 'reason', 'invalid');
    end if;
    if v_row.expires_at is not null and v_row.expires_at <= now() then
        return jsonb_build_object('ok', false, 'reason', 'expired');
    end if;
    if v_row.uses >= v_row.max_uses then
        return jsonb_build_object('ok', false, 'reason', 'used_up');
    end if;
    if exists (select 1 from public.promo_redemptions where user_id = v_user and code = v_code) then
        return jsonb_build_object('ok', false, 'reason', 'already_used');
    end if;

    update public.promo_codes set uses = uses + 1 where code = v_code;
    insert into public.promo_redemptions (user_id, code) values (v_user, v_code);

    insert into public.entitlements (user_id, pro_until, source)
    values (v_user, now() + make_interval(days => v_row.grant_days), 'code')
    on conflict (user_id) do update
        set pro_until = greatest(coalesce(public.entitlements.pro_until, now()), now()) + make_interval(days => v_row.grant_days),
            updated_at = now()
    returning pro_until into v_until;

    return jsonb_build_object('ok', true, 'pro_until', v_until);
end;
$$;

revoke all on function public.get_my_plan() from public, anon;
revoke all on function public.redeem_code(text) from public, anon;
grant execute on function public.get_my_plan() to authenticated;
grant execute on function public.redeem_code(text) to authenticated;

-- Create an access code (run in the SQL editor):
-- insert into public.promo_codes (code, grant_days, max_uses, expires_at)
-- values ('AMIS60', 60, 20, now() + interval '90 days');

-- Give someone Pro by hand (run in the SQL editor):
-- insert into public.entitlements (user_id, pro_until, source)
-- select id, now() + interval '60 days', 'manual' from auth.users where email = 'someone@example.com'
-- on conflict (user_id) do update set pro_until = excluded.pro_until, source = 'manual', updated_at = now();

-- Who is Pro right now (run in the SQL editor):
-- select u.email, e.pro_until, e.source from public.entitlements e join auth.users u on u.id = e.user_id
-- where e.pro_until > now() order by e.pro_until;
