const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('index.html');
(async()=>{
 const browser=await chromium.launch(process.env.CHECKOUT_BROWSER
  ?{executablePath:process.env.CHECKOUT_BROWSER,args:['--no-sandbox'],headless:true}
  :{channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.setContent('<button id="user-menu-checkout-test" hidden>Alternar para perfil de teste</button>'+html.slice(html.indexOf('<dialog id="checkout-test-dialog"'),html.indexOf('<!-- MODAL DE RELATORIO / PESQUISA -->')));
  await page.evaluate(()=>{
    window.identity={user:{id:'principal'}};
    window.authorized=false; window.ops=[];
    let test={enabled:true,pdv:'999999',visit_id:null,checkout_at:null};
    window.PrimeLocation={getCurrentPosition:async()=>({coords:{latitude:1,longitude:2}})};
    window.supabaseClient={
      auth:{onAuthStateChange(cb){window.sessionUpdated=cb;cb('INITIAL_SESSION',window.identity);}},
      rpc:async(name,args)=>{
        window.ops.push({name,args});
        if(name==='checkout_test_get_v1')return {data:window.authorized?test:{enabled:false}};
        if(name==='checkout_test_start_v1'){test={...test,visit_id:'123',checkin_at:'now'};return {data:test};}
        if(name==='checkout_test_finish_v1'){
          if(!window.attempted){window.attempted=true;return {error:{message:'Conexão interrompida; tente novamente'}};}
          test={...test,checkout_at:'now',photo_count:args.p_photos.length};return {data:test};
        }
        return {error:{message:'unexpected'}};
      }
    };
  });
  if(process.env.CHECKOUT_TAILWIND) await page.addScriptTag({path:process.env.CHECKOUT_TAILWIND});
  await page.addStyleTag({content:read('css/checkout-survey.css')});
  await page.addScriptTag({content:read('js/app/checkout-survey.js')});
  await page.addScriptTag({content:read('js/app/checkout-test-profile.js')});
  const menu=page.locator('#user-menu-checkout-test');
  await page.waitForFunction(()=>window.ops.length===1);
  assert.equal(await menu.isVisible(),false);
  await page.evaluate(()=>{window.authorized=true;window.sessionUpdated('SIGNED_IN',window.identity);});
  await menu.click();
  const form=page.locator('#checkout-test-form');
  assert.equal(await form.isVisible(),false);
  await page.getByRole('button',{name:'Fazer check-in',exact:true}).click();
  await page.getByText('Visita de teste em andamento.').waitFor();
  assert.equal(await form.isVisible(),false);
  await page.getByRole('button',{name:'Fazer checkout',exact:true}).click();
  for(const select of await form.locator('select').all())await select.selectOption('4');
  await page.getByLabel('Corrigir ruptura').check();
  await page.getByLabel('Ganhar espaço ou frentes').check();
  await page.getByLabel('Nenhuma oportunidade no momento').check();
  assert.equal(await page.getByLabel('Corrigir ruptura').isChecked(),false);
  const finish=page.getByRole('button',{name:'Finalizar checkout de teste'});
  await finish.click();
  const toast=page.locator('#checkout-test-dialog [role="alert"]');
  await toast.getByText('Anexe pelo menos uma foto para finalizar o checkout.').waitFor();
  assert.equal(await toast.evaluate(el=>getComputedStyle(el).position),'fixed');
  assert.equal(await page.locator('#checkout-test-status').innerText(),'');
  assert.equal(await page.evaluate(()=>window.ops.filter(x=>x.name==='checkout_test_finish_v1').length),0);
  await page.waitForTimeout(2350);
  assert.equal(await toast.locator('span').count(),1);
  await toast.locator('span').waitFor({state:'detached',timeout:1400});
  assert.equal(await form.locator('select').first().inputValue(),'4');
  if(process.env.CHECKOUT_SCREENSHOT){
    await form.locator('.checkout-title').scrollIntoViewIfNeeded();
    await page.screenshot({path:process.env.CHECKOUT_SCREENSHOT});
  }
  const img=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=30;c.height=30;
      return c.toDataURL('image/png').split(',')[1];});
  await page.locator('#checkout-test-gallery').setInputFiles({name:'evidence.png',mimeType:'image/png',buffer:Buffer.from(img,'base64')});
  await finish.click();
  await page.getByText('Conexão interrompida; tente novamente').waitFor();
  assert.equal(await form.locator('select').first().inputValue(),'4');
  await finish.click();
  await page.getByText('Checkout de teste concluído.').waitFor();
  await page.getByRole('button',{name:'Voltar ao perfil principal'}).click();
  assert.equal(await page.locator('#checkout-test-dialog').isVisible(),false);
  const calls=await page.evaluate(()=>({data:window.ops,user:window.identity.user.id}));
  const saved=calls.data.filter(x=>x.name==='checkout_test_finish_v1');
  assert.equal(calls.user,'principal');assert.equal(saved.length,2);
  assert.equal(saved[1].args.p_photos.length,1);assert.deepEqual(saved[1].args,saved[0].args);
  assert.equal(saved[1].args.p_questionnaire.descricao,undefined);
  console.log('UI: somente autorizado vê opção; check-in, foto obrigatória, resposta 11 opcional, retry preserva respostas e retorno sem trocar login.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
