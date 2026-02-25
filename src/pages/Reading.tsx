import { useEffect, useState, useCallback } from 'react';
import {
  BookMarked, Plus, Search, Filter, ExternalLink,
  Pencil, Trash2, CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { PageSkeleton } from '../components/LoadingSkeleton';
import type { ReadingItem, ReadingType, ReadingStatus } from '../types';

const TYPE_CONFIG: Record<ReadingType, { label: string; color: string; bg: string }> = {
  book:    { label: 'Book',    color: 'text-emerald-400', bg: 'bg-emerald-900/30 border-emerald-700' },
  paper:   { label: 'Paper',   color: 'text-blue-400',    bg: 'bg-blue-900/30 border-blue-700' },
  article: { label: 'Article', color: 'text-purple-400',  bg: 'bg-purple-900/30 border-purple-700' },
  blog:    { label: 'Blog',    color: 'text-amber-400',   bg: 'bg-amber-900/30 border-amber-700' },
  course:  { label: 'Course',  color: 'text-rose-400',    bg: 'bg-rose-900/30 border-rose-700' },
};

const STATUS_CONFIG: Record<ReadingStatus, { label: string; color: string }> = {
  'want-to-read': { label: 'Want to Read', color: 'text-slate-400' },
  'reading':      { label: 'Reading',      color: 'text-blue-400' },
  'done':         { label: 'Done',         color: 'text-emerald-400' },
  'abandoned':    { label: 'Abandoned',    color: 'text-red-400' },
};

const TYPES: ReadingType[] = ['book', 'paper', 'article', 'blog', 'course'];
const STATUSES: ReadingStatus[] = ['want-to-read', 'reading', 'done', 'abandoned'];

const EMPTY_FORM = {
  title: '', author: '', type: 'book' as ReadingType,
  status: 'want-to-read' as ReadingStatus, priority: 'medium' as 'low' | 'medium' | 'high',
  notes: '', url: '', tags: '',
};

export default function Reading() {
  const { githubService } = useAuth();
  const { addToast } = useToast();
  const [items, setItems] = useState<ReadingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<ReadingType | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<ReadingStatus | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<ReadingItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (!githubService) return;
    githubService.readFile('reading').then(setItems).finally(() => setLoading(false));
  }, [githubService]);

  const filtered = items.filter(item => {
    const q = search.toLowerCase();
    const matchSearch = !q || item.title.toLowerCase().includes(q) || item.author?.toLowerCase().includes(q);
    const matchType = filterType === 'all' || item.type === filterType;
    const matchStatus = filterStatus === 'all' || item.status === filterStatus;
    return matchSearch && matchType && matchStatus;
  });

  function openAdd() {
    setEditItem(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(item: ReadingItem) {
    setEditItem(item);
    setForm({ ...item, tags: item.tags.join(', ') });
    setModalOpen(true);
  }

  const saveItem = useCallback(async () => {
    if (!githubService || !form.title.trim()) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const tags = form.tags.split(',').map(t => t.trim()).filter(Boolean);
      let updated: ReadingItem[];
      if (editItem) {
        updated = items.map(i => i.id === editItem.id ? { ...editItem, ...form, tags } : i);
      } else {
        updated = [...items, {
          ...form, id: crypto.randomUUID(), tags,
          dateAdded: now,
          completedAt: form.status === 'done' ? now : undefined,
        }];
      }
      await githubService.writeFile('reading', updated);
      setItems(updated);
      setModalOpen(false);
      addToast(editItem ? 'Item updated' : 'Item added', 'success');
    } catch {
      addToast('Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  }, [githubService, form, editItem, items, addToast]);

  async function deleteItem(id: string) {
    if (!githubService || !confirm('Delete this item?')) return;
    const updated = items.filter(i => i.id !== id);
    await githubService.writeFile('reading', updated).catch(() => null);
    setItems(updated);
    addToast('Item deleted', 'success');
  }

  async function markDone(item: ReadingItem) {
    if (!githubService) return;
    const now = new Date().toISOString();
    const updated = items.map(i =>
      i.id === item.id ? { ...i, status: 'done' as ReadingStatus, completedAt: now } : i
    );
    await githubService.writeFile('reading', updated).catch(() => null);
    setItems(updated);
    addToast('Marked as done!', 'success');
  }

  // Stats
  const stats = {
    total: items.length,
    reading: items.filter(i => i.status === 'reading').length,
    done: items.filter(i => i.status === 'done').length,
    wantToRead: items.filter(i => i.status === 'want-to-read').length,
  };

  if (loading) return <PageSkeleton />;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="section-header">
        <div>
          <h1 className="page-title">Reading List</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {stats.reading} reading · {stats.done} done · {stats.wantToRead} want to read
          </p>
        </div>
        <button onClick={openAdd} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Item
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search titles or authors..." className="input pl-9" />
        </div>
        <Filter className="w-4 h-4 text-slate-400" />
        <select value={filterType} onChange={e => setFilterType(e.target.value as ReadingType | 'all')} className="input w-auto">
          <option value="all">All Types</option>
          {TYPES.map(t => <option key={t} value={t}>{TYPE_CONFIG[t].label}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value as ReadingStatus | 'all')} className="input w-auto">
          <option value="all">All Status</option>
          {STATUSES.map(s => <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>)}
        </select>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="Reading list is empty"
          description="Add books, papers, articles, and courses to keep track of what you want to read."
          action={{ label: 'Add first item', onClick: openAdd }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(item => {
            const typeCfg = TYPE_CONFIG[item.type];
            const statusCfg = STATUS_CONFIG[item.status];
            return (
              <div key={item.id} className="card-hover p-4 space-y-3 group">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-2">
                      <h3 className="text-sm font-semibold text-slate-200 line-clamp-2 flex-1">{item.title}</h3>
                      {item.url && (
                        <a href={item.url} target="_blank" rel="noopener" className="text-indigo-400 flex-shrink-0 mt-0.5">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                    {item.author && <p className="text-xs text-slate-500 mt-0.5">{item.author}</p>}
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => openEdit(item)} className="btn-ghost p-1.5"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => deleteItem(item.id)} className="btn-ghost p-1.5 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className={`badge border text-xs ${typeCfg.bg} ${typeCfg.color}`}>{typeCfg.label}</span>
                  <span className={`text-xs font-medium ${statusCfg.color}`}>{statusCfg.label}</span>
                </div>

                {item.notes && (
                  <p className="text-xs text-slate-500 line-clamp-2">{item.notes}</p>
                )}

                {item.status === 'reading' && (
                  <button
                    onClick={() => markDone(item)}
                    className="w-full btn-secondary text-xs py-1.5 justify-center"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Mark as Done
                  </button>
                )}

                {item.status === 'done' && item.completedAt && (
                  <p className="text-xs text-slate-600">
                    Completed {new Date(item.completedAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editItem ? 'Edit Item' : 'Add to Reading List'} size="lg">
        <div className="space-y-4">
          <div>
            <label className="label">Title *</label>
            <input className="input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Title" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Author</label>
              <input className="input" value={form.author} onChange={e => setForm(f => ({ ...f, author: e.target.value }))} placeholder="Author name" />
            </div>
            <div>
              <label className="label">Type</label>
              <select className="input" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as ReadingType }))}>
                {TYPES.map(t => <option key={t} value={t}>{TYPE_CONFIG[t].label}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value as ReadingStatus }))}>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value as 'low' | 'medium' | 'high' }))}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">URL</label>
            <input className="input" value={form.url} onChange={e => setForm(f => ({ ...f, url: e.target.value }))} placeholder="https://..." />
          </div>
          <div>
            <label className="label">Tags (comma-separated)</label>
            <input className="input" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="theory, methods" />
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea className="input resize-none" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
            <button onClick={saveItem} disabled={saving || !form.title.trim()} className="btn-primary flex-1">
              {saving ? 'Saving...' : editItem ? 'Update' : 'Add'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
