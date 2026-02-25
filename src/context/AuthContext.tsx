import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import type { AuthState } from '../types';
import {
  hasPinStored,
  checkPin,
  setupPin,
  storeToken,
  retrieveToken,
  clearAll,
  getStoredUsername,
  storeUsername,
  verifyGitHubUser,
  isAuthorizedUser,
} from '../services/auth';
import { createGitHubService, type GitHubService } from '../services/github';

interface AuthContextValue extends AuthState {
  login: (token: string, pin: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  unlockWithPin: (pin: string) => Promise<boolean>;
  setupNewPin: (pin: string) => Promise<void>;
  needsPin: boolean;
  githubService: GitHubService | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Session-level token (in memory only, cleared on page close)
let sessionToken: string | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    token: null,
    username: null,
    isAuthenticated: false,
    isLoading: true,
    pinSet: hasPinStored(),
  });
  const [needsPin, setNeedsPin] = useState(false);
  const [githubService, setGithubService] = useState<GitHubService | null>(null);

  // Initialize auth on mount
  useEffect(() => {
    const storedUsername = getStoredUsername();
    if (!hasPinStored() || !storedUsername) {
      // Check if there's a raw token stored (legacy / no-pin path)
      const rawToken = localStorage.getItem('phd_raw_token');
      if (rawToken) {
        initWithToken(rawToken, storedUsername ?? '');
      } else {
        setState(prev => ({ ...prev, isLoading: false, pinSet: false }));
      }
      return;
    }

    if (sessionToken) {
      // Token already unlocked this session
      initWithToken(sessionToken, storedUsername);
    } else {
      // Has PIN stored — show PIN entry
      setNeedsPin(true);
      setState(prev => ({ ...prev, isLoading: false, pinSet: true }));
    }
  }, []);

  async function initWithToken(token: string, _username: string) {
    try {
      // Re-verify token on every load
      const verifiedUser = await verifyGitHubUser(token);
      if (!isAuthorizedUser(verifiedUser)) {
        clearAll();
        setState({ token: null, username: null, isAuthenticated: false, isLoading: false, pinSet: false });
        return;
      }
      storeUsername(verifiedUser);
      sessionToken = token;
      const service = createGitHubService(token);
      setGithubService(service);
      setState({ token, username: verifiedUser, isAuthenticated: true, isLoading: false, pinSet: hasPinStored() });
    } catch {
      setState({ token: null, username: null, isAuthenticated: false, isLoading: false, pinSet: hasPinStored() });
    }
  }

  const unlockWithPin = useCallback(async (pin: string): Promise<boolean> => {
    const valid = await checkPin(pin);
    if (!valid) return false;

    const token = await retrieveToken(pin);
    if (!token) return false;

    setNeedsPin(false);
    await initWithToken(token, getStoredUsername() ?? '');
    return true;
  }, []);

  const setupNewPin = useCallback(async (pin: string): Promise<void> => {
    await setupPin(pin);
    setState(prev => ({ ...prev, pinSet: true }));
  }, []);

  const login = useCallback(async (
    token: string,
    pin: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const username = await verifyGitHubUser(token);
      if (!isAuthorizedUser(username)) {
        return { success: false, error: 'Access denied: unauthorized GitHub account' };
      }

      if (!hasPinStored()) {
        await setupPin(pin);
      }
      await storeToken(token, pin);
      storeUsername(username);
      sessionToken = token;

      const service = createGitHubService(token);
      setGithubService(service);
      setState({ token, username, isAuthenticated: true, isLoading: false, pinSet: true });
      return { success: true };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }, []);

  const logout = useCallback(() => {
    clearAll();
    sessionToken = null;
    setGithubService(null);
    setNeedsPin(false);
    setState({ token: null, username: null, isAuthenticated: false, isLoading: false, pinSet: false });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, logout, unlockWithPin, setupNewPin, needsPin, githubService }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
