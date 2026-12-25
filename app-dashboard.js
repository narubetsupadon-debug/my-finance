import {analyzeExpenses} from './expense-analysis.js?v=20261023-quality02&review=120';
import {sumTransactionAmounts} from './finance-core.js?v=20261023-quality02&payment=10&billfix=24';
import {recurringBillMonthStatus} from './finance-core.js?v=20261023-quality02&payment=10&billfix=24';
import {createTotalDetails,bindTotal} from './total-details.js?v=20261023-quality02';
// Dashboard/Home renderer. Keeps Home calculations and insight UI out of app.js.
export function createDashboardRenderer({
 $,money,fmtDate,esc,bangkokDate,bangkokDay,billDue,nextDueDate,getGiftDay=bangkokDay,
 getTransactions,getBudgets=()=>[],getBills,getDebts,getBillWriteState=()=>null,getUiSettings,budgetTotals,orderedQuickItems,
 showPage,renderTxList,refreshDailyGreeting
}){
const openInsightDetails=createTotalDetails({$,money,fmtDate});
function renderDashboard(){
 const transactions=getTransactions(),bills=getBills(),debts=getDebts(),uiSettings=getUiSettings();
 refreshDailyGreeting();
 const now=bangkokDate(),today=bangkokDay(),y=now.getFullYear(),m=now.getMonth()
 const gift=$('christmasGift'),giftDay=getGiftDay();
 if(gift){
  gift.hidden=!['12-24','12-25'].includes(giftDay.slice(5));
  if(gift.hidden){gift.open=false;$('christmasGiftCount').textContent='';}
  else{
   const year=giftDay.slice(0,4);
   const count=transactions.filter(t=>t.status!=='cancelled'&&t.transaction_date?.startsWith(year+'-')&&t.transaction_date<=giftDay).length;
   $('christmasGiftCount').textContent='ปีนี้มิวบันทึกไว้แล้ว '+count.toLocaleString('th-TH')+' รายการ';
  }
 }
 const monthKey=today.slice(0,7);
 const monthly=transactions.filter(x=>String(x.transaction_date).slice(0,7)===monthKey&&x.status!=='cancelled')
 const prevDate=new Date(y,m-1,1),py=prevDate.getFullYear(),pm=prevDate.getMonth()
 const previousKey=py+'-'+String(pm+1).padStart(2,'0');
 const previous=transactions.filter(x=>String(x.transaction_date).slice(0,7)===previousKey&&x.status!=='cancelled')
 // Compare equal calendar-day windows, excluding repayments and unconfirmed expenses.
 const report=analyzeExpenses({transactions,budgets:getBudgets(),config:{mode:'days',monthKey},today});
 const comparison=report.comparison;
 const anchor=$('homeBillStatus');
 if(anchor){
  let el=$('homeSpendTrend');
  if(!el){el=document.createElement('p');el.id='homeSpendTrend';el.className='home-spend-trend';anchor.closest('.bill-month-strip')?.insertAdjacentElement('afterend',el);}
  if(el){
   const delta=comparison.deltaCents||0;
   const sign=delta>0?'เพิ่มขึ้น':delta<0?'ลดลง':'เท่าเดิม';
   const ready=comparison.state==='ready'&&comparison.percent!==null;
   el.textContent=ready?'📉 รายจ่ายที่จ่ายแล้ว เทียบช่วงวันเดียวกันเดือนก่อน: '+sign+' '+money(Math.abs(delta)/100)+' ('+Math.abs(comparison.percent).toFixed(1)+'%)':'📉 เปรียบเทียบรายจ่าย: ยังมีข้อมูลไม่เพียงพอในช่วงเดียวกันของเดือนก่อน';
   el.hidden=!report.selected.length&&comparison.state==='insufficient';
  }
 }
 const inc=sumTransactionAmounts(monthly,'income')
 const exp=sumTransactionAmounts(monthly,'expense')
 const todayRows=monthly.filter(x=>x.type==='expense'&&x.transaction_date===today),todaySpent=sumTransactionAmounts(todayRows)
 const bsum=budgetTotals(),dailyLeft=bsum.daily,pct=bsum.limit?Math.min(100,bsum.spent/bsum.limit*100):0
 const statusByBill=new Map(bills.filter(b=>b.is_active&&(b.frequency==='monthly'||!b.frequency)).map(b=>[b.id,recurringBillMonthStatus(b,transactions,today)]));
 const billStates=[...statusByBill.values()];
 if($('homeBillStatus'))$('homeBillStatus').textContent=billStates.length?'บิลเดือนนี้ · จ่ายแล้ว '+billStates.filter(s=>s.state==='paid').length+' · บางส่วน '+billStates.filter(s=>s.state==='partial').length+' · รอจ่าย '+billStates.filter(s=>s.state==='pending').length+' · ยังไม่บันทึก '+billStates.filter(s=>s.state==='unrecorded').length:'เพิ่มบิลประจำไว้ช่วยจำ ›';
 if($('homeBillStatusNote'))$('homeBillStatusNote').textContent='ตรวจเฉพาะรายการที่เชื่อมกับบิล · ถ้ากรอกแยกไว้ ตรวจรายการก่อนบันทึกซ้ำ';
 $('nextBillCard')?.classList.toggle('hidden',uiSettings.dueReminder===false);
 $('upcomingList')?.closest('details')?.classList.toggle('hidden',uiSettings.dueReminder===false);
 document.querySelector('.budget-panel')?.classList.toggle('budget-panel-warning',uiSettings.budgetReminder!==false&&bsum.limit>0&&bsum.spent/bsum.limit>=.8);
 $('todayLabel').textContent=now.toLocaleDateString('th-TH',{weekday:'long',day:'numeric',month:'long',year:'numeric'})
 $('monthLabel').textContent=now.toLocaleDateString('th-TH',{month:'long',year:'numeric'})
 $('todaySpent').textContent=money(todaySpent);$('todayCount').textContent=todayRows.length+' รายการ'
 $('todayCanSpend').textContent=money(dailyLeft);$('todayCanSpendHint').textContent=bsum.limit?'จากงบเฉลี่ยต่อวันที่เหลือ':'ยังไม่ได้ตั้งงบ'
 $('incomeTotal').textContent=money(inc);$('expenseTotal').textContent=money(exp);$('balanceTotal').textContent=money(inc-exp)
 $('debtTotal').textContent=money(debts.filter(x=>x.is_active).reduce((s,x)=>s+Number(x.outstanding_amount||0),0))
 $('budgetSpentDash').textContent=money(bsum.spent);$('budgetLimitDash').textContent=money(bsum.limit);$('budgetRemainDash').textContent=money(bsum.remain);$('budgetDailyDash').textContent='ใช้ได้เฉลี่ยวันละ '+money(bsum.daily)
 $('homeBudgetStatus').textContent=!bsum.limit?'ยังไม่ได้ตั้งงบ · แตะเพื่อเริ่ม':bsum.spent>bsum.limit?'เกินงบ '+money(bsum.spent-bsum.limit):'เฉลี่ยได้อีกวันละ '+money(bsum.daily);
 $('homeBudgetStatus').classList.toggle('is-over',bsum.spent>bsum.limit);
 $('budgetRemainDash').textContent=bsum.limit?money(bsum.remain):'ยังไม่ตั้งงบ';
 for(const id of ['todaySpent','budgetRemainDash']){
  const amount=$(id);
  amount.style.setProperty('--amount-chars',Math.max(1,Array.from(amount.textContent).length));
 }
 const criteria='รวมจ่ายแล้ว รอดำเนินการ และวันที่อนาคตในเดือนนี้ · ไม่รวมยกเลิก';
 const incomeRows=monthly.filter(x=>x.type==='income'),expenseRows=monthly.filter(x=>x.type==='expense');
 bindTotal($,'todaySpent',()=>openInsightDetails('รายจ่ายวันนี้',[{label:fmtDate(today),rows:todayRows}],criteria));
 bindTotal($,'incomeTotal',()=>openInsightDetails('รายรับเดือนนี้',[{label:'รายรับ',rows:incomeRows}],criteria));
 bindTotal($,'expenseTotal',()=>openInsightDetails('รายจ่ายเดือนนี้',[{label:'รายจ่าย',rows:expenseRows}],criteria));
 bindTotal($,'balanceTotal',()=>openInsightDetails('รายรับหักรายจ่าย',[{label:'รายรับ',rows:incomeRows},{label:'รายจ่าย',rows:expenseRows}],criteria+' · ผลต่าง '+money(inc-exp)));
 $('viewToday').onclick=()=>openInsightDetails('รายจ่ายวันนี้',[{label:fmtDate(today),rows:todayRows}],'รายการที่บันทึกวันนี้ ไม่รวมรายการยกเลิก');
 const budgetNames=new Set(getBudgets().filter(b=>b.is_active).flatMap(b=>b.category_names||[]));
 const budgetRows=expenseRows.filter(x=>budgetNames.has(x.categories?.name));
 bindTotal($,'budgetCard',()=>openInsightDetails('งบเดือนนี้',[{label:'ยอดใช้ในหมวดของงบ',rows:budgetRows}],criteria+' · งบรวม '+money(bsum.limit)+' หักใช้ '+money(bsum.spent)+' = เหลือ '+money(bsum.remain)+' (ขั้นต่ำ 0) · หมวดร่วมกันนับรายจ่ายครั้งเดียว'));
 if($('budgetRingDash')){
  $('budgetRingDash').style.setProperty('--progress',pct+'%');
  $('budgetRingDash').classList.toggle('is-over',bsum.spent>bsum.limit&&bsum.limit>0);
  $('budgetRingPct').textContent=bsum.limit?Math.round(pct)+'%':'—';
 }
 $('budgetPctDash').textContent=Math.round(pct)+'%';$('budgetProgressDash').style.width=pct+'%';$('budgetProgressDash').classList.toggle('over',bsum.spent>bsum.limit)

 const quick=orderedQuickItems().filter(x=>x.available!==false&&!uiSettings.quickHidden.includes(x.label))
 $('quickAdd').innerHTML=quick.map(({icon,label})=>'<button class="quick-btn" onclick="quickAdd(\''+label+'\')"><span>'+icon+'</span><b>'+label+'</b></button>').join('')+'<button class="quick-btn more" onclick="openTx()"><span>＋</span><b>หมวดอื่น ๆ</b></button>'

 const sums={};monthly.filter(x=>x.type==='expense').forEach(x=>{const n=x.categories?.name||'อื่นๆ';sums[n]=(sums[n]||0)+Math.round(Number(x.amount||0)*100)})
 const sorted=Object.entries(sums).sort((a,b)=>b[1]-a[1]),top=sorted[0]

 const insights=[];
 const cutoff=Math.min(now.getDate(),new Date(y,m,0).getDate());
 const currentComparable=monthly.filter(x=>x.type==='expense'&&Number(x.transaction_date.slice(8,10))<=cutoff);
 const priorComparable=previous.filter(x=>x.type==='expense'&&Number(x.transaction_date.slice(8,10))<=cutoff);
 const currentSum=sumTransactionAmounts(currentComparable),priorSum=sumTransactionAmounts(priorComparable);
 if(top)insights.push({text:'เดือนนี้ใช้มากสุดที่ '+top[0]+' '+money(top[1]/100),icon:'✨',open:()=>openInsightDetails('รายจ่ายหมวด '+top[0],[{label:'เดือนนี้ · '+top[0],rows:monthly.filter(x=>x.type==='expense'&&(x.categories?.name||'อื่นๆ')===top[0])}],'ไม่รวมรายการยกเลิก')});
 if(priorSum>0){const diff=(currentSum-priorSum)/priorSum*100;insights.push({text:diff===0?'รายจ่ายเท่ากับเดือนก่อนในช่วงเดียวกัน':('รายจ่าย'+(diff>0?'เพิ่มขึ้น ':'ลดลง ')+Math.abs(diff).toFixed(0)+'% ในช่วงเดียวกัน'),icon:'📊',open:()=>openInsightDetails('เทียบรายจ่ายช่วงวันที่ 1–'+cutoff,[{label:now.toLocaleDateString('th-TH',{month:'long',year:'numeric'}),rows:currentComparable},{label:prevDate.toLocaleDateString('th-TH',{month:'long',year:'numeric'}),rows:priorComparable}],'เทียบช่วงวันที่เท่ากันของสองเดือน จากรายการที่บันทึกไว้ ไม่รวมรายการยกเลิก')});}
 if(bsum.limit)insights.push({text:bsum.spent>bsum.limit?'ใช้เกินงบรวม '+money(bsum.spent-bsum.limit):'งบรวมยังเหลือ '+money(bsum.remain),icon:'🎯',open:()=>showPage('budget')});
 if(inc>0)insights.push({text:'รายรับหักรายจ่ายเดือนนี้ '+money(inc-exp),icon:'💙',open:()=>openInsightDetails('รายรับและรายจ่ายเดือนนี้',[{label:'รายรับ',rows:monthly.filter(x=>x.type==='income')},{label:'รายจ่าย',rows:monthly.filter(x=>x.type==='expense')}],'ผลต่าง '+money(inc-exp)+' จากรายการที่บันทึกในเดือนนี้ ไม่ใช่ยอดเงินคงเหลือทุกบัญชี')});
 const insightRoot=$('insightList');insightRoot.replaceChildren();
 if(!insights.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='เริ่มบันทึกรายการ แล้วนิลินจะสรุปให้ตรงนี้ ✨';insightRoot.append(empty);}
 insights.slice(0,4).forEach(item=>{const b=document.createElement('button');b.type='button';b.className='insight-item insight-link';const icon=document.createElement('span');icon.textContent=item.icon;icon.setAttribute('aria-hidden','true');const text=document.createElement('div');text.textContent=item.text;const hint=document.createElement('small');hint.textContent='ดูรายละเอียด ›';text.append(document.createElement('br'),hint);b.append(icon,text);b.onclick=item.open;insightRoot.append(b);});

 const upcoming=[
  ...bills.filter(b=>b.is_active).flatMap(b=>{
   const status=statusByBill.get(b.id);
   const due=status?billDue({...b,frequency:'monthly'},monthKey+'-01'):billDue(b);
   if(!due)return [];
   const currentCycle=due.getFullYear()===y&&due.getMonth()===m;
   if(currentCycle&&status&&(status.state==='paid'||getBillWriteState(b.id,monthKey)))return [];
   const amount=currentCycle&&status?status.remainingCents/100:Number(b.amount||0);
   return [{kind:'บิล',name:b.name,amount,due}];
  }),
  ...debts.filter(x=>x.is_active&&Number(x.outstanding_amount||0)>0).map(x=>({kind:'บัตร/สินเชื่อ',name:x.name,amount:Number(x.installment_amount||0)||null,due:nextDueDate(x.due_day)}))
 ].filter(x=>x.due).sort((a,b)=>a.due-b.due).slice(0,5)
 const next=upcoming[0];
 $('nextBillName').textContent=next?next.name:'ยังไม่มีวันครบกำหนด';
 $('nextBillAmount').textContent=next?(next.amount===null?'ยังไม่ระบุยอด':money(next.amount)):'—';
 if(next){const days=Math.round((next.due-new Date(y,m,now.getDate()))/86400000);$('nextBillDate').textContent=(days<0?'เลยกำหนด '+Math.abs(days)+' วัน':days===0?'ครบกำหนดวันนี้':'อีก '+days+' วัน')+' · '+next.due.toLocaleDateString('th-TH',{day:'numeric',month:'short'});$('nextBillDate').classList.toggle('is-over',days<=0);}
 else{$('nextBillDate').textContent='แตะเพื่อจัดการบิลและวันครบกำหนด';$('nextBillDate').classList.remove('is-over');}
 $('nextBillCard').onclick=()=>showPage(next?.kind==='บัตร/สินเชื่อ'?'debts':'bills');
 $('upcomingList').innerHTML=upcoming.length?upcoming.map(x=>{const days=Math.ceil((x.due-new Date(y,m,now.getDate()))/86400000);return '<div class="upcoming-item'+(x.amount===null?' has-no-amount':'')+'"><div class="upcoming-main"><b class="upcoming-name">'+esc(x.name)+'</b><div class="muted">'+x.kind+' · '+(days===0?'วันนี้':days<0?'เลยกำหนด '+Math.abs(days)+' วัน':'อีก '+days+' วัน')+'</div></div><div class="upcoming-total"><b class="upcoming-amount'+(x.amount===null?' is-unset':' money')+'">'+(x.amount===null?'ยังไม่ระบุยอดรอบนี้':money(x.amount))+'</b><div class="muted">'+x.due.toLocaleDateString('th-TH',{day:'numeric',month:'short'})+'</div></div></div>'}).join(''):'<div class="empty">ไม่มีรายการใกล้ครบกำหนด 🎉</div>'

 renderTxList($('recentList'),transactions.slice(0,5),true)
 const max=Math.max(1,...Object.values(sums));$('categoryChart').innerHTML=Object.keys(sums).length?sorted.slice(0,8).map(([n,v])=>'<div class="bar-row"><span>'+esc(n)+'</span><div class="barbg"><div class="barfill" style="width:'+Math.round(v/max*100)+'%"></div></div><b>'+money(v/100)+'</b></div>').join(''):'<div class="empty">ยังไม่มีรายจ่ายเดือนนี้</div>'
}




 return renderDashboard;
}

