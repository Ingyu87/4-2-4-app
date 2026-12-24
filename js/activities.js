import { currentArticleId, currentArticleData, currentUserJourney, userNickname, setCurrentArticleId, setCurrentArticleData, setCurrentUserJourney } from './config.js';
import { checkSafety } from './api.js';
import { showModal, showLoading, hideLoading, repopulateUiForResume, showStep, showView, updateNavigationBar } from './ui.js';
import { saveStateToLocal } from './storage.js';
import { buildFeedbackSummaryView } from './feedback.js';
import { generateText } from './api.js';

function isSafetyApiError(status) {
    return typeof status === 'string' && (
        status.startsWith("ERROR:") ||
        status.includes("API 오류") ||
        status.includes("모델")
    );
}

function showSafetyApiErrorModal(status) {
    let message = "안전성 검사 시스템 연결에 실패했습니다. 잠시 후 다시 시도해주세요.";
    if (status === "ERROR:API_KEY_EXPIRED") {
        message = "설정된 AI 키가 만료되었습니다. 새 API 키를 입력한 뒤 다시 시도해주세요.";
    } else if (status === "ERROR:API_KEY_INVALID") {
        message = "AI 키가 유효하지 않습니다. API 키를 확인한 뒤 다시 시도해주세요.";
    } else if (status === "ERROR:MODEL_NOT_FOUND") {
        message = "현재 설정된 AI 모델을 찾을 수 없습니다. 앱에서 자동으로 대체 모델을 시도하도록 수정되었습니다. 새로고침 후 다시 시도해주세요.";
    }
    showModal("API 키 오류", message);
}

// 활동 저장 (안전성 검사 포함)
export async function saveActivity(stage, text, details = {}) {
    if (!currentArticleId || !userNickname) {
        showModal("오류", "사용자 정보 또는 글 정보가 없습니다.");
        return "SAFE";
    }

    const safetyResult = await checkSafety(text);
    if (isSafetyApiError(safetyResult)) {
        showSafetyApiErrorModal(safetyResult);
        return safetyResult;
    }
    if (safetyResult !== "SAFE") {
        // 안전성 검사 실패 시 즉시 모달 표시 (await로 모달이 완전히 표시될 때까지 대기)
        await new Promise((resolve) => {
            showModal("부적절한 내용", `작성한 내용에 부적절한 단어가 포함되어 있습니다. 수정 후 다시 시도해주세요. (사유: ${safetyResult.replace("UNSAFE: ", "")})`);
            // 모달이 표시된 후 약간의 지연을 두어 사용자가 모달을 볼 수 있도록 함
            setTimeout(resolve, 100);
        });
        return safetyResult;
    }

    return "SAFE";
}

// 1단계: 읽기 전
export async function handlePreReadSubmit() {
    const isRevision = !!currentUserJourney.steps['pre-read']; 
    const note = document.getElementById("preread-question").value; 
    if (note.trim() === "") {
        showModal("알림", "내용을 입력해주세요.");
        return;
    }

    showLoading("내용을 검토하고 저장 중입니다...");
    const safetyResult = await saveActivity("pre-read", note, { isRevision });
    hideLoading();
    if (safetyResult !== "SAFE") return;

    if (!isRevision) {
        currentUserJourney.steps['pre-read'] = { note_v1: note, feedback: null, note_v2: null };
    } else {
        currentUserJourney.steps['pre-read'].note_v2 = note;
    }
    
    repopulateUiForResume('step-2-duringread');
    saveStateToLocal('step-2-duringread'); 
    
    // 네비게이션 바 업데이트 (자동 체크 표시)
    updateNavigationBar('step-1-preread');
    
    // 안전성 검사 통과 후 즉시 다음 단계로 이동
    if (!isRevision) {
        showStep('step-2-duringread');
        updateNavigationBar('step-2-duringread');
    } else {
        const nextStep = 'step-7-feedback-summary';
        showStep(nextStep);
        updateNavigationBar(nextStep);
        buildFeedbackSummaryView();
    }
}

