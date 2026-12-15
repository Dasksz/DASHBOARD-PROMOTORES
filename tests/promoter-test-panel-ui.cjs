const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const init=fs.readFileSync(path.join(root,'js/init.js'),'utf8');
const script=fs.readFileSync(path.join(root,'js/app/promoter-test-panel.js'),'utf8');
const owner={user:{id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'}};
const target={user:{id:'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'}};
const ordinary={user:{id:'cccccccc-cccc-cccc-cccc-cccccccccccc'}};
const flag='prime:promoter-test-panel:v2', storageKey='sb-prime-promoter-test-v2';
function fixture(saved=new Map(), session=owner) {
 const events={}, calls=[], elements=new Map();
 let reloads=0;
 const storage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
 const el=id=>{if(!elements.has(id)){elements.set(id,{hidden:true,disabled:false,textContent:'',events:new Map(),classList:new Set(),addEventListener:(n,f)=>elements.get(id).events.set(n,f)})}
  const e=elements.get(id);e.classList.remove=e.classList.delete.bind(e.classList);return e;};
 const document={getElementById:el};
 const main={
  auth:{onAuthStateChange(fn){events.main=fn;}},
  async rpc(){return {data:session===owner?{mode:'owner',test_id:target.user.id}:{}};},
  functions:{async invoke(name){calls.push(name);return {data:{test_id:target.user.id,access_token:'fixture',refresh_token:'fixture'}};}}
 };
 const test={auth:{onAuthStateChange(fn){events.test=fn;},async setSession(args){
  calls.push('test-session');saved.set(storageKey,JSON.stringify(args));return {data:target};
 },async signOut({scope}) { calls.push(scope); if(events.test)events.test('SIGNED_OUT',null);}}};
 const window={sessionStorage:storage,location:{reload(){reloads++;}},showToast(...args){calls.push(args);}};
 vm.runInNewContext(script,{window,document,setTimeout});
 const ui=window.PrimePromoterTest;
 const active=ui.use(main,options=>{assert.equal(options.detectSessionInUrl,false);assert.equal(options.storageKey,storageKey);return test;});
 ui.bind(active);
 return {el,main,test,active,calls,ui,events, saved, get reloads(){return reloads}};
}
(async()=>{
 assert.ok(html.indexOf('promoter-test-panel.js') < html.indexOf('js/init.js?v=20261215-test-panel'));
 assert.ok(!html.includes('src="js/app/checkout-test-profile.js'));
 assert.ok(init.includes('PrimeDashboardDB_PromoterTest_V2'));
 const anon=fixture(new Map(),ordinary);
 assert.equal(anon.active,anon.main);
 anon.events.main('INITIAL_SESSION',ordinary);
 await new Promise(r=>setTimeout(r,5));
 assert.ok(anon.el('user-menu-checkout-test').hidden);
 const f=fixture();
 f.events.main('INITIAL_SESSION',owner);
 await new Promise(r=>setTimeout(r,5));
 const btn=f.el('user-menu-checkout-test');
 assert.equal(btn.hidden,false);
 await btn.events.get('click')();
 assert.deepEqual(f.calls,['promoter-test-panel','test-session']);
 assert.equal(f.reloads,1);
 assert.deepEqual(JSON.parse(f.saved.get(flag)),{owner:owner.user.id,test:target.user.id});
 const t=fixture(f.saved);
 assert.equal(t.active,t.test);
 assert.ok(t.ui.matchesTestSession(target));
 assert.equal(t.ui.matchesTestSession(owner),false);
 t.events.main('INITIAL_SESSION',owner);
 t.events.test('INITIAL_SESSION',target);
 assert.equal(t.el('user-menu-checkout-test').textContent,'Voltar ao perfil principal');
 await t.el('user-menu-checkout-test').events.get('click')();
 assert.deepEqual(t.calls,['local']);
 assert.equal(t.reloads,1);
 assert.equal(t.saved.has(flag),false);
 assert.equal(t.saved.has(storageKey),false);
 assert.equal(fixture(t.saved).ui.isTestMode(),false);
 console.log('Full promoter test UI: owner visibility, isolated session/reload and return without Google login passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
