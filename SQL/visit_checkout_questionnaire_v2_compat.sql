-- Stage 1: accept the versioned checkout questionnaire before releasing the frontend.
-- Older frontend versions keep working until the explicit stage 2 cutover.
begin;

create or replace function dashboard_private.has_checkout_questionnaire_v2(answers jsonb)
returns boolean language sql immutable set search_path = '' as $$
    with q as (select answers->'questionario_checkout' as form),
    selections as (
        select value
        from q, lateral jsonb_array_elements(case when jsonb_typeof(form->'oportunidades') = 'array'
            then form->'oportunidades' else '[]'::jsonb end)
    )
    select coalesce((
        select form->'versao' = '2'::jsonb
          and jsonb_typeof(form->'notas') = 'object'
          and not exists (
              select from unnest(array['disponibilidade','exposicao','validade','preco','espaco_concorrencia',
                  'checkout','mix','pontos_extras','relacao_loja']) k
              where coalesce(form->'notas'->k, 'null'::jsonb) not in (
                  '1'::jsonb, '2'::jsonb, '3'::jsonb, '4'::jsonb, '5'::jsonb,
                  '"nao_se_aplica"'::jsonb, '"nao_verificado"'::jsonb)
          )
          and (select count(*) > 0 and count(*) = count(distinct value) from selections)
          and not exists (
              select from selections where value not in (
                  '"ruptura"'::jsonb, '"espaco_frentes"'::jsonb, '"ponto_extra"'::jsonb,
                  '"itens_categorias"'::jsonb, '"preco_etiqueta"'::jsonb, '"vencimento"'::jsonb,
                  '"relacao_loja"'::jsonb, '"nenhuma"'::jsonb)
          )
          and (not exists (select from selections where value = '"nenhuma"'::jsonb)
               or (select count(*) from selections) = 1)
          and (not (form ? 'descricao') or
               (jsonb_typeof(form->'descricao') = 'string' and char_length(form->>'descricao') <= 300))
          and exists (
              select from jsonb_array_elements(case when jsonb_typeof(answers->'fotos') = 'array'
                  then answers->'fotos' else '[]'::jsonb end) p
              where jsonb_typeof(p->'url') = 'string' and (p->>'url') ~ '[^[:space:]]'
          )
        from q
    ), false);
$$;

revoke all on function dashboard_private.has_checkout_questionnaire_v2(jsonb) from public;
grant execute on function dashboard_private.has_checkout_questionnaire_v2(jsonb) to authenticated, service_role;

create or replace function dashboard_private.has_visit_survey(answers jsonb)
returns boolean language sql immutable set search_path = '' as $$
    select case when answers ? 'questionario_checkout'
        then dashboard_private.has_checkout_questionnaire_v2(answers)
        else coalesce(
            answers->>'estado_gondola' in ('Excelente', 'Boa', 'Bagunçada', 'Critica')
            and not exists (
                select from unnest(array['tem_secao','tem_checkout','tem_correlatos_bebidas',
                    'tem_correlatos_molho','tem_correlatos_biscoito','tem_ilha','tem_ponto_extra']) k
                where coalesce(answers->>k, '') not in ('Sim','Nao')
            ), false)
        end;
$$;
commit;
