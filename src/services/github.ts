import { Octokit } from '@octokit/rest';
import type { DataFileName, DataFiles } from '../types';

const REPO_OWNER = import.meta.env.VITE_DATA_REPO_OWNER as string;
const REPO_NAME = import.meta.env.VITE_DATA_REPO_NAME as string;

// Cache layer: stores last-fetched data locally
const CACHE_PREFIX = 'phd_cache_';

function getCacheKey(filename: string): string {
  return `${CACHE_PREFIX}${filename}`;
}

function setCache<T>(filename: string, data: T): void {
  try {
    localStorage.setItem(getCacheKey(filename), JSON.stringify(data));
    localStorage.setItem(`${getCacheKey(filename)}_ts`, Date.now().toString());
  } catch {
    // ignore storage errors
  }
}

function getCache<T>(filename: string): T | null {
  try {
    const raw = localStorage.getItem(getCacheKey(filename));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function clearAllCache(): void {
  Object.keys(localStorage)
    .filter(k => k.startsWith(CACHE_PREFIX))
    .forEach(k => localStorage.removeItem(k));
}

// Check if GitHub API is reachable
export async function checkOnlineStatus(): Promise<boolean> {
  try {
    const res = await fetch('https://api.github.com', { method: 'HEAD', signal: AbortSignal.timeout(3000) });
    return res.ok || res.status < 500;
  } catch {
    return false;
  }
}

// Default empty data for each file
const DEFAULTS: DataFiles = {
  papers: [],
  tasks: [],
  courses: [],
  notes: [],
  goals: [],
  reading: [],
  calendar: [],
};

export function createGitHubService(token: string) {
  const octokit = new Octokit({ auth: token });

  async function readFile<K extends DataFileName>(filename: K): Promise<DataFiles[K]> {
    try {
      const { data } = await octokit.repos.getContent({
        owner: REPO_OWNER,
        repo: REPO_NAME,
        path: `${filename}.json`,
      });

      if (Array.isArray(data) || data.type !== 'file') {
        throw new Error('Unexpected response type');
      }

      const content = atob(data.content.replace(/\n/g, ''));
      const parsed = JSON.parse(content) as DataFiles[K];
      setCache(filename, parsed);
      return parsed;
    } catch (err: unknown) {
      const error = err as { status?: number };
      if (error?.status === 404) {
        // File doesn't exist yet — return empty default
        const def = DEFAULTS[filename] as DataFiles[K];
        setCache(filename, def);
        return def;
      }
      // Offline or other error — return cached data
      const cached = getCache<DataFiles[K]>(filename);
      if (cached !== null) return cached;
      return DEFAULTS[filename] as DataFiles[K];
    }
  }

  async function writeFile<K extends DataFileName>(
    filename: K,
    content: DataFiles[K]
  ): Promise<void> {
    const json = JSON.stringify(content, null, 2);
    const encoded = btoa(unescape(encodeURIComponent(json)));
    const path = `${filename}.json`;

    // Get current SHA (required for updates)
    let sha: string | undefined;
    try {
      const { data } = await octokit.repos.getContent({
        owner: REPO_OWNER,
        repo: REPO_NAME,
        path,
      });
      if (!Array.isArray(data) && data.type === 'file') {
        sha = data.sha;
      }
    } catch (err: unknown) {
      const error = err as { status?: number };
      if (error?.status !== 404) throw err;
      // 404 means file doesn't exist, sha stays undefined (will create)
    }

    await octokit.repos.createOrUpdateFileContents({
      owner: REPO_OWNER,
      repo: REPO_NAME,
      path,
      message: `Update ${filename}.json via PhD Dashboard`,
      content: encoded,
      sha,
    });

    setCache(filename, content);
  }

  async function getStorageStats(): Promise<Record<string, number>> {
    const files: DataFileName[] = ['papers', 'tasks', 'courses', 'notes', 'goals', 'reading', 'calendar'];
    const stats: Record<string, number> = {};

    for (const file of files) {
      try {
        const data = await readFile(file);
        stats[file] = Array.isArray(data) ? data.length : 0;
      } catch {
        stats[file] = 0;
      }
    }
    return stats;
  }

  return { readFile, writeFile, getStorageStats };
}

export type GitHubService = ReturnType<typeof createGitHubService>;

// Cached read for offline access
export function readCachedFile<K extends DataFileName>(filename: K): DataFiles[K] {
  const cached = getCache<DataFiles[K]>(filename);
  return cached ?? (DEFAULTS[filename] as DataFiles[K]);
}
