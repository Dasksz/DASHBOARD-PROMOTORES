const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html');
(async()=>{
 const browser=await chromium.launch(process.env.CHECKOUT_BROWSER
  ?{executablePath:process.env.CHECKOUT_BROWSER,args:['--no-sandbox'],headless:true}
  :{channel:'msedge',headless:true});
 try {
  for (const width of [360,900]) {
   const page=await browser.newPage({viewport:{width,height:800}});
   const markup=html.split('<!-- MODAL DE RELATORIO / PESQUISA -->')[1].split('<div id="modal-acoes-visita"')[0];
   await page.setContent(markup);
   if(process.env.CHECKOUT_TAILWIND) await page.addScriptTag({path:process.env.CHECKOUT_TAILWIND});
   await page.addStyleTag({content:read('css/styles.css')});
   await page.addStyleTag({content:read('css/checkout-survey.css')});
   await page.addScriptTag({content:read('js/app/checkout-survey.js')});
   const app=read('js/app/app.js');
   const realSubmit=app.slice(app.indexOf('// Bind Form Submit'),app.indexOf('    function renderWeeklyComparisonAmChart'));
   assert.match(realSubmit,/showPhotoWarning/);
   await page.addScriptTag({content:`
    let pendingVisitPhotoJobs=0, checkoutSubmitting=false, visitaAbertaId='fake-visit', savedVisitPhotos=[];
    window.visitaFotosState={modo:'antes-depois',fotos:{geral:[],antes:[],depois:[]}};
    window.showToast=(...args)=>{ throw new Error('Unexpected generic toast: '+args.join(' ')); };
    window.locationRequests=0;
    const obterLocalizacaoCheckout=async()=>{window.locationRequests++;return null};
    ${realSubmit}
   `});
   const modal=page.locator('#modal-relatorio');
   const form=page.locator('#form-visita');
   await modal.evaluate(el=>el.classList.remove('hidden'));
   await page.locator('#visita-atual-id').evaluate(el=>{el.value='fake-visit'});
   assert.equal(await form.locator('select').count(),9);
   for(const field of await form.locator('select').all()) await field.selectOption('nao_verificado');
   await form.getByLabel('Corrigir ruptura').check();
   assert.equal(await form.locator('textarea').inputValue(),'');
   const finish=form.getByRole('button',{name:'Finalizar checkout'});
   await finish.click();
   const warning=modal.getByRole('alert');
   const message=warning.getByText('Anexe pelo menos uma foto para finalizar o checkout.');
   await message.waitFor();
   const bounds=await warning.boundingBox();
   assert.ok(bounds.x>=0 && bounds.x+bounds.width<=width+1 && bounds.y>=0 && bounds.y<75);
   assert.equal(await page.evaluate(()=>window.locationRequests),0);
   assert.equal(await page.evaluate(()=>document.activeElement.id),'foto-tipo-antes-depois');
   if(width===360) {
    await page.waitForTimeout(2400);
    assert.equal(await message.isVisible(),true);
    await message.waitFor({state:'detached',timeout:1500});
    await finish.click();
    await message.waitFor();
    // A previously saved photo counts and clears the floating message on retry.
    await page.evaluate(()=>{savedVisitPhotos=[{url:'https://example.invalid/test.jpg'}]});
    await finish.click();
    await message.waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>window.locationRequests),1);
    assert.equal(await form.locator('select').first().inputValue(),'nao_verificado');
   }
   await page.close();
  }
  console.log('Checkout real: aviso flutuante nos dois tamanhos, bloqueio sem foto, desaparece após 3 s e aceita evidência já salva.');
 } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1});
