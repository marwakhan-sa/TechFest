import api from './api';
// Keep an operation key for an uncertain network response; identical retry uses it.
export async function operation(method,url,body={},userId=''){
 const bytes=new TextEncoder().encode(JSON.stringify([userId,method,url,body]));
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 const key='techfest-operation-'+digest;
 const requestId=body.transactionId||sessionStorage.getItem(key)||crypto.randomUUID();
 sessionStorage.setItem(key,requestId);
 try{const result=await api[method](url,{...body,...(body.transactionId?{}:{requestId})});sessionStorage.removeItem(key);return result;}
 catch(e){if(e.response?.status>=400&&e.response.status<500)sessionStorage.removeItem(key);throw e;}
}
