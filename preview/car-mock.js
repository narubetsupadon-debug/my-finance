export function simulateSchedule(data,month,owner){
 data.car_installments=Array.from({length:60},(_,i)=>{
  const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+i-22);
  return {id:'demo-'+i,user_id:owner,installment_no:i+1,due_date:d.toISOString().slice(0,7)+'-25',scheduled_amount:15778,
   updated_at:'initial',status:i<22?'paid':'pending',my_amount:i<22?4000:null,partner_amount:i<22?12000:null};
 });
}
export function simulateWrite(data,matches,patch){
 if(matches.length!==1)return {error:{message:'งวดเปลี่ยนแล้ว'}};
 const row=data.car_installments.find(x=>x.id===matches[0].id);
 Object.assign(row,patch,{updated_at:crypto.randomUUID()});
 let tx=data.transactions.find(x=>x.id===row.transaction_id);
 if(row.status==='paid'){
  if(!tx){row.transaction_id=crypto.randomUUID();tx={id:row.transaction_id,user_id:row.user_id};data.transactions.push(tx)}
  Object.assign(tx,{status:'paid',type:'expense',source:'car_installment',description:'ค่างวดรถ – มิว · งวดที่ '+row.installment_no,
   transaction_date:row.payment_date,amount:row.my_amount,category_id:row.category_id,account_id:row.account_id,note:row.note});
 }else if(tx)tx.status='cancelled';
 return {data:{id:row.id},error:null};
}