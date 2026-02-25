import { useState, useEffect, useRef } from 'react';
import { Search, FileText, CheckSquare, BookOpen, BookMarked, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Paper, Task, Note, ReadingItem } from '../types';

interface SearchResult {
  id: string;
  type: 'paper' | 'task' | 'note' | 'reading';
  title: string;
  subtitle: string;
  path: string;
}

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  papers: Paper[];
  tasks: Task[];
  notes: Note[];
  reading: ReadingItem[];
}

const typeConfig = {
  paper: { icon: FileText, label: 'Paper', color: 'text-blue-400', path: '/papers' },
  task: { icon: CheckSquare, label: 'Task', color: 'text-emerald-400', path: '/tasks' },
  note: { icon: BookOpen, label: 'Note', color: 'text-amber-400', path: '/notes' },
  reading: { icon: BookMarked, label: 'Reading', color: 'text-purple-400', path: '/reading' },
};

export function SearchModal({ isOpen, onClose, papers, tasks, notes, reading }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setResults([]);
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const q = query.toLowerCase();
    const res: SearchResult[] = [];

    papers.forEach(p => {
      if (p.title.toLowerCase().includes(q) || p.authors.some(a => a.toLowerCase().includes(q))) {
        res.push({ id: p.id, type: 'paper', title: p.title, subtitle: p.authors.join(', '), path: '/papers' });
      }
    });

    tasks.forEach(t => {
      if (t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q)) {
        res.push({ id: t.id, type: 'task', title: t.title, subtitle: t.category, path: '/tasks' });
      }
    });

    notes.forEach(n => {
      if (n.title.toLowerCase().includes(q) || n.content?.toLowerCase().includes(q)) {
        res.push({ id: n.id, type: 'note', title: n.title, subtitle: n.category, path: '/notes' });
      }
    });

    reading.forEach(r => {
      if (r.title.toLowerCase().includes(q) || r.author?.toLowerCase().includes(q)) {
        res.push({ id: r.id, type: 'reading', title: r.title, subtitle: r.author, path: '/reading' });
      }
    });

    setResults(res.slice(0, 10));
    setSelected(0);
  }, [query, papers, tasks, notes, reading]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown') setSelected(s => Math.min(s + 1, results.length - 1));
      if (e.key === 'ArrowUp') setSelected(s => Math.max(s - 1, 0));
      if (e.key === 'Enter' && results[selected]) {
        navigate(results[selected].path);
        onClose();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, results, selected, navigate, onClose]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-700">
          <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search papers, tasks, notes, reading..."
            className="flex-1 bg-transparent text-slate-200 placeholder-slate-500 text-sm focus:outline-none"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-slate-500 hover:text-slate-300">
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:block text-xs text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded">ESC</kbd>
        </div>

        {results.length > 0 ? (
          <div className="py-2 max-h-80 overflow-y-auto">
            {results.map((r, i) => {
              const cfg = typeConfig[r.type];
              const Icon = cfg.icon;
              return (
                <button
                  key={r.id}
                  onClick={() => { navigate(r.path); onClose(); }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                    i === selected ? 'bg-slate-700' : 'hover:bg-slate-700/50'
                  }`}
                >
                  <Icon className={`w-4 h-4 flex-shrink-0 ${cfg.color}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-200 truncate">{r.title}</p>
                    <p className="text-xs text-slate-500 truncate">{r.subtitle}</p>
                  </div>
                  <span className={`text-xs ${cfg.color} bg-slate-900 px-1.5 py-0.5 rounded flex-shrink-0`}>
                    {cfg.label}
                  </span>
                </button>
              );
            })}
          </div>
        ) : query ? (
          <div className="py-8 text-center text-slate-500 text-sm">No results for "{query}"</div>
        ) : (
          <div className="py-6 px-4">
            <p className="text-xs text-slate-500 mb-3 uppercase tracking-wide">Search across</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(typeConfig).map(([type, cfg]) => {
                const Icon = cfg.icon;
                return (
                  <span key={type} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700/50 rounded-lg text-sm text-slate-300">
                    <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
                    {cfg.label}s
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="border-t border-slate-700 px-4 py-2 flex items-center gap-4 text-xs text-slate-500">
          <span><kbd className="bg-slate-900 px-1 rounded">↑↓</kbd> Navigate</span>
          <span><kbd className="bg-slate-900 px-1 rounded">↵</kbd> Open</span>
          <span><kbd className="bg-slate-900 px-1 rounded">ESC</kbd> Close</span>
        </div>
      </div>
    </div>
  );
}
