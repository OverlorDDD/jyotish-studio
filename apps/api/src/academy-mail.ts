/** No transport is enabled by the preview flag alone. Never log email content or credentials. */
export function academyMailReady(env:NodeJS.ProcessEnv=process.env){return env.ACADEMY_MAIL_ENABLED==='1'&&!!env.RESEND_API_KEY?.trim()&&!!env.RESEND_FROM_EMAIL?.trim()&&!/[\r\n]/.test(env.RESEND_FROM_EMAIL||'');}
export async function sendAcademyMail(message:object,key:string,env:NodeJS.ProcessEnv=process.env,fetcher:typeof fetch=fetch){
 if(!academyMailReady(env)||!/^academy-[a-zA-Z0-9-]{1,120}$/.test(key))throw new Error('ACADEMY_MAIL_DISABLED');
 const r=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+env.RESEND_API_KEY,'Idempotency-Key':key},body:JSON.stringify({...message,from:env.RESEND_FROM_EMAIL}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw new Error('ACADEMY_MAIL_FAILED');
 const value=await r.json() as {id?:unknown};if(typeof value.id!=='string'||!value.id||value.id.length>100)throw new Error('ACADEMY_MAIL_FAILED');return value.id;
}
