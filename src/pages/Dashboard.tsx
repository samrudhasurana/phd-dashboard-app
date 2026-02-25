import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText, CheckSquare, Calendar, Clock, Plus,
  TrendingUp, BookMarked, StickyNote, Quote, ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getDailyQuote } from '../utils/quotes';
import type { Task, Paper, CalendarEvent, Note, ReadingItem } from '../types';
import { PageSkeleton } from '../components/LoadingSkeleton';

interface ActivityItem {
  id: string;
  type: 'task' | 'paper' | 'note' | 'reading';
  title: string;
  subtitle: string;
  date: string;
  icon: typeof FileText;
  color: string;
}

const ACTIVITY_ICONS = {
  task: { icon: CheckSquare, color: 'text-emerald-400' },
  paper: { icon: FileText, color: 'text-blue-400' },
  note: { icon: StickyNote, color: 'text-amber-400' },
  reading: { icon: BookMarked, color: 'text-purple-400' },
};

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff} days ago`;
  return d.toLocaleDateString();
}

function isOverdue(dateStr: string): boolean {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date() && new Date(dateStr).toDateString() !== new Date().toDateString();
}

function isDueToday(dateStr: string): boolean {
  if (!dateStr) return false;
  return new Date(dateStr).toDateString() === new Date().toDateString();
}

export default function Dashboard() {
  const { githubService, username } = useAuth();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [reading, setReading] = useState<ReadingItem[]>([]);
  const quote = getDailyQuote();

  const now = new Date();
  const dateStr = `${WEEKDAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;

  useEffect(() => {
    if (!githubService) return;
    Promise.all([
      githubService.readFile('tasks'),
      githubService.readFile('papers'),
      githubService.readFile('calendar'),
      githubService.readFile('notes'),
      githubService.readFile('reading'),
    ]).then(([t, p, c, n, r]) => {
      setTasks(t);
      setPapers(p);
      setEvents(c);
      setNotes(n);
      setReading(r);
    }).finally(() => setLoading(false));
  }, [githubService]);

  const todayTasks = tasks.filter(t => t.status !== 'done' && isDueToday(t.dueDate));
  const overdueTasks = tasks.filter(t => t.status !== 'done' && isOverdue(t.dueDate));
  const activePapers = papers.filter(p => p.status === 'reading');
  const upcomingEvents = events
    .filter(e => new Date(e.date) >= now)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 5);

  // Build recent activity
  const activity: ActivityItem[] = [
    ...tasks.map(t => ({
      id: t.id, type: 'task' as const, title: t.title, subtitle: t.category,
      date: t.createdAt, icon: ACTIVITY_ICONS.task.icon, color: ACTIVITY_ICONS.task.color,
    })),
    ...papers.map(p => ({
      id: p.id, type: 'paper' as const, title: p.title, subtitle: p.journal,
      date: p.dateModified, icon: ACTIVITY_ICONS.paper.icon, color: ACTIVITY_ICONS.paper.color,
    })),
    ...notes.map(n => ({
      id: n.id, type: 'note' as const, title: n.title, subtitle: n.category,
      date: n.modifiedAt, icon: ACTIVITY_ICONS.note.icon, color: ACTIVITY_ICONS.note.color,
    })),
    ...reading.map(r => ({
      id: r.id, type: 'reading' as const, title: r.title, subtitle: r.type,
      date: r.dateAdded, icon: ACTIVITY_ICONS.reading.icon, color: ACTIVITY_ICONS.reading.color,
    })),
  ]
    .filter(a => a.date)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  if (loading) return <PageSkeleton />;

  const EVENT_COLORS: Record<string, string> = {
    deadline: 'bg-red-500',
    exam: 'bg-orange-500',
    conference: 'bg-indigo-500',
    meeting: 'bg-blue-500',
    personal: 'bg-slate-500',
    seminar: 'bg-purple-500',
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Welcome header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">
            Good {now.getHours() < 12 ? 'morning' : now.getHours() < 17 ? 'afternoon' : 'evening'}, {username} 👋
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">{dateStr}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/tasks" className="btn-primary">
            <Plus className="w-4 h-4" /> New Task
          </Link>
          <Link to="/notes" className="btn-secondary">
            <StickyNote className="w-4 h-4" /> Quick Note
          </Link>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          icon={CheckSquare}
          label="Due Today"
          value={todayTasks.length}
          subtext={overdueTasks.length > 0 ? `${overdueTasks.length} overdue` : 'All on track'}
          subtextColor={overdueTasks.length > 0 ? 'text-red-400' : 'text-emerald-400'}
          href="/tasks"
          accent="from-emerald-900/30 to-transparent"
          iconColor="text-emerald-400"
        />
        <SummaryCard
          icon={FileText}
          label="Papers In Progress"
          value={activePapers.length}
          subtext={`${papers.length} total tracked`}
          subtextColor="text-slate-500"
          href="/papers"
          accent="from-blue-900/30 to-transparent"
          iconColor="text-blue-400"
        />
        <SummaryCard
          icon={Calendar}
          label="Upcoming Events"
          value={upcomingEvents.length}
          subtext={upcomingEvents[0] ? upcomingEvents[0].title : 'No events soon'}
          subtextColor="text-slate-500"
          href="/calendar"
          accent="from-indigo-900/30 to-transparent"
          iconColor="text-indigo-400"
        />
        <SummaryCard
          icon={TrendingUp}
          label="Reading List"
          value={reading.filter(r => r.status === 'reading').length}
          subtext="Currently reading"
          subtextColor="text-slate-500"
          href="/reading"
          accent="from-purple-900/30 to-transparent"
          iconColor="text-purple-400"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upcoming deadlines */}
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-400" />
              Upcoming Deadlines
            </h2>
            <Link to="/calendar" className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {upcomingEvents.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">No upcoming events</p>
          ) : (
            <div className="space-y-2">
              {upcomingEvents.map(event => {
                const d = new Date(event.date);
                const daysUntil = Math.ceil((d.getTime() - now.getTime()) / 86400000);
                return (
                  <div key={event.id} className="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg">
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${EVENT_COLORS[event.type] ?? 'bg-slate-500'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-slate-200 truncate">{event.title}</p>
                      <p className="text-xs text-slate-500">{d.toLocaleDateString()}</p>
                    </div>
                    <span className={`text-xs font-medium flex-shrink-0 ${
                      daysUntil <= 1 ? 'text-red-400' : daysUntil <= 7 ? 'text-amber-400' : 'text-slate-500'
                    }`}>
                      {daysUntil === 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `${daysUntil}d`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tasks due today */}
          {todayTasks.length > 0 && (
            <>
              <div className="border-t border-slate-700 my-4" />
              <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-3">Tasks Due Today</h3>
              <div className="space-y-2">
                {todayTasks.slice(0, 3).map(task => (
                  <div key={task.id} className="flex items-center gap-3 p-3 bg-slate-900/50 rounded-lg">
                    <CheckSquare className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span className="text-sm text-slate-200 flex-1 truncate">{task.title}</span>
                    <span className={`badge text-xs ${
                      task.priority === 'urgent' ? 'bg-red-900/50 text-red-400 border border-red-700' :
                      task.priority === 'high' ? 'bg-orange-900/50 text-orange-400 border border-orange-700' :
                      'bg-slate-700 text-slate-400'
                    }`}>{task.priority}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Recent activity */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-200 mb-4">Recent Activity</h2>
          {activity.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">No recent activity</p>
          ) : (
            <div className="space-y-3">
              {activity.map(item => {
                const Icon = item.icon;
                return (
                  <div key={item.id} className="flex items-start gap-3">
                    <div className="w-7 h-7 bg-slate-700/60 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-slate-300 truncate">{item.title}</p>
                      <p className="text-xs text-slate-500">{formatDate(item.date)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Quote */}
      <div className="card p-5">
        <div className="flex items-start gap-3">
          <Quote className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-1" />
          <div>
            <p className="text-slate-300 italic">"{quote.text}"</p>
            <p className="text-sm text-slate-500 mt-1">— {quote.author}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SummaryCardProps {
  icon: typeof FileText;
  label: string;
  value: number;
  subtext: string;
  subtextColor: string;
  href: string;
  accent: string;
  iconColor: string;
}

function SummaryCard({ icon: Icon, label, value, subtext, subtextColor, href, accent, iconColor }: SummaryCardProps) {
  return (
    <Link
      to={href}
      className={`card-hover p-5 bg-gradient-to-br ${accent} group`}
    >
      <div className="flex items-start justify-between mb-3">
        <Icon className={`w-5 h-5 ${iconColor}`} />
        <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
      </div>
      <div className="text-2xl font-bold text-slate-100">{value}</div>
      <div className="text-sm text-slate-400 mt-0.5">{label}</div>
      <div className={`text-xs mt-1 ${subtextColor}`}>{subtext}</div>
    </Link>
  );
}
