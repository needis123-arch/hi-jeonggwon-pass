const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{chromium}=require('playwright'),ownerAccess=require('./helpers/owner-access.cjs'),repo=path.join(__dirname,'..');
const id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
// 25 synthetic September rows put the target on page 3; the alert itself is due months later.
const rows=Array.from({length:25},(_,i)=>({id:id(i),activation_date:'2026-09-20',customer_name_snapshot:'합성고객'+i,customer_phone_snapshot:'01000000000',deal_type:'휴대폰',vendor:'합성거래처',final_margin:1000}));
const alerts=[{ledger_id:id(22),alert_type:'INSURANCE_CANCEL',severity:'critical',title:'<img src=x>합성고객22님 보험 해지 가능일 2일 지남',customer_name:'합성고객22',detail:'확인하세요.',due_date:'2026-12-31',days_remaining:-2},{ledger_id:id(99),alert_type:'PLAN_CHANGE',severity:'critical',title:'삭제된 장부',customer_name:'없음',detail:'확인',due_date:'2027-01-01',days_remaining:-1},{ledger_id:null,alert_type:'PAYBACK_MONTHEND',severity:'info',title:'월말 페이백',detail:'확인',due_date:'2027-01-31',days_remaining:29,amount:500000}];
const stub=`window.__rows=${JSON.stringify(rows)};window.__alerts=${JSON.stringify(alerts)};window.__rpc=[];
const from=t=>{const f=[];let one=false;const q=new Proxy({}, {get:(_,k)=>k==='then'?resolve=>{let d=(t==='jk_sales_ledger'?__rows:['jk_v_dashboard_alerts','jk_v_alert_center'].includes(t)?__alerts:[]).filter(r=>f.every(x=>x(r)));resolve({data:one?d[0]||null:d,error:null})}:(...a)=>{if(k==='maybeSingle')one=true;if(k==='eq')f.push(r=>r[a[0]]===a[1]);if(k==='gte')f.push(r=>r[a[0]]>=a[1]);if(k==='lt')f.push(r=>r[a[0]]<a[1]);return q}});return q};
window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},from,rpc:async n=>{__rpc.push(n);return {data:null,error:null}}})};`;
(async()=>{const browser=await chromium.launch({headless:true,channel:'msedge'});try{
 for(const width of [1400,390]){
  const page=await browser.newPage({viewport:{width,height:900},timezoneId:'Asia/Seoul'}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());await page.clock.install({time:new Date('2027-01-02T04:00:00Z')});
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.href.includes('supabase-js'))return r.fulfill({contentType:'application/javascript',body:stub});const f=path.join(repo,u.pathname.slice(1));return u.hostname==='alert.test'&&fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({contentType:f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'text/html',body:fs.readFileSync(f)}):r.fulfill({status:404,body:''})});
  await page.goto('https://alert.test/business-center.html');await ownerAccess(page);await page.evaluate(async()=>{hideLogin();go('dashboard');await loadAlerts()});
  const item=page.locator('#opsAlertList .alert-item');assert.equal(await item.count(),3);assert.equal(await page.locator('#opsAlertList img').count(),0);assert.equal(await page.locator('#opsAlertList [data-alert-ledger]').count(),2);
  // Completing an alert must not navigate.
  await item.first().getByRole('button',{name:'처리완료'}).click();assert(await page.locator('#page-dashboard').isVisible());
  // A missing ledger stays put.
  await item.nth(1).locator('.alert-open').click();await page.waitForFunction(()=>/찾지 못했습니다/.test($('toast').textContent));assert(await page.locator('#page-dashboard').isVisible());
  const check=async()=>{await page.locator('.ledger-target:visible').waitFor();assert.match(await page.locator('.ledger-target:visible').innerText(),/합성고객22/);assert.equal(await page.locator('#ledgerMonth').inputValue(),'2026-09');assert.match(await page.locator('#ledgerPageText').textContent(),/^3 \/ 3/);assert(await page.locator(width>900?'#ledger-detail-'+id(22):'.ledger-target:visible .ledger-detail-grid').isVisible());assert(await page.evaluate(()=>{const r=[...document.querySelectorAll('.ledger-target')].find(x=>x.offsetParent).getBoundingClientRect();return r.top>=100&&r.top<innerHeight-200}));assert(!(await page.locator('#modalBg').isVisible()))};
  await page.evaluate(()=>{$('ledgerSearch').value='다른검색'});await item.first().locator('.alert-detail').click();await check();
  if(process.env.TEST_OUTPUT_DIR)await page.screenshot({path:path.join(process.env.TEST_OUTPUT_DIR,'alert-ledger-'+width+'.png')});
  await page.evaluate(()=>history.back());await page.locator('#page-dashboard').waitFor();
  if(process.env.TEST_OUTPUT_DIR){await page.locator('#opsAlertList').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.TEST_OUTPUT_DIR,'alert-list-'+width+'.png')})}
  await page.evaluate(()=>go('alerts'));await page.locator('#alertCenterBody .alert-open').first().click();await check();
  assert.equal(await page.evaluate(()=>__rpc.includes('jk_mark_maintenance_done')),false);assert.deepEqual(errors,[]);await page.close();
 }
 console.log('PASS: dashboard and alert-center rows open the exact ledger month/page/detail, filters reset, missing ledger stays, complete button separate, back navigation, escaping, desktop/mobile');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
