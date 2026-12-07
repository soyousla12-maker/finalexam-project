import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Terminal,
} from 'lucide-react';
import { executePython } from '../engine/interpreter';
import { ExecutionResult } from '../engine/types';
import { MemoryVisualizer } from './MemoryVisualizer';

interface CodePlaygroundProps {
  initialCode: string;
  resetKey: string;
  description?: string;
}

export const CodePlayground: React.FC<CodePlaygroundProps> = ({
  initialCode,
  resetKey,
  description,
}) => {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<ExecutionResult>(() => executePython(initialCode));
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [dirty, setDirty] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);

  // Sync whenever user picks a different lesson or preset scenario
  useEffect(() => {
    setCode(initialCode);
    const res = executePython(initialCode);
    setResult(res);
    setStepIdx(0);
    setIsPlaying(false);
    setDirty(false);
  }, [initialCode, resetKey]);

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying) return;
    if (stepIdx >= result.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => Math.min(result.steps.length - 1, prev + 1));
    }, 950);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIdx, result.steps.length]);

  const lines = useMemo(() => code.replace(/\r\n?/g, '\n').split('\n'), [code]);

  const currentStep =
    result.steps.length > 0
      ? result.steps[Math.min(stepIdx, result.steps.length - 1)]
      : null;

  const runCode = (jumpToEnd: boolean) => {
    const res = executePython(code);
    setResult(res);
    setDirty(false);
    setIsPlaying(false);
    if (jumpToEnd && res.steps.length > 0) {
      setStepIdx(res.steps.length - 1);
    } else {
      setStepIdx(0);
    }
  };

  const handleReset = () => {
    setCode(initialCode);
    const res = executePython(initialCode);
    setResult(res);
    setStepIdx(0);
    setIsPlaying(false);
    setDirty(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = code.slice(0, start) + '    ' + code.slice(end);
      setCode(next);
      setDirty(true);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 4;
      });
    } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runCode(true);
    }
  };

  const syncScroll = () => {
    if (!textareaRef.current) return;
    const top = textareaRef.current.scrollTop;
    if (gutterRef.current) gutterRef.current.scrollTop = top;
    if (highlightRef.current) highlightRef.current.scrollTop = top;
  };

  const activeLine = !dirty && currentStep ? currentStep.line : null;
  const nextLine = !dirty && currentStep ? currentStep.nextLine : null;

  return (
    <div className="pg-root">
      {description && <p className="pg-description">{description}</p>}

      {/* Action & Stepper Toolbar */}
      <div className="pg-toolbar">
        <div className="pg-run-group">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => runCode(false)}
            title="수정된 코드를 처음부터 한 단계씩 추적해요"
          >
            <Play size={15} />
            단계별 시작
          </button>
          <button
            type="button"
            className="btn btn-emerald"
            onClick={() => runCode(true)}
            title="Ctrl + Enter 로도 바로 실행할 수 있어요"
          >
            <FastForward size={15} />
            전체 실행
          </button>
          {code !== initialCode && (
            <button type="button" className="btn btn-ghost" onClick={handleReset}>
              <RotateCcw size={14} />
              초기화
            </button>
          )}
        </div>

        <div className="pg-stepper-group">
          <button
            type="button"
            className="btn-icon"
            onClick={() => {
              setIsPlaying(false);
              setStepIdx(0);
            }}
            disabled={dirty || stepIdx <= 0}
            title="첫 단계로"
          >
            <SkipBack size={15} />
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={() => {
              setIsPlaying(false);
              setStepIdx((s) => Math.max(0, s - 1));
            }}
            disabled={dirty || stepIdx <= 0}
            title="이전 단계"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className={`btn btn-step-play ${isPlaying ? 'playing' : ''}`}
            onClick={() => {
              if (dirty) {
                runCode(false);
                setIsPlaying(true);
              } else if (stepIdx >= result.steps.length - 1) {
                setStepIdx(0);
                setIsPlaying(true);
              } else {
                setIsPlaying((p) => !p);
              }
            }}
            disabled={!dirty && result.steps.length === 0}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            {isPlaying ? '일시정지' : '자동 재생'}
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={() => {
              setIsPlaying(false);
              setStepIdx((s) => Math.min(result.steps.length - 1, s + 1));
            }}
            disabled={dirty || stepIdx >= result.steps.length - 1}
            title="다음 단계"
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={() => {
              setIsPlaying(false);
              setStepIdx(Math.max(0, result.steps.length - 1));
            }}
            disabled={dirty || stepIdx >= result.steps.length - 1}
            title="마지막 단계로"
          >
            <SkipForward size={15} />
          </button>

          {result.steps.length > 0 && !dirty && (
            <div className="pg-step-counter">
              <span>
                단계 <strong>{stepIdx + 1}</strong> / {result.steps.length}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0, result.steps.length - 1)}
                value={stepIdx}
                onChange={(e) => {
                  setIsPlaying(false);
                  setStepIdx(Number(e.target.value));
                }}
                aria-label="실행 단계 슬라이더"
              />
            </div>
          )}
        </div>
      </div>

      {dirty && (
        <div className="pg-dirty-banner">
          코드를 수정했어요! <strong>단계별 시작</strong> 또는 <strong>전체 실행</strong> (Ctrl+Enter)을 눌러 결과를 확인하세요.
        </div>
      )}

      {/* Main Split: Code Editor (left) + Memory Visualizer (right) */}
      <div className="pg-split">
        <div className="pg-left">
          <div className="pg-editor-card">
            <div className="pg-editor-header">
              <span>Python 코드 에디터 (직접 수정 가능)</span>
              <span className="pg-editor-hint">Tab = 4칸 들여쓰기</span>
            </div>
            <div className="pg-editor-body">
              <div className="pg-gutter" ref={gutterRef} aria-hidden="true">
                {lines.map((_, idx) => {
                  const lineNo = idx + 1;
                  const isActive = activeLine === lineNo;
                  const isNext = nextLine === lineNo && nextLine !== activeLine;
                  return (
                    <div
                      key={lineNo}
                      className={`pg-gutter-line ${isActive ? 'active' : ''} ${
                        isNext ? 'next' : ''
                      }`}
                    >
                      <span className="pg-arrow">{isActive ? '▶' : isNext ? '↳' : ''}</span>
                      <span>{lineNo}</span>
                    </div>
                  );
                })}
              </div>

              <div className="pg-code-area-wrap">
                <div className="pg-highlight-layer" ref={highlightRef} aria-hidden="true">
                  {lines.map((_, idx) => {
                    const lineNo = idx + 1;
                    const isActive = activeLine === lineNo;
                    const isNext = nextLine === lineNo && nextLine !== activeLine;
                    return (
                      <div
                        key={lineNo}
                        className={`pg-hl-line ${isActive ? 'active' : ''} ${
                          isNext ? 'next' : ''
                        }`}
                      />
                    );
                  })}
                </div>
                <textarea
                  ref={textareaRef}
                  className="pg-textarea"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setDirty(true);
                    setIsPlaying(false);
                  }}
                  onKeyDown={handleKeyDown}
                  onScroll={syncScroll}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoComplete="off"
                  autoCorrect="off"
                  rows={Math.max(10, Math.min(22, lines.length + 1))}
                  aria-label="파이썬 코드 입력창"
                />
              </div>
            </div>
          </div>

          {/* Step Narration Card */}
          {!dirty && currentStep && (
            <div
              className={`pg-narration ${
                currentStep.error ? 'is-error' : currentStep.event === 'call' ? 'is-call' : ''
              }`}
            >
              <div className="pg-narration-top">
                <span className="pg-line-pill">Line {currentStep.line}</span>
                <span className="pg-event-label">
                  {currentStep.event === 'call'
                    ? '함수 호출'
                    : currentStep.event === 'return'
                    ? '값 반환 · 종료'
                    : currentStep.event === 'exception'
                    ? '오류 발생'
                    : '실행 중'}
                </span>
              </div>
              <p className="pg-narration-text">{currentStep.explanation}</p>
            </div>
          )}

          {/* Output Console */}
          <div className="pg-console-card">
            <div className="pg-console-header">
              <Terminal size={14} />
              <span>실행 출력 (Console)</span>
            </div>
            <div className="pg-console-body">
              {!dirty && currentStep?.error ? (
                <div className="pg-error-box">
                  <div className="pg-error-title">
                    <AlertTriangle size={15} />
                    <span>
                      {currentStep.error.line}번째 줄 · {currentStep.error.type}
                    </span>
                  </div>
                  <code className="pg-error-raw">{currentStep.error.message}</code>
                  <p className="pg-error-tip">💡 {currentStep.error.beginnerTip}</p>
                </div>
              ) : null}

              {!dirty && currentStep && currentStep.stdout.length > 0 ? (
                <pre className="pg-stdout">{currentStep.stdout.join('\n')}</pre>
              ) : (
                !currentStep?.error && (
                  <span className="pg-stdout-empty">
                    {dirty
                      ? '코드를 실행하면 출력 결과가 여기에 표시됩니다.'
                      : '아직 print()로 출력된 내용이 없어요.'}
                  </span>
                )
              )}
            </div>
          </div>
        </div>

        {/* Right: Memory & Frame Visualizer */}
        <div className="pg-right">
          <MemoryVisualizer step={!dirty ? currentStep : null} />
        </div>
      </div>
    </div>
  );
};
