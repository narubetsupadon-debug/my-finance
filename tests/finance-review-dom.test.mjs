import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {renderFinanceReview,resetFinanceReview} from '../finance-review.js';
import {recurringBillMonthStatus,debtPaymentProgress} from '../finance-core.js';
test('review UI renders, forecasts, preserves drafts, checks real statements, saves per-device and invalidates on change',()=>{
 const dom=new JSDOM('<body><section id="financeReview"></section></body>',{url:'https://finance.test/'});
 globalThis.document=dom.window.document;globalThis.localStorage=dom.window.localStorage;
 const q=s=>document.querySelector(s),input=(el,value)=>{el.value=value;el.dispatchEvent(new dom.window.Event('input',{bubbles:true}))};
 const opts={today:'2026-12-25',user:{id:'fixture'},accounts:[{id:'a',name:'Bank',account_type:'bank'}],transactions:[{id:'x',type:'expense',status:'paid',transaction_date:'2026-11-05',amount:20,account_id:'a',description:'Purchase'}],bills:[],debts:[],rentRecords:[],recurringBillMonthStatus,debtPaymentProgress,money:n=>n.toFixed(2),fmtDate:String,esc:s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),canClose:()=>true};
 try{
  renderFinanceReview(opts);assert.equal(document.querySelectorAll('#financeReview > details').length,5);
  input(q('[data-review="balance"]'),'1000');input(q('[data-review="daily"]'),'10');
  assert.match(q('#frForecastResult').textContent,/700\.00/);
  q('[data-topic="forecast"]').open=true;renderFinanceReview(opts);assert.equal(q('[data-review="balance"]').value,'1000');assert.ok(q('[data-topic="forecast"]').open);
  const [opening,ending]=document.querySelectorAll('#frClosing input[type=number]');
  input(opening,'100');input(ending,'80');
  const review=q('#frClosing input[type=checkbox]');review.checked=true;review.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  assert.equal(q('#frCloseSave').disabled,false);q('#frCloseSave').click();
  assert.match(q('#frCloseStatus').textContent,/ปิดเดือนแล้ว/);
  const record=JSON.parse(localStorage.getItem('my-finance-close-v1:fixture:2026-11'));assert.ok(record.fingerprint);assert.deepEqual(Object.keys(record).sort(),['at','fingerprint']);
  renderFinanceReview({...opts,transactions:[{...opts.transactions[0],amount:21}]});assert.match(q('#frCloseStatus').textContent,/ข้อมูลเปลี่ยน/);assert.equal(q('#frCloseSave').disabled,true);
  resetFinanceReview();assert.equal(q('#financeReview').innerHTML,'');
  renderFinanceReview({...opts,user:{id:'other'},canClose:()=>false});assert.equal(q('[data-review="balance"]').value,'');assert.match(q('#frCloseStatus').textContent,/ยังไม่ได้ปิดเดือน/);assert.equal(q('#frCloseSave').disabled,true);
 }finally{resetFinanceReview();dom.window.close();delete globalThis.document;delete globalThis.localStorage;}
});
