const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,'');
export function parseLines(value){
 const rows=[];
 for(const [i,line] of value.split(/\r?\n/).entries()){
 if(!line.trim())continue;
 const m=line.trim().match(/^(.+?)\s+((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*(?:บาท|฿)?$/);
 const amount=Number(m?.[2].replaceAll(',',''));
 if(!m||!Number.isSafeInteger(Math.round(amount*100))||amount<=0||/^[+-]?[\d,.]+$/.test(m[1]))throw Error('ตรวจบรรทัด '+(i+1)+' เช่น กาแฟ 60');
 rows.push({description:m[1].trim(),amount});
 }
 if(!rows.length)throw Error('ใส่ชื่อและจำนวนเงินก่อนครับ');
 return rows;
}
export function suggest(name,history,cats,accounts){
 const rows=history.filter(t=>norm(t.description)===norm(name));
 const frequent=(field,list)=>{const count=new Map();for(const t of rows)if(list.some(x=>x.id===t[field]))count.set(t[field],(count.get(t[field])||0)+1);return [...count].sort((a,b)=>b[1]-a[1])[0]?.[0]||''};
 const rule=[[/กาแฟ|ลาเต้|อเมริกาโน|coffee/i,'อาหารและเครื่องดื่ม','กาแฟ'],[/ขนม|เค้ก/,'อาหารและเครื่องดื่ม','ขนม'],[/น้ำหวาน|ชานม|ชาไทย/,'อาหารและเครื่องดื่ม','เครื่องดื่ม'],[/ข้าว|อาหาร|ก๋วยเตี๋ยว/,'อาหารและเครื่องดื่ม','อาหาร'],[/น้ำมันรถ|เติมน้ำมัน/,'รถยนต์','น้ำมัน'],[/เติมเกม/,'บันเทิง','เกม'],[/เปย์แฟน/,'เปย์แฟน']].find(r=>r[0].test(name));
 const category_id=frequent('category_id',cats)||cats.find(c=>c.name===rule?.[1])?.id||'';
 return {category_id,account_id:frequent('account_id',accounts),subcategory:rows.find(t=>t.category_id===category_id&&t.subcategory)?.subcategory||(cats.some(c=>c.id===category_id&&c.name===rule?.[1])?rule[2]:null)||null};
}
export function mountQuick(root,get,save){
 const {esc,accountLabel}=get();
 root.innerHTML='<div class="qe-top"><strong>บันทึกด่วน</strong><button type="button" data-check>ตรวจยอด</button></div><textarea rows="2" aria-label="ชื่อรายจ่ายและจำนวนเงิน" placeholder="กาแฟ 60&#10;ข้าวเที่ยง 25"></textarea><div class="qe-picks"></div><div class="qe-review"></div><div role="status"></div>';
 const el=s=>root.querySelector(s),input=el('textarea'),out=el('.qe-review'),msg=el('[role=status]'),check=el('[data-check]'),picks=el('.qe-picks');
 let busy=false,batch=null;
 const history=()=>get().transactions.filter(t=>t.type==='expense'&&t.status==='paid'&&t.transaction_date<=get().today).sort((a,b)=>b.transaction_date.localeCompare(a.transaction_date));
 function chips(){
 picks.replaceChildren();
 if(document.body.classList.contains('privacy-mode'))return;
 const h=history(),names=new Set();
 for(const t of [...get().favorites.filter(f=>f.type==='expense').map(f=>h.find(t=>norm(t.description)===norm(f.description))),...h]){
 if(!t||names.has(norm(t.description))||t.description.length>25||/^(bill_payment|debt_payment):/.test(t.source||''))continue;
 names.add(norm(t.description));
 const b=document.createElement('button');b.type='button';b.textContent=t.description+' '+Number(t.amount);
 b.onclick=()=>{if(busy)return;input.value=[input.value.trim(),b.textContent].filter(Boolean).join('\n');review()};
 picks.append(b);if(names.size===4)break;
 }
 }
 const clear=()=>{batch=null;out.replaceChildren();msg.textContent=''};
 input.oninput=clear;
 const options=(list,id,label,fn)=>'<option value="">'+label+'</option>'+list.map(x=>'<option value="'+esc(x.id)+'" '+(id===x.id?'selected':'')+'>'+esc(fn(x))+'</option>').join('');
 function review(){
 if(busy)return;
 clear();
 const s=get(),cats=s.categories.filter(c=>c.type==='expense'&&c.is_active!==false),accounts=s.accounts.filter(a=>a.is_active!==false),h=history();
 try{
 batch=parseLines(input.value).map(t=>({...t,...suggest(t.description,h,cats,accounts),id:crypto.randomUUID(),type:'expense',status:'paid',user_id:s.id,source:'web',transaction_date:s.today}));
 }catch(e){msg.textContent=e.message;return}
 const dupe=batch.some((r,i)=>[...s.transactions,...batch.slice(0,i)].some(x=>x.type==='expense'&&x.status!=='cancelled'&&x.transaction_date===s.today&&Number(x.amount)===r.amount&&(norm(x.description)===norm(r.description)||s.similar(x.description,r.description)||s.duplicate(r,[x]).length)));
 out.innerHTML='<small>วันนี้ · '+s.today+' · ตรวจหมวดและบัญชี</small>'+batch.map((t,i)=>'<div class="qe-row"><b>'+esc(t.description)+' · '+s.money(t.amount)+'</b><select aria-label="หมวด '+(i+1)+'">'+options(cats,t.category_id,'เลือกหมวด',c=>(c.icon||'🏷️')+' '+c.name)+'</select><select aria-label="บัญชี '+(i+1)+'">'+options(accounts,t.account_id,'ไม่ระบุบัญชี',accountLabel)+'</select></div>').join('')+(dupe?'<label><input type="checkbox"> พบรายการคล้ายกัน ยืนยันว่าต้องการบันทึกเพิ่ม</label>':'')+'<button type="button" data-save>'+ (s.preview?'ทดลองบันทึก ':'ยืนยันบันทึก ')+batch.length+' รายการ · '+s.money(batch.reduce((v,r)=>v+Math.round(r.amount*100),0)/100)+'</button>';
 el('[data-save]').onclick=async()=>{
 if(busy||!batch)return;
 if(get().today!==s.today||get().id!==s.id){clear();msg.textContent='วันที่หรือบัญชีเปลี่ยน กรุณาตรวจยอดใหม่';return}
 if(el('input')&&!el('input').checked){msg.textContent='กรุณาตรวจรายการที่อาจซ้ำ';return}
 const rows=batch.map((t,i)=>{const [cat,acc]=out.querySelectorAll('.qe-row')[i].querySelectorAll('select');return {...t,category_id:cat.value,account_id:acc.value||null,subcategory:cat.value===t.category_id?t.subcategory:null}});
 if(rows.some(r=>!r.category_id)){msg.textContent='กรุณาเลือกหมวดให้ครบ';return}
 if(rows.some(r=>r.subcategory==='ค่างวดรถ'||/^ค่างวดรถ/.test(r.description.trim()))){msg.textContent='กรุณาบันทึกค่างวดรถผ่านปุ่ม + แล้วเลือก รถยนต์ → ค่างวดรถ เพื่อตัดงวด';return}
 const fresh=get();
 const possible=rows.filter((r,i)=>[...fresh.transactions,...rows.slice(0,i)].some(x=>x.type===r.type&&x.status!=='cancelled'&&x.transaction_date===r.transaction_date&&Number(x.amount)===r.amount&&(norm(x.description)===norm(r.description)||fresh.similar(x.description,r.description)||fresh.duplicate(r,[x]).length)));
 if(possible.length&&!el('input')?.checked&&!confirm('พบรายการคล้ายกัน '+possible.length+' รายการ เช่น '+possible[0].description+' · ยืนยันบันทึกเพิ่มหรือไม่?'))return;
 if(s.preview){msg.textContent='ทดสอบผ่าน · ไม่ได้บันทึกเงินจริง';return}
 busy=true;root.querySelectorAll('button,textarea,select,input').forEach(x=>x.disabled=true);msg.textContent='กำลังบันทึก…';
 try{await save(rows);input.value='';clear();msg.textContent='บันทึกแล้ว '+rows.length+' รายการ';chips()}
 catch{msg.textContent='ยังยืนยันผลไม่ได้ ตรวจรายการล่าสุดก่อนลองซ้ำด้วยปุ่มเดิม'}
 finally{busy=false;root.querySelectorAll('button,textarea,select,input').forEach(x=>x.disabled=false)}
 };
 }
 check.onclick=review;
 input.onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter')review()};
 chips();
 return ()=>{chips();if(document.body.classList.contains('privacy-mode')&&!busy){clear();input.value=''}};
}