import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {report,similar,smart} from '../smart.js';
import {debtPaymentProgress,recurringBillMonthStatus} from '../finance-core.js';
const opts=(extra={})=>({transactions:[],bills:[],debts:[],budgets:[],today:'2026-12-25',debtPaymentProgress,recurringBillMonthStatus,...extra});
const tx=(id,amount,extra={})=>({id,amount,type:'expense',status:'paid',transaction_date:'2026-12-25',categories:{name:'อาหารและเครื่องดื่ม'},...extra});
const bill={id:'B1',name:'Internet',amount:400,is_active:true,frequency:'monthly',due_day:25};
const debt={id:'D1',name:'Test loan',is_active:true,outstanding_amount:2000,installment_amount:500};
test('paid, pending, cancelled, future exclusions and daily check-ins',()=>{
 const r=report(opts({transactions:[tx('a',100),tx('b',999,{status:'pending'}),tx('c',999,{status:'cancelled'}),tx('d',999,{transaction_date:'2026-12-26'}),tx('e',999,{type:'income'})]}));
 assert.equal(r.trends[2].values[0],10000);assert.equal(r.latest,'2026-12-25');assert.equal(r.missing.length,24);
});
test('three-month window follows period and year rollover',()=>{
 const r=report(opts({today:'2027-01-02',transactions:[tx('a',100,{transaction_date:'2026-11-02'}),tx('b',200,{transaction_date:'2026-12-02'}),tx('c',300,{transaction_date:'2027-01-02'}),tx('d',999,{transaction_date:'2026-12-03'})]}));
 assert.deepEqual(r.trends.map(x=>x.label),['11/26','12/26','01/27']);assert.deepEqual(r.trends.map(x=>x.values[0]),[10000,20000,30000]);
});
test('month-end food allowance uses satang, includes today',()=>{
 const r=report(opts({today:'2026-12-31',budgets:[{is_active:true,name:'อาหาร',monthly_limit:1000,category_names:['อาหารและเครื่องดื่ม']}],transactions:[tx('a',250.25,{transaction_date:'2026-12-31'})]}));
 assert.equal(r.left,0);assert.equal(r.daily,74975);
});
test('partial cash recurring bill and linked debt payment',()=>{
 const r=report(opts({bills:[bill],debts:[debt],transactions:[tx('a',100,{source:'bill_payment:B1'}),tx('b',200,{source:'debt_payment:D1'})]}));
 assert.equal(r.due[0].now,30000);assert.equal(r.loans[0].now,30000);assert.equal(r.fixed,60000);
});
test('cash plan does not count card-funded bill a second time',()=>{
 const r=report(opts({bills:[{...bill,debt_id:'D1'}],debts:[debt]}));
 assert.equal(r.due[0].card,true);assert.equal(r.fixed,50000);
});
test('similarity: Thai punctuation, one extra character, distinct amount is handled by app',()=>{
 assert.equal(similar('กาแฟ ลาเต้','กาแฟลาเต้'),true);
 assert.equal(similar('coffee','coffe'),true);
 assert.equal(similar('coffee','rent'),false);
 assert.equal(similar('',''),false);
});
test('paid-off active loan must not inflate this or next month obligations',()=>{
 const r=report(opts({debts:[{...debt,outstanding_amount:0}]}));
 assert.equal(r.fixed,0);assert.equal(r.next,0);assert.equal(r.loans.length,0);
});
test('RPC receipt awaiting readback reserves uncertain cash separately, not confirmed paid',()=>{
 const r=report(opts({bills:[bill],getBillWriteState:(id,month)=>{assert.equal(id,'B1');assert.equal(month,'2026-12');return {state:'saved',id:'new-transaction'}}}));
 assert.equal(r.fixed,0);assert.equal(r.awaitingCash,40000);assert.equal(r.due[0].writeState,'saved');
 const partial=report(opts({bills:[bill],transactions:[tx('a',100,{source:'bill_payment:B1'})],getBillWriteState:()=>({state:'saved'})}));
 assert.equal(partial.awaitingCash,30000);
 const synced=report(opts({bills:[bill],transactions:[tx('a',400,{source:'bill_payment:B1'})]}));
 assert.equal(synced.fixed,0);assert.equal(synced.awaitingCash,0);assert.equal(synced.due.length,0);
 const linked=report(opts({bills:[{...bill,debt_id:'D1'}],debts:[debt],getBillWriteState:()=>({state:'saved'})}));
 assert.equal(linked.fixed,50000);assert.equal(linked.awaitingCash,0);
});
test('uncertain payment must not be silently treated as paid',()=>{
 const r=report(opts({bills:[bill],getBillWriteState:()=>({state:'uncertain'})}));
 assert.equal(r.fixed,40000);assert.equal(r.awaitingCash,0);assert.equal(r.due[0].writeState,'uncertain');
});
test('modulepreload and real app entry URLs must match; SW must precache that exact URL',()=>{
 const index=readFileSync(new URL('../index.html',import.meta.url),'utf8'),sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 const preload=index.match(/rel="modulepreload" href="([^"]+)"/)[1],entry=index.match(/type="module" src="([^"]*app\.js[^"]*)"/)[1];
 assert.equal(preload,entry);assert.ok(sw.includes("'"+entry+"'"));
 const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');const smartUrl=app.match(/from '([^']*smart\.js[^']*)'/)[1],css=index.match(/href="([^"]*smart\.css[^"]*)"/)[1];assert.ok(sw.includes("'"+smartUrl+"'"));assert.ok(sw.includes("'"+css+"'"));
 assert.match(app,/getBillWriteState:\(billId,month\)=>billWriteStates\.get\(billWriteKey\(user\?\.id,billId,month\)\)/);
 for(const p of ['preview/index.html','preview/test.html']){const preview=readFileSync(new URL('../'+p,import.meta.url),'utf8');assert.ok(preview.includes('src="../'+entry.slice(2)+'"'));assert.match(preview,/PREVIEW_READ_ONLY/);assert.match(preview,/id="smart"/);}
});

