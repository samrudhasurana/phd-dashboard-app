import { useEffect, useState, useCallback, useRef } from 'react';
import {
  StickyNote, Plus, Search, Pin, PinOff, Pencil, Trash2,
  Eye, Code2, Tag, Filter,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { PageSkeleton } from '../components/LoadingSkeleton';
import { renderMarkdown } from '../utils/markdown';
import { useDebounce } from '../hooks/useDebounce';
import type { Note, NoteCategory } from '../types';

const CATEGORIES: NoteCategory[] = ['research', 'meeting', 'idea', 'lecture', 'misc'];

const CATEGORY_COLORS: Record<NoteCategory, string> = {
  research: 'bg-blue-900/40 text-blue-300 border-blue-700',
  meeting:  'bg-purple-900/40 text-purple-300 border-purple-700',
  idea:     'bg-amber-900/40 text-amber-300 border-amber-700',
  lecture:  'bg-emerald-900/40 text-emerald-300 border-emerald-700',
  misc:     'bg-slate-700 text-slate-300 border-slate-600',
};

const EMPTY_NOTE: Omit<Note, 'id' | 'createdAt' | 'modifiedAt'> = {
  title: '', content: '', tags: [], category: 'misc', pinned: false,
};

export default function Notes() {
  const { githubService } = useAuth();
  const { addToast } = useToast();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<NoteCategory | 'all'>('all');
  const [filterTag, setFilterTag] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editNote, setEditNote] = useState<Note | null>(null);
  const [form, setForm] = useState({ ...EMPTY_NOTE, tagsStr: '' });
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
  const currentNoteId = useRef<string | null>(null);

  useEffect(() => {
    if (!githubService) return;
    githubService.readFile('notes').then(setNotes).finally(() => setLoading(false));
  }, [githubService]);

  const allTags = [...new Set(notes.flatMap(n => n.tags))];

  const filtered = notes
    .filter(n => {
      const q = search.toLowerCase();
      const matchSearch = !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
      const matchCat = filterCat === 'all' || n.category === filterCat;
      const matchTag = !filterTag || n.tags.includes(filterTag);
      return matchSearch && matchCat && matchTag;
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime();
    });

  function openAdd() {
    setEditNote(null);
    setForm({ ...EMPTY_NOTE, tagsStr: '' });
    setPreview(false);
    currentNoteId.current = null;
    setModalOpen(true);
  }

  function openEdit(note: Note) {
    setEditNote(note);
    setForm({ ...note, tagsStr: note.tags.join(', ') });
    setPreview(false);
    currentNoteId.current = note.id;
    setModalOpen(true);
  }

  const doSave = useCallback(async (noteForm: typeof form, existingNote: Note | null, isAuto = false) => {
    if (!githubService || !noteForm.title.trim()) return;
    if (isAuto) setAutoSaving(true);
    else setSaving(true);

    try {
      const now = new Date().toISOString();
      const tags = noteForm.tagsStr.split(',').map(t => t.trim()).filter(Boolean);
      let updated: Note[];

      if (existingNote) {
        updated = notes.map(n =>
          n.id === existingNote.id
            ? { ...n, ...noteForm, tags, modifiedAt: now }
            : n
        );
      } else {
        const newNote: Note = {
          ...noteForm,
          id: crypto.randomUUID(),
          tags,
          createdAt: now,
          modifiedAt: now,
        };
        currentNoteId.current = newNote.id;
        updated = [...notes, newNote];
        // After creating, treat subsequent saves as edits
        setEditNote(newNote);
      }

      await githubService.writeFile('notes', updated);
      setNotes(updated);
      if (!isAuto) {
        setModalOpen(false);
        addToast(existingNote ? 'Note updated' : 'Note saved', 'success');
      }
    } catch {
      if (!isAuto) addToast('Failed to save note', 'error');
    } finally {
      if (isAuto) setAutoSaving(false);
      else setSaving(false);
    }
  }, [githubService, notes, addToast]);

  // Auto-save debounce (2 seconds)
  const autoSave = useDebounce(
    (noteForm: typeof form, existingNote: Note | null) => doSave(noteForm, existingNote, true),
    2000
  );

  function handleContentChange(content: string) {
    setForm(f => {
      const updated = { ...f, content };
      autoSave(updated, editNote);
      return updated;
    });
  }

  async function deleteNote(id: string) {
    if (!githubService || !confirm('Delete this note?')) return;
    const updated = notes.filter(n => n.id !== id);
    await githubService.writeFile('notes', updated).catch(() => null);
    setNotes(updated);
    addToast('Note deleted', 'success');
  }

  async function togglePin(note: Note) {
    if (!githubService) return;
    const updated = notes.map(n => n.id === note.id ? { ...n, pinned: !n.pinned } : n);
    await githubService.writeFile('notes', updated).catch(() => null);
    setNotes(updated);
  }

  if (loading) return <PageSkeleton />;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="section-header">
        <div>
          <h1 className="page-title">Notes</h1>
          <p className="text-sm text-slate-500 mt-0.5">{notes.length} notes · {notes.filter(n => n.pinned).length} pinned</p>
        </div>
        <button onClick={openAdd} className="btn-primary">
          <Plus className="w-4 h-4" /> New Note
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notes..." className="input pl-9" />
        </div>
        <Filter className="w-4 h-4 text-slate-400" />
        <select value={filterCat} onChange={e => setFilterCat(e.target.value as NoteCategory | 'all')} className="input w-auto">
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
        </select>
        {allTags.length > 0 && (
          <select value={filterTag} onChange={e => setFilterTag(e.target.value)} className="input w-auto">
            <option value="">All Tags</option>
            {allTags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
      </div>

      {/* Notes grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={StickyNote}
          title="No notes yet"
          description="Capture your ideas, meeting notes, and lecture notes. Supports Markdown."
          action={{ label: 'Create your first note', onClick: openAdd }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(note => (
            <div key={note.id} className="card-hover p-4 space-y-3 group">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-slate-200 truncate">{note.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {new Date(note.modifiedAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => togglePin(note)} className={`btn-ghost p-1.5 ${note.pinned ? 'text-amber-400' : ''}`}>
                    {note.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                  </button>
                  <button onClick={() => openEdit(note)} className="btn-ghost p-1.5">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteNote(note.id)} className="btn-ghost p-1.5 hover:text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-400 line-clamp-3 leading-relaxed">
                {note.content.replace(/[#*`_\[\]]/g, '').slice(0, 200)}
              </p>

              <div className="flex items-center justify-between">
                <span className={`badge border text-xs ${CATEGORY_COLORS[note.category]}`}>
                  {note.category}
                </span>
                <div className="flex flex-wrap gap-1 justify-end">
                  {note.tags.slice(0, 2).map(tag => (
                    <span key={tag} className="badge bg-slate-700 text-slate-400 border border-slate-600 text-xs">
                      <Tag className="w-2.5 h-2.5" />{tag}
                    </span>
                  ))}
                  {note.tags.length > 2 && (
                    <span className="badge bg-slate-700 text-slate-500 text-xs">+{note.tags.length - 2}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Note editor modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editNote ? 'Edit Note' : 'New Note'} size="xl">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="label">Title *</label>
              <input className="input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Note title" />
            </div>
            <div>
              <label className="label">Category</label>
              <select className="input" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value as NoteCategory }))}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="label">Tags (comma-separated)</label>
            <input className="input" value={form.tagsStr} onChange={e => setForm(f => ({ ...f, tagsStr: e.target.value }))} placeholder="macro, theory" />
          </div>

          {/* Editor / Preview toggle */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label mb-0">Content</label>
              <div className="flex gap-1">
                <button
                  onClick={() => setPreview(false)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs ${!preview ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <Code2 className="w-3.5 h-3.5" /> Editor
                </button>
                <button
                  onClick={() => setPreview(true)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs ${preview ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <Eye className="w-3.5 h-3.5" /> Preview
                </button>
              </div>
            </div>

            {preview ? (
              <div
                className="markdown-preview min-h-[300px] p-4 bg-slate-900/50 rounded-lg border border-slate-700 overflow-auto"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(form.content) }}
              />
            ) : (
              <textarea
                className="input resize-none font-mono text-sm min-h-[300px]"
                value={form.content}
                onChange={e => handleContentChange(e.target.value)}
                placeholder="Write in Markdown...&#10;&#10;# Heading&#10;**bold** *italic*&#10;- list item"
              />
            )}
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="pinned"
                checked={form.pinned}
                onChange={e => setForm(f => ({ ...f, pinned: e.target.checked }))}
                className="rounded accent-indigo-600"
              />
              <label htmlFor="pinned" className="text-sm text-slate-400 cursor-pointer">Pin this note</label>
            </div>
            {autoSaving && <span className="text-xs text-slate-500">Auto-saving...</span>}
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Close</button>
            <button onClick={() => doSave(form, editNote)} disabled={saving || !form.title.trim()} className="btn-primary flex-1">
              {saving ? 'Saving...' : 'Save Note'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
