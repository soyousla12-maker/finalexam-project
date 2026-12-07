import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  HelpCircle,
  Lightbulb,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Lesson } from '../data/lessons';
import { CodePlayground } from './CodePlayground';

interface LessonViewProps {
  lesson: Lesson;
  isCompleted: boolean;
  onToggleComplete: (id: string) => void;
  onNextLesson?: () => void;
  hasNext: boolean;
  nextLabel?: string;
}

export const LessonView: React.FC<LessonViewProps> = ({
  lesson,
  isCompleted,
  onToggleComplete,
  onNextLesson,
  hasNext,
  nextLabel,
}) => {
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    setScenarioIdx(0);
    setSelectedAnswers({});
  }, [lesson.id]);

  const activeScenario = lesson.scenarios[scenarioIdx] ?? lesson.scenarios[0];

  return (
    <div className="lesson-root">
      {/* Header */}
      <header className="lesson-header">
        <div className="lesson-header-top">
          <div className="lesson-badges">
            <span className="lesson-num-badge">UNIT {lesson.number}</span>
            <span className="lesson-tag-badge">{lesson.tag}</span>
          </div>
          <button
            type="button"
            className={`btn-complete ${isCompleted ? 'completed' : ''}`}
            onClick={() => onToggleComplete(lesson.id)}
          >
            <CheckCircle2 size={16} />
            {isCompleted ? '학습 완료됨' : '학습 완료 표시'}
          </button>
        </div>
        <h1 className="lesson-title">{lesson.title}</h1>
        <p className="lesson-subtitle">{lesson.subtitle}</p>
      </header>

      {/* Beginner Analogy */}
      <section className="analogy-card">
        <div className="analogy-icon">
          <Lightbulb size={20} />
        </div>
        <div>
          <h3>{lesson.metaphor.title}</h3>
          <p>{lesson.metaphor.body}</p>
        </div>
      </section>

      {/* Key Concepts */}
      <section className="keypoints-grid">
        {lesson.keyPoints.map((kp, idx) => (
          <div key={idx} className="keypoint-card">
            <h4>{kp.title}</h4>
            <p>{kp.detail}</p>
            {kp.code && <pre className="keypoint-code">{kp.code}</pre>}
          </div>
        ))}
      </section>

      {/* Pitfall Comparison */}
      <section className="pitfall-section">
        <div className="section-title-row">
          <AlertCircle size={18} />
          <h2>초보자 주의! {lesson.pitfall.title}</h2>
        </div>
        <div className="pitfall-grid">
          <div className="pitfall-card wrong">
            <div className="pitfall-card-title">
              <XCircle size={16} />
              <span>{lesson.pitfall.wrongTitle}</span>
            </div>
            <pre>{lesson.pitfall.wrongCode}</pre>
            <p>{lesson.pitfall.wrongReason}</p>
          </div>
          <div className="pitfall-card right">
            <div className="pitfall-card-title">
              <CheckCircle2 size={16} />
              <span>{lesson.pitfall.rightTitle}</span>
            </div>
            <pre>{lesson.pitfall.rightCode}</pre>
            <p>{lesson.pitfall.rightReason}</p>
          </div>
        </div>
      </section>

      {/* Interactive Step-by-Step Lab */}
      <section className="lab-section">
        <div className="lab-header">
          <div className="section-title-row">
            <Code2 size={19} />
            <h2>직접 실행 &amp; 메모리 참조 흐름 추적하기</h2>
          </div>
          <p className="lab-hint">
            아래 예제를 골라 <strong>다음 단계(▶)</strong> 버튼을 눌러보세요. 코드를 직접 수정하고 실행할 수도 있어요!
          </p>
        </div>

        <div className="scenario-tabs">
          {lesson.scenarios.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              className={`scenario-tab ${idx === scenarioIdx ? 'active' : ''} badge-${
                sc.badge ?? 'info'
              }`}
              onClick={() => setScenarioIdx(idx)}
            >
              {sc.label}
            </button>
          ))}
        </div>

        <CodePlayground
          initialCode={activeScenario.code}
          resetKey={`${lesson.id}-${activeScenario.id}`}
          description={activeScenario.description}
        />
      </section>

      {/* Understanding Check Quiz */}
      <section className="quiz-section">
        <div className="section-title-row">
          <HelpCircle size={18} />
          <h2>이해도 확인 미니 체크</h2>
        </div>
        <div className="quiz-list">
          {lesson.quizzes.map((q, qIdx) => {
            const chosen = selectedAnswers[q.id];
            const isAnswered = chosen !== undefined;
            const isRight = chosen === q.correctIndex;
            return (
              <div key={q.id} className="quiz-card">
                <div className="quiz-q-title">
                  <span className="quiz-num">Q{qIdx + 1}</span>
                  <span>{q.question}</span>
                </div>
                {q.codeSnippet && <pre className="quiz-code">{q.codeSnippet}</pre>}
                <div className="quiz-options">
                  {q.options.map((opt, optIdx) => {
                    let cls = 'quiz-opt';
                    if (isAnswered) {
                      if (optIdx === q.correctIndex) cls += ' correct';
                      else if (optIdx === chosen) cls += ' wrong';
                    }
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        className={cls}
                        onClick={() =>
                          setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                      >
                        <span className="quiz-opt-idx">{optIdx + 1}</span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
                {isAnswered && (
                  <div className={`quiz-feedback ${isRight ? 'right' : 'wrong'}`}>
                    <strong>{isRight ? '정답이에요! 🎉' : '아쉬워요, 다시 확인해 볼까요? 💡'}</strong>
                    <p>{q.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Navigation */}
      <footer className="lesson-footer">
        <button
          type="button"
          className={`btn ${isCompleted ? 'btn-ghost' : 'btn-emerald'}`}
          onClick={() => onToggleComplete(lesson.id)}
        >
          <Sparkles size={15} />
          {isCompleted ? '완료 표시 해제' : '이 단원 마스터 완료하기'}
        </button>
        {hasNext && onNextLesson && (
          <button type="button" className="btn btn-primary" onClick={onNextLesson}>
            {nextLabel ?? '다음 단원으로 이동 →'}
          </button>
        )}
      </footer>
    </div>
  );
};
