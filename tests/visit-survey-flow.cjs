const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const source = read('js/app/app.js');
const html = read('index.html');
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return source.slice(a,b);
}
(async () => {
  const browser = await chromium.launch(process.env.CHECKOUT_BROWSER
    ? {executablePath:process.env.CHECKOUT_BROWSER, headless:true,args:['--no-sandbox']}
    : {channel:'msedge',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    await page.setContent(html.slice(html.indexOf('<div id="modal-relatorio"'), html.indexOf('<!-- MODAL DE ACOES DA VISITA'))
      + html.slice(html.indexOf('<div id="modal-geo-update"'),html.indexOf('<!-- Modals (Hidden) -->'))
      + '<button id="btn-acao-checkin"></button><div id="modal-acoes-visita"></div><div class="hidden" id="clientes-view"></div>');
    await page.addScriptTag({content:read('js/app/checkout-survey.js')});
    const result = await page.evaluate(async ({code}) => {
      const results = [];
      function check(value, label) { if (!value) throw Error(label); results.push(label); }
      const oldAnswers = {estado_gondola:'Boa',tem_secao:'Sim',tem_checkout:'Nao',tem_correlatos_bebidas:'Nao',tem_correlatos_molho:'Nao',tem_correlatos_biscoito:'Nao',tem_ilha:'Nao',tem_ponto_extra:'Nao'};
      let current = {id:42,respostas:{...oldAnswers,is_off_route:true}};
      let updates = 0, uploads = 0, gpsCalls = 0, gpsFailed = false, uploadFails = false;
      const goodCoordinates = {coords:{latitude:-14, longitude:-39, accuracy:3}};
      const PhotoURL = 'https://dldsocponbjthqxhmttj.supabase.co/storage/v1/object/public/visitas-images/test.jpg';
      window.showToast = (_, message) => window.lastToast = message;
      window.PrimeLocation = {reason:()=> 'position_unavailable',message:()=> 'Localização não encontrada',
        getCurrentPosition:async()=>{ gpsCalls++; if(gpsFailed)throw {code:2,attempts:[{code:2,device_message:'Device offline'}]}; return goodCoordinates; }};
      window.visitaFotosState={modo:'geral',fotos:{geral:[],antes:[],depois:[]},max:{geral:4,antes:2,depois:2}};
      Object.defineProperty(navigator,'geolocation',{configurable:true,value:{}});
      window.supabaseClient = {
        from(table) {
          let update, insert, requireOpen = false;
          const q = {
            select(){return q;},eq(){return q;},is(k,v){requireOpen=k==='checkout_at'&&v===null;return q;},
            update(v){update=v;return q;},insert(v){insert=v;return q;},
            maybeSingle:async()=>({data:{lat:-14,lng:-39},error:null}),
            single:async()=>{
              if (table!=='visitas') throw Error('unexpected table');
              if (insert) {current={...insert,id:43};return {data:current,error:null};}
              if (requireOpen && current.checkout_at)return {data:null,error:{message:'Visita encerrada'}};
              if (update) {updates++;current={...current,...update};}
              return {data:current,error:null};
            }
          };return q;
        },
        auth:{getUser:async()=>({data:{user:{id:'test-user'}}})},
        storage:{from(){return {upload:async()=>{uploads++;return {error:uploadFails?{message:'upload failed'}:null};},getPublicUrl:()=>({data:{publicUrl:PhotoURL}})};}}
      };
      const normalizeKey=String, clientCoordinatesMap=new Map();
      let currentActionClientCode='999999',currentActionClientName='Teste',isRoteiroMode=false,myMonthVisits=new Map();
      function renderRoteiroView(){}
      function openActionModal(){}

      return await eval('(async()=>{'+code+`
        visitaAbertaId=42; clienteEmVisitaId='999999';
        initCustomFileInput();
        const form=document.getElementById('form-visita');
        const modal=document.getElementById('modal-relatorio');
        const scores=[...form.querySelectorAll('select[name^="nota_"]')];
        const desc=form.elements.namedItem('descricao_checkout');
        const box=key=>form.querySelector('[name="oportunidades_checkout"][value="'+key+'"]');
        const tick=()=>new Promise(r=>setTimeout(r,30));
        check(scores.length===9 && scores.every(s=>s.required&&!s.value),'nine required scores with no defaults');
        check(hasVisitSurvey(oldAnswers) && !window.PrimeCheckoutSurvey.valid(oldAnswers),'legacy surveys recognized historically but not as new checkout');
        await abrirPesquisa();
        check(!modal.classList.contains('hidden') && document.getElementById('visita-atual-id').value==='42','checkout opens the current visit form');
        check(scores.every(s=>!s.value),'legacy responses are not carried over');
        check(form.querySelectorAll('[data-rack-row]').length===1 && form.querySelector('[data-rack-qty]') && !form.querySelector('[data-rack-fields]').hidden,'first model and quantity appear immediately');
        box('ruptura').click();
        form.requestSubmit(); await tick();
        check(!updates && !gpsCalls,'required scores block checkout before GPS');
        scores.forEach(s=>s.value='4');
        const noRacks=form.querySelector('[data-no-racks]'); noRacks.click();
        box('ruptura').click();
        form.requestSubmit();await tick();
        check(!updates && !gpsCalls && lastToast.includes('1 a 10'),'select at least one opportunity');
        box('ruptura').click();box('ponto_extra').click();
        check(box('ruptura').checked && box('ponto_extra').checked,'multiple opportunities allowed');
        box('nenhuma').click();
        check(box('nenhuma').checked && !box('ruptura').checked && !box('ponto_extra').checked,'none clears conflicting choices');
        box('vencimento').click();
        check(!box('nenhuma').checked && box('vencimento').checked,'a concrete choice clears none');
        check(!desc.required && desc.maxLength===300,'description is optional and short');
        const invalid={...window.PrimeCheckoutSurvey.read(form),oportunidades:['nenhuma','ruptura']};
        check(!window.PrimeCheckoutSurvey.valid(invalid),'conflicting options rejected by validation');
        noRacks.click();
        form.requestSubmit(); await tick();
        check(!updates && !gpsCalls && !window.PrimeCheckoutSurvey.hasRackAnswer(window.PrimeCheckoutSurvey.read(form)),'blank rack row blocks submission before GPS');
        form.querySelector('[data-rack-model]').value='5C';
        form.querySelector('[data-rack-qty]').value='2';
        check(window.PrimeCheckoutSurvey.hasRackAnswer(window.PrimeCheckoutSurvey.read(form)),'valid model and quantity satisfy rack gate');
        form.querySelector('[data-add-rack]').click();
        check(form.querySelectorAll('[data-rack-row]').length===2 && !window.PrimeCheckoutSurvey.hasRackAnswer(window.PrimeCheckoutSurvey.read(form)),'blank additional model cannot be silently skipped');
        form.querySelectorAll('[data-remove-rack]')[1].click();
        check(form.querySelectorAll('[data-rack-row]').length===1 && window.PrimeCheckoutSurvey.hasRackAnswer(window.PrimeCheckoutSurvey.read(form)),'removing additional model keeps first answer valid');
        const canvas=document.createElement('canvas');canvas.width=100;canvas.height=200;
        const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));
        const photo=await compressImage(new File([blob],'camera.png',{type:'image/png'}));
        check(photo.type==='image/jpeg' && photo.size<=250*1024,'existing photo compression works');
        const status = document.getElementById('checkout-photo-status');
        const camera = document.getElementById('input-foto-geral-camera');
        const gallery = document.getElementById('input-foto-geral');
        const attach = async (input, file) => {
          const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
          await input.onchange({currentTarget:input});
        };
        check(camera.getAttribute('capture')==='environment' && !camera.multiple && gallery.multiple && !gallery.hasAttribute('capture'),'camera and gallery use separate native pickers');
        await attach(gallery, new File(['not an image'],'invalid.jpg',{type:'image/jpeg'}));
        check(status.textContent.includes('Formato não reconhecido') && !pendingVisitPhotoJobs && !gallery.disabled,'invalid photo explains the problem and allows retry');
        await attach(gallery, new File([blob],'galeria.png',{type:''}));
        check(status.textContent.includes('1 foto pronta') && window.visitaFotosState.fotos.geral[0]?.type==='image/jpeg','gallery accepts a valid photo with a missing MIME type');
        await tick();
        check(document.querySelectorAll('#preview-geral img').length===1,'selected gallery photo shows a preview');
        uploadFails=true;
        form.requestSubmit();await tick();
        check(updates===0 && lastToast.includes('enviar todas as fotos'),'failed optional upload does not close the visit');
        uploadFails=false;window.visitaFotosState.fotos.geral=[];
        const beforeMissingPhoto=gpsCalls;
        form.requestSubmit();await tick();
        check(updates===0 && gpsCalls===beforeMissingPhoto && (lastToast.includes('pelo menos uma foto') || modal.querySelector('.checkout-photo-toast').textContent.includes('pelo menos uma foto')),'blank description still requires one photo');
        await attach(camera, new File([blob],'camera.png',{type:'application/octet-stream'}));
        check(status.textContent.includes('1 foto pronta') && window.visitaFotosState.fotos.geral.length===1,'camera result is prepared and attached');
        form.requestSubmit();await tick();
        check(updates===1 && current.checkout_at && visitaAbertaId===null,'one update stores and closes with a photo and no description');
        check(current.respostas.fotos.length===1 && !current.respostas.questionario_checkout.descricao,'one uploaded photo is enough');
        check(current.respostas.questionario_checkout.notas.checkout===4 && current.respostas.is_off_route===true,'new answers and legacy visit metadata preserved');
        check(window.PrimeCheckoutSurvey.summary(current.respostas.questionario_checkout).length===11,'feed gets human-readable answers');
        await fazerCheckIn('999999');await tick();
        check(visitaAbertaId===43 && modal.classList.contains('hidden'),'check-in records entry and does not open questionnaire');
        await abrirPesquisa();scores.forEach(s=>s.value='5');box('nenhuma').click();
        form.querySelector('[data-no-racks]').click();
        check(window.PrimeCheckoutSurvey.hasRackAnswer(window.PrimeCheckoutSurvey.read(form)), 'explicit no-racks satisfies gate');
        desc.value='Comentário opcional com evidência';
        const beforePhotoGate=gpsCalls;
        form.requestSubmit();await tick();
        check(updates===1 && gpsCalls===beforePhotoGate && (lastToast.includes('pelo menos uma foto') || modal.querySelector('.checkout-photo-toast').textContent.includes('pelo menos uma foto')),'photo is also required when the description is filled');
        window.visitaFotosState.fotos.geral=[photo];
        gpsFailed=true;window.confirm=()=>false;
        form.requestSubmit();await tick();
        check(updates===1 && visitaAbertaId===43 && desc.value,'canceling GPS exception keeps visit open and responses intact');
        window.confirm=()=>true;
        form.requestSubmit();await tick();
        check(updates===2 && current.checkout_latitude===null && current.respostas.checkout_location.status==='unavailable','confirmed GPS failure retains the checkout diagnosis');
        check(current.respostas.questionario_checkout.descricao==='Comentário opcional com evidência' && current.respostas.fotos.length===1,'optional description is saved with the uploaded photo');
        check(current.respostas.questionario_checkout.racks.length===0,'no racks is saved explicitly');
        return results;
      })()`);
    }, {
      code:[
        section('    const VISIT_SURVEY_FIELDS','    async function fetchMyVisits()'),
        section('    function visitPhase()', '    async function setVisitPause('),
        section('    async function fazerCheckIn(clientCode)','    async function openGeoUpdateModal'),
        section('    async function obterLocalizacaoCheckout()', '    // --- Navigation Helpers ---'),
        source.slice(source.indexOf('    async function compressImage(file)'), source.indexOf("        const inputGallery = document.getElementById('visita-foto-input');")) + '\n    }',
        section('    // Bind Form Submit','    function renderWeeklyComparisonAmChart(')
      ].join('\n')
    });
    await page.addStyleTag({content:read('css/checkout-survey.css')+'\n.hidden {display:none}'});
    await page.locator('#modal-relatorio').evaluate(el=>el.classList.remove('hidden'));
    for(const types of [['geral'],['antes','depois']]) {
      await page.locator(types[0]==='geral'?'#foto-tipo-geral':'#foto-tipo-antes-depois').click();
      for(const type of types) for(const suffix of ['-camera','']) {
        const input=page.locator('#input-foto-'+type+suffix);
        const [chooser]=await Promise.all([page.waitForEvent('filechooser'),input.click()]);
        assert.equal(await chooser.element().getAttribute('id'),'input-foto-'+type+suffix);
        assert.equal(chooser.isMultiple(),!suffix);
        await chooser.setFiles([]);
      }
    }
    console.log(result.join('\n')+'\nAll six camera/gallery controls open their respective native picker.');
    assert.match(source,/bind\(btnCheckOut, \(\) => abrirPesquisa\(\)\)/);
    assert.doesNotMatch(html,/id="btn-acao-pesquisa"/);
    assert.match(html,/antes: 2,\s+depois: 2/);
    assert.ok(html.includes('geral: 4,') && html.includes('Geral (até 4)'));
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

