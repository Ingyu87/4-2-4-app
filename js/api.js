import {lessonHeaders} from './pass.js'
async function send(operation,...args){
    const response=await fetch('/api/reading',{method:'POST',headers:{'Content-Type':'application/json',...lessonHeaders()},body:JSON.stringify({operation,args})});
    const result=await response.json();
    if(result.limited){if(confirm(result.error+'\n지금까지 쓴 글을 그대로 두고 혼자 읽기로 이어 갈까요?')){sessionStorage.setItem('read:mode','practice');return null}}
    if(!response.ok||!result.value)throw Error(result.error||'AI 답변을 받지 못했습니다.');
    return result.value;
}

export function checkSafety(text){
 if(/01[016789][-\s]?\d{3,4}[-\s]?\d{4}|[\w.-]+@[\w.-]+\.[A-Za-z]+/.test(text))return 'UNSAFE: 연락처는 지워 주세요.'
 return 'SAFE'
}
export const local=()=>sessionStorage.getItem('read:mode')==='practice'
const tips={'pre-read':'제목을 처음 봤을 때 떠올린 생각과 글의 내용을 비교해 보세요.','during-read':'질문에 답할 수 있는 문장을 글 속에서 찾아보세요.','adjustment':'다음에도 같은 방법으로 어려운 부분을 해결할 수 있을까요?'}
export async function batchFeedback(jobs,type){
 const notes=local()?null:await send('batchFeedback',jobs.map(j=>({text:j.v1,stage:j.stage})),type)
 return notes||jobs.map(j=>'스스로 확인하기\n'+(tips[j.stage]||'내 생각을 뒷받침하는 문장을 글 속에서 찾아보세요.'))
}
export async function getAIReportEvaluation(journey,type){
 const result=local()?null:await send('getAIReportEvaluation',{articleTitle:journey.articleTitle,steps:journey.steps},type)
 return result||'읽기 전과 후에 생각이 어떻게 달라졌나요? 그 까닭을 글에서 한 문장 찾아 써 보세요.'
}
export const generateText=(type,topic,difficulty)=>send('generateText',type,topic,difficulty)
