create table if not exists public.stripe_customers (
    user_id      uuid primary key references auth.users (id) on delete cascade,
    customer_id  text not null unique,
    created_at   timestamptz not null default now()
);

create table if not exists public.stripe_events (
    event_id     text primary key,
    received_at  timestamptz not null default now()
);

alter table public.stripe_customers enable row level security;
alter table public.stripe_events enable row level security;

revoke all on public.stripe_customers from anon, authenticated;
revoke all on public.stripe_events from anon, authenticated;

grant select, insert on public.stripe_customers to service_role;
grant select, insert, delete on public.stripe_events to service_role;

create or replace function public.apply_stripe_subscription(
    p_event_id text,
    p_user uuid,
    p_customer text,
    p_active boolean,
    p_until timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_new boolean;
begin
    insert into public.stripe_events (event_id) values (p_event_id)
    on conflict (event_id) do nothing
    returning true into v_new;

    if v_new is null then
        return false;
    end if;

    delete from public.stripe_events where received_at < now() - interval '30 days';

    if p_user is null or not exists (select 1 from auth.users where id = p_user) then
        return true;
    end if;

    if p_customer is not null then
        insert into public.stripe_customers (user_id, customer_id) values (p_user, p_customer)
        on conflict (user_id) do update set customer_id = excluded.customer_id;
    end if;

    if p_active and p_until is not null then
        insert into public.entitlements (user_id, pro_until, source)
        values (p_user, p_until, 'stripe')
        on conflict (user_id) do update
            set pro_until = greatest(coalesce(public.entitlements.pro_until, p_until), p_until),
                source = 'stripe',
                updated_at = now();
    elsif not p_active then
        update public.entitlements
            set pro_until = now(), updated_at = now()
            where user_id = p_user and source = 'stripe' and pro_until > now();
    end if;

    return true;
end;
$$;

revoke all on function public.apply_stripe_subscription(text, uuid, text, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_stripe_subscription(text, uuid, text, boolean, timestamptz) to service_role;
