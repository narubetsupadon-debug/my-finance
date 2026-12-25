// Finance review is read-only. All currency arithmetic uses integer satang.
export const cents=v=>v==null||v===''||!Number.isFinite(Number(v))||Number(v)<0||!Number.isSafeInteger(Math.round(Number(v)*100))?null:Math.round(Number(v)*100);
const norm=v=>String(v||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const monthly=b=>!b.frequency||b.frequency==='monthly';
export const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const monthShift=(m,n)=>{const [y,k]=m.split('-').map(Number);return new Date(Date.UTC(y,k-1+n,1)).toISOString().slice(0,7)};
const monthEnd=m=>shift(monthShift(m,1)+'-01',-1);
const dueDay=(m,d)=>Number.isInteger(Number(d))&&+d>=1&&+d<=31?m+'-'+String(Math.min(+d,+monthEnd(m).slice(8))).padStart(2,'0'):null;
const sum=rows=>rows.reduce((s,t)=>s+(cents(t.amount)??0),0);
const paid=(t,today)=>t.status==='paid'&&validDay(t.transaction_date)&&t.transaction_date<=today&&cents(t.amount)!==null;
const active=t=>t.is_active!==false;
const accountMap=accounts=>new Map(accounts.map(a=>[a.id,a]));
const accountType=a=>a?.account_type||a?.type;
const cashTypes=new Set(['bank','cash','e_wallet']);
export function isRepayment(t){
 return t.type==='expense'&&(String(t.source||'').startsWith('debt_payment:')||['หนี้/ผ่อน','ชำระบัตร/สินเชื่อ'].includes(t.categories?.name)||['ชำระบัตรเครดิต','ชำระสินเชื่อ','ผ่อนสินค้า'].includes(t.subcategory));
}
export function paymentChannel(t,accounts){
 const a=accounts instanceof Map?accounts.get(t.account_id):accounts.find(a=>a.id===t.account_id);
 if(t.payment_method==='credit_card'||accountType(a)==='credit_card')return 'card';
 if(cashTypes.has(accountType(a)))return 'cash';
 if(!a&&['cash','bank_transfer','transfer','promptpay','debit_card','e_wallet'].includes(t.payment_method))return 'cash';
 return 'unknown';
}
function uniqueRows(rows){const seen=new Set();return rows.filter(t=>!t.id||(!seen.has(t.id)&&seen.add(t.id)))}
export function transactionReview({transactions=[],accounts=[],today,from=today.slice(0,7)+'-01',to=today}){
 const map=accountMap(accounts),rows=uniqueRows(transactions.filter(t=>paid(t,today)&&t.transaction_date>=from&&t.transaction_date<=to&&['income','expense'].includes(t.type)));
 const r={rows,recordedIn:0,recordedOut:0,purchase:0,repayment:0,cashIn:0,cashOut:0,cardOut:0,unknownOut:0,unknownIn:0,cashNet:0,groups:{cashOut:[],cardOut:[],unknownOut:[],repayment:[],purchase:[]}};
 for(const t of rows){const n=cents(t.amount),ch=paymentChannel(t,map);
  if(t.type==='income'){r.recordedIn+=n;r[ch==='cash'?'cashIn':'unknownIn']+=n;continue}
  r.recordedOut+=n;const kind=isRepayment(t)?'repayment':'purchase',out=ch==='cash'?'cashOut':ch==='card'?'cardOut':'unknownOut';
  r[kind]+=n;r[out]+=n;r.groups[kind].push(t);r.groups[out].push(t);
 }
 r.cashNet=r.cashIn-r.cashOut;return r;
}
export function spendingComparison({transactions=[],today}){
 const months=[-2,-1,0].map(i=>monthShift(today.slice(0,7),i)),day=Math.min(+today.slice(8),...months.map(m=>+monthEnd(m).slice(8)));
 const periods=months.map(month=>{
  const rows=uniqueRows(transactions.filter(t=>paid(t,today)&&t.type==='expense'&&t.transaction_date.slice(0,7)===month&&+t.transaction_date.slice(8)<=day)),purchases=rows.filter(t=>!isRepayment(t)),groups=new Map();
  for(const t of purchases){const name=t.categories?.name||'ไม่ระบุหมวด';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(t)}
  return {month,hasData:rows.length>0,total:sum(purchases),groups};
 });
 const [,prev,now]=periods,drivers=prev.hasData&&now.hasData?[...new Set([...prev.groups.keys(),...now.groups.keys()])].map(name=>{const before=prev.groups.get(name)||[],after=now.groups.get(name)||[];return {name,before:sum(before),after:sum(after),delta:sum(after)-sum(before),rows:after}}).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)): [];
 return {day,periods,drivers,delta:prev.hasData&&now.hasData?now.total-prev.total:null};
}
export function inspectReview({transactions=[],accounts=[],bills=[],debts=[],rentRecords=[],today,month=today.slice(0,7)}){
 const map=accountMap(accounts),rows=transactions.filter(t=>t.status!=='cancelled'&&(String(t.transaction_date||'').startsWith(month)||month===today.slice(0,7)&&!validDay(t.transaction_date))),result=[],groups=new Map(),billMap=new Map(bills.map(b=>[b.id,b])),debtMap=new Map(debts.map(d=>[d.id,d]));
 const add=(label,items)=>result.push({label,rows:items});
 for(const t of rows){
  if(!validDay(t.transaction_date)||cents(t.amount)===null||!['income','expense'].includes(t.type)){add('ข้อมูลวันที่/ยอด/ประเภทผิดปกติ',[t]);continue}
  const key=JSON.stringify([t.type,t.transaction_date,cents(t.amount),norm(t.description)]);
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t);
  const s=String(t.source||'');
  if(s.startsWith('bill_payment:')&&!billMap.has(s.slice(13)))add('ไม่พบต้นทางบิลในข้อมูลปัจจุบัน',[t]);
  if(s.startsWith('debt_payment:')&&!debtMap.has(s.slice(13)))add('ไม่พบต้นทางหนี้ในข้อมูลปัจจุบัน',[t]);
  if(t.account_id&&!map.has(t.account_id))add('ไม่พบบัญชีที่เชื่อม',[t]);
  if(t.payment_method==='credit_card'&&cashTypes.has(accountType(map.get(t.account_id))))add('ช่องทางบัตรขัดกับบัญชีเงินสด',[t]);
 }
 for(const list of groups.values())if(list.length>1)add('อาจบันทึกซ้ำ (วัน ยอด ชื่อเดียวกัน)',list);
 for(const b of bills){
  const linked=rows.filter(t=>t.type==='expense'&&t.source==='bill_payment:'+b.id&&paid(t,today));
  if(sum(linked)>(cents(b.amount)??Infinity)&&linked.length)add('ยอดบิลสูงกว่ายอดที่ตั้งปัจจุบัน: '+b.name,linked);
  const manual=rows.filter(t=>t.type==='expense'&&paid(t,today)&&!String(t.source||'').startsWith('bill_payment:')&&norm(t.description)===norm(b.name)&&cents(t.amount)===cents(b.amount));
  if(manual.length&&active(b))add('อาจเป็นบิลที่ยังไม่ได้เชื่อม: '+b.name,[...linked,...manual]);
 }
 const byID=new Map(transactions.map(t=>[t.id,t]));
 for(const r of rentRecords.filter(r=>String(r.bill_month||'').startsWith(month)||String(r.payment_date||'').startsWith(month))){
  const t=byID.get(r.transaction_id);
  if(r.status==='paid'&&(!t||t.status!=='paid'||cents(t.amount)!==cents(r.full_amount)||t.transaction_date!==r.payment_date))add('ค่าห้องไม่ตรงกับรายการจ่ายที่เชื่อมไว้',t?[t]:[]);
 }
 const unclassified=rows.filter(t=>paid(t,today)&&paymentChannel(t,map)==='unknown');if(unclassified.length)add('ยังไม่ทราบช่องทางเงินจริง',unclassified);
 return result;
}
export function forecastCash({today,transactions=[],accounts=[],bills=[],debts=[],rentRecords=[],balance,daily,extra=[],recurringBillMonthStatus,debtPaymentProgress,getBillWriteState=()=>null}){
 const end=shift(today,29),months=[today.slice(0,7)];while(months.at(-1)<end.slice(0,7))months.push(monthShift(months.at(-1),1));
 const map=accountMap(accounts),events=[],warnings=new Set(),planned=uniqueRows(transactions.filter(t=>t.status!=='cancelled'&&validDay(t.transaction_date)&&cents(t.amount)!==null&&['income','expense'].includes(t.type)&&((t.status==='pending'&&t.transaction_date<=end)||(t.status==='paid'&&t.transaction_date>today&&t.transaction_date<=end))));
 const schedule=(date,name,n,kind,uncertain=false)=>{
  if(!n||!validDay(date)||date>end)return;
  date=date<today?today:date;const low=uncertain?Math.min(0,n):n,high=uncertain?Math.max(0,n):n;
  events.push({date,name,low,high,kind});
 };
 for(const t of planned){
  const ch=paymentChannel(t,map);
  if(ch==='card'&&t.type==='expense'){warnings.add('รายการซื้อผ่านบัตรในอนาคตไม่หักเงินสด และอาจเพิ่มยอดหนี้');continue}
  schedule(t.transaction_date,t.description||'รายการที่บันทึกไว้',(t.type==='expense'?-1:1)*cents(t.amount),'recorded',ch!=='cash'||t.status==='pending');
 }
 const plannedFor=(source,m)=>sum(planned.filter(t=>t.type==='expense'&&t.source===source&&t.transaction_date.slice(0,7)===m));
 for(const b of bills.filter(active)){
  if(b.debt_id||paymentChannel(b,map)==='card'){if(cents(b.amount)>0)warnings.add('บิลผ่านบัตรไม่หักเงินสดโดยตรง ตรวจสอบยอดชำระบัตรด้วย');continue}
  for(const m of months){
   if(!monthly(b)&&!String(b.next_due_date||'').startsWith(m))continue;
   const due=monthly(b)?dueDay(m,b.due_day):b.next_due_date;
   if(!due||due>end){if(!due&&m===months[0])warnings.add('บิลไม่ระบุวันครบกำหนด: '+b.name);continue}
   const available=transactions.filter(t=>t.transaction_date<=today),status=recurringBillMonthStatus(b,available,m===months[0]?today:monthEnd(m));
   const remaining=Math.max(0,status.remainingCents-plannedFor('bill_payment:'+b.id,m));
   const state=getBillWriteState(b.id,m)?.state,possibleManual=available.some(t=>paid(t,today)&&t.type==='expense'&&t.transaction_date.startsWith(m)&&!String(t.source||'').startsWith('bill_payment:')&&norm(t.description)===norm(b.name)&&cents(t.amount)===cents(b.amount));
   if(possibleManual&&remaining)warnings.add('บิลอาจชำระด้วยรายการที่ไม่เชื่อม: '+b.name);
   schedule(due,b.name,-remaining,'bill',possibleManual||state==='saved'||state==='uncertain'||paymentChannel(b,map)!=='cash');
  }
  if(!monthly(b)&&validDay(b.next_due_date)&&b.next_due_date<today&&!b.next_due_date.startsWith(months[0]))warnings.add('บิลไม่ใช่รายเดือนค้างกำหนดเดิม: '+b.name);
 }
 for(const d of debts.filter(active)){
  const outstanding=cents(d.outstanding_amount);if(outstanding===null){warnings.add('หนี้ไม่ทราบยอดคงเหลือ: '+d.name);continue}if(!outstanding)continue;
  const installment=cents(d.installment_amount);if(!installment){warnings.add('หนี้ไม่ระบุยอดชำระต่อเดือน: '+d.name);continue}
  let left=outstanding;
  for(const m of months){
   const due=dueDay(m,d.due_day);if(!due||due>end){if(!due&&m===months[0])warnings.add('หนี้ไม่ระบุวันครบกำหนด: '+d.name);continue}
   const already=plannedFor('debt_payment:'+d.id,m),progress=debtPaymentProgress(d,debts,transactions,m+'-01',today);
   const remaining=Math.min(Math.max(0,left-already),Math.max(0,progress.remainingCents-already));
   schedule(due,'ชำระ '+d.name,-remaining,'debt');left=Math.max(0,left-already-remaining);
  }
 }
 for(const r of rentRecords.filter(r=>r.status==='pending'&&!r.transaction_id)){
  if(!months.some(m=>String(r.bill_month).startsWith(m))&&!(validDay(r.payment_date)&&r.payment_date<=end))continue;
  if(bills.some(b=>active(b)&&/ห้อง|ค่าเช่า/.test([b.name,b.categories?.name].join(' ')))){warnings.add('มีค่าห้องรอจ่ายและบิลค่าเช่า ตรวจสอบว่าเป็นรายการเดียวกัน');continue}
  if(!validDay(r.payment_date)){warnings.add('ค่าห้องรอจ่ายยังไม่มีวันจ่าย กรุณากรอกเพิ่มหากอยู่ใน 30 วัน');continue}
  if(planned.some(t=>t.type==='expense'&&t.transaction_date===r.payment_date&&cents(t.amount)===cents(r.full_amount))){warnings.add('ค่าห้องอาจซ้ำกับรายการวางแผน ตรวจสอบก่อนนับเพิ่ม');continue}
  schedule(r.payment_date,'ค่าห้อง',-(cents(r.full_amount)||0),'rent',paymentChannel(r,map)!=='cash');
 }
 for(const e of extra){if(!validDay(e.date)||e.date<today||e.date>end||!Number.isSafeInteger(e.amount)||!e.amount)continue;
  if(planned.some(t=>t.transaction_date===e.date&&(t.type==='expense'?-1:1)*cents(t.amount)===e.amount)||events.some(t=>t.date===e.date&&(t.low===e.amount||t.high===e.amount))){warnings.add('ยอดเพิ่มที่วันและจำนวนตรงกับรายการวางแผนไม่ถูกนับซ้ำ กรุณาตรวจสอบ');continue}
  schedule(e.date,e.name,e.amount,'manual');
 }
 let low=balance,high=balance;const days=[];
 for(let i=0;i<30;i++){const date=shift(today,i),items=events.filter(e=>e.date===date);low-=daily;high-=daily;for(const e of items){low+=e.low;high+=e.high}days.push({date,low,high,items});}
 return {end,days,events:events.sort((a,b)=>a.date.localeCompare(b.date)),warnings:[...warnings],firstRisk:days.find(d=>d.low<0)?.date,firstDeficit:days.find(d=>d.high<0)?.date,low,high,minimum:Math.min(balance,...days.map(d=>d.low))};
}
function signature(values){
 // Store a compact change detector, never transaction descriptions or balances.
 let h=2166136261;for(const c of JSON.stringify(values)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(16);
}
export function monthlyReview(opts,month){
 const {transactions=[],accounts=[],bills=[],debts=[],rentRecords=[],today,recurringBillMonthStatus}=opts,from=month+'-01',to=monthEnd(month),asOf=to<today?to:today;
 const actual=transactionReview({...opts,from,to}),rows=transactions.filter(t=>String(t.transaction_date||'').startsWith(month)&&t.status!=='cancelled'),accountRows=accounts.filter(a=>cashTypes.has(accountType(a))&&(active(a)||actual.rows.some(t=>t.account_id===a.id))).map(a=>{
  const ts=actual.rows.filter(t=>t.account_id===a.id&&paymentChannel(t,accounts)==='cash');
  return {id:a.id,name:a.name,in:sum(ts.filter(t=>t.type==='income')),out:sum(ts.filter(t=>t.type==='expense'))};
 });
 const unassigned=actual.rows.filter(t=>paymentChannel(t,accounts)==='unknown'||paymentChannel(t,accounts)==='cash'&&!accountRows.some(a=>a.id===t.account_id)).length;
 const billRows=bills.filter(b=>active(b)&&(!b.created_at||String(b.created_at).slice(0,10)<=to)&&(monthly(b)||String(b.next_due_date||'').startsWith(month))).map(b=>({name:b.name,...recurringBillMonthStatus(b,transactions,asOf)}));
 const issues=inspectReview({...opts,month});
 const sort=x=>x.map(v=>JSON.stringify(v)).sort();
 const fingerprint=signature([sort(rows.map(t=>[t.id,t.transaction_date,t.type,t.status,t.amount,t.description,t.source,t.account_id,t.category_id,t.categories?.name,t.subcategory,t.payment_method])),sort(accountRows.map(a=>[a.id,a.name,a.in,a.out])),sort(billRows.map(b=>[b.name,b.dueCents,b.paidCents])),sort(debts.filter(active).map(d=>[d.id,d.name,d.outstanding_amount,d.installment_amount])),sort(rentRecords.filter(r=>String(r.bill_month).startsWith(month)||String(r.payment_date).startsWith(month)).map(r=>[r.id,r.status,r.full_amount,r.transaction_id,r.payment_date]))]);
 return {month,actual,accounts:accountRows,bills:billRows,debts:debts.filter(active),issues,pending:rows.filter(t=>t.status==='pending').length,unassigned,fingerprint,completeMonth:to<today};
}
export const reconcileAccount=(opening,closing,ledger)=>Number.isSafeInteger(opening)&&Number.isSafeInteger(closing)?closing-(opening+ledger.in-ledger.out):null;

let owner=null,draft=new Map(),openKeys=new Set();
export function resetFinanceReview(){owner=null;draft.clear();openKeys.clear();document.getElementById('financeReview')?.replaceChildren()}
const moneyInput=v=>String(v??'').trim()!==''&&Number.isSafeInteger(Math.round(Number(v)*100))?Math.round(Number(v)*100):null;
export function renderFinanceReview(opts){
 const root=document.getElementById('financeReview');if(!root||!opts.user)return;
 const {user,today,money,esc,fmtDate}=opts;
 if(owner!==user.id){owner=user.id;draft.clear();openKeys.clear()}else{
  for(const el of root.querySelectorAll('[data-review]'))draft.set(el.dataset.review,el.type==='checkbox'?el.checked:el.value);
  openKeys=new Set([...root.querySelectorAll('details[data-topic][open]')].map(x=>x.dataset.topic));
 }
 const cash=n=>money(n/100),range=(a,b)=>a===b?cash(a):cash(a)+' ถึง '+cash(b),line=(a,b)=>'<div class="fr-line"><span>'+a+'</span><strong>'+b+'</strong></div>',box=(key,title,body)=>'<details data-topic="'+key+'" '+(openKeys.has(key)?'open':'')+'><summary>'+title+'</summary>'+body+'</details>';
 const field=(key,title,type='number',attrs='')=>'<label>'+esc(title)+'<input data-review="'+esc(key)+'" type="'+type+'" '+(type==='number'?'step=".01" ':'')+'value="'+esc(draft.get(key)??'')+'" '+attrs+'></label>';
 const check=(key,title)=>'<label class="fr-check"><input type="checkbox" data-review="'+esc(key)+'" '+(draft.get(key)?'checked':'')+'> '+esc(title)+'</label>';
 const txLines=rows=>rows.slice(0,12).map(t=>line(esc((validDay(t.transaction_date)?fmtDate(t.transaction_date):'วันที่ไม่ถูกต้อง')+' · '+(t.description||'ไม่ระบุชื่อ')),cents(t.amount)===null?'ยอดไม่ถูกต้อง':cash(cents(t.amount)))).join('')+(rows.length>12?'<p>และอีก '+(rows.length-12)+' รายการ</p>':'');
 const r=transactionReview(opts),comparison=spendingComparison(opts),issues=inspectReview(opts);
 const groups=[['purchase','รายจ่ายไม่รวมชำระหนี้'],['repayment','ชำระหนี้/ผ่อน'],['cashOut','เงินสดออกจริงที่ระบุช่องทาง'],['cardOut','ซื้อ/จ่ายผ่านบัตร (ยังไม่หักเงินสด)'],['unknownOut','รายจ่ายไม่ทราบช่องทาง']].map(([k,label])=>'<details class="fr-inner"><summary>'+line(label,cash(r[k]))+'</summary>'+txLines(r.groups[k])+'</details>').join('');
 const compare=comparison.periods.map(p=>line(esc(p.month),p.hasData?cash(p.total):'ไม่มีข้อมูล')).join('')+(comparison.delta!==null?line('ต่างจากเดือนก่อน',cash(comparison.delta)):'')+comparison.drivers.filter(d=>d.delta!==0).slice(0,8).map(d=>'<details class="fr-inner"><summary>'+line(esc(d.name),cash(d.delta))+'</summary>'+line('เดือนก่อน',cash(d.before))+line('เดือนนี้',cash(d.after))+txLines(d.rows)+'</details>').join('');
 const forecast='<p>ยอดเงินเริ่มต้นให้กรอกตามเงินจริง ณ ตอนนี้ ไม่ดึงวงเงินบัตรมาเป็นเงินสด ค่าใช้จ่ายต่อวันคือยอดเพิ่มที่ยังไม่ได้บันทึกและไม่รวมบิล/หนี้</p><div class="fr-private" id="frForecast">'+field('balance','เงินสดที่ใช้ได้ ณ ตอนนี้ (บาท)')+field('daily','งบรายวันเพิ่มเติม (บาท)','number','min="0"')+'<div class="fr-cols">'+field('incomeDate','วันที่มีรายรับเพิ่ม','date','min="'+today+'" max="'+shift(today,29)+'"')+field('income','รายรับเพิ่มที่ยังไม่บันทึก','number','min="0"')+field('expenseDate','วันที่มีรายจ่ายเพิ่ม','date','min="'+today+'" max="'+shift(today,29)+'"')+field('expense','รายจ่ายเพิ่มที่ยังไม่บันทึก','number','min="0"')+'</div><div id="frForecastResult" aria-live="polite"></div></div><p>เงินสดจริงขึ้นกับข้อมูลที่บันทึกและยอดแจ้งชำระ ส่วนที่ยังไม่ยืนยันจะแสดงเป็นช่วง ไม่ใช่ยอดรับประกัน</p>';
 const previous=monthShift(today.slice(0,7),-1);
 if(!draft.has('closingMonth'))draft.set('closingMonth',previous);
 root.innerHTML='<h2>ศูนย์ตรวจสอบการเงิน</h2><p>แยกเงินสดจริง วางแผน และกระทบยอด โดยไม่เปลี่ยนรายการเดิม</p>'+box('split','1. เงินสด vs รายจ่าย · เดือนนี้',line('รายจ่ายตามรายการที่จ่ายแล้ว',cash(r.recordedOut))+groups+line('เงินสดเข้า (ระบุช่องทาง)',cash(r.cashIn))+line('รายรับไม่ทราบช่องทาง/ไม่ใช่เงินสด',cash(r.unknownIn))+line('เงินสดสุทธิที่ทราบช่องทาง',cash(r.cashNet))+'<p>ยอดซื้อและชำระหนี้รวมเป็นรายจ่ายที่บันทึก แต่เงินสด/บัตร/ไม่ทราบช่องทางเป็นอีกมุมมอง จึงไม่ควรนำสองกลุ่มมาบวกกัน</p>')+
 box('forecast','2. แผนเงินสด 30 วัน',forecast)+box('closing','3. ปิดเดือนและกระทบยอด','<p>ใช้ยอดต้นเดือนและปลายเดือนตาม statement จริง ไม่ใช้ยอดเปิดบัญชีเดิมแทน ประวัติปิดเดือนเก็บเฉพาะเครื่องนี้และไม่ล็อกธุรกรรม</p><div class="fr-private">'+field('closingMonth','เลือกเดือน','month','max="'+today.slice(0,7)+'"')+'<div id="frClosing"></div></div>')+
 box('comparison','4. เทียบพฤติกรรม 3 เดือน','<p>วันที่ 1–'+comparison.day+' เท่ากันทุกเดือน · เฉพาะรายจ่ายที่จ่ายแล้ว ไม่รวมชำระหนี้/ผ่อน</p>'+compare)+box('anomaly','5. ตรวจรายการเดือนนี้ · '+issues.length+' กลุ่ม',issues.length?issues.slice(0,25).map(i=>'<details class="fr-inner"><summary>'+esc(i.label)+' ('+i.rows.length+')</summary>'+txLines(i.rows)+'</details>').join('')+(issues.length>25?'<p>และอีก '+(issues.length-25)+' กลุ่ม</p>':'')+'<p>เป็นรายการให้ตรวจสอบ ไม่ได้ยืนยันว่าผิดหรือถูกลบอัตโนมัติ</p>':'<p>ไม่พบข้อสังเกตตามเงื่อนไขที่ตรวจ ยังควรตรวจรายการเดินบัญชีจริง</p>');
 const value=k=>root.querySelector('[data-review="'+k+'"]')?.value??'';
 const getMoney=k=>moneyInput(value(k));
 function drawForecast(){
  const out=root.querySelector('#frForecastResult'),balance=getMoney('balance'),daily=getMoney('daily');
  if(balance===null||daily===null||daily<0){out.textContent='กรอกเงินสดเริ่มต้นและงบรายวันเพื่อคำนวณ';return}
  const extra=[];
  for(const [key,name,sign] of [['income','รายรับเพิ่ม',1],['expense','รายจ่ายเพิ่ม',-1]]){
   const amount=getMoney(key),date=value(key+'Date');
   if(value(key)!==''||date){if(amount===null||amount<0||!validDay(date)||date<today||date>shift(today,29)){out.textContent='กรอกวันที่และยอดเพิ่มเติมให้ครบ ภายใน 30 วัน';return}extra.push({date,name,amount:sign*amount})}
  }
  const f=forecastCash({...opts,balance,daily,extra});
  out.innerHTML=line('เงินคงเหลือ ณ '+fmtDate(f.end),range(f.low,f.high))+line('ยอดต่ำสุดตามกรณีเผื่อความเสี่ยง',cash(f.minimum))+line('เริ่มมีความเสี่ยงเงินไม่พอ',f.firstRisk?fmtDate(f.firstRisk):'ไม่พบในช่วงประมาณการ')+line('เงินขาดทั้งสองกรณี',f.firstDeficit?fmtDate(f.firstDeficit):'ไม่พบ')+'<details class="fr-inner"><summary>ดูวันที่และรายการครบกำหนด</summary>'+f.days.map(d=>'<div class="fr-day">'+line(fmtDate(d.date),range(d.low,d.high))+d.items.map(e=>line(esc(e.name),range(e.low,e.high))).join('')+'</div>').join('')+'</details>'+(f.warnings.length?'<ul>'+f.warnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul>':'');
 }
 const storageKey=m=>'my-finance-close-v1:'+user.id+':'+m;
 function readClose(m){try{const x=JSON.parse(localStorage.getItem(storageKey(m))||'null');return x&&typeof x.fingerprint==='string'&&validDay(x.at)?x:null}catch{return null}}
 function capture(){for(const el of root.querySelectorAll('[data-review]'))draft.set(el.dataset.review,el.type==='checkbox'?el.checked:el.value)}
 function drawClosing(){
  const el=root.querySelector('#frClosing'),m=value('closingMonth');
  if(!/^\d{4}-\d{2}$/.test(m)||m>today.slice(0,7)){el.textContent='เลือกเดือนที่ถูกต้อง';return}
  const close=monthlyReview(opts,m),saved=readClose(m),prefix='close:'+m+':'+signature([close.accounts.map(a=>a.id),close.debts.map(d=>d.id)])+':';
  const accountFields=close.accounts.map((a,i)=>'<div class="fr-ledger"><strong>'+esc(a.name)+'</strong>'+line('เงินเข้า / ออก (รายการที่เชื่อมบัญชี)',cash(a.in)+' / '+cash(a.out))+'<div class="fr-cols">'+field(prefix+'a'+i+'open','ยอดต้นเดือนตาม statement')+field(prefix+'a'+i+'end','ยอดปลายเดือนตาม statement')+'</div><div data-fr-diff="a'+i+'"></div></div>').join('');
  const debtFields=close.debts.map((d,i)=>'<div class="fr-ledger"><strong>'+esc(d.name)+'</strong>'+line('ยอดคงเหลือที่ตั้งไว้ปัจจุบัน (ไม่ใช่ยอดย้อนหลัง)',cents(d.outstanding_amount)===null?'ไม่ระบุ':cash(cents(d.outstanding_amount)))+'<div class="fr-cols">'+field(prefix+'d'+i+'book','ยอดหนี้ในบันทึก ณ สิ้นเดือน','number','min="0"')+field(prefix+'d'+i+'statement','ยอดหนี้ตามใบแจ้งยอด','number','min="0"')+'</div><div data-fr-diff="d'+i+'"></div></div>').join('');
  el.innerHTML='<p role="status" id="frCloseStatus">'+(saved?(saved.fingerprint===close.fingerprint?'ปิดเดือนแล้ว ณ '+esc(saved.at.slice(0,10)):'ข้อมูลเปลี่ยนหลังปิดเดือน · กรุณาตรวจใหม่'):'ยังไม่ได้ปิดเดือน')+'</p>'+line('รายการรับ / จ่ายที่บันทึก',cash(close.actual.recordedIn)+' / '+cash(close.actual.recordedOut))+line('รายการที่ยังระบุบัญชีเงินจริงไม่ได้',close.unassigned+' รายการ')+line('รายการ pending',close.pending+' รายการ')+'<h3>กระทบยอดบัญชีเงินสด</h3>'+(accountFields||'<p>ไม่มีบัญชีเงินสดให้กระทบยอด</p>')+'<h3>กระทบยอดหนี้</h3>'+(debtFields||'<p>ไม่มีหนี้ที่เปิดใช้งาน</p>')+'<h3>บิลตามการตั้งค่าปัจจุบัน</h3>'+close.bills.map(b=>line(esc(b.name),b.remainingCents?'เหลือ '+cash(b.remainingCents):'ครบตามยอดที่ตั้ง')).join('')+line('ข้อสังเกตที่ต้องตรวจ',close.issues.length+' กลุ่ม')+close.issues.slice(0,15).map(i=>'<details class="fr-inner"><summary>'+esc(i.label)+'</summary>'+txLines(i.rows)+'</details>').join('')+check(prefix+'review','ตรวจสอบรายการไม่ระบุบัญชี รายการ pending บิล หนี้ และข้อสังเกตแล้ว รวมรายการที่ยังต้องจ่ายเดือนถัดไป')+'<p id="frCloseEligibility"></p><button type="button" class="btn" id="frCloseSave">ยืนยันปิดเดือนบนเครื่องนี้</button>';
  const readiness=()=>{
   let ready=close.accounts.length>0||close.debts.length>0;
   close.accounts.forEach((a,i)=>{const diff=reconcileAccount(getMoney(prefix+'a'+i+'open'),getMoney(prefix+'a'+i+'end'),a);el.querySelector('[data-fr-diff="a'+i+'"]').textContent=diff===null?'กรอกยอดให้ครบ':diff===0?'ยอดตรงกัน ✓':'ส่วนต่าง '+cash(diff);ready&&=diff===0});
   close.debts.forEach((d,i)=>{const a=getMoney(prefix+'d'+i+'book'),b=getMoney(prefix+'d'+i+'statement'),diff=a===null||b===null||a<0||b<0?null:b-a;el.querySelector('[data-fr-diff="d'+i+'"]').textContent=diff===null?'กรอกยอดให้ครบ':diff===0?'ยอดตรงกัน ✓':'ส่วนต่าง '+cash(diff);ready&&=diff===0});
   const confirmed=root.querySelector('[data-review="'+prefix+'review"]')?.checked;
   const allowed=ready&&confirmed&&close.completeMonth&&(opts.canClose?.()===true);
   el.querySelector('#frCloseSave').disabled=!allowed;
   el.querySelector('#frCloseEligibility').textContent=!close.completeMonth?'ปิดได้เมื่อสิ้นเดือนผ่านแล้ว':!opts.canClose?.()?'รอซิงก์ข้อมูลสำเร็จก่อน':!ready?'ต้องกระทบยอดบัญชีและหนี้ให้ตรงก่อน':!confirmed?'ยืนยันการตรวจรายการก่อนปิด':'พร้อมบันทึกการปิดเดือน';
   return allowed;
  };
  el.oninput=()=>{capture();readiness()};
  el.querySelector('#frCloseSave').onclick=()=>{
   if(owner!==user.id||!readiness())return;
   try{const at=today;localStorage.setItem(storageKey(m),JSON.stringify({fingerprint:close.fingerprint,at}));el.querySelector('#frCloseStatus').textContent='ปิดเดือนแล้ว ณ '+at;}
   catch{el.querySelector('#frCloseStatus').textContent='บันทึกไม่สำเร็จ เครื่องนี้ไม่อนุญาตให้จัดเก็บข้อมูล'}
  };
  readiness();
 }
 root.oninput=e=>{capture();if(e.target.dataset.review==='closingMonth')drawClosing();else if(e.target.closest('#frForecast'))drawForecast()};
 drawForecast();drawClosing();
}
