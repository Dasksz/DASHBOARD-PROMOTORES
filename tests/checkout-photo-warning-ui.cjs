const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {execFileSync}=require('node:child_process');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html');
(async()=>{
 const browser=await chromium.launch(process.env.CHECKOUT_BROWSER
  ?{executablePath:process.env.CHECKOUT_BROWSER,args:['--no-sandbox'],headless:true}
  :{channel:'msedge',headless:true});
 try {
  const cases=process.env.CHECKOUT_LEGACY_ONLY?[[390,true]]:[[360,false],[900,false],[390,true]];
  for (const [width,legacy] of cases) {
   // The app bundle is loaded on demand. An already open tab may still have the survey helper from the prior release.
   const legacyRef='2d363c932768db81cfb3d6eda722049a32c9e2a8';
   const source=legacy ? execFileSync('git',['show',legacyRef+':index.html'],{cwd:path.join(__dirname,'..'),encoding:'utf8'}) : html;
   const page=await browser.newPage({viewport:{width,height:800}});
   const markup=source.split('<!-- MODAL DE RELATORIO / PESQUISA -->')[1].split('<div id="modal-acoes-visita"')[0];
   await page.setContent(markup);
   if(process.env.CHECKOUT_TAILWIND) await page.addScriptTag({path:process.env.CHECKOUT_TAILWIND});
   await page.addStyleTag({content:read('css/styles.css')});
   await page.addStyleTag({content:read('css/checkout-survey.css')});
   await page.addScriptTag({content:legacy
    ? execFileSync('git',['show',legacyRef+':js/app/checkout-survey.js'],{cwd:path.join(__dirname,'..'),encoding:'utf8'})
    : read('js/app/checkout-survey.js')});
   const app=process.env.CHECKOUT_APP_SCRIPT?fs.readFileSync(process.env.CHECKOUT_APP_SCRIPT,'utf8'):read('js/app/app.js');
   const realSubmit=app.slice(app.indexOf('// Bind Form Submit'),app.indexOf('    function renderWeeklyComparisonAmChart'));
   assert.match(realSubmit,/showPhotoWarning/);
   await page.addScriptTag({content:`
    let pendingVisitPhotoJobs=0, checkoutSubmitting=false, visitaAbertaId='fake-visit', savedVisitPhotos=[];
    window.visitaFotosState={modo:'antes-depois',fotos:{geral:[],antes:[],depois:[]}};
    window.genericToasts=[]; window.showToast=(...args)=>{ window.genericToasts.push(args); };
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
   if(legacy) {
    const errors=[]; page.on('pageerror',err=>errors.push(err.message));
    // Capture a valid prepared photo without contacting the real storage service.
    await page.evaluate(()=>window.visitaFotosState.fotos.antes=[new File(['photo'],'photo.jpg',{type:'image/jpeg'})]);
    await finish.click();
    assert.equal(await page.evaluate(()=>window.locationRequests),1,'an old open tab with a photo must reach the checkout; errors: '+errors.join('; '));
    await page.evaluate(()=>window.visitaFotosState.fotos.antes=[]);
    await finish.click();
    assert.equal(await page.evaluate(()=>window.genericToasts.at(-1)?.[0]),'warning');
    await page.close();
    continue;
   }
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
  console.log('Checkout real: aviso flutuante nos dois tamanhos, bloqueio sem foto, desaparece após 3 s aceita evidência já salva e funciona com a tela antiga aberta.');
 } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1});
