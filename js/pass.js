const key='ig.lesson'
const m=location.hash.match(/^#igpass=(cl1\.[0-9a-f]{24}\.[0-9a-f]{24}\.\d{13}\.\d{13}\.[0-9a-f]{64})$/)
let ticket=''
if(m)history.replaceState(history.state,'',location.pathname+location.search)
try{ticket=m?.[1]||sessionStorage.getItem(key)||'';if(m)sessionStorage.setItem(key,ticket)}catch{ticket=m?.[1]||''}
export function finishLesson(){ticket='';try{sessionStorage.removeItem(key)}catch{}}
export function lessonHeaders(){return ticket?{'x-ig-pass':ticket}:{}}
