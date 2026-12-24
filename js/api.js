async function send(operation,...args){
    const response=await fetch('/api/reading',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation,args})});
    const result=await response.json();
    if(!response.ok||!result.value)throw Error(result.error||'AI 답변을 받지 못했습니다.');
    return result.value;
}
export async function checkSafety(text){
    if (sessionStorage.getItem('read:mode')==='practice') return 'SAFE';
    try {return await send('checkSafety',text);} catch {return 'ERROR:SAFETY_API';}
}
const local=()=>sessionStorage.getItem('read:mode')==='practice';
export const getAIFeedback=(...args)=>local()?'스스로 확인하기\n내가 쓴 질문에 답할 수 있는 문장에 밑줄을 그어 보세요. 글에 없는 내용은 어느 자료에서 찾을지 생각해 보세요.':send('getAIFeedback',...args);
export const getAIReportEvaluation=(journey,type)=>local()?'스스로 확인하기\n읽기 전과 후에 생각이 어떻게 달라졌나요? 그 까닭을 글에서 한 문장 찾아 써 보세요.':send('getAIReportEvaluation',{articleTitle:journey.articleTitle,steps:journey.steps},type);
export const generateText=(type,topic)=>send('generateText',type,topic);
