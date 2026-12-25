import {escapeText} from './format.js'
import {finishLesson} from './pass.js'
import { userNickname, setUserNickname, currentUserJourney, currentArticleData, currentArticleId, setCurrentUserJourney, setCurrentArticleData, setCurrentArticleId } from './config.js';

import { clearReading, loadStateFromLocal, saveStateToLocal } from './storage.js';
import { showView, showStep, showLoading, hideLoading, showModal, closeModal, showHint, updateNavigationBar } from './ui.js';
import { handleGenerateContent, handlePreReadSubmit, handleDuringReadSubmit, handleAdjustmentSubmit, handlePostReadSubmit, addQuestionField } from './activities.js';
import { buildFeedbackSummaryView as originalBuildFeedbackSummaryView, handleGetAllFeedback, handleEditStep } from './feedback.js';
import { buildReport, downloadReport } from './report.js';

function initializeApp(){
    showView('login-view');
    document.querySelector('.resume-option').hidden=!sessionStorage.getItem('read:owner');
    document.getElementById('end-session').onclick=()=>{
        if(confirm('이 기기에 저장된 읽기 활동을 지우고 끝낼까요?')){clearReading();finishLesson();location.reload();}
    };
    document.getElementById('practice-text').onclick=()=>handleGenerateContent(true);
}

function initAdjustmentRadios() {
    const adjustmentRadios = document.querySelectorAll('input[name="adjustment-choice"]');
    const solutionGroup = document.getElementById('adjustment-solution-group');
    if (!adjustmentRadios.length || !solutionGroup) {
        console.warn("Adjustment radios not found yet, will retry on DOM load.");
        return;
    }
    adjustmentRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            solutionGroup.classList.toggle('hidden', e.target.value === 'no');
        });
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    initAdjustmentRadios(); 

    document.getElementById("login-button").addEventListener("click", async () => {
        const nickname = document.getElementById("nickname-input").value;
        
        if (nickname.trim() === "") {
            showModal("알림", "번호를 입력해주세요.");
            return;
        }

        if(!/^[1-9][0-9]{0,2}$/.test(nickname)){showModal('번호 확인','1부터 999까지 숫자로 입력해 주세요.');return;}
        if(!document.getElementById('own-device').checked||sessionStorage.getItem('read:owner')!==nickname)clearReading();
        sessionStorage.setItem('read:owner',nickname);
        setUserNickname(nickname);
        document.getElementById('end-session').hidden=false;
        loadStateFromLocal();
    });

    document.getElementById("generate-button").addEventListener("click", handleGenerateContent);
    document.getElementById("preread-submit").addEventListener("click", handlePreReadSubmit);
    document.getElementById("duringread-submit").addEventListener("click", handleDuringReadSubmit);
    document.getElementById("duringread-add-question").addEventListener("click", addQuestionField);
    document.getElementById("adjustment-submit").addEventListener("click", handleAdjustmentSubmit);
    document.getElementById("postread-submit").addEventListener("click", handlePostReadSubmit);
    document.getElementById("preread-hint").addEventListener("click", () => showHint('pre'));
    document.getElementById("duringread-hint").addEventListener("click", () => showHint('during'));
    document.getElementById("postread-hint").addEventListener("click", () => showHint('post'));

    document.getElementById("generate-report-button").addEventListener("click", async () => {
        const journey = currentUserJourney;
        const allRequiredStepsCompleted = 
            journey.steps?.['pre-read']?.note_v1 && 
            journey.steps?.['during-read']?.v1 && 
            journey.steps?.['adjustment']?.choice && 
            (journey.steps?.['post-read-1']?.v1 || journey.steps?.['post-read-2']?.v1 || journey.steps?.['post-read-3']?.v1);
        
        if (!allRequiredStepsCompleted) {
            showModal("알림", "모든 활동(읽기 전, 읽기 중, 읽기 점검, 읽기 후)을 완료한 후에 보고서를 생성할 수 있습니다.");
            return;
        }
        
        showLoading("AI 선생님이 최종 보고서를 작성하는 중입니다...");
        try {
            await buildReport();
            showStep('step-6-report');
            updateNavigationBar('step-6-report');
        } catch (error) {
            console.error("보고서 생성 오류:", error);
            showModal("오류", "최종 평가 보고서를 생성하는 데 실패했습니다.");
        }
        hideLoading();
    });
    

    document.getElementById("feedback-get-all-button").addEventListener("click", handleGetAllFeedback);

    document.getElementById("download-report-button").addEventListener("click", downloadReport);
    

    document.getElementById("restart-button-report").addEventListener("click", () => {
        clearReading();
        sessionStorage.setItem("read:owner",userNickname);
        setCurrentUserJourney({});
        setCurrentArticleData(null);
        setCurrentArticleId(null);
        showView("config-view");
    });
    
    document.addEventListener('click', (event) => {
        const navStepBtn = event.target.closest('.nav-step-btn');
        if (navStepBtn) {
            const stepId = navStepBtn.dataset.step;
            if (stepId) {
                showStep(stepId);
            }
        }
    });

    document.addEventListener('click', (event) => {
        const viewArticleButton = event.target.closest('.btn-view-article');
        const viewArticleInEditButton = event.target.closest('.btn-view-article-in-edit');
        
        if (viewArticleButton || viewArticleInEditButton) {
            if (currentArticleData && currentArticleData.body) {
                const articleHtml = currentArticleData.body.split('\n\n').map(p => `<p>${escapeText(p)}</p>`).join('');
                showModal(
                    `📖 ${currentArticleData.title}`, 
                    `<div class="prose max-w-none bg-gray-50 p-4 rounded-lg text-base max-h-60 overflow-y-auto">${articleHtml}</div>`
                );
            } else {
                showModal("오류", "글 내용을 불러올 수 없습니다.");
            }
            return;
        }

        if (event.target.classList.contains('btn-close-modal')) {
            closeModal();
        }
        if (event.target.classList.contains('edit-modal-backdrop')) {
            document.getElementById("edit-modal").classList.add("hidden");
        }
        const editButton = event.target.closest('.btn-edit-step');
        if (editButton) {
            const stepId = editButton.dataset.editStep;
            const stepKey = editButton.dataset.stepKey;
            handleEditStep(stepId, stepKey);
        }
    });
});
