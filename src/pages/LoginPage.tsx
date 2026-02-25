import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Github, Lock, KeyRound, Eye, EyeOff, FlaskConical, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getOAuthURL, exchangeCodeForToken, hasPinStored } from '../services/auth';

type Step = 'main' | 'pat' | 'pin-setup' | 'unlock';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, unlockWithPin, isAuthenticated, needsPin, isLoading } = useAuth();

  const [step, setStep] = useState<Step>('main');
  const [pat, setPat] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPat, setShowPat] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [oauthProcessing, setOauthProcessing] = useState(false);

  // Handle OAuth callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (!code) return;

    // Clean URL
    window.history.replaceState({}, '', window.location.pathname);

    setOauthProcessing(true);
    setStep('pin-setup');

    exchangeCodeForToken(code).then(token => {
      setPat(token);
      setOauthProcessing(false);
    }).catch(err => {
      setError(err.message);
      setOauthProcessing(false);
      setStep('main');
    });
  }, []);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && !isLoading) navigate('/', { replace: true });
  }, [isAuthenticated, isLoading, navigate]);

  // Show PIN unlock screen
  useEffect(() => {
    if (needsPin && !isLoading) setStep('unlock');
  }, [needsPin, isLoading]);

  async function handleLogin() {
    if (!pat.trim()) { setError('Please enter a token'); return; }
    if (pin.length < 4) { setError('PIN must be 4 digits'); return; }
    if (step === 'pin-setup' && pin !== confirmPin) { setError('PINs do not match'); return; }

    setLoading(true);
    setError('');

    try {
      const result = await login(pat.trim(), pin);
      if (!result.success) {
        setError(result.error ?? 'Login failed');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleUnlock() {
    if (pin.length < 4) { setError('PIN must be 4 digits'); return; }
    setLoading(true);
    setError('');

    const ok = await unlockWithPin(pin);
    if (!ok) {
      setError('Incorrect PIN');
      setPin('');
    }
    setLoading(false);
  }

  function handlePinInput(value: string, setter: (v: string) => void) {
    if (/^\d{0,4}$/.test(value)) setter(value);
  }

  if (isLoading || oauthProcessing) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center animate-pulse">
            <FlaskConical className="w-5 h-5 text-white" />
          </div>
          <p className="text-slate-400 text-sm">
            {oauthProcessing ? 'Exchanging OAuth code...' : 'Loading...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-indigo-900/40">
            <FlaskConical className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-100">PhD Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">Your personal research hub</p>
        </div>

        <div className="card p-6">
          {error && (
            <div className="flex items-start gap-2 p-3 bg-red-900/30 border border-red-800 rounded-lg mb-4">
              <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-300">{error}</p>
            </div>
          )}

          {/* Step: Unlock with PIN */}
          {step === 'unlock' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <Lock className="w-4 h-4 text-indigo-400" />
                <h2 className="text-base font-semibold text-slate-200">Enter PIN</h2>
              </div>
              <p className="text-sm text-slate-400">Enter your 4-digit PIN to unlock the dashboard.</p>
              <div>
                <label className="label">4-Digit PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={e => handlePinInput(e.target.value, setPin)}
                  onKeyDown={e => e.key === 'Enter' && handleUnlock()}
                  className="input text-center text-2xl tracking-widest"
                  placeholder="••••"
                  autoFocus
                />
              </div>
              <button onClick={handleUnlock} disabled={loading} className="btn-primary w-full justify-center">
                {loading ? 'Verifying...' : 'Unlock'}
              </button>
              <button
                onClick={() => { setStep('main'); setError(''); setPin(''); }}
                className="text-xs text-slate-500 hover:text-slate-400 w-full text-center mt-2 transition-colors"
              >
                Use a different account
              </button>
            </div>
          )}

          {/* Step: Main — choose login method */}
          {step === 'main' && (
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-slate-200 mb-4">Sign in</h2>
              <a
                href={getOAuthURL()}
                className="btn-primary w-full justify-center"
              >
                <Github className="w-4 h-4" />
                Login with GitHub OAuth
              </a>
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-700" />
                </div>
                <div className="relative flex justify-center text-xs text-slate-500">
                  <span className="bg-slate-800 px-2">or</span>
                </div>
              </div>
              <button
                onClick={() => setStep('pat')}
                className="btn-secondary w-full justify-center"
              >
                <KeyRound className="w-4 h-4" />
                Use Personal Access Token
              </button>
            </div>
          )}

          {/* Step: PAT entry */}
          {step === 'pat' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <button onClick={() => { setStep('main'); setError(''); }} className="text-slate-400 hover:text-slate-200">←</button>
                <h2 className="text-base font-semibold text-slate-200">Personal Access Token</h2>
              </div>
              <div>
                <label className="label">GitHub PAT</label>
                <div className="relative">
                  <input
                    type={showPat ? 'text' : 'password'}
                    value={pat}
                    onChange={e => setPat(e.target.value)}
                    className="input pr-10"
                    placeholder="ghp_xxxxxxxxxxxx"
                  />
                  <button
                    onClick={() => setShowPat(v => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
                  >
                    {showPat ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-slate-500 mt-1">Needs <code>repo</code> scope</p>
              </div>
              <div>
                <label className="label">4-Digit PIN (to encrypt token)</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={e => handlePinInput(e.target.value, setPin)}
                  className="input text-center tracking-widest"
                  placeholder="••••"
                />
              </div>
              <button
                onClick={() => {
                  if (!pat.trim()) { setError('Enter a token'); return; }
                  if (pin.length === 4) { setStep('pin-setup'); setConfirmPin(''); }
                  else setError('PIN must be 4 digits');
                }}
                className="btn-primary w-full justify-center"
              >
                Continue
              </button>
            </div>
          )}

          {/* Step: PIN confirmation */}
          {step === 'pin-setup' && !oauthProcessing && (
            <div className="space-y-4">
              {hasPinStored() ? (
                <>
                  <h2 className="text-base font-semibold text-slate-200">Enter your PIN</h2>
                  <p className="text-sm text-slate-400">Enter your existing PIN to store the new token.</p>
                  <div>
                    <label className="label">4-Digit PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pin}
                      onChange={e => handlePinInput(e.target.value, setPin)}
                      className="input text-center tracking-widest"
                      placeholder="••••"
                      autoFocus
                    />
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-base font-semibold text-slate-200">Set a PIN</h2>
                  <p className="text-sm text-slate-400">Your token will be encrypted with this PIN.</p>
                  <div>
                    <label className="label">4-Digit PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pin}
                      onChange={e => handlePinInput(e.target.value, setPin)}
                      className="input text-center tracking-widest"
                      placeholder="••••"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="label">Confirm PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={confirmPin}
                      onChange={e => handlePinInput(e.target.value, setConfirmPin)}
                      onKeyDown={e => e.key === 'Enter' && handleLogin()}
                      className="input text-center tracking-widest"
                      placeholder="••••"
                    />
                  </div>
                </>
              )}
              <button onClick={handleLogin} disabled={loading} className="btn-primary w-full justify-center">
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </div>
          )}
        </div>

        <p className="text-xs text-center text-slate-600 mt-4">
          Access restricted to authorized users only
        </p>
      </div>
    </div>
  );
}
