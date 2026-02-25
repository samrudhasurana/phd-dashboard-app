import { useEffect, useState } from 'react';
import {
  KeyRound, Eye, EyeOff,
  Sun, Moon, Database, RefreshCw, Trash2, Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { verifyGitHubUser, isAuthorizedUser, storeToken, setupPin, clearAll } from '../services/auth';
import { clearAllCache } from '../services/github';

export default function Settings() {
  const { username, githubService, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useToast();

  const [newToken, setNewToken] = useState('');
  const [newPin, setNewPin] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [savingToken, setSavingToken] = useState(false);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    if (!githubService) return;
    githubService.getStorageStats()
      .then(s => setStats(s))
      .catch(() => {})
      .finally(() => setStatsLoading(false));
  }, [githubService]);

  async function updateToken() {
    if (!newToken.trim() || !newPin || newPin.length < 4) {
      addToast('Enter a valid token and 4-digit PIN', 'warning');
      return;
    }
    setSavingToken(true);
    try {
      const verifiedUser = await verifyGitHubUser(newToken.trim());
      if (!isAuthorizedUser(verifiedUser)) {
        addToast('Unauthorized GitHub account', 'error');
        return;
      }
      await setupPin(newPin);
      await storeToken(newToken.trim(), newPin);
      addToast('Token updated. Please reload and re-enter your PIN.', 'success');
      setNewToken('');
      setNewPin('');
    } catch (err) {
      addToast((err as Error).message, 'error');
    } finally {
      setSavingToken(false);
    }
  }

  function clearCache() {
    clearAllCache();
    addToast('Local cache cleared', 'success');
  }

  function handleLogout() {
    clearAll();
    logout();
  }

  const STAT_LABELS: Record<string, string> = {
    papers: 'Papers', tasks: 'Tasks', courses: 'Courses',
    notes: 'Notes', goals: 'Goals', reading: 'Reading List', calendar: 'Calendar Events',
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">Manage your dashboard configuration</p>
      </div>

      {/* Account info */}
      <div className="card p-5 space-y-3">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-slate-200">Account</h2>
        </div>
        <div className="flex items-center gap-4 p-3 bg-slate-900/50 rounded-lg">
          <div className="w-10 h-10 bg-indigo-600/30 border border-indigo-500/30 rounded-full flex items-center justify-center">
            <span className="text-indigo-300 font-semibold text-sm">{username?.[0]?.toUpperCase()}</span>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-200">@{username}</p>
            <p className="text-xs text-slate-500">Authorized user</p>
          </div>
        </div>
      </div>

      {/* Token management */}
      <div className="card p-5 space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <KeyRound className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-slate-200">Update GitHub Token</h2>
        </div>
        <p className="text-xs text-slate-500">
          Update your GitHub Personal Access Token or OAuth token. You'll need to enter a PIN to encrypt it.
        </p>
        <div>
          <label className="label">New Token</label>
          <div className="relative">
            <input
              type={showToken ? 'text' : 'password'}
              className="input pr-10"
              value={newToken}
              onChange={e => setNewToken(e.target.value)}
              placeholder="ghp_xxxx or oauth token"
            />
            <button
              onClick={() => setShowToken(v => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
            >
              {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
        <div>
          <label className="label">PIN (4 digits)</label>
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            className="input text-center tracking-widest"
            value={newPin}
            onChange={e => { if (/^\d{0,4}$/.test(e.target.value)) setNewPin(e.target.value); }}
            placeholder="••••"
          />
        </div>
        <button onClick={updateToken} disabled={savingToken || !newToken.trim()} className="btn-primary">
          {savingToken ? 'Updating...' : 'Update Token'}
        </button>
      </div>

      {/* Theme */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          {theme === 'dark' ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-400" />}
          <h2 className="text-sm font-semibold text-slate-200">Appearance</h2>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-300">Theme</p>
            <p className="text-xs text-slate-500">Currently: {theme === 'dark' ? 'Dark' : 'Light'} mode</p>
          </div>
          <button onClick={toggleTheme} className="btn-secondary">
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            Switch to {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>
      </div>

      {/* Storage stats */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-slate-200">Storage Stats</h2>
          </div>
          <button onClick={clearCache} className="btn-ghost text-xs py-1.5 px-3">
            <RefreshCw className="w-3.5 h-3.5" />
            Clear Cache
          </button>
        </div>

        {statsLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4, 5, 6, 7].map(i => (
              <div key={i} className="flex items-center justify-between p-2">
                <div className="skeleton h-3 w-24 rounded" />
                <div className="skeleton h-3 w-8 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {Object.entries(STAT_LABELS).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between p-2.5 bg-slate-900/30 rounded-lg">
                <span className="text-sm text-slate-400">{label}</span>
                <span className="text-sm font-semibold text-slate-200">{stats[key] ?? 0}</span>
              </div>
            ))}
            <div className="flex items-center justify-between p-2.5 bg-slate-900/30 rounded-lg border border-slate-700/50">
              <span className="text-sm text-slate-400 font-medium">Total Items</span>
              <span className="text-sm font-bold text-indigo-400">
                {Object.values(stats).reduce((s, v) => s + v, 0)}
              </span>
            </div>
          </div>
        )}

        <p className="text-xs text-slate-600 mt-3">
          Data stored in <code className="text-slate-500">
            {import.meta.env.VITE_DATA_REPO_OWNER}/{import.meta.env.VITE_DATA_REPO_NAME}
          </code>
        </p>
      </div>

      {/* Danger zone */}
      <div className="card p-5 border-red-900/50">
        <div className="flex items-center gap-2 mb-4">
          <Trash2 className="w-4 h-4 text-red-400" />
          <h2 className="text-sm font-semibold text-red-400">Danger Zone</h2>
        </div>
        <div className="flex items-center justify-between p-3 bg-red-900/10 rounded-lg border border-red-900/30">
          <div>
            <p className="text-sm text-slate-300">Sign Out & Clear Local Data</p>
            <p className="text-xs text-slate-500">Clears the stored token, PIN, and local cache</p>
          </div>
          <button onClick={handleLogout} className="btn-danger">
            Sign Out
          </button>
        </div>
      </div>

      {/* App info */}
      <div className="text-center text-xs text-slate-600 pb-4">
        <p>PhD Dashboard v1.0.0</p>
        <p className="mt-1">Data stored securely in your private GitHub repo</p>
      </div>
    </div>
  );
}
