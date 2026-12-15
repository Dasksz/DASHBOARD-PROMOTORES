-- The test principal and its owner are bound separately from source control.
create table dashboard_private.promoter_test_panel (
  singleton boolean primary key default true check (singleton),
  owner_id uuid not null references auth.users(id),
  test_id uuid not null unique references auth.users(id),
  check (owner_id <> test_id)
);
alter table dashboard_private.promoter_test_panel enable row level security;
revoke all on dashboard_private.promoter_test_panel from public, anon, authenticated, service_role;

create function dashboard_private.is_promoter_panel_test(p_id uuid)
returns boolean stable language sql security definer set search_path = '' as $$
 select exists(select 1 from dashboard_private.promoter_test_panel where test_id=p_id)
$$;
revoke all on function dashboard_private.is_promoter_panel_test(uuid) from public,anon,authenticated,service_role;
grant execute on function dashboard_private.is_promoter_panel_test(uuid) to authenticated;

create function public.promoter_test_panel_context_v2()
returns jsonb stable language sql security definer set search_path = '' as $$
 select coalesce((
  select case when c.owner_id = auth.uid()
    and u.role='adm' and u.status='aprovado'
    and exists(select 1 from dashboard_private.checkout_test_profiles w where w.user_id=c.owner_id)
    then jsonb_build_object('mode','owner','test_id',c.test_id)
    when c.test_id=auth.uid() then jsonb_build_object('mode','test')
    else '{}'::jsonb end
  from dashboard_private.promoter_test_panel c
  join public.profiles u on u.id=c.owner_id
  join public.profiles t on t.id=c.test_id and t.role='promotor_teste_pedro' and t.status='aprovado'
  where c.owner_id=auth.uid() or c.test_id=auth.uid()
 ),'{}'::jsonb)
$$;
revoke all on function public.promoter_test_panel_context_v2() from public,anon,authenticated,service_role;
grant execute on function public.promoter_test_panel_context_v2() to authenticated;

create function dashboard_private.guard_promoter_panel_test_visit_v2()
returns trigger language plpgsql security definer set search_path = '' as $$
declare test_actor boolean := dashboard_private.is_promoter_panel_test(auth.uid());
        test_visit boolean := dashboard_private.is_promoter_panel_test(new.id_promotor);
begin
 if test_actor and (not test_visit or new.id_promotor is distinct from auth.uid()) then
  raise exception 'Visita fora do perfil de teste.' using errcode='42501';
 end if;
 if test_visit then
  if new.client_code is distinct from '999998' or new.id_cliente is distinct from '999998' then
   raise exception 'Use o PDV de teste deste perfil.' using errcode='42501';
  end if;
  -- Both the regular feed and its coordinator notifier can distinguish this record.
  new.status := 'teste';
  new.coordenador_email := null;
  new.cod_cocoord := null;
 elsif new.status='teste' or new.client_code='999998' or new.id_cliente='999998' then
  raise exception 'PDV reservado ao perfil de teste.' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function dashboard_private.guard_promoter_panel_test_visit_v2() from public,anon,authenticated,service_role;
create trigger zz_guard_promoter_panel_test_visit before insert or update on public.visitas
 for each row execute function dashboard_private.guard_promoter_panel_test_visit_v2();

create function dashboard_private.guard_promoter_panel_test_profile_v2()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if dashboard_private.is_promoter_panel_test(auth.uid())
    and (new.id is distinct from old.id or new.role is distinct from old.role
        or new.status is distinct from old.status or new.email is distinct from old.email) then
  raise exception 'As permissões do perfil de teste são fixas.' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function dashboard_private.guard_promoter_panel_test_profile_v2() from public,anon,authenticated,service_role;
create trigger guard_promoter_panel_test_profile before update on public.profiles
 for each row execute function dashboard_private.guard_promoter_panel_test_profile_v2();

-- Restrictive policies supplement existing permissive policies; they grant nothing.
create policy promoter_test_visit_isolation on public.visitas as restrictive for all to authenticated
 using (case when dashboard_private.is_promoter_panel_test((select auth.uid())) then id_promotor=(select auth.uid())
         else status is distinct from 'teste' end)
 with check (case when dashboard_private.is_promoter_panel_test((select auth.uid())) then id_promotor=(select auth.uid()) and client_code='999998'
          else status is distinct from 'teste' end);
