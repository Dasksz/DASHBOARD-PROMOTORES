const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {PGlite} = require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const sql = fs.readFileSync(path.join(__dirname,'..','supabase/migrations/20261215175900_full_promoter_test_profile.sql'),'utf8');
const [owner,test,other] = ['aaaaaaaa','bbbbbbbb','cccccccc'].map((x,i)=>x+'-1111-4444-8888-'+String(i+1).repeat(12));
(async()=>{
 const db = new PGlite();
 try {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create schema dashboard_private; create schema storage;
    create function auth.uid() returns uuid stable language sql as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth,storage to authenticated;
    create table auth.users(id uuid primary key);
    create table public.profiles(id uuid primary key, role text, status text, email text);
    create table dashboard_private.checkout_test_profiles(user_id uuid primary key);
    create table public.visitas(id bigint primary key, id_promotor uuid, id_cliente text, client_code text, status text,
      checkout_at timestamptz, created_at timestamptz default now(),coordenador_email text,cod_cocoord text);
    create table public.data_clients(codigo_cliente text);
    create table public.data_client_promoters(client_code text,promoter_code text);
    create table public.data_client_coordinates(client_code text);
    create table public.data_hierarchy(cod_promotor text);
    create table public.data_metas_pesquisas(id integer);
    create table public.data_metas_loja_perfeita(id integer);
    create table public.config_city_branches(id integer);
    create table storage.objects(bucket_id text,name text);
    create function public.elma_promoter_export() returns bigint language plpgsql security definer as $$
    declare n bigint; begin select count(*) into n FROM public.visitas v JOIN public.profiles p ON p.id=v.id_promotor WHERE v.created_at>=now()-interval '1 day'; return n; end $$;
    create function public.refresh_summary_month() returns boolean language plpgsql security definer as $$
    begin
      return true;
    end $$;
    grant select,insert,update,delete on all tables in schema public,storage to authenticated;
    do $$declare t record; begin
     for t in select schemaname,tablename from pg_tables where schemaname in ('public','storage') loop
      execute format('alter table %I.%I enable row level security',t.schemaname,t.tablename);
      execute format('create policy fixture_permissive on %I.%I for all to authenticated using(true) with check(true)',t.schemaname,t.tablename);
     end loop;
    end$$;
    insert into auth.users values('${owner}'),('${test}'),('${other}');
    insert into public.profiles values('${owner}','adm','aprovado','owner@test.invalid'),
     ('${test}','promotor_teste_pedro','aprovado','isolated@test.invalid'), ('${other}','promotor','aprovado','other@test.invalid');
    insert into dashboard_private.checkout_test_profiles values('${owner}');
    insert into public.data_clients values('999998'),('100');
    insert into public.data_client_promoters values('999998','promotor_teste_pedro'),('100','promotor');
    insert into public.data_hierarchy values('promotor_teste_pedro'),('promotor');
    insert into public.visitas(id,id_promotor,id_cliente,client_code,status) values(2,'${other}','100','100','pendente');
  `);
  await db.exec(sql);
  await db.query('insert into dashboard_private.promoter_test_panel(owner_id,test_id) values($1,$2)',[owner,test]);
  const as = async id=>db.exec(`reset role; set request.jwt.claim.sub='${id}'; set role authenticated`);
  const context = async ()=> (await db.query('select public.promoter_test_panel_context_v2() as c')).rows[0].c;
  const values = async q=>(await db.query(q)).rows;
  await as(owner);
  assert.deepEqual(await context(),{mode:'owner',test_id:test});
  await as(other);
  assert.deepEqual(await context(),{});
  assert.deepEqual(await values('select * from public.data_clients'),[{codigo_cliente:'100'}]);
  await as(test);
  assert.deepEqual(await context(),{mode:'test'});
  assert.deepEqual(await values('select * from public.data_clients'),[{codigo_cliente:'999998'}]);
  assert.deepEqual(await values('select * from public.data_client_promoters'),[{client_code:'999998',promoter_code:'promotor_teste_pedro'}]);
  assert.deepEqual(await values('select id from public.visitas'),[]);
  await assert.rejects(db.query("update public.profiles set role='adm' where id=$1",[test]),/permissões.*fixas/);
  await assert.rejects(db.exec("insert into public.data_metas_pesquisas values(1)"),/row-level security/);
  await assert.rejects(db.exec("select public.refresh_summary_month()"),/indisponível/);
  await assert.rejects(db.query("insert into public.visitas(id,id_promotor,id_cliente,client_code,status) values(3,$1,'100','100','pendente')",[test]),/PDV de teste/);
  await db.query("insert into public.visitas(id,id_promotor,id_cliente,client_code,status,coordenador_email) values(3,$1,'999998','999998','pendente','unwanted@test.invalid')",[test]);
  assert.deepEqual(await values('select status,coordenador_email from public.visitas'),[{status:'teste',coordenador_email:null}]);
  await assert.rejects(db.exec("insert into storage.objects values('visitas-images','2_geral_1.jpg')"),/row-level security/);
  await db.exec("insert into storage.objects values('visitas-images','3_geral_1.jpg')");
  await as(other);
  assert.deepEqual(await values('select id from public.visitas'),[{id:2}]);
  assert.equal(Number((await values('select public.elma_promoter_export() as n'))[0].n),1);
  console.log('Full promoter test: owner-only switch, isolated PDV, photos, visits, controls and production export passed.');
 } finally { await db.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
