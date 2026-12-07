import { useEffect, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Code2,
  GraduationCap,
  Menu,
  Terminal,
  X,
} from 'lucide-react';
import { LESSONS } from './data/lessons';
import { LessonView } from './components/LessonView';
import { PlaygroundView } from './components/PlaygroundView';
import { FinalQuizView } from './components/FinalQuizView';
import { CheatSheetModal } from './components/CheatSheetModal';
import { GlossaryDrawer } from './components/GlossaryDrawer';

const STORAGE_KEY = 'pyfunc-lab-completed-v1';

export function App() {
  const [activeTab, setActiveTab] = useState<string>(LESSONS[0].id);
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isCheatOpen, setIsCheatOpen] = useState(false);
  const [isGlossaryOpen, setIsGlossaryOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completedIds));
    } catch {
      // ignore storage errors
    }
  }, [completedIds]);

  const toggleComplete = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const activeLessonIndex = LESSONS.findIndex((l) => l.id === activeTab);
  const activeLesson = activeLessonIndex >= 0 ? LESSONS[activeLessonIndex] : null;
  const progressPct = Math.round((completedIds.length / LESSONS.length) * 100);

  const selectTab = (id: string) => {
    setActiveTab(id);
    setIsSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-shell">
      {/* Top Navbar */}
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="btn-icon mobile-menu-btn"
            onClick={() => setIsSidebarOpen((o) => !o)}
            aria-label="메뉴 열기"
          >
            {isSidebarOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
          <div className="brand" onClick={() => selectTab(LESSONS[0].id)}>
            <div className="brand-icon">
              <Code2 size={18} />
            </div>
            <div>
              <span className="brand-name">PyFunc Lab</span>
              <span className="brand-sub">초보자를 위한 파이썬 함수 &amp; 메모리 시각화</span>
            </div>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="progress-pill" title="학습 진도율">
            <GraduationCap size={15} />
            <span>
              진도 {completedIds.length}/{LESSONS.length}
            </span>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setIsGlossaryOpen(true)}
          >
            <BookMarked size={15} />
            <span>용어 사전</span>
          </button>

          <button
            type="button"
            className="btn btn-outline accent"
            onClick={() => setIsCheatOpen(true)}
          >
            <BookOpen size={15} />
            <span>핵심 요약집</span>
          </button>
        </div>
      </header>

      <div className="workspace">
        {/* Sidebar */}
        <aside className={`sidebar ${isSidebarOpen ? 'open' : ''}`}>
          <div className="sidebar-section-label">커리큘럼 · 7단계 마스터</div>
          <nav className="sidebar-nav">
            {LESSONS.map((lesson) => {
              const done = completedIds.includes(lesson.id);
              const active = activeTab === lesson.id;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  className={`nav-item ${active ? 'active' : ''} ${done ? 'done' : ''}`}
                  onClick={() => selectTab(lesson.id)}
                >
                  <span className="nav-num">{lesson.number}</span>
                  <span className="nav-text">
                    <span className="nav-title">{lesson.shortTitle}</span>
                    <span className="nav-tag">{lesson.tag}</span>
                  </span>
                  <span className="nav-status">
                    {done ? (
                      <CheckCircle2 size={16} className="icon-done" />
                    ) : (
                      <Circle size={15} className="icon-todo" />
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="sidebar-divider" />
          <div className="sidebar-section-label">실험 및 최종 점검</div>
          <button
            type="button"
            className={`nav-item playground-nav ${
              activeTab === 'playground' ? 'active' : ''
            }`}
            onClick={() => selectTab('playground')}
          >
            <span className="nav-num">
              <Terminal size={14} />
            </span>
            <span className="nav-text">
              <span className="nav-title">자유 실습실 (Playground)</span>
              <span className="nav-tag">직접 코드 작성 &amp; 추적</span>
            </span>
          </button>

          <button
            type="button"
            className={`nav-item final-quiz-nav ${
              activeTab === 'final-quiz' ? 'active' : ''
            }`}
            onClick={() => selectTab('final-quiz')}
          >
            <span className="nav-num">
              <ClipboardCheck size={14} />
            </span>
            <span className="nav-text">
              <span className="nav-title">마무리 5문제 (객관식)</span>
              <span className="nav-tag">기초 확인 퀴즈 · FINAL</span>
            </span>
          </button>

          <div className="sidebar-tip-box">
            <strong>💡 학습 꿀팁</strong>
            <p>
              코드가 헷갈릴 땐 <b>단계별 시작</b>을 누른 뒤 <b>다음(▶)</b> 버튼을 한 번씩 클릭해 왼쪽 <b>이름표(Frames)</b>와 오른쪽 <b>값(Objects)</b>의 화살표가 어떻게 움직이는지 보세요!
            </p>
          </div>
        </aside>

        {isSidebarOpen && (
          <div className="sidebar-overlay" onClick={() => setIsSidebarOpen(false)} />
        )}

        {/* Main Content */}
        <main className="main-content">
          {activeTab === 'playground' ? (
            <PlaygroundView />
          ) : activeTab === 'final-quiz' || !activeLesson ? (
            <FinalQuizView onGoPlayground={() => selectTab('playground')} />
          ) : (
            <LessonView
              lesson={activeLesson}
              isCompleted={completedIds.includes(activeLesson.id)}
              onToggleComplete={toggleComplete}
              hasNext={true}
              nextLabel={
                activeLessonIndex === LESSONS.length - 1
                  ? '마지막: 마무리 5문제 풀러 가기 →'
                  : '다음 단원으로 이동 →'
              }
              onNextLesson={() => {
                if (activeLessonIndex < LESSONS.length - 1) {
                  selectTab(LESSONS[activeLessonIndex + 1].id);
                } else {
                  selectTab('final-quiz');
                }
              }}
            />
          )}
        </main>
      </div>

      <CheatSheetModal isOpen={isCheatOpen} onClose={() => setIsCheatOpen(false)} />
      <GlossaryDrawer isOpen={isGlossaryOpen} onClose={() => setIsGlossaryOpen(false)} />
    </div>
  );
}

export default App;
