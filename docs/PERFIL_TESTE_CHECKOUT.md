# Perfil de teste do checkout (mesmo login)

No menu de usuário, **Alternar para perfil de teste** abre o PDV de teste 999999. **Voltar ao perfil principal** fecha a tela sem autenticar novamente. O perfil principal não é editado, e a autorização é conferida a cada operação pelo ID autenticado, nunca pelo e-mail enviado pelo navegador. Somente administradores aprovados e habilitados individualmente podem usar a função.

O ambiente de teste usa as mesmas perguntas da visita real, a mesma regra de fotografia obrigatória e a validação v2 compartilhada pelo banco. Visitas, respostas e fotos de teste ficam em tabelas privadas separadas das visitas operacionais; não disparam avisos, não alteram o cadastro dos PDVs e não entram nos indicadores. A localização é consultada para testar as permissões do aparelho, mas não é armazenada; registra-se apenas se a localização estava disponível na saída. Repetir um checkout após falha de rede não cria outro registro, e o formulário conserva as respostas e fotos enquanto está aberto.

## Publicação

1. Aplicar `SQL/checkout_test_profile_v1.sql` no projeto Promotores.
2. Habilitar na tabela privada `dashboard_private.checkout_test_profiles` apenas o ID da conta aprovada pelo titular. Nunca incluir e-mail ou ID de usuário no frontend ou no repositório.
3. Publicar os arquivos do dashboard e conferir a opção disponível apenas para o usuário autorizado. A função pode ser desativada por conta com `enabled=false` sem alterar permissões ou o histórico.

## Testes

- `PGLITE_MODULE=/caminho/para/@electric-sql/pglite node tests/checkout-test-profile-sql.cjs`
- `CHECKOUT_BROWSER=/caminho/para/chromium node tests/checkout-test-profile-ui.cjs`
