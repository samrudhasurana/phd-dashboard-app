import { useState, useEffect } from 'react';
import { Search, WifiOff } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { SearchModal } from './SearchModal';
import { ToastContainer } from './ToastContainer';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useAuth } from '../context/AuthContext';
import type { Paper, Task, Note, ReadingItem } from '../types';
import type { ReactNode } from 'react';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const { githubService } = useAuth();

  // Search data (loaded lazily from cache)
  const [searchData, setSearchData] = useState<{
    papers: Paper[];
    tasks: Task[];
    notes: Note[];
    reading: ReadingItem[];
  }>({ papers: [], tasks: [], notes: [], reading: [] });

  useEffect(() => {
    if (githubService && searchOpen) {
      Promise.all([
        githubService.readFile('papers'),
        githubService.readFile('tasks'),
        githubService.readFile('notes'),
        githubService.readFile('reading'),
      ]).then(([papers, tasks, notes, reading]) => {
        setSearchData({ papers, tasks, notes, reading });
      }).catch(() => {});
    }
  }, [githubService, searchOpen]);

  // Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="flex h-screen bg-slate-950 overflow-hidden">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(prev => !prev)}
      />

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between px-6 py-3 border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm flex-shrink-0">
          {!isOnline && (
            <div className="flex items-center gap-2 text-amber-500 text-xs font-medium">
              <WifiOff className="w-3.5 h-3.5" />
              <span>Offline — showing cached data</span>
            </div>
          )}
          <div className="flex-1" />
          <button
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-sm text-slate-400 transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:block">Search</span>
            <kbd className="hidden sm:block text-xs bg-slate-900 px-1.5 py-0.5 rounded text-slate-500">⌘K</kbd>
          </button>
        </header>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        papers={searchData.papers}
        tasks={searchData.tasks}
        notes={searchData.notes}
        reading={searchData.reading}
      />

      <ToastContainer />
    </div>
  );
}
