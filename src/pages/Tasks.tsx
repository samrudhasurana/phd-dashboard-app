import { useEffect, useState, useCallback } from 'react';
import {
  CheckSquare, Plus, List, LayoutGrid, Filter, Search,
  Pencil, Trash2, Circle, CheckCircle2, Clock, AlertCircle,
  ChevronDown, ChevronRight, Square,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { PageSkeleton } from '../components/LoadingSkeleton';
import type { Task, TaskStatus, TaskPriority, TaskCategory, Subtask } from '../types';

const STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; icon: typeof Circle }> = {
  'todo':        { label: 'To Do',       color: 'text-slate-400',   icon: Circle },
  'in-progress': { label: 'In Progress', color: 'text-blue-400',    icon: Clock },
  'done':        { label: 'Done',        color: 'text-emerald-400', icon: CheckCircle2 },
  'blocked':     { label: 'Blocked',     color: 'text-red-400',     icon: AlertCircle },
};

const PRIORITY_CONFIG: Record<TaskPriority, { label: string; color: string; bg: string }> = {
  'low':    { label: 'Low',    color: 'text-slate-400',   bg: 'bg-slate-700/50 border-slate-600' },
  'medium': { label: 'Medium', color: 'text-blue-400',    bg: 'bg-blue-900/30 border-blue-700' },
  'high':   { label: 'High',   color: 'text-orange-400',  bg: 'bg-orange-900/30 border-orange-700' },
  'urgent': { label: 'Urgent', color: 'text-red-400',     bg: 'bg-red-900/30 border-red-700' },
};

const CATEGORIES: TaskCategory[] = ['research', 'coursework', 'admin', 'personal', 'writing', 'reading'];
const STATUSES: TaskStatus[] = ['todo', 'in-progress', 'done', 'blocked'];

function isOverdue(task: Task): boolean {
  if (task.status === 'done' || !task.dueDate) return false;
  return new Date(task.dueDate) < new Date();
}

const EMPTY_FORM = {
  title: '', description: '', status: 'todo' as TaskStatus,
  priority: 'medium' as TaskPriority, dueDate: '', category: 'research' as TaskCategory,
  tags: '', subtasks: [] as Subtask[],
};

