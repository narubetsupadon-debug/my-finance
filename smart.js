import {isRepayment} from './finance-review.js?v=20261023-quality02&review=120';
export function similar(a,b){
 const clean=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
 let x=clean(a),y=clean(b);
 if(!x||!y)return false;
 if(x===y)return true;
 if(Math.min(x.length,y.length)<4||Math.abs(x.length-y.length)>1)return false;
 if(x.length>y.length)[x,y]=[y,x];
 let i=0;while(x[i]===y[i]&&i<x.length)i++;
 return x.slice(i+(x.length===y.length?1:0))===y.slice(i+1);
}

export function report({transactions,bills,debts,budgets,today,recurringBillMonthStatus,debtPaymentProgress,getBillWriteState=()=>null}){
 const [y,m,d]=today.split('-').map(Number),pad=n=>String(n).padStart(2,'0');
 const month=i=>new Date(Date.UTC(y,m-1+i,1)).toISOString().slice(0,7);
 const current=month(0),left=new Date(Date.UTC(y,m,0)).getUTCDate()-d;
 const paid=transactions.filter(t=>t.status==='paid'&&t.type==='expense'&&t.transaction_date<=today);
 const sum=rows=>rows.reduce((s,t)=>s+Math.round(t.amount*100),0);
 const spending=paid.filter(t=>!isRepayment(t));
 const days=new Set(paid.map(t=>t.transaction_date));
 const missing=Array.from({length:d},(_,i)=>current+'-'+pad(i+1)).filter(day=>!days.has(day));
 const food=budgets.find(b=>b.is_active&&/กิน|อาหาร/.test(b.name));
 const coffee=t=>/กาแฟ|ลาเต้|อเมริกาโน|coffee|espresso/i.test([t.description,t.subcategory,t.categories?.name].join(' '));
 const eat=t=>(food?.category_names||['อาหารและเครื่องดื่ม','กาแฟ']).includes(t.categories?.name);
 const common=Math.min(d,...[-2,-1,0].map(i=>new Date(Date.UTC(y,m+i,0)).getUTCDate()));
 const trends=[-2,-1,0].map(i=>{
 const key=month(i),end=common;
 const rows=spending.filter(t=>t.transaction_date.startsWith(key)&&+t.transaction_date.slice(8)<=end);
 return {label:key.slice(5)+'/'+key.slice(2,4),end,values:rows.length?[sum(rows),sum(rows.filter(coffee)),sum(rows.filter(t=>eat(t)&&!coffee(t))),sum(rows.filter(t=>t.categories?.name==='ช้อปปิ้ง'&&!coffee(t)))]:null};
 });
 const active=debts.filter(t=>t.is_active!==false);
 const loans=active.filter(t=>Number(t.outstanding_amount)>0).map(t=>({name:t.name,now:debtPaymentProgress(t,debts,transactions,today,today).remainingCents,next:Math.max(0,Math.round(Number(t.installment_amount||0)*100)),unknown:!(Number(t.installment_amount)>0)})).filter(t=>t.next||t.unknown);
 const due=bills.filter(b=>b.is_active&&(b.frequency==='monthly'||!b.frequency||b.next_due_date?.startsWith(current))).map(b=>{
 const writeState=getBillWriteState(b.id,current)?.state||null;
 const remaining=recurringBillMonthStatus(b,transactions,today).remainingCents;
 // RPC may return an existing pending/partial entry. A receipt is not proof of full payment.
 return {name:b.name,now:writeState==='saved'?0:remaining,awaiting:writeState==='saved'?remaining:0,card:active.some(a=>a.id===b.debt_id),writeState};
 }).filter(b=>b.now||b.writeState);
 const fixed=[...loans,...due.filter(t=>!t.card)].reduce((s,t)=>s+t.now,0);
 const awaitingCash=due.filter(t=>!t.card).reduce((s,t)=>s+t.awaiting,0);
 const spent=sum(spending.filter(t=>t.transaction_date.startsWith(current)&&eat(t)));
 const daily=food?Math.max(0,Math.round(food.monthly_limit*100)-spent)/(left+1):spent/d;
 return {today,current,left,missing,trends,loans,due,fixed,awaitingCash,daily,latest:[...days].sort().pop(),next:loans.reduce((s,t)=>s+t.next,0),food:!!food};
}