// 질문 추가 함수
let questionCounter = 0;
export function addQuestionField() {
    const container = document.getElementById("duringread-questions-container");
    if (!container) {
        console.error("질문 컨테이너를 찾을 수 없습니다.");
        return;
    }
    
    if (!currentArticleData) {
        console.error("글 데이터가 없습니다.");
        return;
    }
    
    const questionId = `question-${questionCounter++}`;
    
    const questionTypes = currentArticleData.type === '설명하는 글'
        ? [
            { value: 'center', label: '중심 내용 찾기' },
            { value: 'new', label: '새롭게 알게 된 사실' },
            { value: 'detail', label: '세부 내용 파악' },
            { value: 'why', label: '이유/원인 찾기' },
            { value: 'other', label: '기타' }
        ]
        : [
            { value: 'opinion', label: '글쓴이의 의견' },
            { value: 'reason', label: '이유의 타당성' },
            { value: 'compare', label: '자신의 생각과 비교' },
            { value: 'critique', label: '비판적 사고' },
            { value: 'other', label: '기타' }
        ];
    
    const questionHtml = `
        <div class="question-item bg-gray-50 p-4 rounded-xl border-2 border-gray-200" data-question-id="${questionId}">
            <div class="flex justify-between items-center mb-2">
                <label class="text-sm font-semibold text-gray-700">질문 종류</label>
                <button class="remove-question text-red-500 hover:text-red-700 text-sm font-semibold" data-question-id="${questionId}">삭제</button>
            </div>
            <select class="question-type w-full px-3 py-2 bg-white border border-gray-300 rounded-lg mb-3 text-sm" data-question-id="${questionId}">
                ${questionTypes.map(type => `<option value="${type.value}">${type.label}</option>`).join('')}
            </select>
            <label class="block text-sm font-semibold text-gray-700 mb-1">질문</label>
            <textarea class="question-text w-full px-3 py-2 bg-white border border-gray-300 rounded-lg mb-3 text-sm" rows="2" placeholder="질문을 입력하세요" data-question-id="${questionId}"></textarea>
            <label class="block text-sm font-semibold text-gray-700 mb-1">답</label>
            <textarea class="question-answer w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm" rows="3" placeholder="질문에 대한 답을 입력하세요" data-question-id="${questionId}"></textarea>
        </div>
    `;
    
    container.insertAdjacentHTML('beforeend', questionHtml);
    
    // 삭제 버튼 이벤트
    const removeBtn = container.querySelector(`.remove-question[data-question-id="${questionId}"]`);
    removeBtn.addEventListener('click', () => {
        const item = container.querySelector(`.question-item[data-question-id="${questionId}"]`);
        if (item) item.remove();
    });
}

