alter table public.data_hierarchy add column if not exists cpf text;
-- The dashboard reads the hierarchy with the original columns only. CPF is available to the service role.
revoke select, insert, update on public.data_hierarchy from anon, authenticated;
grant select (id,cod_coord,nome_coord,cod_cocoord,nome_cocoord,cod_promotor,nome_promotor),
  insert (id,cod_coord,nome_coord,cod_cocoord,nome_cocoord,cod_promotor,nome_promotor),
  update (id,cod_coord,nome_coord,cod_cocoord,nome_cocoord,cod_promotor,nome_promotor)
  on public.data_hierarchy to authenticated;
grant all on public.data_hierarchy to service_role;

create table public.commercial_promoter_bindings (
  code text primary key, full_name text not null, source_name text, cpf text,
  manager_code text, manager_name text, coordinator_code text, coordinator_name text,
  involves_code text, managed boolean not null default false, active boolean not null default true,
  updated_at timestamptz not null default now()
);
create table public.commercial_identity_sync (
  id uuid primary key, state text not null check(state in ('applied','cancelled')), created_at timestamptz not null default now()
);
create table public.commercial_rca_redirects (
  old_code text primary key, new_code text, operation_id uuid not null, created_at timestamptz not null default now()
);
alter table public.commercial_promoter_bindings enable row level security;
alter table public.commercial_identity_sync enable row level security;
alter table public.commercial_rca_redirects enable row level security;
revoke all on public.commercial_promoter_bindings,public.commercial_identity_sync,public.commercial_rca_redirects from anon,authenticated;
grant all on public.commercial_promoter_bindings,public.commercial_identity_sync,public.commercial_rca_redirects to service_role;

create or replace function public.commercial_apply_hierarchy_binding() returns trigger
language plpgsql security definer set search_path = '' as $$
declare b public.commercial_promoter_bindings%rowtype;
begin
  select * into b from public.commercial_promoter_bindings where code=btrim(new.cod_promotor);
  if b.code is null then new.cpf:=null; return new; end if;
  if b.managed then
    if not b.active then return null; end if;
    new.nome_promotor:=b.full_name; new.cpf:=b.cpf;
    new.cod_coord:=b.manager_code; new.nome_coord:=b.manager_name;
    new.cod_cocoord:=b.coordinator_code; new.nome_cocoord:=b.coordinator_name;
  elsif upper(btrim(new.nome_promotor)) in (upper(btrim(b.source_name)),upper(btrim(b.full_name))) then
    new.cpf:=b.cpf;
  else new.cpf:=null;
  end if;
  return new;
end $$;
create trigger commercial_hierarchy_binding before insert or update on public.data_hierarchy
  for each row execute function public.commercial_apply_hierarchy_binding();

create or replace function public.commercial_restore_promoter_bindings() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.is_admin(),false) and coalesce(auth.role(),'') <> 'service_role' then raise exception 'Acesso negado'; end if;
  insert into public.data_hierarchy(cod_promotor,nome_promotor,cod_coord,nome_coord,cod_cocoord,nome_cocoord,cpf)
  select b.code,b.full_name,b.manager_code,b.manager_name,b.coordinator_code,b.coordinator_name,b.cpf
  from public.commercial_promoter_bindings b where b.managed and b.active
    and not exists(select 1 from public.data_hierarchy h where btrim(h.cod_promotor)=b.code);
end $$;

create or replace function public.commercial_redirect_client_rca() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text; replacement text; seen boolean;
begin
  for v in select distinct x from unnest(array[new.rca1,new.rca2] || coalesce(new.rcas,array[]::text[])) x where x is not null loop
    select new_code into replacement from public.commercial_rca_redirects where old_code=btrim(v);
    seen:=found;
    if seen then
      if btrim(new.rca1)=btrim(v) then new.rca1:=replacement; end if;
      if btrim(new.rca2)=btrim(v) then new.rca2:=replacement; end if;
      if new.rcas is not null then
        new.rcas:=array_remove(array_replace(new.rcas,v,replacement),null);
      end if;
    end if;
  end loop;
  return new;
end $$;
create trigger commercial_client_rca_redirect before insert or update of rca1,rca2,rcas on public.data_clients
  for each row execute function public.commercial_redirect_client_rca();

