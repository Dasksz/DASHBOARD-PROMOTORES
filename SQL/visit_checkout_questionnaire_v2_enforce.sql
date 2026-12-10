-- Stage 2: apply only after verifying that promoters are on the new frontend.
-- Keep the historical survey predicate and audited automatic/admin recovery unchanged.
begin;
create or replace function dashboard_private.enforce_visit_survey()
returns trigger language plpgsql set search_path = '' as $$
declare
  checking_out boolean;
  survey_changed boolean;
  photos jsonb;
  old_photos jsonb := '[]'::jsonb;
  photo_type text;
  photo_count integer;
  old_count integer;
  photo_limit integer;
begin
  if tg_op = 'INSERT' then
    checking_out := new.checkout_at is not null;
    survey_changed := new.respostas is not null or new.observacao is not null;
  else
    checking_out := new.checkout_at is not null and old.checkout_at is null;
    survey_changed := new.respostas is distinct from old.respostas
      or new.observacao is distinct from old.observacao;
    if jsonb_typeof(old.respostas->'fotos') = 'array' then old_photos := old.respostas->'fotos'; end if;
  end if;
  -- Only a privileged operation with an audit event in this transaction may
  -- close an unanswered visit. Client-controlled JSON or settings cannot bypass this.
  if checking_out and tg_op = 'UPDATE' and current_user = 'postgres' then
    if new.respostas is not distinct from old.respostas and new.observacao is not distinct from old.observacao
      and exists(select 1 from dashboard_private.visit_checkout_events e
        where e.visit_id=new.id and e.checkout_at=new.checkout_at and e.transaction_id=txid_current()
        and e.successful and e.database_actor='postgres') then
      return new;
    end if;
  end if;
  if checking_out and new.respostas ? 'questionario_checkout'
    and not exists (
      select from jsonb_array_elements(case when jsonb_typeof(new.respostas->'fotos') = 'array'
        then new.respostas->'fotos' else '[]'::jsonb end) p
      where jsonb_typeof(p->'url') = 'string' and (p->>'url') ~ '[^[:space:]]'
    ) then
    raise exception 'Anexe pelo menos uma foto para finalizar o checkout.' using errcode = '23514';
  end if;
  if checking_out and not dashboard_private.has_checkout_questionnaire_v2(new.respostas) then
    raise exception 'Responda às perguntas 1 a 10 do questionário para finalizar o checkout.' using errcode = '23514';
  end if;
  if checking_out or survey_changed then
    photos := case when jsonb_typeof(new.respostas->'fotos') = 'array'
      then new.respostas->'fotos' else '[]'::jsonb end;
    if btrim(coalesce(new.observacao, '')) <> '' and not exists (
      select 1 from jsonb_array_elements(photos) p where coalesce(p->>'url','') <> ''
    ) then
      raise exception 'Anexe pelo menos uma foto para finalizar a pesquisa com observações.' using errcode = '23514';
    end if;
    foreach photo_type in array array['geral','antes','depois'] loop
      photo_limit := case when photo_type = 'geral' then 4 else 2 end;
      select count(*) into photo_count from jsonb_array_elements(photos) p where p->>'tipo' = photo_type;
      select count(*) into old_count from jsonb_array_elements(old_photos) p where p->>'tipo' = photo_type;
      -- Preserve already saved historical photos, without allowing extra attachments.
      if photo_count > greatest(photo_limit, old_count) then
        raise exception 'Limite de % fotos para %.', photo_limit, photo_type using errcode = '23514';
      end if;
    end loop;
  end if;
  return new;
end;
$$;
commit;