export default function Tasks() {
  const { githubService } = useAuth();
  const { addToast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<'list' | 'kanban'>('list');
  const [search, setSearch] = useState('');
  const [filterPriority, setFilterPriority] = useState<TaskPriority | 'all'>('all');
  const [filterCategory, setFilterCategory] = useState<TaskCategory | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [newSubtask, setNewSubtask] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!githubService) return;
    githubService.readFile('tasks').then(setTasks).finally(() => setLoading(false));
  }, [githubService]);

  const filtered = tasks.filter(t => {
    const q = search.toLowerCase();
    const matchSearch = !q || t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q);
    const matchPriority = filterPriority === 'all' || t.priority === filterPriority;
    const matchCategory = filterCategory === 'all' || t.category === filterCategory;
    return matchSearch && matchPriority && matchCategory;
  });

  function openAdd() {
    setEditTask(null);
    setForm(EMPTY_FORM);
    setNewSubtask('');
    setModalOpen(true);
  }

  function openEdit(task: Task) {
    setEditTask(task);
    setForm({ ...task, tags: task.tags.join(', '), subtasks: task.subtasks });
    setNewSubtask('');
    setModalOpen(true);
  }

  const saveTask = useCallback(async () => {
    if (!githubService || !form.title.trim()) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const tags = form.tags.split(',').map(t => t.trim()).filter(Boolean);
      let updated: Task[];
      if (editTask) {
        updated = tasks.map(t =>
          t.id === editTask.id
            ? { ...editTask, ...form, tags, createdAt: editTask.createdAt }
            : t
        );
      } else {
        updated = [...tasks, { ...form, id: crypto.randomUUID(), tags, createdAt: now }];
      }
      await githubService.writeFile('tasks', updated);
      setTasks(updated);
      setModalOpen(false);
      addToast(editTask ? 'Task updated' : 'Task created', 'success');
    } catch {
      addToast('Failed to save task', 'error');
    } finally {
      setSaving(false);
    }
  }, [githubService, form, editTask, tasks, addToast]);

  async function deleteTask(id: string) {
    if (!githubService || !confirm('Delete this task?')) return;
    const updated = tasks.filter(t => t.id !== id);
    await githubService.writeFile('tasks', updated).catch(() => null);
    setTasks(updated);
    addToast('Task deleted', 'success');
  }

  async function toggleStatus(task: Task) {
    if (!githubService) return;
    const nextStatus: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    const updated = tasks.map(t => t.id === task.id ? { ...t, status: nextStatus } : t);
    await githubService.writeFile('tasks', updated).catch(() => null);
    setTasks(updated);
  }

  async function bulkComplete() {
    if (!githubService || selected.size === 0) return;
    const updated = tasks.map(t => selected.has(t.id) ? { ...t, status: 'done' as TaskStatus } : t);
    await githubService.writeFile('tasks', updated).catch(() => null);
    setTasks(updated);
    setSelected(new Set());
    addToast(`${selected.size} tasks marked done`, 'success');
  }

  function addSubtask() {
    if (!newSubtask.trim()) return;
    const sub: Subtask = { id: crypto.randomUUID(), title: newSubtask.trim(), done: false };
    setForm(f => ({ ...f, subtasks: [...f.subtasks, sub] }));
    setNewSubtask('');
  }

  function toggleSubtask(id: string) {
    setForm(f => ({
      ...f,
      subtasks: f.subtasks.map(s => s.id === id ? { ...s, done: !s.done } : s),
    }));
  }

  function removeSubtask(id: string) {
    setForm(f => ({ ...f, subtasks: f.subtasks.filter(s => s.id !== id) }));
  }

  if (loading) return <PageSkeleton />;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="section-header">
        <div>
          <h1 className="page-title">Task Manager</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {tasks.filter(t => t.status !== 'done').length} active · {tasks.filter(t => isOverdue(t)).length} overdue
          </p>
        </div>
        <div className="flex gap-2">
          {selected.size > 0 && (
            <button onClick={bulkComplete} className="btn-secondary">
              <CheckCircle2 className="w-4 h-4" /> Complete {selected.size}
            </button>
          )}
          <button onClick={openAdd} className="btn-primary">
            <Plus className="w-4 h-4" /> New Task
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="input pl-9"
          />
        </div>
        <Filter className="w-4 h-4 text-slate-400" />
        <select value={filterPriority} onChange={e => setFilterPriority(e.target.value as TaskPriority | 'all')} className="input w-auto">
          <option value="all">All Priority</option>
          {Object.entries(PRIORITY_CONFIG).map(([v, { label }]) => <option key={v} value={v}>{label}</option>)}
        </select>
        <select value={filterCategory} onChange={e => setFilterCategory(e.target.value as TaskCategory | 'all')} className="input w-auto">
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
        </select>
        <div className="flex gap-1 bg-slate-800 p-1 rounded-lg border border-slate-700">
          <button
            onClick={() => setView('list')}
            className={`p-1.5 rounded ${view === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            onClick={() => setView('kanban')}
            className={`p-1.5 rounded ${view === 'kanban' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks yet"
          description="Break your work into tasks, set priorities and deadlines to stay on track."
          action={{ label: 'Create your first task', onClick: openAdd }}
        />
      ) : view === 'list' ? (
        <TaskListView
          tasks={filtered}
          selected={selected}
          onSelect={id => setSelected(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; })}
          onEdit={openEdit}
          onDelete={deleteTask}
          onToggle={toggleStatus}
        />
      ) : (
        <KanbanView tasks={filtered} onEdit={openEdit} onDelete={deleteTask} onToggle={toggleStatus} />
      )}

      {/* Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editTask ? 'Edit Task' : 'New Task'} size="lg">
        <div className="space-y-4">
          <div>
            <label className="label">Title *</label>
            <input className="input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Task title" />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input resize-none" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Details..." />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value as TaskStatus }))}>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value as TaskPriority }))}>
                {Object.entries(PRIORITY_CONFIG).map(([v, { label }]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Category</label>
              <select className="input" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value as TaskCategory }))}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Due Date</label>
              <input type="date" className="input" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="label">Tags (comma-separated)</label>
            <input className="input" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="econometrics, chapter2" />
          </div>

          {/* Subtasks */}
          <div>
            <label className="label">Subtasks</label>
            <div className="space-y-2 mb-2">
              {form.subtasks.map(sub => (
                <div key={sub.id} className="flex items-center gap-2">
                  <button onClick={() => toggleSubtask(sub.id)}>
                    {sub.done ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Square className="w-4 h-4 text-slate-500" />}
                  </button>
                  <span className={`flex-1 text-sm ${sub.done ? 'line-through text-slate-500' : 'text-slate-300'}`}>{sub.title}</span>
                  <button onClick={() => removeSubtask(sub.id)} className="text-slate-500 hover:text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className="input flex-1"
                value={newSubtask}
                onChange={e => setNewSubtask(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addSubtask()}
                placeholder="Add subtask..."
              />
              <button onClick={addSubtask} className="btn-secondary px-3">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
            <button onClick={saveTask} disabled={saving || !form.title.trim()} className="btn-primary flex-1">
              {saving ? 'Saving...' : editTask ? 'Update' : 'Create Task'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function TaskListView({ tasks, selected, onSelect, onEdit, onDelete, onToggle }: {
  tasks: Task[];
  selected: Set<string>;
  onSelect: (id: string) => void;
  onEdit: (t: Task) => void;
  onDelete: (id: string) => void;
  onToggle: (t: Task) => void;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  return (
    <div className="space-y-2">
      {tasks.map(task => {
        const overdue = isOverdue(task);
        const StatusIcon = STATUS_CONFIG[task.status].icon;
        const hasSubtasks = task.subtasks.length > 0;
        const isExpanded = expanded.has(task.id);
        const doneSubs = task.subtasks.filter(s => s.done).length;

        return (
          <div key={task.id} className={`card overflow-hidden ${overdue ? 'border-red-700/50' : ''}`}>
            <div className="flex items-center gap-3 p-3">
              <input
                type="checkbox"
                checked={selected.has(task.id)}
                onChange={() => onSelect(task.id)}
                className="w-4 h-4 rounded accent-indigo-600 flex-shrink-0"
              />
              <button onClick={() => onToggle(task)} className="flex-shrink-0">
                <StatusIcon className={`w-5 h-5 ${STATUS_CONFIG[task.status].color}`} />
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-sm font-medium ${task.status === 'done' ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                    {task.title}
                  </span>
                  <span className={`badge border text-xs ${PRIORITY_CONFIG[task.priority].bg} ${PRIORITY_CONFIG[task.priority].color}`}>
                    {task.priority}
                  </span>
                  <span className="badge bg-slate-700/50 text-slate-400 border border-slate-600 text-xs">{task.category}</span>
                  {overdue && <span className="badge bg-red-900/50 text-red-400 border border-red-700 text-xs">Overdue</span>}
                </div>
                {task.dueDate && (
                  <p className={`text-xs mt-0.5 ${overdue ? 'text-red-400' : 'text-slate-500'}`}>
                    Due {new Date(task.dueDate).toLocaleDateString()}
                  </p>
                )}
              </div>

              {hasSubtasks && (
                <button
                  onClick={() => setExpanded(prev => { const s = new Set(prev); s.has(task.id) ? s.delete(task.id) : s.add(task.id); return s; })}
                  className="text-xs text-slate-500 flex items-center gap-1 hover:text-slate-300"
                >
                  {doneSubs}/{task.subtasks.length}
                  {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              )}

              <div className="flex gap-1">
                <button onClick={() => onEdit(task)} className="btn-ghost p-1.5"><Pencil className="w-3.5 h-3.5" /></button>
                <button onClick={() => onDelete(task.id)} className="btn-ghost p-1.5 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>

            {isExpanded && hasSubtasks && (
              <div className="px-14 pb-3 space-y-1.5">
                {task.subtasks.map(sub => (
                  <div key={sub.id} className="flex items-center gap-2 text-sm">
                    {sub.done
                      ? <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      : <Square className="w-4 h-4 text-slate-500" />}
                    <span className={sub.done ? 'line-through text-slate-500' : 'text-slate-400'}>{sub.title}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function KanbanView({ tasks, onEdit, onDelete, onToggle }: {
  tasks: Task[];
  onEdit: (t: Task) => void;
  onDelete: (id: string) => void;
  onToggle: (t: Task) => void;
}) {
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
      {STATUSES.map(status => {
        const col = tasks.filter(t => t.status === status);
        const cfg = STATUS_CONFIG[status];
        const Icon = cfg.icon;
        return (
          <div key={status} className="bg-slate-800/30 rounded-xl p-3 border border-slate-700/50">
            <div className="flex items-center gap-2 mb-3">
              <Icon className={`w-4 h-4 ${cfg.color}`} />
              <span className="text-sm font-medium text-slate-300">{cfg.label}</span>
              <span className="ml-auto text-xs text-slate-500 bg-slate-700/50 px-2 py-0.5 rounded-full">{col.length}</span>
            </div>
            <div className="space-y-2">
              {col.map(task => (
                <div
                  key={task.id}
                  className={`card p-3 space-y-2 cursor-pointer hover:bg-slate-700/50 transition-colors ${isOverdue(task) ? 'border-red-700/50' : ''}`}
                  onClick={() => onEdit(task)}
                >
                  <p className={`text-sm font-medium ${task.status === 'done' ? 'line-through text-slate-500' : 'text-slate-200'} line-clamp-2`}>
                    {task.title}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className={`badge border text-xs ${PRIORITY_CONFIG[task.priority].bg} ${PRIORITY_CONFIG[task.priority].color}`}>
                      {task.priority}
                    </span>
                    <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                      <button onClick={() => onToggle(task)} className="text-slate-500 hover:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => onDelete(task.id)} className="text-slate-500 hover:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {task.dueDate && (
                    <p className={`text-xs ${isOverdue(task) ? 'text-red-400' : 'text-slate-500'}`}>
                      {new Date(task.dueDate).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ))}
              {col.length === 0 && (
                <p className="text-xs text-slate-600 text-center py-3">No tasks</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
