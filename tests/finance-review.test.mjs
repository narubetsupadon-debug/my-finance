import test from 'node:test';
import assert from 'node:assert/strict';
import {transactionReview,spendingComparison,inspectReview,forecastCash,monthlyReview,reconcileAccount,paymentChannel,isRepayment,validDay} from '../finance-review.js';
import {recurringBillMonthStatus,debtPaymentProgress} from '../finance-core.js';
const today='2026-12-25',accounts=[{id:'bank',name:'Bank',account_type:'bank'},{id:'card',name:'Credit',account_type:'credit_card'}];
const tx=(id,amount,more={})=>({id,amount,type:'expense',description:id,transaction_date:today,status:'paid',account_id:'bank',...more});
const base={today,accounts,transactions:[],bills:[],debts:[],rentRecords:[],recurringBillMonthStatus,debtPaymentProgress};
test('paid purchases, card charges, debt settlement and unknown channel reconcile exactly',()=>{
 const transactions=[tx('a',120),tx('b',200,{account_id:'card'}),tx('c',200,{source:'debt_payment:d'}),tx('d',30,{account_id:null}),tx('e',1000,{type:'income'}),tx('f',20,{status:'pending'}),tx('g',99,{status:'cancelled'}),tx('h',50,{transaction_date:'2026-12-26'}),tx('i',1,{account_id:null,payment_method:'credit_card'}),tx('a',120)];
 const r=transactionReview({...base,transactions});
 assert.equal(r.recordedOut,55100);assert.equal(r.purchase,35100);assert.equal(r.repayment,20000);assert.equal(r.cashOut,32000);assert.equal(r.cardOut,20100);assert.equal(r.unknownOut,3000);assert.equal(r.cashNet,68000);
 assert.equal(r.purchase+r.repayment,r.recordedOut);assert.equal(r.cashOut+r.cardOut+r.unknownOut,r.recordedOut);
});
test('compare same interval including February and separate debt',()=>{
 const today='2026-03-31',transactions=[tx('a',10,{transaction_date:'2026-01-28'}),tx('b',90,{transaction_date:'2026-01-29'}),tx('c',20,{transaction_date:'2026-02-28'}),tx('d',100,{transaction_date:'2026-03-28'}),tx('e',500,{transaction_date:'2026-03-28',categories:{name:'หนี้/ผ่อน'}})];
 const r=spendingComparison({...base,today,transactions});assert.equal(r.day,28);assert.deepEqual(r.periods.map(p=>p.total),[1000,2000,10000]);assert.equal(r.delta,8000);assert.equal(r.drivers[0].delta,8000);
});
test('missing periods are not zero, categories and linked repayments',()=>{
 assert.equal(spendingComparison(base).delta,null);assert.ok(isRepayment(tx('a',10,{categories:{name:'หนี้/ผ่อน'}})));assert.ok(isRepayment(tx('a',10,{subcategory:'ชำระสินเชื่อ'})));assert.equal(paymentChannel(tx('a',10,{account_id:null}),accounts),'unknown');
 assert.equal(validDay('2026-02-30'),false);
});
test('anomaly groups duplicate, missing link, invalid date, unknown and rent discrepancy',()=>{
 const transactions=[tx('a',10,{description:'coffee'}),tx('b',10,{description:' Coffee '}),tx('c',20,{source:'bill_payment:missing'}),tx('d',30,{account_id:null}),tx('e',40,{transaction_date:'bad'}),tx('f',50,{payment_method:'credit_card'})];
 const r=inspectReview({...base,transactions,rentRecords:[{status:'paid',bill_month:'2026-12-01',transaction_id:'missing'}]});
 assert.ok(r.some(x=>x.label.includes('ซ้ำ')&&x.rows.length===2));assert.ok(r.some(x=>x.label.includes('ต้นทางบิล')));assert.ok(r.some(x=>x.label.includes('ค่าห้อง')));assert.ok(r.some(x=>x.label.includes('ช่องทางเงินจริง')));assert.ok(r.some(x=>x.label.includes('ผิดปกติ')));assert.ok(r.some(x=>x.label.includes('ขัดกับ')));
});
test('30 days forecast, obligations partial and pending, credit card exclusion, future recurring cycle',()=>{
 const bills=[{id:'b',name:'Rent',amount:1000,due_day:28,account_id:'bank'},{id:'c',name:'Card subscription',amount:100,due_day:26,debt_id:'d'}],debts=[{id:'d',name:'Card',outstanding_amount:1000,installment_amount:500,due_day:30}];
 const transactions=[tx('paid',300,{source:'bill_payment:b'}),tx('scheduled',200,{source:'bill_payment:b',status:'pending',transaction_date:'2026-12-27'}),tx('salary',2000,{type:'income',transaction_date:'2027-01-01'}),tx('cardbuy',90,{account_id:'card',transaction_date:'2026-12-29'})];
 const r=forecastCash({...base,bills,debts,transactions,balance:200000,daily:1000});
 assert.equal(r.days.length,30);assert.equal(r.end,'2027-01-23');
 assert.equal(r.events.find(e=>e.name==='Rent').low,-50000);
 assert.ok(!r.events.some(e=>e.name==='Card subscription'||e.name==='cardbuy'));
 assert.equal(r.low,250000);assert.equal(r.high,270000);
});
test('forecast uncertainty and overdue clamp; manual planned duplicate omitted',()=>{
 const bills=[{id:'b',name:'B',amount:100,due_day:2,account_id:'bank'}],transactions=[tx('salary',200,{type:'income',transaction_date:'2026-12-29'})];
 const r=forecastCash({...base,bills,transactions,balance:5000,daily:0,getBillWriteState:()=>({state:'saved'}),extra:[{date:'2026-12-29',amount:20000,name:'extra'}]});
 assert.equal(r.events.filter(e=>e.kind==='manual').length,0);assert.equal(r.events[0].date,today);assert.equal(r.firstRisk,today);assert.equal(r.firstDeficit,undefined);assert.ok(r.low<r.high);
});
test('forecast crosses three calendar months and clamps 31st',()=>{
 const r=forecastCash({...base,today:'2026-01-31',balance:100000,daily:0,bills:[{id:'b',amount:100,name:'B',due_day:1,account_id:'bank'}]});
 assert.equal(r.end,'2026-03-01');assert.deepEqual(r.events.map(e=>e.date),['2026-01-31','2026-02-01','2026-03-01']);
});
test('monthly reconciliation uses statement opening not account opening balance',()=>{
 const transactions=[tx('in',100,{type:'income',transaction_date:'2026-11-01'}),tx('out',20,{transaction_date:'2026-11-02'}),tx('unknown',10,{account_id:null,transaction_date:'2026-11-03'}),tx('p',1,{status:'pending',transaction_date:'2026-11-04'})];
 const o={...base,transactions},r=monthlyReview(o,'2026-11');assert.equal(r.accounts.length,1);assert.equal(reconcileAccount(1000,9000,r.accounts[0]),0);assert.equal(reconcileAccount(1000,8000,r.accounts[0]),-1000);assert.equal(r.unassigned,1);assert.equal(r.pending,1);assert.equal(r.completeMonth,true);assert.equal(monthlyReview(o,'2026-12').completeMonth,false);
 assert.notEqual(r.fingerprint,monthlyReview({...o,transactions:[...transactions,tx('later',1,{transaction_date:'2026-11-05'})]},'2026-11').fingerprint);
 assert.equal(r.fingerprint,monthlyReview({...o,transactions:[...transactions].reverse()},'2026-11').fingerprint);
});
