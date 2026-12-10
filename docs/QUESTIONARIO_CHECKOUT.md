# Questionário no checkout dos promotores

O check-in registra a entrada (inclusive o fluxo existente de localização), sem exibir o questionário. O botão **Check-out** abre as 11 perguntas. As notas 1–5 e as opções justificadas de não avaliação não vêm preenchidas. A pergunta 10 aceita várias alternativas, exceto “Nenhuma oportunidade no momento”, que é exclusiva. A pergunta 11 é opcional (até 300 caracteres). Todo checkout feito pelo promotor exige ao menos uma foto, mesmo com a pergunta 11 em branco.

O envio grava `visitas.respostas.questionario_checkout` (versão 2) junto com `checkout_at` na mesma atualização. Respostas legadas, observações antigas, metadados e o histórico continuam no lugar. Nenhuma migração reescreve visitas. Encerramento automático ou administrativo auditado continua funcionando sem inventar notas.

## Publicação em etapas
1. Aplicar `SQL/visit_checkout_questionnaire_v2_compat.sql` no projeto Promotores. Esta etapa mantém o frontend atual funcionando.
2. Publicar o frontend e comprovar que a origem oficial entrega o formulário novo. Validar com visita controlada apenas se houver aprovação do teste: em produção, o encerramento pode gerar avisos existentes aos coordenadores.
3. Aplicar `SQL/visit_checkout_questionnaire_v2_enforce.sql` para exigir o formulário novo também no banco; páginas antigas em cache precisarão ser atualizadas.
4. Se necessário, aplicar `SQL/visit_checkout_questionnaire_v2_relax.sql` antes de reverter o frontend. Novas respostas gravadas continuam legíveis.

## Testes locais
- `CHECKOUT_BROWSER=/usr/bin/chromium node tests/visit-survey-flow.cjs` (Playwright e Chromium).
- `PGLITE_MODULE=/caminho/para/@electric-sql/pglite node tests/checkout-questionnaire-sql.cjs` (PostgreSQL isolado, sem tocar em visitas reais).
