import { useEffect, useState, useCallback } from 'react';
import {
  FileText, Plus, Search, Download, LayoutGrid, List,
  ExternalLink, Pencil, Trash2, Tag, X, Filter,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { downloadBibtex } from '../utils/bibtex';
import type { Paper, PaperStatus } from '../types';

const STATUS_CONFIG: Record<PaperStatus, { label: string; color: string }> = {
  'reading':   { label: 'Reading',   color: 'bg-blue-900/50 text-blue-400 border border-blue-700' },
  'to-read':   { label: 'To Read',   color: 'bg-slate-700 text-slate-300 border border-slate-600' },
  'done':      { label: 'Done',      color: 'bg-emerald-900/50 text-emerald-400 border border-emerald-700' },
  'citing':    { label: 'Citing',    color: 'bg-purple-900/50 text-purple-400 border border-purple-700' },
  'abandoned': { label: 'Abandoned', color: 'bg-red-900/30 text-red-400 border border-red-800' },
};

const TAG_COLORS = [
  'bg-indigo-900/50 text-indigo-300 border-indigo-700',
  'bg-cyan-900/50 text-cyan-300 border-cyan-700',
  'bg-amber-900/50 text-amber-300 border-amber-700',
  'bg-rose-900/50 text-rose-300 border-rose-700',
  'bg-teal-900/50 text-teal-300 border-teal-700',
];

function tagColor(tag: string): string {
  let hash = 0;
  for (const c of tag) hash = ((hash << 5) - hash) + c.charCodeAt(0);
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length];
}

const EMPTY_PAPER: Omit<Paper, 'id' | 'dateAdded' | 'dateModified'> = {
  title: '', authors: [], journal: '', year: new Date().getFullYear(),
  status: 'to-read', tags: [], notes: '', url: '', citationCount: 0,
};

