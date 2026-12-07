import React from 'react';
import { BookOpen, Check, Lock, Pencil, X } from 'lucide-react';

interface CheatSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CheatSheetModal: React.FC<CheatSheetModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <BookOpen size={20} />
            <h2>기말고사 대비 · 파이썬 함수 한 장 요약집</h2>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="cheat-section">
            <h3>1. 함수에 값 넘겼을 때 바깥 원본이 바뀔까?</h3>
            <div className="cheat-table-wrap">
              <table className="cheat-table">
                <thead>
                  <tr>
                    <th>자료형</th>
                    <th>성질</th>
                    <th>함수 안에서 값 변경 시 바깥 원본</th>
                    <th>예시</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <code>int, float, str, tuple</code>
                    </td>
                    <td>
                      <span className="pill-imm">
                        <Lock size={11} /> 불변
                      </span>
                    </td>
                    <td>
                      <strong>안 바뀜!</strong> (return으로 받아야 함)
                    </td>
                    <td>
                      <code>def bad_swap(a, b): a, b = b, a</code>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <code>list, dict</code>
                    </td>
                    <td>
                      <span className="pill-mut">
                        <Pencil size={11} /> 가변
                      </span>
                    </td>
                    <td>
                      <strong>바뀜!</strong> (메서드/인덱스 수정 시)
                    </td>
                    <td>
                      <code>lst.append(1)</code>, <code>d["k"] = 5</code>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <code>list, dict</code> (재할당)
                    </td>
                    <td>
                      <span className="pill-mut">
                        <Pencil size={11} /> 가변
                      </span>
                    </td>
                    <td>
                      <strong>안 바뀜!</strong> (<code>lst = [1, 2]</code> 새 대입)
                    </td>
                    <td>
                      <code>arr = [9, 9]</code>는 지역 이름표만 교체
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="cheat-grid">
            <div className="cheat-card">
              <h4>2. Swap 3가지 공식</h4>
              <ul>
                <li>
                  <Check size={14} /> 한 줄 스왑: <code>a, b = b, a</code>
                </li>
                <li>
                  <Check size={14} /> 함수로 두 변수 스왑:{' '}
                  <code>x, y = swap(x, y)</code> (<code>return b, a</code>)
                </li>
                <li>
                  <Check size={14} /> 리스트 두 칸 스왑:{' '}
                  <code>arr[i], arr[j] = arr[j], arr[i]</code>
                </li>
              </ul>
            </div>

            <div className="cheat-card">
              <h4>3. 매개변수 &amp; 스코프</h4>
              <ul>
                <li>
                  <Check size={14} /> 순서: <code>(일반, 기본값=0, *args, **kwargs)</code>
                </li>
                <li>
                  <Check size={14} /> <code>*args</code> → tuple, <code>**kwargs</code> → dict
                </li>
                <li>
                  <Check size={14} /> 함수 안에 <code>x = ...</code> 있으면 <code>x</code>는 지역변수!
                </li>
              </ul>
            </div>

            <div className="cheat-card">
              <h4>4. 리스트 &amp; 딕셔너리 안전 패턴</h4>
              <ul>
                <li>
                  <Check size={14} /> 원본 보호 복사: <code>lst.copy()</code> 또는 <code>lst[:]</code>
                </li>
                <li>
                  <Check size={14} /> 기본값 함정 방지: <code>def f(box=None):</code>
                </li>
                <li>
                  <Check size={14} /> 빈도수 세기: <code>d[k] = d.get(k, 0) + 1</code>
                </li>
              </ul>
            </div>

            <div className="cheat-card">
              <h4>5. 자주 나오는 시험 함정</h4>
              <ul>
                <li>
                  <Check size={14} /> <code>return</code> 없는 함수의 반환값은 <code>None</code>
                </li>
                <li>
                  <Check size={14} /> <code>b = a</code> 는 복사가 아니라 같은 리스트 공유!
                </li>
                <li>
                  <Check size={14} /> <code>return a, b</code> 는 <code>tuple</code>을 반환!
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