test('cash plan displays a range while the bill receipt is not fully reconciled',async()=>{
 const output={textContent:''},status={textContent:''},check={innerHTML:''};
 const form={elements:{balance:{value:'600'},daily:{value:'0'},other:{value:'0'}},querySelector:()=>output,checkValidity:()=>true};
 const root={innerHTML:'',querySelectorAll:()=>[],querySelector:selector=>selector==='form'?form:selector==='#sf-days'?status:check};
 const previousDocument=globalThis.document;
 globalThis.document={getElementById:()=>root};
 const query={select(){return this},eq(){return this},gte(){return this},lte(){return this},then(resolve){return Promise.resolve({data:[],error:null}).then(resolve)}};
 try{
  await smart(opts({bills:[bill],getBillWriteState:()=>({state:'saved'}),user:{id:'fixture'},supabase:{from:()=>query},money:n=>n.toFixed(2),esc:String,fmtDate:String}));
  assert.match(root.innerHTML,/รอตรวจยอด/);assert.match(root.innerHTML,/ยอดบิลที่รอตรวจสอบ/);
  form.oninput();assert.equal(output.textContent,'คาดว่าเหลือ 200.00 ถึง คาดว่าเหลือ 600.00');
 } finally{globalThis.document=previousDocument;}
});

test('legacy default-active debts and monthly bills are handled consistently with the wallet',()=>{
 const r=report(opts({debts:[{...debt,is_active:null},{...debt,id:'unknown',installment_amount:null,name:'Unspecified'}],bills:[{...bill,frequency:undefined}]}));
 assert.equal(r.fixed,90000);assert.equal(r.next,50000);assert.equal(r.loans.find(x=>x.name==='Unspecified').unknown,true);
});
