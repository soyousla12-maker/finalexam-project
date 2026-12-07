import React, { useState } from 'react';
import { Sparkles, Terminal } from 'lucide-react';
import { PLAYGROUND_PRESETS } from '../data/lessons';
import { CodePlayground } from './CodePlayground';

export const PlaygroundView: React.FC = () => {
  const [presetIdx, setPresetIdx] = useState(0);
  const preset = PLAYGROUND_PRESETS[presetIdx];

  return (
    <div className="lesson-root">
      <header className="lesson-header">
        <div className="lesson-badges">
          <span className="lesson-num-badge">SANDBOX</span>
          <span className="lesson-tag-badge">자유 실습실</span>
        </div>
        <h1 className="lesson-title">
          <Terminal size={26} style={{ verticalAlign: 'middle', marginRight: 8 }} />
          파이썬 함수 자유 실습실
        </h1>
        <p className="lesson-subtitle">
          원하는 파이썬 코드를 직접 작성하거나 예제를 골라 한 단계씩 메모리 흐름을 실험해 보세요.
        </p>
      </header>

      <section className="lab-section">
        <div className="lab-header">
          <div className="section-title-row">
            <Sparkles size={18} />
            <h2>실습 템플릿 선택</h2>
          </div>
          <p className="lab-hint">
            아래 코드를 수정한 뒤 <strong>단계별 시작</strong> 또는 <strong>Ctrl + Enter</strong>를 누르면 나만의 코드도 메모리 화살표로 시각화됩니다!
          </p>
        </div>

        <div className="scenario-tabs">
          {PLAYGROUND_PRESETS.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              className={`scenario-tab ${idx === presetIdx ? 'active' : ''}`}
              onClick={() => setPresetIdx(idx)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <CodePlayground
          initialCode={preset.code}
          resetKey={`playground-${preset.id}`}
          description={preset.description}
        />
      </section>
    </div>
  );
};