create policy promoter_test_client_visibility on public.data_clients as restrictive for select to authenticated
 using (case when dashboard_private.is_promoter_panel_test((select auth.uid())) then codigo_cliente='999998'
         else codigo_cliente is distinct from '999998' end);
create policy promoter_test_hierarchy_visibility on public.data_hierarchy as restrictive for select to authenticated
 using (dashboard_private.is_promoter_panel_test((select auth.uid())) = (coalesce(cod_promotor,'')='promotor_teste_pedro'));
create policy promoter_test_coordinates_visibility on public.data_client_coordinates as restrictive for select to authenticated
 using (dashboard_private.is_promoter_panel_test((select auth.uid())) = (coalesce(client_code,'')='999998'));
create policy promoter_test_wallet_isolation on public.data_client_promoters as restrictive for all to authenticated
 using (dashboard_private.is_promoter_panel_test((select auth.uid())) = (client_code='999998'))
 with check (case when dashboard_private.is_promoter_panel_test((select auth.uid()))
          then client_code='999998' and promoter_code='promotor_teste_pedro' else client_code<>'999998' end);

do $policies$
declare r record; bucket_guard text := $cond$not dashboard_private.is_promoter_panel_test((select auth.uid())) or (
 bucket_id='visitas-images' and exists(select 1 from public.visitas v
  where v.id::text=split_part(name,'_',1) and v.id_promotor=(select auth.uid()) and v.status='teste')
)$cond$;
begin
 for r in
  select tbl, cmd, predicate from
   (values ('public.config_city_branches','not dashboard_private.is_promoter_panel_test((select auth.uid()))'),
    ('public.data_metas_pesquisas','not dashboard_private.is_promoter_panel_test((select auth.uid()))'),
    ('public.data_metas_loja_perfeita','not dashboard_private.is_promoter_panel_test((select auth.uid()))'),
    ('public.data_client_coordinates','not dashboard_private.is_promoter_panel_test((select auth.uid())) or client_code=''999998'''),
    ('storage.objects',bucket_guard)) t(tbl,predicate)
   cross join (values ('insert'),('update'),('delete')) c(cmd)
 loop
  execute format('create policy promoter_test_guard_%s on %s as restrictive for %s to authenticated%s%s',
    r.cmd,r.tbl,r.cmd,
    case when r.cmd<>'insert' then ' using ('||r.predicate||')' else '' end,
    case when r.cmd<>'delete' then ' with check ('||r.predicate||')' else '' end);
 end loop;
end
$policies$;

-- The production export runs with elevated privileges (does not use RLS).
do $export$
declare src text; old_segment text := 'FROM public.visitas v JOIN public.profiles p ON p.id=v.id_promotor WHERE v.created_at>=';
begin
 select pg_get_functiondef(p.oid) into strict src from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname='elma_promoter_export';
 if strpos(src,old_segment)=0 then raise exception 'Revise a exclusão de testes no exportador de visitas'; end if;
 execute replace(src,old_segment, 'FROM public.visitas v JOIN public.profiles p ON p.id=v.id_promotor WHERE v.status IS DISTINCT FROM ''teste'' AND v.created_at>=');
end
$export$;
-- These maintenance RPCs run with elevated privileges; deny the isolated principal.
do $maintenance$
declare r record; changed text;
begin
 for r in
  select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.prosecdef and p.proname in ('refresh_cache_filters',
      'refresh_dashboard_cache','refresh_summary_month','refresh_summary_year','clean_old_visitas','clean_old_visitas_respostas')
 loop
  changed := pg_get_functiondef(r.oid);
  if changed !~* '[[:space:]]begin[[:space:]]' then
    raise exception 'Revise o bloqueio de manutenção em %',r.proname;
  end if;
  changed := regexp_replace(changed,'([[:space:]]begin)([[:space:]])',
    '\1
    if dashboard_private.is_promoter_panel_test(auth.uid()) then
      raise exception ''Rotina indisponível no perfil de teste.'' using errcode=''42501'';
    end if;\2','i');
  execute changed;
 end loop;
end
$maintenance$;
notify pgrst, 'reload schema';