let revision=0;
export function resetSmart(){revision++;document.getElementById('smart')?.replaceChildren()}
export async function smart(opts){
 const root=document.getElementById('smart'),{user,supabase,money,esc,fmtDate}=opts;
 if(!root||!user)return;
 const token=++revision,id=user.id,r=report(opts),cash=n=>money(n/100);
 const open=new Set([...root.querySelectorAll('details[open]')].map(t=>t.dataset.topic));
 const box=(key,title,body)=>'<details data-topic="'+key+'" '+(open.has(key)?'open':'')+'><summary>'+title+'</summary>'+body+'</details>';
 const line=(a,b)=>'<div class="sf-line"><span>'+a+'</span><strong>'+b+'</strong></div>';
 const rows=r.trends;
 const table='<table><thead><tr><th>วันที่ 1–'+rows[0].end+'</th>'+rows.map(t=>'<th>'+t.label+'</th>').join('')+'</tr></thead><tbody>'+['รวม','กาแฟ','ค่ากินอื่น','ช้อปปิ้ง'].map((label,i)=>'<tr><th>'+label+'</th>'+rows.map(t=>'<td>'+(t.values?cash(t.values[i]):'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 const prev=rows[1].values,now=rows[2].values;
 root.innerHTML='<b>รายจ่ายล่าสุด · '+(r.latest?esc(fmtDate(r.latest)):'ยังไม่มี')+'</b><p id="sf-days" role="status">กำลังตรวจวัน…</p>'+
 box('days','ตรวจวันและตั้งเตือน','<div id="sf-check"></div>')+
 box('plan','เงินพอถึงสิ้นเดือนไหม','<p>เหลืออีก '+r.left+' วันหลังวันนี้</p>'+line('บิลเงินสดและหนี้ที่ยังต้องจ่าย',cash(r.fixed))+(r.awaitingCash?line('ยอดบิลที่รอตรวจสอบ (สูงสุด)',cash(r.awaitingCash))+'<p>ยอดประมาณการจะแสดงช่วงที่เป็นไปได้จนกว่าจะซิงก์สำเร็จ</p>':'')+[...r.loans,...r.due].filter(t=>t.now||t.writeState).map(t=>line(esc(t.name)+(t.card?' · ผ่านบัตร แยกไว้':'')+(t.writeState==='uncertain'?' · ยังยืนยันไม่ได้':''),t.writeState==='saved'?'บันทึกแล้ว · รอตรวจยอด':cash(t.now))).join('')+
 '<p>แยกบิลผ่านบัตรออกเพื่อเลี่ยงนับซ้ำ ถ้าต้องจ่ายเพิ่มให้รวมในช่องค่าอื่น</p>'+line(r.food?'งบกินต่อวันรวมวันนี้':'ค่ากินเฉลี่ยต่อวัน',cash(r.daily))+
 '<form id="sf-plan"><label>เงินที่ใช้ได้ตอนนี้ (บาท)<input name="balance" type="number" step=".01" required></label><label>ค่าใช้จ่ายต่อวัน รวมค่ากิน<input name="daily" type="number" min="0" step=".01" required value="'+(r.daily/100).toFixed(2)+'"></label><label>ค่าอื่นที่ยังไม่ได้กัน เช่น ค่าห้อง<input name="other" type="number" min="0" step=".01" required value="0"></label><output aria-live="polite"></output></form><p>คิดตั้งแต่วันนี้ถึงสิ้นเดือน ไม่รวมรายรับในอนาคตและหนี้ที่ยังไม่ระบุยอด กรอกใหม่เมื่อข้อมูลเปลี่ยน</p>')+
 box('debt','หนี้เดือนหน้า ≈ '+cash(r.next),r.loans.map(t=>line(esc(t.name),t.unknown?'รอยอด':cash(t.next))).join('')+'<p>ใช้ยอดชำระที่ตั้งไว้ต่อเดือน รวมเฉพาะยอดที่ทราบ โปรดตรวจใบแจ้งยอดบัตรอีกครั้ง</p>')+
 box('trend','พฤติกรรมรายจ่าย 3 เดือน',table+'<p>เฉพาะที่จ่ายแล้ว ไม่รวมชำระหนี้/ผ่อน · ช่วงวันเท่ากัน · — ไม่มีข้อมูล · แยกกาแฟตามชื่อและหมวด</p>'+(prev&&now?line('ต่างจากเดือนก่อน',(now[0]>prev[0]?'+':'')+cash(now[0]-prev[0])):''));
 const form=root.querySelector('form');
 form.onsubmit=e=>e.preventDefault();
 form.oninput=()=>{
 const val=k=>Math.round(+form.elements[k].value*100);
 const result=val('balance')-val('daily')*(r.left+1)-val('other')-r.fixed;
 const estimate=n=>(n<0?'คาดว่าขาด ':'คาดว่าเหลือ ')+cash(Math.abs(n));
 form.querySelector('output').textContent=form.checkValidity()?(r.awaitingCash?estimate(result-r.awaitingCash)+' ถึง '+estimate(result):estimate(result)):'';
 };
 const status=root.querySelector('#sf-days'),check=root.querySelector('#sf-check');
 try{
 const [a,b]=await Promise.all([supabase.from('finance_checkins').select('day').eq('user_id',id).gte('day',r.current+'-01').lte('day',r.today),supabase.from('finance_evening').select('user_id').eq('user_id',id)]);
 if(token!==revision)return;
 if(a.error||b.error)throw Error();
 const marks=new Set(a.data.map(x=>x.day));let enabled=!!b.data.length;
 function draw(){
 const missing=r.missing.filter(day=>!marks.has(day));
 status.textContent=missing.length?'ยังไม่ยืนยัน '+missing.length+' วันในเดือนนี้':'ตรวจครบถึงวันนี้แล้ว';
 check.innerHTML='<p>แตะวันที่ไม่มีรายจ่ายเพื่อยืนยันว่าไม่ได้ใช้เงิน แตะซ้ำเพื่อยกเลิก</p>'+r.missing.map(day=>'<button type="button" data-day="'+day+'" aria-pressed="'+marks.has(day)+'">'+day.slice(8)+(marks.has(day)?' ✓':'')+'</button>').join('')+
 '<label><input type="checkbox" '+(enabled?'checked':'')+'> เตือน 21.00 น. เมื่อยังไม่ได้บันทึก</label><p>เวลาไทย · เปิดแจ้งเตือนเครื่องนี้ในตั้งค่าด้วย</p>';
 }
 draw();
 check.onclick=async e=>{
 const target=e.target.closest('button,input');if(!target)return;
 const day=target.dataset.day,del=day?marks.has(day):enabled;
 check.querySelectorAll('button,input').forEach(x=>x.disabled=true);
 try{
 const table=supabase.from(day?'finance_checkins':'finance_evening');
 let q=del?table.delete().eq('user_id',id):table.insert(day?{day,user_id:id}:{user_id:id});
 if(del&&day)q=q.eq('day',day);
 const {error}=await q;if(token!==revision)return;
 if(error&&error.code!=='23505')throw error;
 if(day)del?marks.delete(day):marks.add(day);else enabled=!del;
 draw();
 }catch{draw();status.textContent='บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง'}
 };
 }catch{status.textContent='ตรวจวันไม่ได้ กรุณาลองใหม่';check.innerHTML='<button type="button">ลองใหม่</button>';check.onclick=()=>{if(token===revision)smart(opts)}}
}
