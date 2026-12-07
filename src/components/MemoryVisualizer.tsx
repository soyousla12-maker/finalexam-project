import React, { useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Box, Link2, Lock, Pencil, Sparkles } from 'lucide-react';
import { ExecutionStep, PyObjectSnapshot, StackFrameSnapshot } from '../engine/types';

interface ArrowLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  isChanged: boolean;
  isSharedMutable: boolean;
  isReturn?: boolean;
}

interface MemoryVisualizerProps {
  step: ExecutionStep | null;
}

export const MemoryVisualizer: React.FC<MemoryVisualizerProps> = ({ step }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [arrows, setArrows] = useState<ArrowLine[]>([]);

  // Count how many bindings point to each object (to highlight aliasing/shared refs!)
  const refCounts = React.useMemo(() => {
    const counts: Record<number, number> = {};
    if (!step) return counts;
    for (const frame of step.frames) {
      for (const b of frame.bindings) {
        counts[b.objectId] = (counts[b.objectId] || 0) + 1;
      }
    }
    return counts;
  }, [step]);

  useLayoutEffect(() => {
    const computeArrows = () => {
      const container = containerRef.current;
      if (!container || !step) {
        setArrows([]);
        return;
      }
      const containerRect = container.getBoundingClientRect();
      const fromEls = container.querySelectorAll<HTMLElement>('[data-anchor-from]');
      const toMap = new Map<string, DOMRect>();
      container.querySelectorAll<HTMLElement>('[data-anchor-to]').forEach((el) => {
        const key = el.getAttribute('data-anchor-to');
        if (key) toMap.set(key, el.getBoundingClientRect());
      });

      const nextArrows: ArrowLine[] = [];
      fromEls.forEach((fromEl) => {
        const fromId = fromEl.getAttribute('data-anchor-from');
        const targetId = fromEl.getAttribute('data-target-obj');
        if (!fromId || !targetId) return;
        const toRect = toMap.get(targetId);
        if (!toRect) return;

        const fromRect = fromEl.getBoundingClientRect();
        const x1 = fromRect.right - containerRect.left;
        const y1 = fromRect.top + fromRect.height / 2 - containerRect.top;
        const x2 = toRect.left - containerRect.left;
        const y2 = toRect.top + toRect.height / 2 - containerRect.top;

        const obj = step.objects[Number(targetId)];
        const isSharedMutable = Boolean(
          obj?.mutable && (refCounts[obj.id] || 0) >= 2
        );
        const isChanged = fromEl.getAttribute('data-changed') === 'true';
        const isReturn = fromEl.getAttribute('data-return') === 'true';

        nextArrows.push({
          id: `${fromId}->${targetId}`,
          x1,
          y1,
          x2,
          y2,
          isChanged,
          isSharedMutable,
          isReturn,
        });
      });

      setArrows(nextArrows);
    };

    computeArrows();
    const rafId = requestAnimationFrame(computeArrows);
    if (document.fonts?.ready) {
      document.fonts.ready.then(computeArrows).catch(() => {});
    }
    const ro = new ResizeObserver(computeArrows);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', computeArrows);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', computeArrows);
    };
  }, [step, refCounts]);

  if (!step) {
    return (
      <div className="mv-empty">
        <Box size={28} />
        <p>코드를 실행하거나 단계별 디버깅을 시작하면 여기에 변수 이름표와 메모리 객체 화살표가 나타나요.</p>
      </div>
    );
  }

  const objectList = Object.values(step.objects).sort((a, b) => a.id - b.id);

  return (
    <div className="mv-wrapper" ref={containerRef}>
      <svg className="mv-svg-layer" aria-hidden="true">
        <defs>
          <marker
            id="arrow-default"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M0,1 L7,4 L0,7 Z" fill="#94a3b8" />
          </marker>
          <marker
            id="arrow-changed"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M0,1 L7,4 L0,7 Z" fill="#2563eb" />
          </marker>
          <marker
            id="arrow-shared"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M0,1 L7,4 L0,7 Z" fill="#d97706" />
          </marker>
          <marker
            id="arrow-return"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M0,1 L7,4 L0,7 Z" fill="#059669" />
          </marker>
        </defs>
        {arrows.map((a) => {
          const dx = Math.max(36, Math.abs(a.x2 - a.x1) * 0.45);
          const path = `M ${a.x1} ${a.y1} C ${a.x1 + dx} ${a.y1}, ${a.x2 - dx} ${a.y2}, ${a.x2} ${a.y2}`;
          const stroke = a.isReturn
            ? '#059669'
            : a.isSharedMutable
            ? '#d97706'
            : a.isChanged
            ? '#2563eb'
            : '#94a3b8';
          const marker = a.isReturn
            ? 'url(#arrow-return)'
            : a.isSharedMutable
            ? 'url(#arrow-shared)'
            : a.isChanged
            ? 'url(#arrow-changed)'
            : 'url(#arrow-default)';
          return (
            <path
              key={a.id}
              d={path}
              fill="none"
              stroke={stroke}
              strokeWidth={a.isChanged || a.isSharedMutable || a.isReturn ? 2.4 : 1.7}
              strokeDasharray={a.isReturn ? '5 3' : undefined}
              markerEnd={marker}
            />
          );
        })}
      </svg>

      <div className="mv-columns">
        {/* Left: Frames */}
        <div className="mv-col">
          <div className="mv-col-header">
            <span>Frames (변수 이름표 공간)</span>
            <span className="mv-col-hint">함수 호출마다 새 공간이 쌓여요</span>
          </div>
          <div className="mv-frames-stack">
            {step.frames.map((frame, idx) => (
              <FrameCard
                key={frame.id}
                frame={frame}
                isActive={idx === step.frames.length - 1}
                objects={step.objects}
                changedBindings={step.changedBindings}
                refCounts={refCounts}
              />
            ))}
          </div>
        </div>

        {/* Right: Objects */}
        <div className="mv-col">
          <div className="mv-col-header">
            <span>Objects (실제 값 메모리)</span>
            <span className="mv-col-hint">
              <Lock size={11} /> 불변 vs <Pencil size={11} /> 가변
            </span>
          </div>
          <div className="mv-objects-list">
            {objectList.length === 0 ? (
              <div className="mv-objects-empty">아직 생성된 객체가 없어요.</div>
            ) : (
              objectList.map((obj) => (
                <ObjectCard
                  key={obj.id}
                  obj={obj}
                  allObjects={step.objects}
                  isChanged={step.changedObjectIds.includes(obj.id)}
                  refCount={refCounts[obj.id] || 0}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface FrameCardProps {
  frame: StackFrameSnapshot;
  isActive: boolean;
  objects: Record<number, PyObjectSnapshot>;
  changedBindings: string[];
  refCounts: Record<number, number>;
}

const FrameCard: React.FC<FrameCardProps> = ({
  frame,
  isActive,
  objects,
  changedBindings,
  refCounts,
}) => {
  return (
    <div
      className={`mv-frame-card ${frame.isGlobal ? 'is-global' : 'is-local'} ${
        isActive ? 'is-active' : ''
      } ${frame.returning ? 'is-returning' : ''}`}
    >
      <div className="mv-frame-header">
        <span className="mv-frame-name">{frame.name}</span>
        {frame.returning ? (
          <span className="mv-frame-badge returning">종료 · 반환 중</span>
        ) : isActive && !frame.isGlobal ? (
          <span className="mv-frame-badge active">실행 중</span>
        ) : frame.isGlobal ? (
          <span className="mv-frame-badge global">전역</span>
        ) : (
          <span className="mv-frame-badge waiting">대기 중</span>
        )}
      </div>

      {frame.bindings.length === 0 ? (
        <div className="mv-frame-empty">변수 없음</div>
      ) : (
        <div className="mv-bindings">
          {frame.bindings.map((b) => {
            const key = `${frame.id}:${b.name}`;
            const isChanged = changedBindings.includes(key) || b.changed;
            const target = objects[b.objectId];
            const isSharedMutable = Boolean(
              target?.mutable && (refCounts[b.objectId] || 0) >= 2
            );
            return (
              <div
                key={b.name}
                className={`mv-binding-row ${isChanged ? 'changed' : ''} ${
                  isSharedMutable ? 'shared' : ''
                }`}
              >
                <span className="mv-var-name">{b.name}</span>
                <span className="mv-var-meta">
                  {isChanged && <span className="mv-pill new">변경</span>}
                  <span
                    className="mv-anchor-dot"
                    data-anchor-from={key}
                    data-target-obj={String(b.objectId)}
                    data-changed={String(Boolean(isChanged))}
                    title={`${b.name} → #${b.objectId}`}
                  />
                </span>
              </div>
            );
          })}
        </div>
      )}

      {frame.returning && frame.returnValueId !== undefined && frame.returnValueId !== null && (
        <div className="mv-return-row">
          <span className="mv-return-label">
            <ArrowRight size={13} /> Return value
          </span>
          <span
            className="mv-anchor-dot return"
            data-anchor-from={`${frame.id}:__return__`}
            data-target-obj={String(frame.returnValueId)}
            data-return="true"
            data-changed="true"
          />
        </div>
      )}
    </div>
  );
};

interface ObjectCardProps {
  obj: PyObjectSnapshot;
  allObjects: Record<number, PyObjectSnapshot>;
  isChanged: boolean;
  refCount: number;
}

const ObjectCard: React.FC<ObjectCardProps> = ({
  obj,
  allObjects,
  isChanged,
  refCount,
}) => {
  const isSharedMutable = obj.mutable && refCount >= 2;

  return (
    <div
      className={`mv-obj-card ${obj.mutable ? 'mutable' : 'immutable'} ${
        isChanged ? 'changed' : ''
      } ${isSharedMutable ? 'shared' : ''}`}
      data-anchor-to={String(obj.id)}
    >
      <div className="mv-obj-top">
        <div className="mv-obj-badges">
          <span className="mv-obj-id">#{obj.id}</span>
          <span className={`mv-type-badge type-${obj.type}`}>{obj.type}</span>
          <span className={`mv-mut-badge ${obj.mutable ? 'mut' : 'imm'}`}>
            {obj.mutable ? (
              <>
                <Pencil size={10} /> 가변
              </>
            ) : (
              <>
                <Lock size={10} /> 불변
              </>
            )}
          </span>
        </div>
        <div className="mv-obj-flags">
          {isSharedMutable && (
            <span className="mv-shared-pill" title="여러 변수가 같은 객체를 가리키고 있어요">
              <Link2 size={11} /> {refCount}곳 공유 중
            </span>
          )}
          {isChanged && (
            <span className="mv-changed-pill">
              <Sparkles size={11} /> 변경됨
            </span>
          )}
        </div>
      </div>

      <div className="mv-obj-body">
        {obj.type === 'list' || obj.type === 'tuple' ? (
          obj.items && obj.items.length > 0 ? (
            <div className="mv-seq-grid">
              {obj.items.map((itemId, idx) => (
                <div key={`${idx}-${itemId}`} className="mv-seq-cell">
                  <span className="mv-seq-idx">{idx}</span>
                  <span className="mv-seq-val">
                    {allObjects[itemId]?.display ?? `#${itemId}`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <code className="mv-primitive-val">
              {obj.type === 'list' ? '[] (빈 리스트)' : '() (빈 튜플)'}
            </code>
          )
        ) : obj.type === 'dict' ? (
          obj.entries && obj.entries.length > 0 ? (
            <div className="mv-dict-table">
              {obj.entries.map((e, idx) => (
                <div key={`${idx}-${e.keyDisplay}`} className="mv-dict-row">
                  <span className="mv-dict-key">{e.keyDisplay}</span>
                  <span className="mv-dict-arrow">→</span>
                  <span className="mv-dict-val">
                    {allObjects[e.valueId]?.display ?? `#${e.valueId}`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <code className="mv-primitive-val">{'{} (빈 딕셔너리)'}</code>
          )
        ) : obj.type === 'function' ? (
          <code className="mv-func-val">
            def ({obj.functionParams ?? ''})
          </code>
        ) : (
          <code className="mv-primitive-val">{obj.display}</code>
        )}
      </div>
    </div>
  );
};
