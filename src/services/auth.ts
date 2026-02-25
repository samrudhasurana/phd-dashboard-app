import { Octokit } from '@octokit/rest';
import { encryptToken, decryptToken, hashPin, verifyPin } from '../utils/crypto';

const WORKER_URL = import.meta.env.VITE_CLOUDFLARE_WORKER_URL as string;
const AUTHORIZED_USER = import.meta.env.VITE_AUTHORIZED_GITHUB_USERNAME as string;
const CLIENT_ID = import.meta.env.VITE_GITHUB_CLIENT_ID as string;

const STORAGE_KEYS = {
  ENCRYPTED_TOKEN: 'phd_enc_token',
  PIN_HASH: 'phd_pin_hash',
  USERNAME: 'phd_username',
  THEME: 'phd_theme',
} as const;

// ─── PIN Management ───────────────────────────────────────────────────────────

export function hasPinStored(): boolean {
  return !!localStorage.getItem(STORAGE_KEYS.PIN_HASH);
}

export async function setupPin(pin: string): Promise<void> {
  const hash = await hashPin(pin);
  localStorage.setItem(STORAGE_KEYS.PIN_HASH, hash);
}

export async function checkPin(pin: string): Promise<boolean> {
  const stored = localStorage.getItem(STORAGE_KEYS.PIN_HASH);
  if (!stored) return false;
  return verifyPin(pin, stored);
}

export function clearPin(): void {
  localStorage.removeItem(STORAGE_KEYS.PIN_HASH);
}

// ─── Token Management ─────────────────────────────────────────────────────────

export async function storeToken(token: string, pin: string): Promise<void> {
  const encrypted = await encryptToken(token, pin);
  localStorage.setItem(STORAGE_KEYS.ENCRYPTED_TOKEN, encrypted);
}

export async function retrieveToken(pin: string): Promise<string | null> {
  const encrypted = localStorage.getItem(STORAGE_KEYS.ENCRYPTED_TOKEN);
  if (!encrypted) return null;
  try {
    return await decryptToken(encrypted, pin);
  } catch {
    return null;
  }
}

export function clearToken(): void {
  localStorage.removeItem(STORAGE_KEYS.ENCRYPTED_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USERNAME);
}

export function clearAll(): void {
  clearToken();
  clearPin();
}

export function getStoredUsername(): string | null {
  return localStorage.getItem(STORAGE_KEYS.USERNAME);
}

export function storeUsername(username: string): void {
  localStorage.setItem(STORAGE_KEYS.USERNAME, username);
}

// ─── GitHub OAuth Flow ───────────────────────────────────────────────────────

export function getOAuthURL(): string {
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    scope: 'repo',
    redirect_uri: `${window.location.origin}/callback`,
  });
  return `https://github.com/login/oauth/authorize?${params}`;
}

export async function exchangeCodeForToken(code: string): Promise<string> {
  const res = await fetch(`${WORKER_URL}/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OAuth exchange failed: ${text}`);
  }

  const data = await res.json() as { access_token?: string; error?: string };
  if (!data.access_token) {
    throw new Error(data.error ?? 'No access token in response');
  }
  return data.access_token;
}

// ─── User Verification ───────────────────────────────────────────────────────

export async function verifyGitHubUser(token: string): Promise<string> {
  const octokit = new Octokit({ auth: token });
  const { data } = await octokit.users.getAuthenticated();
  return data.login;
}

export function isAuthorizedUser(username: string): boolean {
  return username.toLowerCase() === AUTHORIZED_USER.toLowerCase();
}

export { STORAGE_KEYS };
