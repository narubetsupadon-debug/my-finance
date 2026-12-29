export function stage(source){
 if(source.includes("installChecks({"))return source;
 return source.replace('./quick-expense.js?v=124','./preview/quick-125.js')
 .replace('if(!editing.id&&!duplicateOverride){','if(!duplicateOverride&&row.status!=="cancelled"&&(!originalRow||["type","amount","transaction_date","description","category_id"].some(k=>String(row[k])!==String(originalRow[k])))){')
 .replace('findDuplicateCandidates(row,transactions)','findDuplicateCandidates(row,transactions,editing.id)')
 .replace('...transactions.filter(t=>t.type===row.type&&t.status!==','...transactions.filter(t=>t.id!==editing.id&&t.type===row.type&&t.status!==')
 + "\nimport {installChecks} from './ledger-check.js?v=125';\n"+
 "const checkPanel=installChecks({$,db:supabase,state:()=>({rows:transactions,owner:user?.id}),toast:showAppToast,fail:txError,offline:()=>!navigator.onLine||document.documentElement.dataset.demoOffline==='yes'});checkPanel.open=true;";
}