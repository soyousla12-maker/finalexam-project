import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Hash,
  Heart,
  Link2,
  Loader2,
  RotateCcw,
  Send,
  Settings,
  Table2,
  User,
  X,
} from 'lucide-react';
import { FINAL_QUIZ_QUESTIONS } from '../data/lessons';
import {
  APPS_SCRIPT_TEMPLATE,
  buildSheetPayload,
  getConfiguredWebhookUrl,
  getEnvWebhookUrl,
  saveWebhookUrl,
  SheetSubmitResult,
  submitToGoogleSheets,
  testGoogleSheetsConnection,
} from '../services/googleSheets';

interface FinalQuizViewProps {
  onGoPlayground?: () => void;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const FinalQuizView: React.FC<FinalQuizViewProps> = ({ onGoPlayground }) => {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showSubmitForm, setShowSubmitForm] = useState(false);
  const [department, setDepartment] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [submitDate, setSubmitDate] = useState(getTodayDateString);
  const [praiseComment1, setPraiseComment1] = useState('');
  const [praiseComment2, setPraiseComment2] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [submittedRecord, setSubmittedRecord] = useState<{
    department: string;
    studentId: string;
    studentName: string;
    submitDate: string;
    praiseComment1: string;
    praiseComment2: string;
    selectedSummary: { number: number; choice: number }[];
    sheetResult: SheetSubmitResult;
  } | null>(null);

  // Google Sheets configuration modal state
  const [webhookUrl, setWebhookUrl] = useState<string>(() => getConfiguredWebhookUrl());
  const [isSheetModalOpen, setIsSheetModalOpen] = useState(false);
  const [draftUrl, setDraftUrl] = useState<string>(() => getConfiguredWebhookUrl());
  const [copiedScript, setCopiedScript] = useState(false);
  const [testState, setTestState] = useState<{
    loading: boolean;
    ok?: boolean;
    message?: string;
  }>({ loading: false });