// 2단계: 읽기 중
export async function handleDuringReadSubmit() {
    const isRevision = !!currentUserJourney.steps['during-read'];
    const container = document.getElementById("duringread-questions-container");
    const questionItems = container.querySelectorAll('.question-item');
    
    if (questionItems.length === 0) {
        showModal("알림", "최소 하나의 질문을 추가해주세요.");
        return;
    }
    
    const questions = [];
    let allValid = true;
    
    for (const item of questionItems) {
        const questionId = item.dataset.questionId;
        const typeSelect = item.querySelector(`.question-type[data-question-id="${questionId}"]`);
        const questionTextarea = item.querySelector(`.question-text[data-question-id="${questionId}"]`);
        const answerTextarea = item.querySelector(`.question-answer[data-question-id="${questionId}"]`);
        
        if (!typeSelect || !questionTextarea || !answerTextarea) {
            console.error("질문 필드를 찾을 수 없습니다:", questionId);
            continue;
        }
        
        const type = typeSelect.value;
        const question = questionTextarea.value.trim();
        const answer = answerTextarea.value.trim();
        
        if (question === "") {
            showModal("알림", "모든 질문을 입력해주세요.");
            allValid = false;
            break;
        }
        
        questions.push({ type, question, answer });
    }
    
    if (!allValid) return;
    
    // 질문들을 하나의 텍스트로 합치기 (기존 호환성 유지)
    const questionText = questions.map((q, idx) => {
        const typeLabel = currentArticleData.type === '설명하는 글'
            ? { center: '중심 내용', new: '새로운 사실', detail: '세부 내용', why: '이유/원인', other: '기타' }[q.type] || '기타'
            : { opinion: '글쓴이 의견', reason: '이유 타당성', compare: '생각 비교', critique: '비판적 사고', other: '기타' }[q.type] || '기타';
        return `[${typeLabel}] ${q.question}${q.answer ? `\n답: ${q.answer}` : ''}`;
    }).join('\n\n');
    
    showLoading("내용을 검토하고 저장 중입니다...");
    const safetyResult = await saveActivity("during-read", questionText, { isRevision });
    hideLoading();
    if (safetyResult !== "SAFE") return;

    if (!isRevision) {
        currentUserJourney.steps['during-read'] = { 
            v1: questionText, 
            feedback: null, 
            v2: null,
            questions: questions // 질문 배열도 저장
        };
    } else {
        currentUserJourney.steps['during-read'].v2 = questionText;
        currentUserJourney.steps['during-read'].questions = questions;
    }

    repopulateUiForResume('step-3-adjustment');
    saveStateToLocal('step-3-adjustment');
    
    // 네비게이션 바 업데이트 (자동 체크 표시)
    updateNavigationBar('step-2-duringread');
    
    // 안전성 검사 통과 후 즉시 다음 단계로 이동
    if (!isRevision) {
        showStep('step-3-adjustment');
        updateNavigationBar('step-3-adjustment');
    } else {
        const nextStep = 'step-7-feedback-summary';
        showStep(nextStep);
        updateNavigationBar(nextStep);
        buildFeedbackSummaryView();
    }
}

// 3단계: 읽기 조정
export async function handleAdjustmentSubmit() {
    const isRevision = !!currentUserJourney.steps['adjustment'];
    const adjustmentChoice = document.querySelector('input[name="adjustment-choice"]:checked');
    let adjustmentText = "";
    let details = { isRevision };

    if (!adjustmentChoice) {
        showModal("알림", "이해하기 어려운 부분이 있었는지 선택해주세요.");
        return;
    }

    showLoading("내용을 검토하고 저장 중입니다...");

    if (adjustmentChoice.value === "yes") {
        const solution = document.getElementById("adjustment-solution").value;
        if (solution.trim() === "") {
            hideLoading();
            showModal("알림", "어떻게 해결했는지 간단히 적어주세요.");
            return;
        }
        adjustmentText = `(해결 방법) ${solution}`;
        details = { ...details, choice: "yes", solution: solution };
        
        const safetyResult = await saveActivity("adjustment", adjustmentText, details);
        hideLoading();
        if (safetyResult !== "SAFE") return;
        
        if (!isRevision) {
            currentUserJourney.steps['adjustment'] = { choice: "yes", solution_v1: solution, feedback: null, solution_v2: null };
        } else {
            currentUserJourney.steps['adjustment'].solution_v2 = solution;
            currentUserJourney.steps['adjustment'].choice = "yes";
        }

    } else {
        adjustmentText = "특별히 이해하기 어려운 부분 없음.";
        details = { ...details, choice: "no" };
        
        const safetyResult = await saveActivity("adjustment", adjustmentText, details);
        hideLoading();
        if (safetyResult !== "SAFE") return;

        if (!isRevision) {
            currentUserJourney.steps['adjustment'] = { choice: "no" };
        } else {
            currentUserJourney.steps['adjustment'].choice = "no";
        }
    }
    
    repopulateUiForResume('step-4-postread');
    saveStateToLocal('step-4-postread');
    
    // 네비게이션 바 업데이트 (자동 체크 표시)
    updateNavigationBar('step-3-adjustment');
    
    // 안전성 검사 통과 후 즉시 다음 단계로 이동
    if (!isRevision) {
        showStep('step-4-postread');
        updateNavigationBar('step-4-postread');
    } else {
        const nextStep = 'step-7-feedback-summary';
        showStep(nextStep);
        updateNavigationBar(nextStep);
        buildFeedbackSummaryView();
    }
}

