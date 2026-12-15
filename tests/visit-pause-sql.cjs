const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {PGlite} = require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const get = p => fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const {activeMilliseconds} = require('../js/app/visit-timing');
(async () => {
    const db = new PGlite();
    const owner = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', other = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
    const survey = {versao:2,notas:{disponibilidade:1,exposicao:2,validade:3,preco:4,espaco_concorrencia:5,checkout:4,mix:5,pontos_extras:1,relacao_loja:3},oportunidades:['ruptura']};
    const valid = {questionario_checkout:survey,fotos:[{url:'https://test.invalid/foto.jpg',tipo:'geral'}]};
    try {
        await db.exec(`create schema dashboard_private; create schema auth;
          create role anon; create role authenticated; create role service_role;
          create function auth.uid() returns uuid stable language sql as $$
          select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
          grant usage on schema auth to authenticated;
          create table public.visitas(id bigint primary key, id_promotor uuid, id_cliente text, client_code text,
             created_at timestamptz default now(), data_visita timestamptz default now(), checkout_at timestamptz,
             respostas jsonb, observacao text);
          grant select,insert,update on public.visitas to authenticated;
          alter table public.visitas enable row level security;
          create policy visit_select on public.visitas for select to authenticated using(true);
          create policy visit_update on public.visitas for update to authenticated using(id_promotor=auth.uid());
          create policy visit_insert on public.visitas for insert to authenticated with check(id_promotor=auth.uid());
        `);
        const scoped = async id => db.exec(`reset role; set request.jwt.claim.sub = '${id}'; set role authenticated;`);
        const root = () => db.exec("reset role; set request.jwt.claim.sub = '';");
        await db.exec(get('SQL/visit_survey_requirements.sql'));
        await db.exec(get('SQL/visit_checkout_recovery_v1.sql').split('-- pg_cron')[0]);
        await db.exec(get('SQL/visit_checkout_questionnaire_v2_compat.sql'));
        await db.exec(get('SQL/visit_checkout_questionnaire_v2_enforce.sql'));
        await db.exec(get('supabase/migrations/20261215174300_visit_pause.sql'));
        const pause = async (id, action) => (await db.query('select public.visit_pause_action_v1($1,$2) as result',[id,action])).rows[0].result;
        const row = async id => (await db.query('select * from public.visitas where id=$1',[id])).rows[0];
        const close = (id, answers) => db.query('update public.visitas set checkout_at=now(),respostas=$2 where id=$1',[id,JSON.stringify(answers)]);
        const start = id => db.query(`insert into public.visitas(id,id_promotor,id_cliente,client_code,data_visita,respostas)
            values($1,$2,'ABC','ABC',now()-interval '1 minute','{"is_off_route":true,"pausa_atendimento_v1":{"pausado_em":"fake"}}')`,[id, owner]);
        await scoped(owner);
        await start(1);
        assert.deepEqual((await row(1)).respostas,{is_off_route:true});
        await assert.rejects(pause(1,'retomar'),/não está pausado/);
        await scoped(other);
        await assert.rejects(pause(1,'pausar'),/não encontrado/);
        await scoped(owner);
        const a = await pause(1,'pausar');
        assert.ok(a.pausa.pausado_em);
        assert.equal((await row(1)).checkout_at,null);
        await assert.rejects(pause(1,'pausar'),/única pausa/);
        await assert.rejects(close(1,valid),/Retome o atendimento/);
        await db.exec("update public.visitas set respostas='{\"is_off_route\":true,\"pausa_atendimento_v1\":{\"retomado_em\":\"fake\"}}' where id=1;");
        assert.deepEqual((await row(1)).respostas.pausa_atendimento_v1,a.pausa);
        await new Promise(r => setTimeout(r, 80));
        const b = await pause(1,'retomar');
        assert.equal(b.pausa.pausado_em,a.pausa.pausado_em);
        assert.ok(new Date(b.pausa.retomado_em) > new Date(a.pausa.pausado_em));
        await assert.rejects(pause(1,'pausar'),/única pausa/);
        await assert.rejects(pause(1,'retomar'),/não está pausado/);
        await assert.rejects(close(1,{}),/perguntas 1 a 10/);
        await assert.rejects(close(1,{questionario_checkout:survey}),/pelo menos uma foto/);
        await close(1,valid);
        const done = await row(1);
        assert.ok(done.checkout_at);
        assert.deepEqual(done.respostas.pausa_atendimento_v1,b.pausa);
        assert.equal(activeMilliseconds(done),+done.checkout_at - +done.data_visita
            - (Date.parse(b.pausa.retomado_em)-Date.parse(b.pausa.pausado_em)));
        await assert.rejects(pause(1,'retomar'),/não encontrado/);
        await start(2); await close(2,valid);
        assert.ok((await row(2)).checkout_at);
        await start(3); await pause(3,'pausar');
        await root();
        const auto = await db.query("select dashboard_private.close_visit_recorded_v1(3,clock_timestamp(),'automatic','Teste do fechamento programado') closed");
        assert.equal(auto.rows[0].closed,true);
        const autoRow = await row(3);
        assert.ok(autoRow.checkout_at);
        assert.ok(autoRow.respostas.pausa_atendimento_v1.pausado_em);
        assert.equal(activeMilliseconds(autoRow),Date.parse(autoRow.respostas.pausa_atendimento_v1.pausado_em)- +autoRow.data_visita);
        console.log('Visit pause: DB permissions, transitions, required checkout and audited automatic closing passed.');
    } finally { await db.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
