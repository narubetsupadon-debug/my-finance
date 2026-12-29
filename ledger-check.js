const satang=x=>Math.round(Number(x)*100);
export function inspect(rows,schedule,month){
 const issues=[],groups=new Map(),byId=new Map(rows.map(t=>[t.id,t])),links=new Set();
 const visible=d=>!month||String(d).startsWith(month);
 for(const i of schedule){
  const t=byId.get(i.transaction_id);
  if(i.transaction_id)links.add(i.transaction_id);
  if(!visible(i.payment_date||i.due_date)&&!visible(t?.transaction_date))continue;
  const mismatch=i.status==='paid'&&Number(i.my_amount)>0&&(!t||t.status!=='paid'||t.type!=='expense'||satang(t.amount)!==satang(i.my_amount)||t.transaction_date!==i.payment_date||t.account_id!==i.account_id);
  if(mismatch||(i.status==='pending'&&t?.status==='paid'))issues.push('งวด '+i.installment_no+' · ตรวจยอด วันที่ บัญชี และสถานะการจ่าย');
 }
 for(const t of rows){
  if(t.status!=='paid'||!visible(t.transaction_date))continue;
  if((t.source==='car_installment'||/^ค่างวดรถ(?:\s|\d|$)/.test(t.description||''))&&t.type==='expense'&&!links.has(t.id))issues.push(t.transaction_date+' · พบค่างวดที่ยังไม่เชื่อม');
  const key=JSON.stringify([t.type,t.transaction_date,satang(t.amount),String(t.description||'').trim().toLowerCase().replace(/\s+/g,'')]);
  const g=groups.get(key)||new Set();g.add(t.id);groups.set(key,g);
  if(g.size===2)issues.push(t.transaction_date+' · ชื่อและยอดตรงกัน ลองตรวจรายการซ้ำ');
 }
 return issues;
}
export function installChecks({$,state,db,toast,fail,offline=()=>!navigator.onLine}){
 const panel=document.createElement('details');
 panel.className='section';panel.id='ledgerCheck';
 panel.innerHTML='<summary style="cursor:pointer;padding:10px 0">ตรวจยอดและรายการซ้ำ</summary><div role="status" style="line-height:1.7;padding-bottom:10px"></div><button type="button" class="btn soft small">ตรวจอีกครั้ง</button>';
 const result=panel.querySelector('div');
 $('txList').before(panel);
 let epoch=0,timer;
 async function review(){
  const ticket=++epoch,owner=state().owner;
  if(!panel.open||!owner){result.replaceChildren();return}
  if(offline()){result.textContent='ออฟไลน์ · ต่อเน็ตแล้วตรวจอีกครั้ง';return}
  result.textContent='กำลังเทียบรายการกับตารางผ่อน…';
  try{
   const {data,error}=await db.from('car_installments').select('installment_no,due_date,payment_date,my_amount,status,account_id,transaction_id').eq('user_id',owner);
   if(ticket!==epoch||owner!==state().owner)return;
   if(error||!data)throw Error();
   const rows=state().rows,month=$('txFilterMonth').value;
   const issues=inspect(rows,data,month);
   result.textContent=(month||'ทุกเดือน')+' · '+(issues.length?'พบ '+issues.length+' จุดที่ควรตรวจ':'ไม่พบยอดงวดขัดกันหรือรายการชื่อ วัน และยอดซ้ำ')+' · ตรวจจากทุกบัญชี';
   for(const issue of issues.slice(0,8)){const item=document.createElement('div');item.textContent='• '+issue;result.append(item)}
  }catch{if(ticket===epoch&&owner===state().owner)result.textContent='ยังตรวจยอดไม่ได้ กรุณาลองใหม่'}
 }
 panel.ontoggle=review;panel.querySelector('button').onclick=review;
 let previous,priorMonth;
 new MutationObserver(()=>{
  const {rows}=state(),month=$('txFilterMonth').value;
  if(rows===previous&&month===priorMonth)return;
  previous=rows;priorMonth=month;epoch++;clearTimeout(timer);
  if(panel.open)timer=setTimeout(review,200);
 }).observe($('txList'),{childList:true});
 const warning='ยังออฟไลน์ ข้อมูลที่กรอกยังอยู่ในหน้านี้ ต่อเน็ตแล้วกดบันทึกอีกครั้ง';
 document.addEventListener('submit',e=>{
  if(e.target!==$('txForm')||!offline())return;
  e.preventDefault();e.stopImmediatePropagation();fail(warning);
 },true);
 document.addEventListener('click',e=>{
  if(!e.target.closest('#quickExpense [data-save],[data-pay-bill],[data-pay-debt],[data-del="transactions"]')||!offline())return;
  e.preventDefault();e.stopImmediatePropagation();toast('ออฟไลน์ · กรุณาต่อเน็ตก่อนทำรายการ');
 },true);
 for(const ev of ['online','offline'])window.addEventListener(ev,review);
 return panel;
}