import {createHmac,randomBytes} from 'node:crypto'
// No retry and no refund on ambiguous upstream failures.
export async function reserveAI(kind,pass="") {
 const secret=process.env.CLASSROOM_BUDGET_SECRET?.trim()
 if(!secret||secret.length!==64||!['short','long','image'].includes(kind))throw Error('budget')
 if(pass&&!/^cl1\.[0-9a-f]{24}\.[0-9a-f]{24}\.\d{13}\.\d{13}\.[0-9a-f]{64}$/.test(pass))throw Error('lesson')
 const stamp=Date.now(),raw='v3|'+kind+'|'+stamp+'|'+randomBytes(16).toString('hex')+ '|'+(pass||'-')+'|reading|s'
 const sign=s=>createHmac('sha256',secret).update(s).digest('hex')
 const r=await fetch('https://learncompass2.vercel.app/api/ai-budget',{
   method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
   headers:{'content-type':'text/plain','x-budget-signature':sign(raw)},body:raw
 })
 if(r.status===429){
  const d=await r.json()
  throw Error(['daily','paused','lesson','allowance'].includes(d.reason)?d.reason:'budget')
 }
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

export function reason(e){
 return ({paused:'지금은 선생님이 AI 사용을 잠시 멈췄어요.',daily:'오늘 쓸 수 있는 AI 이용량을 모두 썼어요. 내일 다시 이용해 주세요.',lesson:'인규 AI 월드에서 선생님이 연 수업으로 들어와 주세요.',allowance:'오늘 내게 주어진 횟수나 학급 이용량을 모두 썼어요.',budget:'지금은 AI 이용량을 확인할 수 없어요.'})[e?.message]||''
}
