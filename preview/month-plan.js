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
 const end=monthEnd(today.slice(0,7)),months=[today.slice(0,7)];while(months.at(-1)<end.slice(0,7))months.push(monthShift(months.at(-1),1));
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
  if(!validDay(r.payment_date)){warnings.add('ค่าห้องรอจ่ายยังไม่มีวันจ่าย กรุณากรอกเพิ่มหากอยู่ในเดือนนี้');continue}
  if(planned.some(t=>t.type==='expense'&&t.transaction_date===r.payment_date&&cents(t.amount)===cents(r.full_amount))){warnings.add('ค่าห้องอาจซ้ำกับรายการวางแผน ตรวจสอบก่อนนับเพิ่ม');continue}
  schedule(r.payment_date,'ค่าห้อง',-(cents(r.full_amount)||0),'rent',paymentChannel(r,map)!=='cash');
 }
 for(const e of extra){if(!validDay(e.date)||e.date<today||e.date>end||!Number.isSafeInteger(e.amount)||!e.amount)continue;
  if(planned.some(t=>t.transaction_date===e.date&&(t.type==='expense'?-1:1)*cents(t.amount)===e.amount)||events.some(t=>t.date===e.date&&(t.low===e.amount||t.high===e.amount))){warnings.add('ยอดเพิ่มที่วันและจำนวนตรงกับรายการวางแผนไม่ถูกนับซ้ำ กรุณาตรวจสอบ');continue}
  schedule(e.date,e.name,e.amount,'manual');
 }
 let low=balance,high=balance;const days=[];
 for(let i=0;i<=+end.slice(8)-Number(today.slice(8));i++){const date=shift(today,i),items=events.filter(e=>e.date===date);low-=daily;high-=daily;for(const e of items){low+=e.low;high+=e.high}days.push({date,low,high,items});}
 return {end,days,events:events.sort((a,b)=>a.date.localeCompare(b.date)),warnings:[...warnings],firstRisk:days.find(d=>d.low<0)?.date,firstDeficit:days.find(d=>d.high<0)?.date,low,high,minimum:Math.min(balance,...days.map(d=>d.low))};
}

export function renderPlan(opts,budget){
 const anchor=document.querySelector('#dashboardPage .daily-overview');
 if(!anchor)return;
 let box=document.getElementById('monthPlan');
 if(!box){
  box=document.createElement('details');box.id='monthPlan';
  anchor.after(box);
 }
 if(document.body.classList.contains('privacy-mode')){box.hidden=true;box.replaceChildren();return}
 box.hidden=false;
 const {today,money,esc}=opts,cash=n=>money(n/100);
 const same=box.dataset.day===today;
 const balance=same?box.querySelector('[name=available]')?.value:null;
 const daily=same?box.querySelector('[name=additional]')?.value:null;
 box.dataset.day=today;
 const issues=inspectReview(opts),trend=spendingComparison(opts),up=trend.drivers.find(x=>x.delta>0);
 box.innerHTML=`<summary>แผนสิ้นเดือน <strong></strong></summary>
 <div class="mpContent">
 <div>งบเฉลี่ยต่อวัน · ${budget.limit?money(Math.max(0,budget.daily)):'ยังไม่ได้ตั้งงบ'}</div>
 <div class="mpFields"><label>เงินที่มีตอนนี้<input name="available" type="number" min="0" step=".01" inputmode="decimal" required></label>
 <label>ใช้เพิ่มต่อวัน<input name="additional" type="number" min="0" step=".01" inputmode="decimal" required></label></div>
 <small>บาท · รวมวันนี้ถึงสิ้นเดือน กรอกเฉพาะเงินสดและเงินฝาก ไม่รวมวงเงินบัตร ยอดต่อวันไม่ต้องรวมบิลและงวดที่ลงไว้</small>
 <div aria-live="polite" class="mpResult"></div>
 <p>${up?esc(up.name)+' เพิ่ม '+cash(up.delta)+' เทียบวันที่ 1–'+trend.day+' เดือนก่อน':trend.delta===null?'ข้อมูลยังไม่พอเทียบเดือนก่อน':'ไม่มีหมวดที่ใช้เพิ่มจากช่วงเดียวกันเดือนก่อน'}</p>
 <details><summary>รายการควรตรวจ · ${issues.length} กลุ่ม</summary>${issues.map(i=>'<p>'+esc(i.label)+' · '+i.rows.length+' รายการ</p>').join('')||'ไม่พบรายการผิดสังเกต'}</details>
 </div>`;
 const a=box.querySelector('[name=available]'),b=box.querySelector('[name=additional]');
 a.value=balance??'8450';b.value=daily??String(Math.max(0,Math.floor(budget.daily||0)));
 const title=box.querySelector('strong'),out=box.querySelector('.mpResult');
 function update(){
  if(!a.validity.valid||!b.validity.valid||[a,b].some(x=>cents(x.value)===null)){title.textContent='กรอกยอด';out.textContent='กรอกทั้งสองช่องเป็นจำนวนบวกหรือศูนย์';return}
  const start=cents(a.value),rate=cents(b.value),r=forecastCash({...opts,balance:start,daily:rate});
  const range=(l,h)=>l===h?cash(l):cash(l)+' ถึง '+cash(h);
  title.textContent=(r.low<0?'อาจขาด ':'เหลือราว ')+cash(Math.abs(r.low));
  title.style.color=r.low<0?'#d95c48':'inherit';
  const score=(r.low>=0?40:0)+(r.minimum>=0?30:0)+(budget.limit&&budget.spent<=budget.limit?30:0);
  out.innerHTML='<b>ประมาณการ '+range(r.low,r.high)+'</b><br>ใช้เพิ่ม '+r.days.length+' วัน · '+cash(rate*r.days.length)+
   '<br>คะแนนแผน '+score+'/'+(budget.limit?100:70)+
   '<details><summary>ดูวิธีคิดและบิลที่นับ</summary>ปลายเดือนไม่ติดลบ 40 · ไม่ติดลบระหว่างเดือน 30'+(budget.limit?' · อยู่ในงบ 30':'')+
   r.events.map(e=>'<p>'+esc(e.name)+' · '+range(e.low,e.high)+'</p>').join('')+r.warnings.map(w=>'<p>'+esc(w)+'</p>').join('')+'</details>';
 }
 box.oninput=update;update();
}
