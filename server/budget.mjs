import {createHmac,randomBytes} from 'node:crypto'
// No retry and no refund on ambiguous upstream failures.
export async function reserveAI(kind) {
 const secret=process.env.CLASSROOM_BUDGET_SECRET?.trim()
 if(!secret||secret.length!==64||!['short','long','image'].includes(kind))throw Error('budget')
 const stamp=Date.now(),raw='v1|'+kind+'|'+stamp+'|'+randomBytes(16).toString('hex')
 const sign=s=>createHmac('sha256',secret).update(s).digest('hex')
 const r=await fetch('https://learncompass2.vercel.app/api/ai-budget',{
   method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
   headers:{'content-type':'text/plain','x-budget-signature':sign(raw)},body:raw
 })
 if(r.status!==200||(await r.json()).receipt!==sign('ok|'+raw)||Date.now()-stamp>15000||
   Math.floor((Date.now()+32400000)/86400000)!==Math.floor((stamp+32400000)/86400000))throw Error('budget')
 return true
}
export function tier(body,image=false){
 const n=Buffer.byteLength(JSON.stringify(body))
 if(image){
  if(body.model!=='gpt-image-2'||body.size!=='1024x1024'||body.quality!=='low'||(body.n??1)!==1||n>16500)throw Error('budget')
  return 'image'
 }
 if(body.model!=='gpt-4.1-mini'||n>170000||!Number.isInteger(body.max_output_tokens)||(body.max_output_tokens??0)<1||body.max_output_tokens>4000)throw Error('budget')
 return n<=20000?'short':'long'
}