create or replace function public.commercial_identity_impact(p_type text,p_code text,p_target text default null,p_involves text default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare clients bigint:=0; goals bigint:=0; conflicts bigint:=0; owners jsonb:='[]'; holder text; current_involves text;
begin
  if p_type='promotor' then
    select nome_promotor into holder from public.data_hierarchy where lower(btrim(cod_promotor))=lower(p_code) limit 1;
    select involves_code into current_involves from public.commercial_promoter_bindings where code=p_code and active;
    select count(*) into clients from public.data_client_promoters where lower(btrim(promoter_code))=lower(p_code);
    select (select count(*) from public.data_metas_pesquisas where lower(btrim(promotor_code))=lower(p_code) and nullif(btrim(cod_vendedor),'') is null)
      + (select count(*) from public.data_metas_loja_perfeita where lower(btrim(promotor_code))=lower(p_code) and nullif(btrim(cod_vendedor),'') is null) into goals;
    if p_target is not null then
      select (select count(*) from public.data_metas_pesquisas a join public.data_metas_pesquisas b on a.mes=b.mes and a.ano=b.ano
        where lower(btrim(a.promotor_code))=lower(p_code) and lower(btrim(b.promotor_code))=lower(p_target) and nullif(btrim(a.cod_vendedor),'') is null)
        +(select count(*) from public.data_metas_loja_perfeita a join public.data_metas_loja_perfeita b on a.mes=b.mes and a.ano=b.ano
        where lower(btrim(a.promotor_code))=lower(p_code) and lower(btrim(b.promotor_code))=lower(p_target) and nullif(btrim(a.cod_vendedor),'') is null) into conflicts;
    end if;
    select coalesce(jsonb_agg(code),'[]') into owners from public.commercial_promoter_bindings
      where p_involves is not null and active and lower(btrim(involves_code))=lower(p_involves) and code<>p_code;
  elsif p_type='vendedor' then
    select count(*) into clients from public.data_clients where btrim(rca1)=p_code or btrim(rca2)=p_code or p_code=any(rcas);
    select (select count(*) from public.data_metas_pesquisas where btrim(cod_vendedor)=p_code)
      +(select count(*) from public.data_metas_loja_perfeita where btrim(cod_vendedor)=p_code) into goals;
    if p_target is not null then
      select (select count(*) from public.data_metas_pesquisas a join public.data_metas_pesquisas b on a.mes=b.mes and a.ano=b.ano and a.promotor_code=b.promotor_code
        where btrim(a.cod_vendedor)=p_code and btrim(b.cod_vendedor)=p_target)
        +(select count(*) from public.data_metas_loja_perfeita a join public.data_metas_loja_perfeita b on a.mes=b.mes and a.ano=b.ano and a.promotor_code=b.promotor_code
        where btrim(a.cod_vendedor)=p_code and btrim(b.cod_vendedor)=p_target) into conflicts;
    end if;
    select coalesce(jsonb_agg(distinct seller_code),'[]') into owners from public.relacao_rota_involves
      where p_involves is not null and lower(btrim(involves_code))=lower(p_involves) and seller_code<>p_code;
  else raise exception 'Tipo inválido'; end if;
  return jsonb_build_object('clientes',clients,'metas',goals,'conflitos',conflicts,'involves_owners',owners,'hierarchy_holder',holder,'current_involves',current_involves);
end $$;

create or replace function public.commercial_apply_identity(p_id uuid,p_action text,p jsonb,p_cancel boolean default false)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare t text:=p->>'type'; c text:=p->>'code'; i text:=nullif(btrim(p->>'involves'),''); target text:=nullif(p->>'target_code','');
  prior text; impact jsonb; owner text; allowed jsonb:=coalesce(p->'remote_owners','[]'); dest_name text;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
  select state into prior from public.commercial_identity_sync where id=p_id;
  if prior is not null then return jsonb_build_object('state',prior); end if;
  if p_cancel then insert into public.commercial_identity_sync(id,state) values(p_id,'cancelled'); return jsonb_build_object('state','cancelled'); end if;
  if t not in ('promotor','vendedor') or c is null or p_action not in ('save','delete') then raise exception 'Operação inválida'; end if;
  impact:=public.commercial_identity_impact(t,c,target,i);
  if target is not null and coalesce((impact->>'conflitos')::bigint,0)>0 then raise exception 'O destino já possui metas no mesmo período'; end if;
  for owner in select jsonb_array_elements_text(coalesce(impact->'involves_owners','[]')) loop
    if not (allowed ? owner) then raise exception 'Confirme o vínculo Involves no sistema de Promotores'; end if;
  end loop;
  if p_action='save' then
    if t='promotor' then
      if exists(select 1 from public.data_hierarchy where btrim(cod_promotor)=c)
        and not exists(select 1 from public.commercial_promoter_bindings where code=c and cpf=p->>'cpf')
        and coalesce(p->>'replace_code','false') <> 'true' then
        raise exception 'Confirme a substituição do titular na hierarquia';
      end if;
      insert into public.commercial_promoter_bindings(code,full_name,source_name,cpf,manager_code,manager_name,coordinator_code,coordinator_name,involves_code,managed,active)
      values(c,p->>'name',p->>'name',p->>'cpf',p->>'manager_code',p->>'manager_name',p->>'coordinator_code',p->>'coordinator_name',i,true,true)
      on conflict(code) do update set full_name=excluded.full_name,source_name=excluded.source_name,cpf=excluded.cpf,
        manager_code=excluded.manager_code,manager_name=excluded.manager_name,coordinator_code=excluded.coordinator_code,
        coordinator_name=excluded.coordinator_name,involves_code=excluded.involves_code,managed=true,active=true,updated_at=now();
      if i is not null then update public.commercial_promoter_bindings set involves_code=null,updated_at=now()
        where code<>c and lower(btrim(involves_code))=lower(i); end if;
      update public.data_hierarchy set nome_promotor=p->>'name',cpf=p->>'cpf',cod_coord=p->>'manager_code',nome_coord=p->>'manager_name',
        cod_cocoord=p->>'coordinator_code',nome_cocoord=p->>'coordinator_name' where btrim(cod_promotor)=c;
      if not found then insert into public.data_hierarchy(cod_promotor,nome_promotor,cod_coord,nome_coord,cod_cocoord,nome_cocoord,cpf)
        values(c,p->>'name',p->>'manager_code',p->>'manager_name',p->>'coordinator_code',p->>'coordinator_name',p->>'cpf'); end if;
    else
      delete from public.relacao_rota_involves where btrim(seller_code)=c or (i is not null and lower(btrim(involves_code))=lower(i));
      if i is not null then insert into public.relacao_rota_involves(seller_code,involves_code) values(c,i); end if;
    end if;
  else
    if t='promotor' then
      if target is null then
        delete from public.data_client_promoters where lower(btrim(promoter_code))=lower(c);
        delete from public.data_metas_pesquisas where lower(btrim(promotor_code))=lower(c) and nullif(btrim(cod_vendedor),'') is null;
        delete from public.data_metas_loja_perfeita where lower(btrim(promotor_code))=lower(c) and nullif(btrim(cod_vendedor),'') is null;
      else
        update public.data_client_promoters set promoter_code=target where lower(btrim(promoter_code))=lower(c);
        update public.data_metas_pesquisas set promotor_code=target,updated_at=now() where lower(btrim(promotor_code))=lower(c) and nullif(btrim(cod_vendedor),'') is null;
        update public.data_metas_loja_perfeita set promotor_code=target,updated_at=now() where lower(btrim(promotor_code))=lower(c) and nullif(btrim(cod_vendedor),'') is null;
      end if;
      insert into public.commercial_promoter_bindings(code,full_name,managed,active) values(c,coalesce(p->>'name',c),true,false)
      on conflict(code) do update set managed=true,active=false,involves_code=null,updated_at=now();
      delete from public.data_hierarchy where lower(btrim(cod_promotor))=lower(c);
    else
      update public.commercial_rca_redirects set new_code=target where new_code=c;
      insert into public.commercial_rca_redirects(old_code,new_code,operation_id) values(c,target,p_id)
        on conflict(old_code) do update set new_code=excluded.new_code,operation_id=excluded.operation_id;
      update public.data_clients set rca1=case when btrim(rca1)=c then target else rca1 end,
        rca2=case when btrim(rca2)=c then target else rca2 end,
        rcas=case when rcas is null then null else array_remove(array_replace(rcas,c,target),null) end
        where btrim(rca1)=c or btrim(rca2)=c or c=any(rcas);
      if target is null then
        delete from public.data_metas_pesquisas where btrim(cod_vendedor)=c;
        delete from public.data_metas_loja_perfeita where btrim(cod_vendedor)=c;
      else
        update public.data_metas_pesquisas set cod_vendedor=target,updated_at=now() where btrim(cod_vendedor)=c;
        update public.data_metas_loja_perfeita set cod_vendedor=target,updated_at=now() where btrim(cod_vendedor)=c;
      end if;
      delete from public.relacao_rota_involves where btrim(seller_code)=c;
    end if;
  end if;
  insert into public.commercial_identity_sync(id,state) values(p_id,'applied');
  return jsonb_build_object('state','applied');
end $$;

revoke all on function public.commercial_apply_hierarchy_binding(),public.commercial_redirect_client_rca(),
  public.commercial_identity_impact(text,text,text,text),public.commercial_apply_identity(uuid,text,jsonb,boolean),
  public.commercial_restore_promoter_bindings() from public,anon,authenticated;
grant execute on function public.commercial_identity_impact(text,text,text,text),public.commercial_apply_identity(uuid,text,jsonb,boolean) to service_role;
grant execute on function public.commercial_restore_promoter_bindings() to authenticated,service_role;
