import { useEffect, useState, useCallback } from 'react';
import {
  Calendar, Plus, ChevronLeft, ChevronRight, List, LayoutGrid,
  Pencil, Trash2, Clock, Flag,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { PageSkeleton } from '../components/LoadingSkeleton';
import type { CalendarEvent, EventType, Task } from '../types';

const EVENT_TYPES: EventType[] = ['deadline', 'exam', 'conference', 'meeting', 'personal', 'seminar'];

const TYPE_CONFIG: Record<EventType, { label: string; color: string; bg: string; dot: string }> = {
  deadline:   { label: 'Deadline',   color: 'text-red-400',    bg: 'bg-red-900/30 border-red-700',       dot: 'bg-red-500' },
  exam:       { label: 'Exam',       color: 'text-orange-400', bg: 'bg-orange-900/30 border-orange-700', dot: 'bg-orange-500' },
  conference: { label: 'Conference', color: 'text-indigo-400', bg: 'bg-indigo-900/30 border-indigo-700', dot: 'bg-indigo-500' },
  meeting:    { label: 'Meeting',    color: 'text-blue-400',   bg: 'bg-blue-900/30 border-blue-700',     dot: 'bg-blue-500' },
  personal:   { label: 'Personal',   color: 'text-slate-400',  bg: 'bg-slate-700 border-slate-600',      dot: 'bg-slate-500' },
  seminar:    { label: 'Seminar',    color: 'text-purple-400', bg: 'bg-purple-900/30 border-purple-700', dot: 'bg-purple-500' },
};

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

const EMPTY_FORM = {
  title: '', type: 'deadline' as EventType, date: '', time: '', description: '',
};

export default function CalendarPage() {
  const { githubService } = useAuth();
  const { addToast } = useToast();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'month' | 'list'>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!githubService) return;
    Promise.all([
      githubService.readFile('calendar'),
      githubService.readFile('tasks'),
    ]).then(([c, t]) => {
      setEvents(c);
      setTasks(t);
    }).finally(() => setLoading(false));
  }, [githubService]);

  // Merge task due dates into events for display
  const taskEvents: CalendarEvent[] = tasks
    .filter(t => t.dueDate && t.status !== 'done')
    .map(t => ({
      id: `task-${t.id}`,
      title: t.title,
      type: 'deadline' as EventType,
      date: t.dueDate,
      description: `Task: ${t.category}`,
      relatedItemId: t.id,
      relatedItemType: 'task',
    }));

  const allEvents = [...events, ...taskEvents];

  const now = new Date();
  const upcoming = allEvents
    .filter(e => {
      const d = new Date(e.date);
      const diff = (d.getTime() - now.getTime()) / 86400000;
      return diff >= 0 && diff <= 30;
    })
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Calendar grid calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  function getEventsForDay(day: number): CalendarEvent[] {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return allEvents.filter(e => e.date.startsWith(dateStr));
  }

  function openAdd(date?: string) {
    setEditEvent(null);
    setForm({ ...EMPTY_FORM, date: date ?? '' });
    setModalOpen(true);
  }

  function openEdit(event: CalendarEvent) {
    if (event.id.startsWith('task-')) return; // Can't edit task-derived events
    setEditEvent(event);
    setForm({ title: event.title, type: event.type, date: event.date, time: event.time ?? '', description: event.description ?? '' });
    setModalOpen(true);
  }

  const saveEvent = useCallback(async () => {
    if (!githubService || !form.title.trim() || !form.date) return;
    setSaving(true);
    try {
      let updated: CalendarEvent[];
      if (editEvent) {
        updated = events.map(e => e.id === editEvent.id ? { ...editEvent, ...form } : e);
      } else {
        updated = [...events, { ...form, id: crypto.randomUUID() }];
      }
      await githubService.writeFile('calendar', updated);
      setEvents(updated);
      setModalOpen(false);
      addToast(editEvent ? 'Event updated' : 'Event added', 'success');
    } catch {
      addToast('Failed to save event', 'error');
    } finally {
      setSaving(false);
    }
  }, [githubService, form, editEvent, events, addToast]);

  async function deleteEvent(id: string) {
    if (!githubService || !confirm('Delete this event?')) return;
    const updated = events.filter(e => e.id !== id);
    await githubService.writeFile('calendar', updated).catch(() => null);
    setEvents(updated);
    addToast('Event deleted', 'success');
  }

  if (loading) return <PageSkeleton />;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="section-header">
        <h1 className="page-title">Calendar</h1>
        <div className="flex gap-2">
          <div className="flex gap-1 bg-slate-800 p-1 rounded-lg border border-slate-700">
            <button
              onClick={() => setView('month')}
              className={`p-1.5 rounded ${view === 'month' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setView('list')}
              className={`p-1.5 rounded ${view === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          <button onClick={() => openAdd()} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Event
          </button>
        </div>
      </div>

      {view === 'month' ? (
        <div className="card overflow-hidden">
          {/* Month navigation */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700">
            <button onClick={() => setCurrentDate(new Date(year, month - 1, 1))} className="btn-ghost p-2">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base font-semibold text-slate-200">
              {MONTHS[month]} {year}
            </h2>
            <button onClick={() => setCurrentDate(new Date(year, month + 1, 1))} className="btn-ghost p-2">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-slate-700">
            {DAYS_OF_WEEK.map(d => (
              <div key={d} className="px-3 py-2 text-xs font-medium text-slate-500 text-center">{d}</div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[80px] border-b border-r border-slate-700/50 p-2 bg-slate-900/30" />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
              const dayEvents = getEventsForDay(day);
              const isToday = now.getFullYear() === year && now.getMonth() === month && now.getDate() === day;
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              return (
                <div
                  key={day}
                  className={`min-h-[80px] border-b border-r border-slate-700/50 p-2 hover:bg-slate-700/20 transition-colors cursor-pointer ${isToday ? 'bg-indigo-900/20' : ''}`}
                  onClick={() => openAdd(dateStr)}
                >
                  <div className={`text-sm font-medium mb-1 w-6 h-6 flex items-center justify-center rounded-full ${
                    isToday ? 'bg-indigo-600 text-white' : 'text-slate-400'
                  }`}>
                    {day}
                  </div>
                  <div className="space-y-0.5">
                    {dayEvents.slice(0, 3).map(event => {
                      const cfg = TYPE_CONFIG[event.type];
                      return (
                        <div
                          key={event.id}
                          onClick={e => { e.stopPropagation(); openEdit(event); }}
                          className={`text-xs px-1.5 py-0.5 rounded truncate border ${cfg.bg} ${cfg.color} cursor-pointer`}
                        >
                          {event.title}
                        </div>
                      );
                    })}
                    {dayEvents.length > 3 && (
                      <p className="text-xs text-slate-500">+{dayEvents.length - 3} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* List view */
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wide">
            Upcoming 30 Days
          </h2>
          {upcoming.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No upcoming events"
              description="Add deadlines, exams, conferences, and meetings."
              action={{ label: 'Add event', onClick: () => openAdd() }}
            />
          ) : (
            <div className="space-y-2">
              {upcoming.map(event => {
                const cfg = TYPE_CONFIG[event.type];
                const d = new Date(event.date);
                const daysUntil = Math.ceil((d.getTime() - now.getTime()) / 86400000);
                const isTask = event.id.startsWith('task-');
                return (
                  <div key={event.id} className="card flex items-center gap-4 p-4">
                    <div className="flex-shrink-0 text-center w-12">
                      <p className="text-xs text-slate-500">{MONTHS[d.getMonth()].slice(0, 3)}</p>
                      <p className="text-xl font-bold text-slate-200 leading-tight">{d.getDate()}</p>
                    </div>
                    <div className={`w-1 h-12 rounded-full flex-shrink-0 ${cfg.dot}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-slate-200 truncate">{event.title}</p>
                        <span className={`badge border text-xs ${cfg.bg} ${cfg.color}`}>{cfg.label}</span>
                        {isTask && <span className="badge bg-slate-700 text-slate-400 text-xs border border-slate-600">from tasks</span>}
                      </div>
                      {event.description && (
                        <p className="text-xs text-slate-500 truncate">{event.description}</p>
                      )}
                      {event.time && (
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" /> {event.time}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className={`text-xs font-medium ${
                        daysUntil === 0 ? 'text-red-400' :
                        daysUntil <= 3 ? 'text-orange-400' :
                        daysUntil <= 7 ? 'text-amber-400' : 'text-slate-500'
                      }`}>
                        {daysUntil === 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `${daysUntil} days`}
                      </span>
                      {!isTask && (
                        <div className="flex gap-1">
                          <button onClick={() => openEdit(event)} className="btn-ghost p-1.5"><Pencil className="w-3.5 h-3.5" /></button>
                          <button onClick={() => deleteEvent(event.id)} className="btn-ghost p-1.5 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {EVENT_TYPES.map(type => {
          const cfg = TYPE_CONFIG[type];
          return (
            <div key={type} className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${cfg.dot}`} />
              <span className="text-xs text-slate-500">{cfg.label}</span>
            </div>
          );
        })}
        <div className="flex items-center gap-1.5">
          <Flag className="w-3 h-3 text-slate-600" />
          <span className="text-xs text-slate-500">Task deadlines auto-shown</span>
        </div>
      </div>

      {/* Event Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editEvent ? 'Edit Event' : 'Add Event'}>
        <div className="space-y-4">
          <div>
            <label className="label">Title *</label>
            <input className="input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Event title" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Type</label>
              <select className="input" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as EventType }))}>
                {EVENT_TYPES.map(t => <option key={t} value={t}>{TYPE_CONFIG[t].label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Date *</label>
              <input type="date" className="input" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="label">Time (optional)</label>
            <input type="time" className="input" value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))} />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input resize-none" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
            <button onClick={saveEvent} disabled={saving || !form.title.trim() || !form.date} className="btn-primary flex-1">
              {saving ? 'Saving...' : editEvent ? 'Update' : 'Add Event'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
