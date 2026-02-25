// ─── Paper ───────────────────────────────────────────────────────────────────
export type PaperStatus = 'reading' | 'to-read' | 'done' | 'citing' | 'abandoned';

export interface Paper {
  id: string;
  title: string;
  authors: string[];
  journal: string;
  year: number;
  status: PaperStatus;
  tags: string[];
  notes: string;
  url: string;
  dateAdded: string;
  dateModified: string;
  citationCount?: number;
}

// ─── Task ────────────────────────────────────────────────────────────────────
export type TaskStatus = 'todo' | 'in-progress' | 'done' | 'blocked';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskCategory = 'research' | 'coursework' | 'admin' | 'personal' | 'writing' | 'reading';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  category: TaskCategory;
  tags: string[];
  subtasks: Subtask[];
  createdAt: string;
}

// ─── Course ──────────────────────────────────────────────────────────────────
export type AssignmentStatus = 'pending' | 'submitted' | 'graded';

export interface Assignment {
  id: string;
  name: string;
  weight: number;
  score: number | null;
  maxScore: number;
  dueDate: string;
  status: AssignmentStatus;
}

export interface Course {
  id: string;
  name: string;
  instructor: string;
  credits: number;
  semester: string;
  year: number;
  grade: string;
  assignments: Assignment[];
  notes: string;
}

// ─── Note ────────────────────────────────────────────────────────────────────
export type NoteCategory = 'research' | 'meeting' | 'idea' | 'lecture' | 'misc';

export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  category: NoteCategory;
  createdAt: string;
  modifiedAt: string;
  pinned: boolean;
}

// ─── Goal ────────────────────────────────────────────────────────────────────
export type GoalType = 'semester' | 'yearly' | 'career' | 'weekly';
export type GoalStatus = 'active' | 'completed' | 'paused' | 'abandoned';

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
  dueDate?: string;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  type: GoalType;
  status: GoalStatus;
  progress: number;
  milestones: Milestone[];
  dueDate: string;
  createdAt: string;
}

// ─── Reading ─────────────────────────────────────────────────────────────────
export type ReadingType = 'book' | 'paper' | 'article' | 'blog' | 'course';
export type ReadingStatus = 'want-to-read' | 'reading' | 'done' | 'abandoned';

export interface ReadingItem {
  id: string;
  title: string;
  author: string;
  type: ReadingType;
  status: ReadingStatus;
  priority: 'low' | 'medium' | 'high';
  notes: string;
  url: string;
  tags: string[];
  dateAdded: string;
  completedAt?: string;
}

// ─── Calendar ────────────────────────────────────────────────────────────────
export type EventType = 'deadline' | 'exam' | 'conference' | 'meeting' | 'personal' | 'seminar';

export interface CalendarEvent {
  id: string;
  title: string;
  type: EventType;
  date: string;
  time?: string;
  description: string;
  relatedItemId?: string;
  relatedItemType?: string;
}

// ─── Auth ────────────────────────────────────────────────────────────────────
export interface AuthState {
  token: string | null;
  username: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  pinSet: boolean;
}

// ─── Toast ───────────────────────────────────────────────────────────────────
export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

// ─── Data files ──────────────────────────────────────────────────────────────
export interface DataFiles {
  papers: Paper[];
  tasks: Task[];
  courses: Course[];
  notes: Note[];
  goals: Goal[];
  reading: ReadingItem[];
  calendar: CalendarEvent[];
}

export type DataFileName = keyof DataFiles;
