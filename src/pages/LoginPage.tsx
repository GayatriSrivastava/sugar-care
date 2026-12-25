import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { HeartPulse, Lock, Mail, User, Eye, EyeOff, Loader2 } from 'lucide-react';
import type { UserRole } from '../types/database';

function formatAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || 'Authentication failed');
  const lower = msg.toLowerCase();
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
    return 'Unable to reach SugarCare server. Please check your internet connection and verify VITE_SUPABASE_URL in .env.local.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address using the link sent to your inbox before signing in.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  return msg;
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('patient');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current) return;

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    inFlightRef.current = true;
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      if (isSignUp) {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName.trim() || 'User',
              role,
            },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          navigate('/', { replace: true });
        } else {
          setMessage('Account created! Please check your email to confirm, then sign in.');
          setIsSignUp(false);
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) throw signInErr;
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
      inFlightRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md card-surface p-6 md:p-8 shadow-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-primary text-white flex items-center justify-center mb-3">
            <HeartPulse className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-ink">SugarCare</h1>
          <p className="text-sm text-muted mt-1">
            Every Day Counts — Small daily habits. Better health together.
          </p>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3.5 rounded-xl bg-red-50 border border-danger/30 text-danger text-sm font-medium break-words">
            {error}
          </div>
        )}
        {message && (
          <div role="status" className="mb-4 p-3.5 rounded-xl bg-mint border border-primary/20 text-primary text-sm font-medium break-words">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {isSignUp && (
            <>
              <div>
                <label className="block text-sm font-semibold text-ink mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="w-5 h-5 text-muted absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rajesh Sharma"
                    className="input-field pl-11"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-1.5">Account Role</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('patient')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      role === 'patient'
                        ? 'border-primary bg-mint text-primary font-semibold'
                        : 'border-border bg-surface text-ink'
                    }`}
                  >
                    <div className="text-base">Father / Patient</div>
                    <div className="text-xs text-muted mt-0.5">Simple daily tracking</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('family')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      role === 'family'
                        ? 'border-primary bg-mint text-primary font-semibold'
                        : 'border-border bg-surface text-ink'
                    }`}
                  >
                    <div className="text-base">Family Member</div>
                    <div className="text-xs text-muted mt-0.5">Monitor & support</div>
                  </button>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="w-5 h-5 text-muted absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-field pl-11"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-5 h-5 text-muted absolute left-3.5 top-3.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="input-field pl-11 pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-3 p-1 text-muted hover:text-ink"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full text-lg">
            {loading && <Loader2 className="w-5 h-5 animate-spin" />}
            {loading ? 'Please wait...' : isSignUp ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError(null);
              setMessage(null);
            }}
            className="text-primary font-semibold text-base hover:underline"
          >
            {isSignUp ? 'Already have an account? Sign In' : 'New to SugarCare? Create Account'}
          </button>
        </div>
      </div>
    </div>
  );
};
