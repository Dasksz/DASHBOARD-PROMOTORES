-- Keep pause metadata on the visit so old clients and the feed see the same record.
-- Only the database writes the pause and resume timestamps.
create function dashboard_private.enforce_visit_pause_v1()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  pause_key constant text := 'pausa_atendimento_v1';
  action_key constant text := '_acao_pausa_atendimento_v1';
  previous jsonb;
  requested text;
  answers jsonb;
  server_time timestamptz;
begin
  if tg_op = 'INSERT' then
    if jsonb_typeof(new.respostas) = 'object' then
      new.respostas := new.respostas - pause_key - action_key;
    end if;
    return new;
  end if;
  previous := old.respostas -> pause_key;
  requested := new.respostas ->> action_key;
  if requested is not null then
    if old.id_promotor is distinct from auth.uid() or auth.uid() is null then
      raise exception 'Somente o promotor desta visita pode alterar a pausa.' using errcode='42501';
    end if;
    if old.checkout_at is not null or new.checkout_at is not null
       or new.id_promotor is distinct from old.id_promotor
       or new.data_visita is distinct from old.data_visita
       or new.id_cliente is distinct from old.id_cliente
       or new.client_code is distinct from old.client_code then
      raise exception 'A pausa só pode ser alterada durante o atendimento.' using errcode='23514';
    end if;
    server_time := greatest(clock_timestamp(), old.data_visita);
    if requested = 'pausar' then
      if previous is not null then
        raise exception 'Este atendimento já usou a única pausa permitida.' using errcode='23514';
      end if;
      previous := jsonb_build_object('pausado_em', server_time);
    elsif requested = 'retomar' then
      if previous is null or previous ->> 'retomado_em' is not null then
        raise exception 'Este atendimento não está pausado.' using errcode='23514';
      end if;
      previous := previous || jsonb_build_object('retomado_em', greatest(server_time, (previous ->> 'pausado_em')::timestamptz));
    else
      raise exception 'Ação de pausa inválida.' using errcode='22023';
    end if;
  elsif previous is not null then
    if new.data_visita is distinct from old.data_visita
       or new.id_promotor is distinct from old.id_promotor
       or new.id_cliente is distinct from old.id_cliente
       or new.client_code is distinct from old.client_code
       or (old.checkout_at is not null and new.checkout_at is null) then
      raise exception 'Os dados de início de um atendimento com pausa não podem ser alterados.' using errcode='23514';
    end if;
    if old.checkout_at is null and new.checkout_at is not null
       and not (current_user = 'postgres' and auth.uid() is null) then
      if previous ->> 'retomado_em' is null then
        raise exception 'Retome o atendimento antes de fazer o checkout.' using errcode='23514';
      end if;
      new.checkout_at := greatest(clock_timestamp(), (previous ->> 'retomado_em')::timestamptz);
    end if;
  end if;
  if jsonb_typeof(new.respostas) = 'object' or previous is not null then
    answers := case when jsonb_typeof(new.respostas) = 'object' then new.respostas else '{}'::jsonb end;
    answers := answers - pause_key - action_key;
    new.respostas := case when previous is null then answers else answers || jsonb_build_object(pause_key, previous) end;
  end if;
  return new;
end
$$;
revoke all on function dashboard_private.enforce_visit_pause_v1() from public, anon, authenticated, service_role;

create trigger enforce_visit_pause_v1
before insert or update on public.visitas
for each row execute function dashboard_private.enforce_visit_pause_v1();

create function public.visit_pause_action_v1(p_visit_id bigint, p_acao text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v record;
begin
  if auth.uid() is null then
    raise exception 'Faça login para alterar o atendimento.' using errcode='42501';
  end if;
  if p_acao is null or p_acao not in ('pausar','retomar') then
    raise exception 'Ação de pausa inválida.' using errcode='22023';
  end if;
  -- The visit row is locked by UPDATE, including across phones and open tabs.
  update public.visitas
     set respostas = (case when jsonb_typeof(respostas) = 'object' then respostas else '{}'::jsonb end)
                      || jsonb_build_object('_acao_pausa_atendimento_v1', p_acao)
   where id = p_visit_id and id_promotor = auth.uid() and checkout_at is null
  returning id, data_visita, created_at, respostas into v;
  if not found then
    raise exception 'Atendimento aberto não encontrado.' using errcode='P0002';
  end if;
  return jsonb_build_object('id', v.id, 'data_visita', v.data_visita, 'created_at', v.created_at,
    'pausa', v.respostas -> 'pausa_atendimento_v1', 'server_now', clock_timestamp());
end
$$;
revoke all on function public.visit_pause_action_v1(bigint,text) from public, anon, authenticated, service_role;
grant execute on function public.visit_pause_action_v1(bigint,text) to authenticated;
notify pgrst, 'reload schema';