// 4단계: 읽기 후
export async function handlePostReadSubmit() {
    const isRevision = !!currentUserJourney.steps['post-read-1'] || !!currentUserJourney.steps['post-read-2'] || !!currentUserJourney.steps['post-read-3'];
    const q1 = document.getElementById("postread-question-1").value;
    const q2 = document.getElementById("postread-question-2").value;
    const q3 = document.getElementById("postread-question-3").value;
    
    if (currentArticleData.type === '설명하는 글') {
        if (q1.trim() === "" && q2.trim() === "") {
            showModal("알림", "활동 내용을 하나 이상 입력해주세요."); return;
        }
    } else { 
        if (q1.trim() === "" && q2.trim() === "" && q3.trim() === "") {
            showModal("알림", "활동 내용을 하나 이상 입력해주세요."); return;
        }
    }

    showLoading("내용을 검토하고 저장 중입니다...");
    const promises = [];
    const details = { isRevision };
    
    // 안전성 검사
    const q1_safety = (q1.trim() !== "") ? await checkSafety(q1) : "SAFE";
    const q2_safety = (q2.trim() !== "") ? await checkSafety(q2) : "SAFE";
    const q3_safety = (q3.trim() !== "" && currentArticleData.type !== '설명하는 글') ? await checkSafety(q3) : "SAFE";
    
    const safetyApiErrors = [q1_safety, q2_safety, q3_safety].filter(isSafetyApiError);
    if (safetyApiErrors.length > 0) {
        hideLoading();
        showSafetyApiErrorModal(safetyApiErrors[0]);
        return;
    }

    if (q1_safety !== "SAFE" || q2_safety !== "SAFE" || q3_safety !== "SAFE") {
        hideLoading();
        const errorMsg = [q1_safety, q2_safety, q3_safety].filter(s => s !== "SAFE").join(", ");
        // 안전성 검사 실패 시 즉시 모달 표시 (await로 모달이 완전히 표시될 때까지 대기)
        await new Promise((resolve) => {
            showModal("부적절한 내용", `작성한 내용에 부적절한 단어가 포함되어 있습니다. 수정 후 다시 시도해주세요. (사유: ${errorMsg.replace("UNSAFE: ", "")})`);
            // 모달이 표시된 후 약간의 지연을 두어 사용자가 모달을 볼 수 있도록 함
            setTimeout(resolve, 100);
        });
        return;
    }

    // 저장 로직
    if (currentArticleData.type === '설명하는 글') {
        if (q1.trim() !== "") {
            if (!isRevision) {
                promises.push(saveActivity("post-read", q1, { ...details, sub_stage: "summary", title: "글 요약하기" }));
                currentUserJourney.steps['post-read-1'] = { title: "글 요약하기", v1: q1, feedback: null, v2: null };
            } else {
                currentUserJourney.steps['post-read-1'] = { ...(currentUserJourney.steps['post-read-1'] || {}), v2: q1, title: "글 요약하기" };
            }
        }
        if (q2.trim() !== "") {
            if (!isRevision) {
                promises.push(saveActivity("post-read", q2, { ...details, sub_stage: "curiosity", title: "더 궁금한 점" }));
                currentUserJourney.steps['post-read-2'] = { title: "더 궁금한 점", v1: q2, feedback: null, v2: null };
            } else {
                 currentUserJourney.steps['post-read-2'] = { ...(currentUserJourney.steps['post-read-2'] || {}), v2: q2, title: "더 궁금한 점" };
            }
        }
    } else { 
        if (q1.trim() !== "") {
            if (!isRevision) {
                promises.push(saveActivity("post-read", q1, { ...details, sub_stage: "comparison", title: "글쓴이와 내 의견 비교하기" }));
                currentUserJourney.steps['post-read-1'] = { title: "글쓴이와 내 의견 비교하기", v1: q1, feedback: null, v2: null };
            } else {
                currentUserJourney.steps['post-read-1'] = { ...(currentUserJourney.steps['post-read-1'] || {}), v2: q1, title: "글쓴이와 내 의견 비교하기" };
            }
        }
        if (q2.trim() !== "") {
            if (!isRevision) {
                promises.push(saveActivity("post-read", q2, { ...details, sub_stage: "reflection", title: "생각의 변화/발전" }));
                currentUserJourney.steps['post-read-2'] = { title: "생각의 변화/발전", v1: q2, feedback: null, v2: null };
            } else {
                 currentUserJourney.steps['post-read-2'] = { ...(currentUserJourney.steps['post-read-2'] || {}), v2: q2, title: "생각의 변화/발전" };
            }
        }
        if (q3.trim() !== "") {
            if (!isRevision) {
                promises.push(saveActivity("post-read", q3, { ...details, sub_stage: "opinion", title: "주제에 대한 나의 생각" }));
                currentUserJourney.steps['post-read-3'] = { title: "주제에 대한 나의 생각", v1: q3, feedback: null, v2: null };
            } else {
                currentUserJourney.steps['post-read-3'] = { ...(currentUserJourney.steps['post-read-3'] || {}), v2: q3, title: "주제에 대한 나의 생각" };
            }
        }
    }

    if (!isRevision) {
        await Promise.all(promises);
    }
    
    hideLoading();
    repopulateUiForResume('step-7-feedback-summary'); 
    saveStateToLocal('step-7-feedback-summary'); 
    
    // 네비게이션 바 업데이트 (자동 체크 표시)
    updateNavigationBar('step-4-postread');
    
    // 모든 필수 단계 완료 시 피드백 요약 화면으로 이동
    buildFeedbackSummaryView(); 
    showStep('step-7-feedback-summary');
    updateNavigationBar('step-7-feedback-summary');
}

