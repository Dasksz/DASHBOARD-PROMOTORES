const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {PGlite}=require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const file=name=>fs.readFileSync(path.join(__dirname,'..','SQL',name),'utf8');
(async()=>{
 const db=new PGlite();
 try {
 await db.exec(`create schema dashboard_private;
 create role authenticated; create role service_role; create role anon;
 create table public.visitas(id bigint primary key, data_visita timestamptz not null default now(), checkout_at timestamptz,
 respostas jsonb, observacao text);
 `);
 await db.exec(file('visit_survey_requirements.sql'));
 await db.exec(file('visit_checkout_recovery_v1.sql').split('-- pg_cron')[0]);
 const legacy={estado_gondola:'Boa',tem_secao:'Sim',tem_checkout:'Nao',tem_correlatos_bebidas:'Nao',tem_correlatos_molho:'Nao',tem_correlatos_biscoito:'Nao',tem_ilha:'Nao',tem_ponto_extra:'Nao'};
 const q={versao:2,notas:{disponibilidade:1,exposicao:2,validade:3,preco:4,espaco_concorrencia:5,checkout:4,mix:'nao_se_aplica',pontos_extras:1,relacao_loja:'nao_verificado'},oportunidades:['ruptura','ponto_extra']};
 const photo=[{url:'https://test.invalid/checkout.jpg',tipo:'geral'}];
 const payload=(q,fotos)=>JSON.stringify({questionario_checkout:q,fotos});
 const valid=async (form,fotos=photo)=>(await db.query('select dashboard_private.has_checkout_questionnaire_v2($1::jsonb) valid',[payload(form,fotos)])).rows[0].valid;
 const start=(id,respostas={})=>db.query('insert into public.visitas(id,data_visita,respostas) values($1,now()-interval \'1 minute\',$2::jsonb)',[id,JSON.stringify(respostas)]);
 const close=(id,respostas)=>db.query('update public.visitas set checkout_at=now(),respostas=$2::jsonb where id=$1',[id,JSON.stringify(respostas)]);
 await db.exec(file('visit_checkout_questionnaire_v2_compat.sql'));
 await start(10);await close(10,legacy);
 await start(11);await close(11,{questionario_checkout:q,fotos:photo});
 assert.equal(await valid(q),true);
 assert.equal(await valid({...q,descricao:''}),true);
 assert.equal(await valid(q,[]),false);
 assert.equal(await valid({...q,descricao:'texto'},[]),false);
 assert.equal(await valid({...q,descricao:'texto'},[{url:'   '}]),false);
 assert.equal(await valid({...q,descricao:'texto'},[{url:'https://test.invalid/checkout.jpg', tipo:'geral'}]),true);
 assert.equal(await valid({...q,oportunidades:['nenhuma']}),true);
 for (const invalid of [
   null,{...q,versao:'2'},{...q,notas:{...q.notas,checkout:undefined}},{...q,notas:{...q.notas,mix:0}},
   {...q,notas:{...q.notas,relacao_loja:'5'}},{...q,oportunidades:[]},{...q,oportunidades:{}},
   {...q,oportunidades:['nenhuma','ruptura']},{...q,oportunidades:['ruptura','ruptura']},
   {...q,oportunidades:['outro']},{...q,descricao:42},{...q,descricao:'X'.repeat(301)}
 ]) assert.equal(await valid(invalid),false,JSON.stringify(invalid));
 await db.exec(file('visit_checkout_questionnaire_v2_enforce.sql'));
 await start(12);await assert.rejects(close(12,legacy),/perguntas 1 a 10/);
 await assert.rejects(close(12,{...legacy,questionario_checkout:{...q,oportunidades:[]},fotos:photo}),/perguntas 1 a 10/);
 await assert.rejects(close(12,{questionario_checkout:q}),/pelo menos uma foto/);
 await assert.rejects(close(12,{questionario_checkout:{...q,descricao:'Sem foto'}}),/pelo menos uma foto/);
 await close(12,{questionario_checkout:{...q,descricao:'Com foto'},fotos:[{url:'https://test.invalid/checkout.jpg',tipo:'geral'}],is_off_route:true});
 const closed=(await db.query('select checkout_at, respostas, observacao is null as sem_obs from public.visitas where id=12')).rows[0];
 assert.ok(closed.checkout_at);
 assert.equal(closed.respostas.questionario_checkout.descricao,'Com foto');
 assert.equal(closed.respostas.is_off_route,true);
 await start(13);
 const recover=(await db.query("select dashboard_private.close_visit_recorded_v1(13,now(),'administrative','Teste isolado') ok")).rows[0];
 assert.equal(recover.ok,true);
 assert.equal((await db.query('select survey_missing from dashboard_private.visit_checkout_events where visit_id=13')).rows[0].survey_missing,true);
 assert.equal((await db.query('select respostas from public.visitas where id=10')).rows[0].respostas.estado_gondola,'Boa');
 await db.exec(file('visit_checkout_questionnaire_v2_relax.sql'));
 await start(14);await close(14,legacy);
 console.log('Checkout: compatibilidade, 12 casos inválidos, bloqueio no banco, foto obrigatória com ou sem descrição, histórico, recuperação auditada e reversão conferidos.');
 }finally{await db.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