  const total = FINAL_QUIZ_QUESTIONS.length;
  const answeredCount = Object.keys(answers).length;
  const isSheetConnected = Boolean(webhookUrl.trim());

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    if (submittedRecord) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    if (formError) setFormError(null);
  };

  const handleOpenSubmitForm = () => {
    setShowSubmitForm(true);
    setFormError(null);
  };

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (answeredCount < total) {
      setFormError(`5문제를 모두 선택한 뒤 제출해 주세요. (현재 ${answeredCount}/${total}문제 선택됨)`);
      return;
    }
    if (!department.trim()) {
      setFormError('학과를 입력해 주세요.');
      return;
    }
    if (!studentId.trim()) {
      setFormError('학번을 입력해 주세요.');
      return;
    }
    if (!studentName.trim()) {
      setFormError('이름을 입력해 주세요.');
      return;
    }
    if (!submitDate.trim()) {
      setFormError('날짜를 입력해 주세요.');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);

    const payload = buildSheetPayload(
      FINAL_QUIZ_QUESTIONS,
      answers,
      department,
      studentId,
      studentName,
      submitDate,
      praiseComment1,
      praiseComment2
    );

    const sheetResult = await submitToGoogleSheets(payload, webhookUrl);
    setIsSubmitting(false);

    if (sheetResult.status === 'error') {
      setFormError(sheetResult.message);
      return;
    }

    const selectedSummary = FINAL_QUIZ_QUESTIONS.map((q, idx) => ({
      number: idx + 1,
      choice: (answers[q.id] ?? 0) + 1,
    }));

    setSubmittedRecord({
      department: department.trim(),
      studentId: studentId.trim(),
      studentName: studentName.trim(),
      submitDate,
      praiseComment1: praiseComment1.trim(),
      praiseComment2: praiseComment2.trim(),
      selectedSummary,
      sheetResult,
    });
  };

  const handleReset = () => {
    setAnswers({});
    setShowSubmitForm(false);
    setDepartment('');
    setStudentId('');
    setStudentName('');
    setSubmitDate(getTodayDateString());
    setPraiseComment1('');
    setPraiseComment2('');
    setFormError(null);
    setSubmittedRecord(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSheetModal = () => {
    setDraftUrl(webhookUrl);
    setTestState({ loading: false });
    setCopiedScript(false);
    setIsSheetModalOpen(true);
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      setTestState({
        loading: false,
        ok: false,
        message: '클립보드 복사에 실패했습니다. 코드 영역을 직접 드래그해 복사해 주세요.',
      });
    }
  };

  const handleTestConnection = async () => {
    setTestState({ loading: true });
    const res = await testGoogleSheetsConnection(draftUrl);
    setTestState({ loading: false, ok: res.ok, message: res.message });
  };

  const handleSaveSheetUrl = () => {
    const cleaned = draftUrl.trim();
    saveWebhookUrl(cleaned);
    const effective = cleaned || getEnvWebhookUrl();
    setWebhookUrl(effective);
    setIsSheetModalOpen(false);
  };

  return (
    <div className="lesson-root final-quiz-root">
      <header className="lesson-header">
        <div className="lesson-header-top">
          <div className="lesson-badges">
            <span className="lesson-num-badge">FINAL QUIZ</span>
            <span className="lesson-tag-badge">객관식 5문제 · 제출용</span>
          </div>

          <div className="fq-header-actions">
            <button
              type="button"
              className={`fq-sheet-pill ${isSheetConnected ? 'connected' : 'pending'}`}
              onClick={openSheetModal}
              title="구글 스프레드시트 연동 설정 열기"
            >
              <Table2 size={14} />
              <span>{isSheetConnected ? '구글 시트 연결됨' : '구글 시트 연결 설정'}</span>
              <Settings size={13} />
            </button>

            {answeredCount > 0 && (
              <button type="button" className="btn btn-ghost" onClick={handleReset}>
                <RotateCcw size={14} />
                초기화
              </button>
            )}
          </div>
        </div>

        <h1 className="lesson-title">
          <ClipboardCheck size={25} style={{ verticalAlign: 'middle', marginRight: 8 }} />
          마무리 확인 문제 (객관식 5문제)
        </h1>
        <p className="lesson-subtitle">
          5문제를 모두 읽고 알맞은 보기를 고른 뒤, 맨 아래 <strong>제출</strong> 버튼을 눌러 학번·이름·날짜를 입력하면 구글 스프레드시트에 자동 저장됩니다. (정답은 화면에 공개되지 않습니다.)
        </p>
      </header>

      {/* Progress Strip (no answer leak) */}
      <div className="fq-score-bar">
        <div className="fq-score-stats">
          <span className="fq-stat-pill">
            선택 현황: <strong>{answeredCount}</strong> / {total}문제
          </span>
          <span className="fq-stat-pill">
            {submittedRecord
              ? '제출 완료됨'
              : answeredCount === total
                ? '모두 선택 완료! 아래 제출 버튼을 눌러주세요'
                : '모든 문항을 선택해 주세요'}
          </span>
        </div>
        <div className="fq-progress-track">
          <div
            className="fq-progress-fill"
            style={{ width: `${Math.round((answeredCount / total) * 100)}%` }}
          />
        </div>
      </div>

      {/* 5 Multiple-Choice Questions (NO correct/wrong feedback or answer key) */}
      <div className="fq-questions-list">
        {FINAL_QUIZ_QUESTIONS.map((q, idx) => {
          const chosen = answers[q.id];
          const isSelectedAny = chosen !== undefined;

          return (
            <article key={q.id} className="fq-card">
              <div className="fq-card-head">
                <div className="fq-card-badges">
                  <span className="quiz-num">문제 {idx + 1}</span>
                  <span className="fq-topic-pill">{q.topic}</span>
                </div>
                {isSelectedAny && (
                  <span className="fq-status-tag selected">
                    <Check size={13} />
                    {chosen + 1}번 선택됨
                  </span>
                )}
              </div>

              <h2 className="fq-question">{q.question}</h2>

              {q.codeSnippet && <pre className="quiz-code">{q.codeSnippet}</pre>}

              <div className="fq-options-grid">
                {q.options.map((opt, optIdx) => {
                  const isChosen = chosen === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      className={`quiz-opt ${isChosen ? 'selected' : ''}`}
                      onClick={() => handleSelectOption(q.id, optIdx)}
                      disabled={Boolean(submittedRecord)}
                    >
                      <span className="quiz-opt-idx">{optIdx + 1}</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>

      {/* End-of-Questions Submit Action & Student Info Form */}
      <section className="fq-submit-section">
        {!showSubmitForm && !submittedRecord && (
          <div className="fq-submit-trigger-card">
            <div className="fq-submit-trigger-text">
              <strong>모든 문제를 풀었나요?</strong>
              <span>제출 버튼을 누르면 학과, 학번, 이름, 날짜를 입력하는 칸이 나타납니다.</span>
            </div>
            <button
              type="button"
              className="btn btn-primary fq-submit-btn"
              onClick={handleOpenSubmitForm}
            >
              <Send size={15} />
              제출
            </button>
          </div>
        )}

        {showSubmitForm && !submittedRecord && (
          <form className="fq-info-form" onSubmit={handleConfirmSubmit}>
            <div className="fq-info-form-head">
              <h3>제출자 정보 입력</h3>
              <p>
                학과, 학번, 이름, 날짜를 입력한 뒤 제출하면 선택한 답안과 함께 구글 스프레드시트에 기록됩니다.
              </p>
            </div>

            <div className="fq-fields-grid">
              <label className="fq-field">
                <span className="fq-field-label">
                  <Building2 size={14} /> 학과
                </span>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="예: 컴퓨터공학과"
                  disabled={isSubmitting}
                />
              </label>

              <label className="fq-field">
                <span className="fq-field-label">
                  <Hash size={14} /> 학번
                </span>
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="예: 20261234"
                  disabled={isSubmitting}
                />
              </label>

              <label className="fq-field">
                <span className="fq-field-label">
                  <User size={14} /> 이름
                </span>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="예: 홍길동"
                  disabled={isSubmitting}
                />
              </label>

              <label className="fq-field">
                <span className="fq-field-label">
                  <Calendar size={14} /> 날짜
                </span>
                <input
                  type="date"
                  value={submitDate}
                  onChange={(e) => setSubmitDate(e.target.value)}
                  disabled={isSubmitting}
                />
              </label>
            </div>

            <div className="fq-comments-grid">
              <label className="fq-field">
                <span className="fq-field-label">
                  <Heart size={14} className="fq-heart-icon" /> 웹앱 칭찬 코멘트 1
                </span>
                <textarea
                  className="fq-comment-textarea"
                  rows={2}
                  value={praiseComment1}
                  onChange={(e) => setPraiseComment1(e.target.value)}
                  placeholder="예: 메모리 참조 화살표 시각화가 이해하기 쉬웠어요!"
                  disabled={isSubmitting}
                />
              </label>

              <label className="fq-field">
                <span className="fq-field-label">
                  <Heart size={14} className="fq-heart-icon" /> 웹앱 칭찬 코멘트 2
                </span>
                <textarea
                  className="fq-comment-textarea"
                  rows={2}
                  value={praiseComment2}
                  onChange={(e) => setPraiseComment2(e.target.value)}
                  placeholder="예: 함수의 swap과 리스트·딕셔너리 설명이 한눈에 들어왔어요!"
                  disabled={isSubmitting}
                />
              </label>
            </div>

            {!isSheetConnected && (
              <div className="fq-sheet-warn-inline">
                <AlertCircle size={15} />
                <span>
                  현재 구글 스프레드시트 URL이 연결되지 않았습니다.{' '}
                  <button type="button" className="fq-link-btn" onClick={openSheetModal}>
                    여기서 연결 설정
                  </button>
                  을 먼저 하시면 제출 즉시 시트에 저장됩니다.
                </span>
              </div>
            )}

            {formError && <div className="fq-form-error">{formError}</div>}

            <div className="fq-form-actions">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={isSubmitting}
                onClick={() => {
                  setShowSubmitForm(false);
                  setFormError(null);
                }}
              >
                닫기
              </button>
              <button type="submit" className="btn btn-emerald" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
                {isSubmitting ? '구글 시트 저장 중...' : '제출 완료하기'}
              </button>
            </div>
          </form>
        )}

        {submittedRecord && (
          <div className="fq-receipt-card">
            <div className="fq-receipt-head">
              <div className="fq-receipt-badge">제출 완료</div>
              <h3>답안 제출이 기록되었습니다.</h3>
            </div>

            <div
              className={`fq-sheet-status-banner ${submittedRecord.sheetResult.status === 'not-configured' ? 'warn' : 'ok'
                }`}
            >
              {submittedRecord.sheetResult.status === 'not-configured' ? (
                <AlertCircle size={16} />
              ) : (
                <CheckCircle2 size={16} />
              )}
              <span>{submittedRecord.sheetResult.message}</span>
              {submittedRecord.sheetResult.status === 'not-configured' && (
                <button type="button" className="fq-link-btn" onClick={openSheetModal}>
                  지금 URL 연결하기
                </button>
              )}
            </div>

            <div className="fq-receipt-meta">
              <div>
                <span>학과</span>
                <strong>{submittedRecord.department}</strong>
              </div>
              <div>
                <span>학번</span>
                <strong>{submittedRecord.studentId}</strong>
              </div>
              <div>
                <span>이름</span>
                <strong>{submittedRecord.studentName}</strong>
              </div>
              <div>
                <span>날짜</span>
                <strong>{submittedRecord.submitDate}</strong>
              </div>
            </div>

            <div className="fq-receipt-answers">
              <span className="fq-receipt-sub">내가 선택한 보기</span>
              <div className="fq-receipt-pills">
                {submittedRecord.selectedSummary.map((item) => (
                  <span key={item.number} className="fq-receipt-pill">
                    {item.number}번: <strong>{item.choice}번</strong>
                  </span>
                ))}
              </div>
            </div>

            {(submittedRecord.praiseComment1 || submittedRecord.praiseComment2) && (
              <div className="fq-receipt-comments">
                <span className="fq-receipt-sub">남긴 칭찬 코멘트</span>
                {submittedRecord.praiseComment1 && (
                  <div className="fq-receipt-comment-item">
                    <strong>코멘트 1</strong>
                    <p>{submittedRecord.praiseComment1}</p>
                  </div>
                )}
                {submittedRecord.praiseComment2 && (
                  <div className="fq-receipt-comment-item">
                    <strong>코멘트 2</strong>
                    <p>{submittedRecord.praiseComment2}</p>
                  </div>
                )}
              </div>
            )}

            <div className="fq-form-actions">
              <button type="button" className="btn btn-outline" onClick={handleReset}>
                <RotateCcw size={14} />
                다시 풀기
              </button>
              {onGoPlayground && (
                <button type="button" className="btn btn-primary" onClick={onGoPlayground}>
                  자유 실습실로 이동 →
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Google Sheets Webhook Setup Modal */}
      {isSheetModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setIsSheetModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-panel fq-sheet-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <Table2 size={20} />
                <h2>구글 스프레드시트 연결 설정 (Apps Script)</h2>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setIsSheetModalOpen(false)}
                aria-label="닫기"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <ol className="fq-guide-steps">
                <li>
                  저장할 구글 스프레드시트를 열고 상단 메뉴에서{' '}
                  <strong>확장 프로그램 → Apps Script</strong>를 클릭하세요.
                </li>
                <li>
                  기존 내용을 모두 지우고 아래 스크립트를 붙여넣은 뒤 저장(Ctrl+S)하세요.
                </li>
                <li>
                  오른쪽 위 <strong>배포 → 새 배포 → 유형 선택: 웹 앱</strong>에서{' '}
                  <strong>액세스 권한이 있는 사용자: 모든 사용자</strong>로 설정하고 배포하세요.
                </li>
                <li>생성된 <strong>웹 앱 URL</strong>을 아래 입력칸에 붙여넣고 저장하세요.</li>
              </ol>

              <div className="fq-script-box">
                <div className="fq-script-head">
                  <span>google-apps-script/Code.gs</span>
                  <button type="button" className="btn btn-ghost fq-copy-btn" onClick={handleCopyScript}>
                    {copiedScript ? <Check size={13} /> : <Copy size={13} />}
                    {copiedScript ? '복사됨!' : '코드 복사'}
                  </button>
                </div>
                <pre>{APPS_SCRIPT_TEMPLATE}</pre>
              </div>

              <div className="fq-url-field">
                <label htmlFor="gsheet-url-input">
                  <Link2 size={14} /> Apps Script 웹 앱 URL
                </label>
                <div className="fq-url-row">
                  <input
                    id="gsheet-url-input"
                    type="url"
                    value={draftUrl}
                    onChange={(e) => {
                      setDraftUrl(e.target.value);
                      setTestState({ loading: false });
                    }}
                    placeholder="https://script.google.com/macros/s/.../exec"
                  />
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleTestConnection}
                    disabled={testState.loading}
                  >
                    {testState.loading ? <Loader2 size={14} className="spin" /> : '연결 테스트'}
                  </button>
                </div>
                {testState.message && (
                  <div className={`fq-test-msg ${testState.ok ? 'ok' : 'err'}`}>
                    {testState.message}
                  </div>
                )}
              </div>

              <div className="fq-form-actions">
                {draftUrl && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setDraftUrl('');
                      saveWebhookUrl('');
                      setWebhookUrl(getEnvWebhookUrl());
                      setTestState({ loading: false });
                    }}
                  >
                    연결 해제
                  </button>
                )}
                <button type="button" className="btn btn-primary" onClick={handleSaveSheetUrl}>
                  저장하고 적용하기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
