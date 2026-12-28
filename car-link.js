// One conditional schedule write. sync_car owns the corresponding expense.
export function installCarLink({$,db,state,refresh,toast,fail,lock,syncChild}) {
 const form=$('txForm'),dialog=$('txDialog'),field=document.createElement('div');
 field.className='field full hidden';
 field.innerHTML='<strong id="carDue" role="status"></strong><label for="carShare">แฟนสมทบ (บาท)</label><input id="carShare" inputmode="decimal" type="number" step="0.01" min="0"><small class="muted" id="carHint"></small>';
 $('txSubcategoryWrap').after(field);
 const share=$('carShare'),amount=$('txAmount'),desc=$('txDesc');
 let schedule=null,epoch=0,busy=false,linked=null,autoTitle='',autoAmount='',key='';
 const isCar=()=>state().categories.some(c=>c.id===$('txCategory').value&&c.name==='รถยนต์')&&$('txType').value==='expense';
 const selected=()=>isCar()&&$('txSubcategory').value==='ค่างวดรถ';
 const looksLikeCar=x=>x?.source==='car_installment'||(x?.type==='expense'&&/^ค่างวดรถ(?:\s|\d|$)/.test(x.description||'')&&state().categories.some(c=>c.id===x.category_id&&c.name==='รถยนต์'));
 const current=()=>state().transactions.find(x=>x.id===state().id);
 async function read(owner){
  const {data,error}=await db.from('car_installments').select('*').eq('user_id',owner).order('installment_no');
  if(error||!data)throw Error('โหลดตารางผ่อนไม่สำเร็จ กรุณาเปิดรายการใหม่');
  return data.sort((a,b)=>a.installment_no-b.installment_no);
 }
 function choose(){
  if(!schedule)return null;
  if(state().id)return linked;
  const month=$('txDate').value.slice(0,7);
  const rows=schedule.filter(x=>x.due_date.slice(0,7)===month);
  return rows.length===1?rows[0]:null;
 }
 function render(){
  const active=selected()||!!linked;
  if(!active&&!key){share.disabled=true;field.classList.add('hidden');return}
  field.classList.toggle('hidden',!active);
  share.disabled=!active;
  const row=active&&choose();
  const ok=row&&(linked?row.status==='paid':row.status==='pending');
  share.disabled=!ok;
  if(!ok){
   if(key&&desc.value===autoTitle)desc.value='';
   if(key&&amount.value===autoAmount)amount.value='';
   key='';share.value='';
   $('carDue').textContent=!schedule?'กำลังตรวจสอบงวด…':row?'งวดนี้ชำระแล้ว':state().id?'รายการเดิมไม่พบงวดที่เชื่อมไว้':'ไม่พบงวดเดียวที่ตรงกับเดือนนี้';
   $('carHint').textContent='ตรวจสอบวันที่ก่อนบันทึก';
   return;
  }
  const left=schedule.filter(x=>x.status==='pending').length-(linked?0:1);
  $('carDue').textContent='งวด '+row.installment_no+'/'+schedule.length+' · ครบกำหนด '+row.due_date+' · หลังชำระเหลือ '+left+' งวด';
  $('carHint').textContent='นับเฉพาะส่วนที่คุณจ่ายเป็นรายจ่าย · ระบบตั้งชื่อรายการตามเลขงวด';
  if(key===row.id)return;
  key=row.id;
  const last=linked||schedule.filter(x=>x.status==='paid'&&x.installment_no<row.installment_no).at(-1);
  share.value=last?.partner_amount??'';
  if(!amount.value||amount.value===autoAmount)amount.value=autoAmount=String(last?.my_amount??'');
  if(!desc.value||desc.value===autoTitle)desc.value=autoTitle='ค่างวดรถ '+row.installment_no+'/'+schedule.length;
 }
 async function open(){
  const ticket=++epoch,owner=state().owner;
  schedule=null;linked=null;key=autoTitle=autoAmount='';share.value='';
  render();
  if(!owner||(!isCar()&&!looksLikeCar(current())))return;
  try{
   const rows=await read(owner);
   if(ticket!==epoch||!dialog.open||owner!==state().owner)return;
   schedule=rows;
   linked=state().id&&rows.find(x=>x.transaction_id===state().id);
   if(linked&&isCar())syncChild('ค่างวดรถ');
   render();
  }catch(e){if(ticket===epoch&&dialog.open&&(selected()||looksLikeCar(current())))fail(e.message)}
 }
 new MutationObserver(()=>{if(dialog.open)open();else epoch++}).observe(dialog,{attributes:true,attributeFilter:['open']});
 function change(){if(!schedule&&isCar())open();else render()}
 for(const id of ['txCategory','txType','txSubcategory','txDate'])$(id).addEventListener('change',change);
 form.addEventListener('finance-slip-applied',change);
 form.addEventListener('click',e=>{if(e.target.closest('#txRepeatList,[data-pay-debt]'))queueMicrotask(change)});
 async function write(owner,row,patch){
  const result=await db.from('car_installments').update(patch).eq('user_id',owner).eq('id',row.id)
   .eq('status',row.status).eq('updated_at',row.updated_at).select('id').single();
  if(result.error||result.data?.id!==row.id)throw Error('ยืนยันผลไม่ได้ กรุณารีเฟรชตรวจงวดก่อนลองอีกครั้ง');
 }
 form.addEventListener('submit',async e=>{
  if(!selected()&&!linked&&!looksLikeCar(current())&&!(isCar()&&/^ค่างวดรถ/.test(desc.value.trim())))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(busy)return;
  if(key&&choose()?.id!==key){render();return fail('วันที่เปลี่ยนแล้ว กรุณาตรวจงวดอีกครั้ง')}
  if(!selected())return fail('เลือก รถยนต์ → ค่างวดรถ เพื่อบันทึกงวด');
  const row=choose(),owner=state().owner;
  if(!owner||!row||row.id!==key||row.status!==(linked?'paid':'pending'))return fail('ตรวจสอบงวดและวันที่อีกครั้ง งวดที่จ่ายแล้วจะไม่ถูกบันทึกซ้ำ');
  const num=desc.value.match(/(?:งวดที่\s*|ค่างวดรถ\s*)(\d+)/);
  if(num&&+num[1]!==row.installment_no)return fail('เลขงวดในชื่อรายการไม่ตรงกับงวดที่เลือก');
  if(!share.value||Number(share.value)<0||!(Number(amount.value)>0))return fail('กรอกยอดที่จ่ายและยอดสมทบให้ครบ');
  if(linked&&row.transaction_id!==state().id)return fail('กรุณาเปิดรายการใหม่');
  if(!linked&&state().transactions.some(t=>t.status==='paid'&&t.transaction_date.slice(0,7)===row.due_date.slice(0,7)&&looksLikeCar(t)))return fail('พบค่างวดในเดือนนี้แล้ว กรุณาตรวจสอบก่อน');
  if($('txDebtLink').value&&!$('txDebtLink').disabled)return fail('ไม่สามารถผูกการชำระบัตรพร้อมกับค่างวดรถ');
  const patch={status:'paid',my_amount:Number(amount.value),partner_amount:Number(share.value),payment_date:$('txDate').value,
   category_id:$('txCategory').value,account_id:$('txAccount').value||null,note:$('txNote').value.trim()||null};
  if(!confirm('ยืนยันงวด '+row.installment_no+' · คุณจ่าย '+patch.my_amount+' บาท · แฟนสมทบ '+patch.partner_amount+' บาท'))return;
  busy=true;const unlock=lock(form,dialog);
  try{
   await write(owner,row,patch);
   if(owner!==state().owner)return;
   dialog.close();await refresh();toast('บันทึกงวด '+row.installment_no+' แล้ว');
  }catch(err){if(owner===state().owner){if(dialog.open)fail(err.message);else toast('บันทึกแล้ว กรุณารีเฟรชข้อมูล')}}
  finally{unlock();busy=false}
 },true);
 document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-edit="tx"],[data-del="transactions"]');
  if(!el)return;
  const tx=state().transactions.find(t=>t.id===el.dataset.id);
  if(!looksLikeCar(tx))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(busy)return;
  if(el.dataset.edit){window.openTx(tx.id);return}
  const owner=state().owner;
  busy=true;
  try{
   const row=(await read(owner)).find(x=>x.transaction_id===tx.id);
   if(!row||row.status!=='paid')return toast('ไม่พบงวดที่ชำระและเชื่อมกับรายการนี้');
   if(owner!==state().owner||!confirm('ยกเลิกรายจ่ายและคืนงวด '+row.installment_no+' เป็นรอชำระ?'))return;
   await write(owner,row,{status:'pending',payment_date:null,my_amount:null,partner_amount:null});
   await refresh();toast('คืนงวดเป็นรอชำระแล้ว');
  }catch(err){toast(err.message)}finally{busy=false}
 },true);
}
