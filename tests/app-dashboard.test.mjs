import assert from 'node:assert/strict';
import {bangkokDay} from '../finance-core.js';
import {createDashboardRenderer} from '../app-dashboard.js';

function fakeEl(){
  return {
    textContent:'',innerHTML:'',onclick:null,style:{width:'',setProperty(){}},
    classList:{toggle(){},add(){},remove(){}},
    closest(){return fakeEl()},
    replaceChildren(){},
    append(){},
    setAttribute(){}
  };
}
const elements=new Map();
const $=id=>{if(!elements.has(id))elements.set(id,fakeEl());return elements.get(id)};
globalThis.document={
  body:{classList:{contains(){return false}}},
  querySelector(){return fakeEl()},
  createElement(){return fakeEl()}
};

const dueDebts=[],transactions=[];
let giftDay='2026-12-23';
let budget={daily:0,limit:0,spent:0,remain:0};
const renderDashboard=createDashboardRenderer({
  $,
  money:n=>'฿'+Number(n||0).toFixed(2),
  fmtDate:s=>s||'',
  esc:s=>String(s??''),
  bangkokDate:()=>new Date(2026,9,5),
  bangkokDay:()=>'2026-10-05',
  billDue:()=>new Date(2026,9,10),
  nextDueDate:()=>new Date(2026,9,15),
  getTransactions:()=>transactions,
  getGiftDay:()=>giftDay,
  getBills:()=>[],
  getDebts:()=>dueDebts,
  getUiSettings:()=>({dueReminder:true,budgetReminder:true,quickHidden:[]}),
  budgetTotals:()=>budget,
  orderedQuickItems:()=>[],
  showPage(){},
  renderTxList(){},
  refreshDailyGreeting(){}
});

assert.doesNotThrow(()=>renderDashboard(),'dashboard module must render with isolated dependencies');
assert.equal(elements.get('nextBillName').textContent,'ยังไม่มีวันครบกำหนด');
dueDebts.push({name:'KBank Credit Card (K PLUS)',is_active:true,outstanding_amount:100,installment_amount:0,due_day:10},{name:'Shopee SEasyCash',is_active:true,outstanding_amount:100,installment_amount:1784,due_day:24});
renderDashboard();
assert.match(elements.get('upcomingList').innerHTML,/upcoming-item has-no-amount/);
assert.match(elements.get('upcomingList').innerHTML,/upcoming-amount is-unset">ยังไม่ระบุยอดรอบนี้/);
assert.match(elements.get('upcomingList').innerHTML,/upcoming-amount money">฿1784.00/);
assert.equal(elements.get('nextBillAmount').textContent,'ยังไม่ระบุยอด');
console.log('PASS app-dashboard: isolated dependencies include bills');

assert.equal(elements.get('budgetRingPct').textContent,'—');
budget={daily:100,limit:4000,spent:2000,remain:2000};renderDashboard();
assert.equal(elements.get('budgetRingPct').textContent,'50%');
assert.equal(elements.get('budgetRemainDash').textContent,'฿2000.00');
budget={daily:0,limit:4000,spent:4500,remain:0};renderDashboard();
assert.equal(elements.get('budgetRingPct').textContent,'100%');
assert.match(elements.get('homeBudgetStatus').textContent,/เกินงบ/);
console.log('PASS dashboard ring: unset budget, half used, over budget and remaining amount');

transactions.push(
 {transaction_date:'2026-01-02',status:'paid',type:'income',amount:100},
 {transaction_date:'2026-12-24',status:'paid',type:'expense',amount:10},
 {transaction_date:'2026-12-24',status:'cancelled',type:'expense',amount:10},
 {transaction_date:'2026-12-26',status:'pending',type:'expense',amount:10},
 {transaction_date:'2025-12-24',status:'paid',type:'expense',amount:10});
const gift=$('christmasGift');
giftDay=bangkokDay(new Date('2026-12-23T16:59:59Z'));renderDashboard();assert.equal(gift.hidden,true);
giftDay=bangkokDay(new Date('2026-12-23T17:00:00Z'));renderDashboard();assert.equal(gift.hidden,false);
assert.equal(gift.open,false);assert.match($('christmasGiftCount').textContent,/2 รายการ/);
gift.open=true;giftDay='2026-12-25';renderDashboard();assert.equal(gift.hidden,false);assert.equal(gift.open,true);
giftDay=bangkokDay(new Date('2026-12-25T17:00:00Z'));renderDashboard();assert.equal(gift.hidden,true);assert.equal(gift.open,false);