export default function Papers() {
  const { githubService } = useAuth();
  const { addToast } = useToast();
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<'table' | 'card'>('table');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<PaperStatus | 'all'>('all');
  const [filterTag, setFilterTag] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editPaper, setEditPaper] = useState<Paper | null>(null);
  const [form, setForm] = useState({ ...EMPTY_PAPER, authorsStr: '', tagsStr: '' });

  useEffect(() => {
    if (!githubService) return;
    githubService.readFile('papers').then(data => {
      setPapers(data);
    }).finally(() => setLoading(false));
  }, [githubService]);

  const allTags = [...new Set(papers.flatMap(p => p.tags))];

  const filtered = papers.filter(p => {
    const q = search.toLowerCase();
    const matchSearch = !q ||
      p.title.toLowerCase().includes(q) ||
      p.authors.some(a => a.toLowerCase().includes(q)) ||
      p.journal.toLowerCase().includes(q);
    const matchStatus = filterStatus === 'all' || p.status === filterStatus;
    const matchTag = !filterTag || p.tags.includes(filterTag);
    return matchSearch && matchStatus && matchTag;
  });

  function openAdd() {
    setEditPaper(null);
    setForm({ ...EMPTY_PAPER, authorsStr: '', tagsStr: '' });
    setModalOpen(true);
  }

  function openEdit(paper: Paper) {
    setEditPaper(paper);
    setForm({
      ...paper,
      authorsStr: paper.authors.join(', '),
      tagsStr: paper.tags.join(', '),
    });
    setModalOpen(true);
  }

  const savePaper = useCallback(async () => {
    if (!githubService || !form.title.trim()) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const authors = form.authorsStr.split(',').map(a => a.trim()).filter(Boolean);
      const tags = form.tagsStr.split(',').map(t => t.trim()).filter(Boolean);

      let updated: Paper[];
      if (editPaper) {
        updated = papers.map(p =>
          p.id === editPaper.id
            ? { ...form, id: p.id, authors, tags, dateAdded: p.dateAdded, dateModified: now }
            : p
        );
      } else {
        const newPaper: Paper = {
          ...form,
          id: crypto.randomUUID(),
          authors,
          tags,
          dateAdded: now,
          dateModified: now,
        };
        updated = [...papers, newPaper];
      }

      await githubService.writeFile('papers', updated);
      setPapers(updated);
      setModalOpen(false);
      addToast(editPaper ? 'Paper updated' : 'Paper added', 'success');
    } catch {
      addToast('Failed to save paper', 'error');
    } finally {
      setSaving(false);
    }
  }, [githubService, form, editPaper, papers, addToast]);

  async function deletePaper(id: string) {
    if (!githubService || !confirm('Delete this paper?')) return;
    setSaving(true);
    try {
      const updated = papers.filter(p => p.id !== id);
      await githubService.writeFile('papers', updated);
      setPapers(updated);
      addToast('Paper deleted', 'success');
    } catch {
      addToast('Failed to delete paper', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="section-header">
        <div>
          <h1 className="page-title">Research Papers</h1>
          <p className="text-sm text-slate-500 mt-0.5">{papers.length} papers tracked</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => downloadBibtex(filtered)} className="btn-secondary">
            <Download className="w-4 h-4" /> Export BibTeX
          </button>
          <button onClick={openAdd} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Paper
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by title or author..."
            className="input pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value as PaperStatus | 'all')}
            className="input w-auto"
          >
            <option value="all">All Status</option>
            {Object.entries(STATUS_CONFIG).map(([v, { label }]) => (
              <option key={v} value={v}>{label}</option>
            ))}
          </select>

          {allTags.length > 0 && (
            <select
              value={filterTag}
              onChange={e => setFilterTag(e.target.value)}
              className="input w-auto"
            >
              <option value="">All Tags</option>
              {allTags.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          )}
        </div>

        {/* View toggle */}
        <div className="flex gap-1 bg-slate-800 p-1 rounded-lg border border-slate-700">
          <button
            onClick={() => setView('table')}
            className={`p-1.5 rounded ${view === 'table' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            onClick={() => setView('card')}
            className={`p-1.5 rounded ${view === 'card' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No papers yet"
          description="Start tracking your research papers. You can add papers, set their status, and export to BibTeX."
          action={{ label: 'Add your first paper', onClick: openAdd }}
        />
      ) : view === 'table' ? (
        <PaperTable papers={filtered} onEdit={openEdit} onDelete={deletePaper} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(paper => (
            <PaperCard key={paper.id} paper={paper} onEdit={openEdit} onDelete={deletePaper} />
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editPaper ? 'Edit Paper' : 'Add Paper'}
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className="label">Title *</label>
            <input
              className="input"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              placeholder="Paper title"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Authors (comma-separated)</label>
              <input
                className="input"
                value={form.authorsStr}
                onChange={e => setForm(f => ({ ...f, authorsStr: e.target.value }))}
                placeholder="Author One, Author Two"
              />
            </div>
            <div>
              <label className="label">Journal / Conference</label>
              <input
                className="input"
                value={form.journal}
                onChange={e => setForm(f => ({ ...f, journal: e.target.value }))}
                placeholder="Journal of Economics"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="label">Year</label>
              <input
                type="number"
                className="input"
                value={form.year}
                onChange={e => setForm(f => ({ ...f, year: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="label">Status</label>
              <select
                className="input"
                value={form.status}
                onChange={e => setForm(f => ({ ...f, status: e.target.value as PaperStatus }))}
              >
                {Object.entries(STATUS_CONFIG).map(([v, { label }]) => (
                  <option key={v} value={v}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Citations</label>
              <input
                type="number"
                className="input"
                value={form.citationCount ?? 0}
                onChange={e => setForm(f => ({ ...f, citationCount: Number(e.target.value) }))}
              />
            </div>
          </div>
          <div>
            <label className="label">URL</label>
            <input
              className="input"
              value={form.url}
              onChange={e => setForm(f => ({ ...f, url: e.target.value }))}
              placeholder="https://arxiv.org/..."
            />
          </div>
          <div>
            <label className="label">Tags (comma-separated)</label>
            <input
              className="input"
              value={form.tagsStr}
              onChange={e => setForm(f => ({ ...f, tagsStr: e.target.value }))}
              placeholder="macro, theory, empirics"
            />
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea
              className="input resize-none"
              rows={3}
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Personal notes about this paper..."
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
            <button onClick={savePaper} disabled={saving || !form.title.trim()} className="btn-primary flex-1">
              {saving ? 'Saving...' : editPaper ? 'Update' : 'Add Paper'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function PaperTable({ papers, onEdit, onDelete }: {
  papers: Paper[];
  onEdit: (p: Paper) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wide px-4 py-3">Title</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wide px-4 py-3">Authors</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wide px-4 py-3">Journal</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wide px-4 py-3">Year</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wide px-4 py-3">Status</th>
              <th className="text-left text-xs font-medium text-slate-400 uppercase tracking-wide px-4 py-3">Tags</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {papers.map((paper, i) => (
              <tr
                key={paper.id}
                className={`border-b border-slate-700/50 hover:bg-slate-700/20 transition-colors ${
                  i === papers.length - 1 ? 'border-b-0' : ''
                }`}
              >
                <td className="px-4 py-3 max-w-xs">
                  <div className="flex items-start gap-2">
                    <p className="text-sm text-slate-200 font-medium line-clamp-2">{paper.title}</p>
                    {paper.url && (
                      <a href={paper.url} target="_blank" rel="noopener" className="text-indigo-400 hover:text-indigo-300 flex-shrink-0 mt-0.5">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-slate-400 max-w-[160px]">
                  <span className="truncate block">{paper.authors.slice(0, 2).join(', ')}{paper.authors.length > 2 ? ' et al.' : ''}</span>
                </td>
                <td className="px-4 py-3 text-sm text-slate-400 max-w-[140px]">
                  <span className="truncate block">{paper.journal}</span>
                </td>
                <td className="px-4 py-3 text-sm text-slate-400">{paper.year}</td>
                <td className="px-4 py-3">
                  <span className={`badge ${STATUS_CONFIG[paper.status].color}`}>
                    {STATUS_CONFIG[paper.status].label}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1 max-w-[180px]">
                    {paper.tags.slice(0, 3).map(tag => (
                      <span key={tag} className={`badge border ${tagColor(tag)}`}>{tag}</span>
                    ))}
                    {paper.tags.length > 3 && (
                      <span className="badge bg-slate-700 text-slate-400">+{paper.tags.length - 3}</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button onClick={() => onEdit(paper)} className="btn-ghost p-1.5">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => onDelete(paper.id)} className="btn-ghost p-1.5 hover:text-red-400">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PaperCard({ paper, onEdit, onDelete }: {
  paper: Paper;
  onEdit: (p: Paper) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="card-hover p-5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2">
            <h3 className="text-sm font-semibold text-slate-200 line-clamp-2 flex-1">{paper.title}</h3>
            {paper.url && (
              <a href={paper.url} target="_blank" rel="noopener" className="text-indigo-400 hover:text-indigo-300 flex-shrink-0 mt-0.5">
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {paper.authors.slice(0, 2).join(', ')}{paper.authors.length > 2 ? ' et al.' : ''} · {paper.year}
          </p>
          {paper.journal && <p className="text-xs text-slate-500 truncate">{paper.journal}</p>}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className={`badge ${STATUS_CONFIG[paper.status].color}`}>
          {STATUS_CONFIG[paper.status].label}
        </span>
        {paper.citationCount ? (
          <span className="text-xs text-slate-500">{paper.citationCount} citations</span>
        ) : null}
      </div>

      {paper.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {paper.tags.map(tag => (
            <span key={tag} className={`badge border ${tagColor(tag)}`}>
              <Tag className="w-2.5 h-2.5" />{tag}
            </span>
          ))}
        </div>
      )}

      {paper.notes && (
        <p className="text-xs text-slate-500 line-clamp-2 border-t border-slate-700 pt-2">{paper.notes}</p>
      )}

      <div className="flex gap-2 pt-1 border-t border-slate-700">
        <button onClick={() => onEdit(paper)} className="btn-ghost flex-1 justify-center text-xs py-1.5">
          <Pencil className="w-3.5 h-3.5" /> Edit
        </button>
        <button onClick={() => onDelete(paper.id)} className="btn-ghost flex-1 justify-center text-xs py-1.5 hover:text-red-400">
          <X className="w-3.5 h-3.5" /> Delete
        </button>
      </div>
    </div>
  );
}