// 글 생성 핸들러
export async function handleGenerateContent(practice=false) {
    practice=practice===true;
    sessionStorage.setItem("read:mode",practice?"practice":"ai");

    const type = practice ? "설명하는 글" : document.getElementById("article-type").value;
    const difficulty = document.getElementById("article-difficulty").value;
    const topic = document.getElementById("article-topic").value; 

    // 주제 안전성 검사
    if (topic.trim() !== "") {
        showLoading("주제를 검토 중입니다...");
        const safetyResult = await checkSafety(topic);
        if (isSafetyApiError(safetyResult)) {
            hideLoading();
            showSafetyApiErrorModal(safetyResult);
            return;
        }
        if (safetyResult !== "SAFE") {
            hideLoading();
            showModal("부적절한 주제", `입력한 주제에 부적절한 단어가 포함되어 있습니다. 수정 후 다시 시도해주세요. (사유: ${safetyResult.replace("UNSAFE: ", "")})`);
            return;
        }
    }

    showLoading("AI가 글을 만들고 있어요...");

    try {
        const textData = practice ? {
            title:'비가 그친 뒤에도 숲에서 빗소리가 나는 까닭',
            body:'비가 그쳤어요. 운동장에는 햇볕이 드는데 숲에서는 아직도 빗방울 떨어지는 소리가 나요. 숲 위에서만 비가 오는 걸까요?\n\n비가 내리면 먼저 나뭇잎이 물방울을 받아요. 일부는 줄기를 따라 흐르고 일부는 잎 위에 머물지요. 비가 멎어도 잎 위의 물방울은 한동안 남아요.\n\n바람이 잎을 흔들면 물방울이 낮은 잎으로 떨어져요. 다른 물방울과 만나 무거워지면 땅까지 떨어져요. 그래서 숲에서는 비가 그친 뒤에도 한동안 빗소리를 들을 수 있답니다.'
        } : await generateText(type, topic);

        // 랜덤 ID 생성
        const newArticleId = 'article_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        setCurrentArticleId(newArticleId);

        setCurrentArticleData({ 
            ...textData, 
            type, 
            difficulty, 
            id: newArticleId 
        });

        setCurrentUserJourney({
            articleTitle: textData.title,
            articleBody: textData.body,
            articleType: type,
            steps: {} 
        });

        repopulateUiForResume('step-1-preread');
        saveStateToLocal('step-1-preread');

        hideLoading();
        showStep("step-1-preread");

    } catch (error) {
        console.error("콘텐츠 생성 오류:", error);
        hideLoading();
        showModal("AI 생성 오류", "글을 만들지 못했어요. 예시 글을 읽거나 잠시 뒤 다시 시도해 주세요.");
        showView("config-view");
    }
}

