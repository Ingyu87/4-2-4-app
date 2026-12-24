import { userNickname, currentUserJourney, currentArticleData, currentArticleId, setCurrentUserJourney, setCurrentArticleData, setCurrentArticleId } from './config.js';
import { showResumeModal, repopulateUiForResume, showStep, showView, showModal } from './ui.js';

// 로컬 저장소 로드
export async function loadStateFromLocal() {
    try {
        const journeyData = sessionStorage.getItem(key('readingQuestJourney'));
        const articleData = sessionStorage.getItem(key('readingQuestArticle'));
        const lastStep = sessionStorage.getItem(key('readingQuestLastStep'));

        if (journeyData && articleData && lastStep) {
            const journey = JSON.parse(journeyData);
            const article = JSON.parse(articleData);

            const userWantsToContinue = await showResumeModal(article.title);

            if (userWantsToContinue) {
                console.log("이전 활동 이어서 시작:", lastStep);
                setCurrentUserJourney(journey);
                setCurrentArticleData(article);
                setCurrentArticleId(article.id);

                repopulateUiForResume(lastStep);
                showStep(lastStep);
            } else {
                console.log("이전 활동 삭제");
                clearReading();
                showView("config-view");
            }
        } else {
            showView("config-view");
        }
    } catch (error) {
        console.error("로컬 저장소 로드 오류:", error);
        clearReading();
        showView("config-view");
    }
}

// 로컬 저장소 저장
export function saveStateToLocal(lastStepId) {
    try {
        sessionStorage.setItem(key('readingQuestJourney'), JSON.stringify(currentUserJourney));
        sessionStorage.setItem(key('readingQuestArticle'), JSON.stringify(currentArticleData));
        sessionStorage.setItem(key('readingQuestLastStep'), lastStepId);
        console.log("활동 저장됨:", lastStepId);
    } catch (error) {
        console.error("로컬 저장소 저장 오류:", error);
        showModal("저장 오류", "활동을 브라우저에 저장하는 데 실패했습니다. 새로고침하면 내용이 사라질 수 있습니다.");
    }
}


function key(field){return 'read:'+userNickname+':'+field;}
export function clearReading(){
    for (const item of Object.keys(sessionStorage)) if(item.startsWith('read:'))sessionStorage.removeItem(item);
    for (const item of ['readingQuestJourney','readingQuestArticle','readingQuestLastStep','userNickname']) localStorage.removeItem(item);
}
