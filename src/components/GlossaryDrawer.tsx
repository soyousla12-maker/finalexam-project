import React, { useState } from 'react';
import { BookMarked, Search, X } from 'lucide-react';
import { GLOSSARY } from '../data/lessons';

interface GlossaryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlossaryDrawer: React.FC<GlossaryDrawerProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');

  if (!isOpen) return null;

  const filtered = GLOSSARY.filter(
    (item) =>
      item.term.toLowerCase().includes(query.toLowerCase()) ||
      item.english.toLowerCase().includes(query.toLowerCase()) ||
      item.summary.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div className="modal-title-group">
            <BookMarked size={19} />
            <h2>초보자 파이썬 용어 사전</h2>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-search">
          <Search size={15} />
          <input
            type="text"
            placeholder="용어 검색 (예: 매개변수, 불변, 공유 참조)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="drawer-list">
          {filtered.map((item) => (
            <div key={item.term} className="glossary-card">
              <div className="glossary-top">
                <strong>{item.term}</strong>
                <span>{item.english}</span>
              </div>
              <p>{item.summary}</p>
              <code>{item.example}</code>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="drawer-empty">일치하는 용어가 없어요.</p>
          )}
        </div>
      </aside>
    </div>
  );
};
