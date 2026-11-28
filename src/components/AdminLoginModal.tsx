import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Smartphone,
  X,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import {
  AdminAuthStatusResponse,
  fetchAdminAuthStatus,
  isAuthorizedAdminEmail,
  verifyAdminFirebaseLogin,
} from '../services/adminAuth';
import { UserProfile, auth, signInWithGoogleOneClick } from '../services/firebase';
import { FlatLogo } from './FlatLogo';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (adminProfile: UserProfile) => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setTwoFactorCode('');
    setError(null);
    setStatusLoading(true);

    fetchAdminAuthStatus()
      .then((status) => {
        if (!cancelled) {
          setAuthStatus(status);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || 'Unable to verify server authentication status.');
        }
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelled = true;
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const buildAdminProfile = (email: string): UserProfile => ({
    uid: auth.currentUser?.uid || 'admin_sanctuary_master',
    email: email.toLowerCase(),
    displayName: 'Sanctuary Lead',
    photoURL: auth.currentUser?.photoURL || 'https://api.dicebear.com/7.x/bottts/svg?seed=admin-sanctuary',
    role: 'admin',
    status: 'active',
    totalVisits: 1,
    totalDurationSeconds: 0,
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
  });

  const handleGoogleAdminLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    if (authStatus?.require2FA && !twoFactorCode.trim()) {
      setError('Please enter your 6-digit Authenticator code or an unused recovery code first.');
      return;
    }

    setLoading(true);
    try {
      let firebaseUser =
        auth.currentUser && isAuthorizedAdminEmail(auth.currentUser.email)
          ? auth.currentUser
          : null;

      if (!firebaseUser) {
        await signInWithGoogleOneClick('admin');
        firebaseUser = auth.currentUser;
      }

      if (!firebaseUser) {
        setError('Google sign-in did not return an active account. Please try again.');
        return;
      }

      let idToken: string;
      try {
        idToken = await firebaseUser.getIdToken(true);
      } catch {
        await signInWithGoogleOneClick('admin');
        firebaseUser = auth.currentUser;
        if (!firebaseUser) {
          setError('Google sign-in did not return an active account. Please try again.');
          return;
        }
        idToken = await firebaseUser.getIdToken(true);
      }

      const result = await verifyAdminFirebaseLogin(idToken, twoFactorCode);
      if (!result.success || !result.session) {
        setError(result.error || 'Administrator Google verification failed.');
        return;
      }

      const adminProfile = buildAdminProfile(result.session.email);
      onSuccess(adminProfile);
      onClose();
    } catch (err: any) {
      if (err?.code === 'auth/redirect-initiated') {
        return;
      }
      if (err?.code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before completing.');
      } else if (err?.code === 'auth/unauthorized-domain') {
        setError(
          `Google Sign-In is not authorized on "${window.location.hostname}". Add this domain in Firebase Console Authorized Domains.`
        );
      } else {
        setError(err?.message || 'Google administrator sign-in failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[115] flex items-center justify-center px-4 pt-4 pb-24 sm:p-6 bg-slate-950/90 backdrop-blur-md overflow-y-auto overscroll-contain animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="bg-slate-900 border border-indigo-500/40 rounded-2xl sm:rounded-3xl w-full max-w-md p-4 sm:p-6 landscape:p-4 shadow-2xl space-y-4 sm:space-y-5 relative overflow-y-auto overscroll-contain text-slate-100 max-h-[calc(100dvh-7rem)] sm:max-h-[90dvh] landscape:max-h-[94dvh] my-auto">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-2 bg-gradient-to-r from-transparent via-indigo-500 to-transparent blur-sm" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <FlatLogo size={44} showText={false} />
            <div>
              <h3 className="text-base font-semibold text-slate-100 flex items-center gap-1.5">
                <span>Sanctuary Portal Login</span>
                <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 px-2 py-0.5 rounded-full font-mono">
                  Google Verified
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Restricted Sanctuary Curator &amp; Administrator Access
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 inline-flex items-center justify-center shrink-0 transition-colors disabled:opacity-40 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-950/50 border border-rose-500/50 rounded-xl text-xs text-rose-300 flex items-start gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {statusLoading ? (
          <div className="py-8 flex flex-col items-center justify-center gap-3 text-xs text-slate-400">
            <RefreshCw className="w-5 h-5 text-indigo-400 animate-spin" />
            <span>Checking server security state...</span>
          </div>
        ) : (
          <form onSubmit={handleGoogleAdminLogin} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-indigo-950/40 border border-indigo-500/30 text-xs text-indigo-200 leading-relaxed flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <span>
                Administrator access is secured exclusively with verified Google Authentication. Sign in with your authorized Google administrator account to continue.
              </span>
            </div>

            {/* Two-Factor Authentication (2FA) Input (only shown when enabled on server) */}
            {authStatus?.require2FA && (
              <div className="space-y-1.5">
                <label htmlFor="curator_2fa_input" className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Authenticator / Recovery Code</span>
                </label>
                <input
                  id="curator_2fa_input"
                  type="text"
                  required
                  maxLength={20}
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  placeholder="6-digit TOTP or backup code"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs font-mono tracking-widest focus:outline-none focus:border-indigo-400 transition-colors text-center uppercase"
                />
                <p className="text-[10px] text-slate-400">
                  Enter the rotating 6-digit code from your authenticator app or an unused one-time recovery code before signing in.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-900 font-semibold text-xs transition-all shadow-md flex items-center justify-center gap-3 active:scale-98 cursor-pointer"
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin text-slate-700" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
              )}
              <span>{loading ? 'Verifying with Google...' : 'Sign in with Google'}</span>
            </button>
          </form>
        )}

        <div className="text-[10px] text-slate-400 text-center leading-relaxed">
          Server-Verified Access &bull; Google OAuth &bull; HttpOnly Session
        </div>
      </div>
    </div>
  );
};
