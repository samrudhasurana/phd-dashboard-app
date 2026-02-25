import { useEffect, useState, useCallback } from 'react';
import { Target, Plus, Pencil, Trash2, CheckCircle2, Square, ChevronDown, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { PageSkeleton } from '../components/LoadingSkeleton';
import type { Goal, GoalType, GoalStatus, Milestone } from '../types';

const TYPES: GoalType[] = ['weekly', 'semester', 'yearly', 'career'];
const STATUSES: GoalStatus[] = ['active', 'completed', 'paused', 'abandoned'];

const TYPE_CONFIG: Record<GoalType, { label: string; color: string; bg: string }> = {
  weekly:   { label: 'Weekly',   color: 'text-emerald-400', bg: 'bg-emerald-900/30 border-emerald-700' },
  semester: { label: 'Semester', color: 'text-blue-400',    bg: 'bg-blue-900/30 border-blue-700' },
  yearly:   { label: 'Yearly',   color: 'text-purple-400',  bg: 'bg-purple-900/30 border-purple-700' },
  career:   { label: 'Career',   color: 'text-amber-400',   bg: 'bg-amber-900/30 border-amber-700' },
};

const STATUS_CONFIG: Record<GoalStatus, { label: string; color: string }> = {
  active:    { label: 'Active',    color: 'text-emerald-400' },
  completed: { label: 'Completed', color: 'text-blue-400' },
  paused:    { label: 'Paused',    color: 'text-amber-400' },
  abandoned: { label: 'Abandoned', color: 'text-red-400' },
};

const EMPTY_FORM = {
  title: '', description: '', type: 'semester' as GoalType,
  status: 'active' as GoalStatus, progress: 0, milestones: [] as Milestone[],
  dueDate: '',
};

export default function Goals() {
  const { githubService } = useAuth();
  const { addToast } = useToast();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editGoal, setEditGoal] = useState<Goal | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [newMilestone, setNewMilestone] = useState('');
  const [filterType, setFilterType] = useState<GoalType | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<GoalStatus | 'all'>('all');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!githubService) return;
    githubService.readFile('goals').then(setGoals).finally(() => setLoading(false));
  }, [githubService]);

  const filtered = goals.filter(g => {
    const matchType = filterType === 'all' || g.type === filterType;
    const matchStatus = filterStatus === 'all' || g.status === filterStatus;
    return matchType && matchStatus;
  });

  const grouped = TYPES.reduce((acc, type) => {
    acc[type] = filtered.filter(g => g.type === type);
    return acc;
  }, {} as Record<GoalType, Goal[]>);

  function openAdd() {
    setEditGoal(null);
    setForm(EMPTY_FORM);
    setNewMilestone('');
    setModalOpen(true);
  }

  function openEdit(goal: Goal) {
    setEditGoal(goal);
    setForm({ ...goal });
    setNewMilestone('');
    setModalOpen(true);
  }

  const saveGoal = useCallback(async () => {
    if (!githubService || !form.title.trim()) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      let updated: Goal[];
      if (editGoal) {
        updated = goals.map(g => g.id === editGoal.id ? { ...editGoal, ...form } : g);
      } else {
        updated = [...goals, { ...form, id: crypto.randomUUID(), createdAt: now }];
      }
      await githubService.writeFile('goals', updated);
      setGoals(updated);
      setModalOpen(false);
      addToast(editGoal ? 'Goal updated' : 'Goal added', 'success');
    } catch {
      addToast('Failed to save goal', 'error');
    } finally {
      setSaving(false);
    }
  }, [githubService, form, editGoal, goals, addToast]);

  async function deleteGoal(id: string) {
    if (!githubService || !confirm('Delete this goal?')) return;
    const updated = goals.filter(g => g.id !== id);
    await githubService.writeFile('goals', updated).catch(() => null);
    setGoals(updated);
    addToast('Goal deleted', 'success');
  }

  async function toggleMilestone(goalId: string, milestoneId: string) {
    if (!githubService) return;
    const updated = goals.map(g => {
      if (g.id !== goalId) return g;
      const milestones = g.milestones.map(m =>
        m.id === milestoneId ? { ...m, done: !m.done } : m
      );
      const doneCount = milestones.filter(m => m.done).length;
      const progress = milestones.length > 0 ? Math.round((doneCount / milestones.length) * 100) : g.progress;
      return { ...g, milestones, progress };
    });
    await githubService.writeFile('goals', updated).catch(() => null);
    setGoals(updated);
  }

  function addMilestone() {
    if (!newMilestone.trim()) return;
    const m: Milestone = { id: crypto.randomUUID(), title: newMilestone.trim(), done: false };
    setForm(f => ({ ...f, milestones: [...f.milestones, m] }));
    setNewMilestone('');
  }

  function toggleFormMilestone(id: string) {
    setForm(f => ({ ...f, milestones: f.milestones.map(m => m.id === id ? { ...m, done: !m.done } : m) }));
  }

  function removeMilestone(id: string) {
    setForm(f => ({ ...f, milestones: f.milestones.filter(m => m.id !== id) }));
  }

  if (loading) return <PageSkeleton />;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="section-header">
        <div>
          <h1 className="page-title">Goals</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {goals.filter(g => g.status === 'active').length} active goals
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select value={filterType} onChange={e => setFilterType(e.target.value as GoalType | 'all')} className="input w-auto">
            <option value="all">All Types</option>
            {TYPES.map(t => <option key={t} value={t}>{TYPE_CONFIG[t].label}</option>)}
          </select>
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value as GoalStatus | 'all')} className="input w-auto">
            <option value="all">All Status</option>
            {STATUSES.map(s => <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>)}
          </select>
          <button onClick={openAdd} className="btn-primary">
            <Plus className="w-4 h-4" /> New Goal
          </button>
        </div>
      </div>

      {goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals yet"
          description="Set semester, yearly, and career goals with milestones and track your progress."
          action={{ label: 'Create your first goal', onClick: openAdd }}
        />
      ) : (
        TYPES.map(type => {
          const typeGoals = grouped[type];
          if (typeGoals.length === 0) return null;
          const cfg = TYPE_CONFIG[type];
          return (
            <div key={type}>
              <div className="flex items-center gap-2 mb-3">
                <span className={`badge border ${cfg.bg} ${cfg.color} text-xs font-semibold`}>{cfg.label}</span>
                <h2 className="text-sm font-semibold text-slate-400">{cfg.label} Goals</h2>
                <span className="text-xs text-slate-600">({typeGoals.length})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {typeGoals.map(goal => {
                  const isExp = expanded.has(goal.id);
                  const doneMilestones = goal.milestones.filter(m => m.done).length;
                  return (
                    <div key={goal.id} className="card overflow-hidden">
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="text-sm font-semibold text-slate-200 truncate">{goal.title}</h3>
                              <span className={`text-xs font-medium ${STATUS_CONFIG[goal.status].color}`}>
                                {STATUS_CONFIG[goal.status].label}
                              </span>
                            </div>
                            {goal.description && (
                              <p className="text-xs text-slate-500 line-clamp-2">{goal.description}</p>
                            )}
                            {goal.dueDate && (
                              <p className="text-xs text-slate-500 mt-1">Due: {new Date(goal.dueDate).toLocaleDateString()}</p>
                            )}
                          </div>
                          <div className="flex gap-1">
                            <button onClick={() => openEdit(goal)} className="btn-ghost p-1.5"><Pencil className="w-3.5 h-3.5" /></button>
                            <button onClick={() => deleteGoal(goal.id)} className="btn-ghost p-1.5 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </div>

                        {/* Progress bar */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-500">Progress</span>
                            <span className="text-xs font-semibold text-slate-300">{goal.progress}%</span>
                          </div>
                          <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${cfg.color.replace('text-', 'bg-').replace('-400', '-500')}`}
                              style={{ width: `${goal.progress}%` }}
                            />
                          </div>
                        </div>

                        {/* Milestones toggle */}
                        {goal.milestones.length > 0 && (
                          <button
                            onClick={() => setExpanded(prev => { const s = new Set(prev); s.has(goal.id) ? s.delete(goal.id) : s.add(goal.id); return s; })}
                            className="flex items-center gap-2 mt-3 text-xs text-slate-500 hover:text-slate-300 transition-colors"
                          >
                            {isExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            Milestones ({doneMilestones}/{goal.milestones.length})
                          </button>
                        )}
                      </div>

                      {/* Milestone list */}
                      {isExp && goal.milestones.length > 0 && (
                        <div className="border-t border-slate-700 px-4 py-3 space-y-2">
                          {goal.milestones.map(m => (
                            <div key={m.id} className="flex items-center gap-2">
                              <button onClick={() => toggleMilestone(goal.id, m.id)}>
                                {m.done
                                  ? <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                  : <Square className="w-4 h-4 text-slate-600" />}
                              </button>
                              <span className={`text-sm flex-1 ${m.done ? 'line-through text-slate-500' : 'text-slate-300'}`}>
                                {m.title}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}

      {/* Goal Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editGoal ? 'Edit Goal' : 'New Goal'} size="lg">
        <div className="space-y-4">
          <div>
            <label className="label">Title *</label>
            <input className="input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Goal title" />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input resize-none" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="What does success look like?" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Type</label>
              <select className="input" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as GoalType }))}>
                {TYPES.map(t => <option key={t} value={t}>{TYPE_CONFIG[t].label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value as GoalStatus }))}>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Progress ({form.progress}%)</label>
              <input
                type="range" min={0} max={100} value={form.progress}
                onChange={e => setForm(f => ({ ...f, progress: Number(e.target.value) }))}
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <label className="label">Due Date</label>
              <input type="date" className="input" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
            </div>
          </div>

          {/* Milestones */}
          <div>
            <label className="label">Milestones</label>
            <div className="space-y-2 mb-2">
              {form.milestones.map(m => (
                <div key={m.id} className="flex items-center gap-2">
                  <button onClick={() => toggleFormMilestone(m.id)}>
                    {m.done ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Square className="w-4 h-4 text-slate-500" />}
                  </button>
                  <span className={`flex-1 text-sm ${m.done ? 'line-through text-slate-500' : 'text-slate-300'}`}>{m.title}</span>
                  <button onClick={() => removeMilestone(m.id)} className="text-slate-500 hover:text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className="input flex-1"
                value={newMilestone}
                onChange={e => setNewMilestone(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addMilestone()}
                placeholder="Add milestone..."
              />
              <button onClick={addMilestone} className="btn-secondary px-3"><Plus className="w-4 h-4" /></button>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
            <button onClick={saveGoal} disabled={saving || !form.title.trim()} className="btn-primary flex-1">
              {saving ? 'Saving...' : editGoal ? 'Update' : 'Add Goal'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
