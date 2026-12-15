const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const get = p => fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html = get('index.html');
const app = get('js/app/app.js');
const src = app.slice(app.indexOf('const VISIT_SURVEY_FIELDS'),app.indexOf('async function fazerCheckIn'));
const modal = html.slice(html.lastIndexOf('<div id="modal-acoes-visita"'),html.indexOf('<!-- Action Menu List -->'));
(async()=>{
 const browser=await chromium.launch(process.env.CHECKOUT_BROWSER ? {headless:true,executablePath:process.env.CHECKOUT_BROWSER,args:['--no-sandbox']} : {headless:true});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true});
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>.hidden{display:none !important}</style>'+modal+'</div></div>');
  await page.addScriptTag({content:get('js/app/visit-timing.js')});
  await page.evaluate(code => {
    const normalizeKey=String, clientMapForKPIs=new Map();
    const isRoteiroMode=false;
    const checkouts=[], calls=[];
    let row = {id:7,id_cliente:'332',client_code:'332',created_at:new Date('2026-12-15T11:00:00Z').toISOString(),data_visita:'2026-12-15T11:00:00Z',respostas:{}};
    let clock=Date.parse('2026-12-15T11:02:00Z');
    Date.now=()=>clock;
    window.showToast=()=>{};
    window.escapeHtml=String;
    window.supabaseClient={
      auth:{getUser:async()=>({data:{user:{id:'seller'}}})},
      from(){return {select(){return this;},gte(){return this;},eq(){return this;},is(){return this;},
        order(){return this;},limit(limit){return limit===1 ? this : Promise.resolve({data:[structuredClone(row)]});},
        maybeSingle:async()=>({data:structuredClone(row)})};},
      async rpc(name,args){
        if (name!=='visit_pause_action_v1') throw new Error(name);
        const key=window.PrimeVisitTiming.key;
        calls.push(args);
        const stamp=new Date(clock).toISOString();
        if (args.p_acao==='pausar') row.respostas[key]={pausado_em:stamp};
        else row.respostas[key].retomado_em=stamp;
        return {data:{id:row.id,data_visita:row.data_visita,created_at:row.created_at,server_now:stamp,pausa:structuredClone(row.respostas[key])}};
      }
    };
    function abrirPesquisa(){ checkouts.push('Checkout aberto'); }
    function renderClientView(){}
    function renderRoteiroView(){}
    eval(code + `
      window.advanceVisitClock = ms => {clock += ms;};
      window.reloadVisit = async () => {
        activeVisit=null; visitaAbertaId=null; clienteEmVisitaId=null; pauseClockOffset=0;
        await verificarEstadoVisita();
        window.openActionModal('332','Cliente de teste');
      };
      window.actions = () => ({calls,checkouts});
    `);
  }, src);
  const by = id => page.locator('#'+id);
  const checkout = by('btn-acao-checkout'), pause = by('btn-acao-pausa'), timer = by('visita-tempo-ativo');
  await page.evaluate(()=>window.reloadVisit());
  assert.equal(await timer.textContent(),'Tempo ativo: 00:02:00');
  assert.ok(await checkout.isVisible());
  assert.equal(await pause.textContent(),'Pausar');
  await pause.click();
  await page.waitForFunction(()=>document.getElementById('btn-acao-pausa').textContent==='Retomar');
  assert.equal(await checkout.isVisible(),false);
  assert.equal(await by('status-text-visita').textContent(),'Pausado');
  await page.evaluate(async()=>{window.advanceVisitClock(10*60000); await window.reloadVisit();});
  assert.equal(await timer.textContent(),'Tempo ativo: 00:02:00');
  assert.equal(await pause.textContent(),'Retomar');
  assert.equal(await checkout.isVisible(),false);
  await pause.click();
  await page.waitForFunction(()=>document.getElementById('status-text-visita').textContent==='Retomado');
  assert.equal(await pause.isVisible(),false);
  assert.ok(await checkout.isVisible());
  await page.evaluate(async()=>{window.advanceVisitClock(45000); await window.reloadVisit();});
  assert.equal(await timer.textContent(),'Tempo ativo: 00:02:45');
  assert.equal(await pause.isVisible(),false);
  await checkout.click();
  assert.deepEqual(await page.evaluate(()=>window.actions()),{calls:[{p_visit_id:7,p_acao:'pausar'},{p_visit_id:7,p_acao:'retomar'}],checkouts:['Checkout aberto']});
  console.log('Visit pause: mobile controls, persisted pause, frozen stopwatch, resume and checkout passed.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
