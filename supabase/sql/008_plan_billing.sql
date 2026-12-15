create or replace function public.get_my_plan()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
    select jsonb_build_object(
        'plan', case when e.pro_until is not null and e.pro_until > now() then 'pro' else 'free' end,
        'pro_until', e.pro_until,
        'source', e.source,
        'billing', exists (select 1 from public.stripe_customers c where c.user_id = u.uid)
    )
    from (select (select auth.uid()) as uid) u
    left join public.entitlements e on e.user_id = u.uid;
$$;

revoke all on function public.get_my_plan() from public, anon;
grant execute on function public.get_my_plan() to authenticated;
