import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Lock,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { INSTITUTE_CONFIG } from '../config/instituteConfig';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyError } from '../lib/firestoreError';
import { getPortalHomePath } from '../components/ProtectedRoute';
import { ErrorAlertBox } from '../components/portal/ErrorAlertBox';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    userProfile,
    authReady,
    authError,
    loginWithCredentials,
    loginWithGoogleAdmin,
    clearAuthError,
  } = useAuth();

  const [loginMode, setLoginMode] = useState<'portal' | 'admin'>('portal');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  useEffect(() => {
    if (authReady && userProfile) {
      navigate(getPortalHomePath(userProfile.role), { replace: true });
    }
  }, [authReady, userProfile, navigate]);

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!loginId.trim() || !password) {
      setLocalError('Please enter your Student/Teacher ID and password.');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithCredentials(loginId, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setLocalError(
          'Turn on "Email/Password" once in Firebase Console (Authentication -> Sign-in method -> Email/Password) so Fixed ID & Password logins can work. Public signup remains blocked.'
        );
      } else if (
        msg.includes('invalid-credential') ||
        msg.includes('wrong-password') ||
        msg.includes('user-not-found')
      ) {
        setLocalError(
          'Invalid Fixed ID or password. Check exact spelling and password case (use the eye icon to verify). If this Teacher/Student ID was created before Email/Password Auth was turned on, delete and recreate it in Admin Console.'
        );
      } else {
        setLocalError(formatFriendlyError(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminGoogle = async () => {
    setLocalError('');
    setSubmitting(true);
    try {
      await loginWithGoogleAdmin();
    } catch (err) {
      setLocalError(formatFriendlyError(err, 'Google Sign-In failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const resetWhatsappUrl = `https://wa.me/${INSTITUTE_CONFIG.whatsappNumber}?text=${encodeURIComponent(
    `Hello Admin, I need a password reset for my Future Classes portal ID (${loginId || 'NSFP-...'}).`
  )}`;

  const displayError = localError || authError;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#0F172A] flex flex-col">
      <header className="bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5E1D8] px-4 sm:px-8 h-16 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
        >
          <img
            src={INSTITUTE_CONFIG.logoUrl}
            alt={`${INSTITUTE_CONFIG.name} logo`}
            className="w-10 h-10 rounded-full object-cover border border-[#E5E1D8] bg-white shrink-0"
          />
          <span className="font-display text-lg font-extrabold tracking-tight text-[#0D1B2A]">
            {INSTITUTE_CONFIG.name}
          </span>
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0D1B2A] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Website
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
          {/* Editorial Left Panel (Desktop) */}
          <div className="hidden lg:flex lg:col-span-5 hero-atelier-grid text-white p-8 flex-col justify-between">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-3">
                <img
                  src={INSTITUTE_CONFIG.logoUrl}
                  alt={`${INSTITUTE_CONFIG.name} logo`}
                  className="w-12 h-12 rounded-full object-cover border border-white/25 bg-white shrink-0"
                />
                <p className="text-xs font-semibold text-[#FBBF24] tracking-wide">
                  Future Classes Workspace
                </p>
              </div>
              <h2 className="font-display text-2xl font-bold leading-snug text-balance">
                Direct Fixed ID Sign-In for Class 6–10
              </h2>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Students and faculty sign in securely using the institute-issued ID and password —
                no personal email or phone OTP required.
              </p>
            </div>

            <div className="space-y-3 pt-6 border-t border-white/10 text-xs text-[#CBD5E1]">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#FBBF24] shrink-0" />
                <span>Online MCQ Tests & Instant Results</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#FBBF24] shrink-0" />
                <span>Daily Practice Problems & Study Notes</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#FBBF24] shrink-0" />
                <span>Class Teachers, Doubts & Attendance</span>
              </div>
            </div>
          </div>

          {/* Right Form Area */}
          <div className="lg:col-span-7 p-6 sm:p-8">
            <div className="mb-6">
              <p className="text-xs font-semibold text-[#1E3A8A] tracking-wide mb-1">
                Role-Protected Access
              </p>
              <h1 className="font-display text-2xl font-bold text-[#0F172A]">
                Portal Sign In
              </h1>
              <p className="text-sm text-[#475569] mt-1">
                Enter the Fixed ID & Password provided by your institute Admin.
              </p>
            </div>

            {/* Mode Toggle */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#FAF8F5] border border-[#E5E1D8] rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('portal');
                  setLocalError('');
                  clearAuthError();
                }}
                className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  loginMode === 'portal'
                    ? 'bg-[#0D1B2A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Student & Teacher
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('admin');
                  setLocalError('');
                  clearAuthError();
                }}
                className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  loginMode === 'admin'
                    ? 'bg-[#0D1B2A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Admin Console
              </button>
            </div>

            {loginMode === 'portal' ? (
              <form onSubmit={handleCredentialSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    Fixed Student ID or Teacher ID
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder="e.g. AARAV10, NSFP-10-001, or NSFP-T-001"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-[#334155]">Password</label>
                    <button
                      type="button"
                      onClick={() => setShowForgotHelp((v) => !v)}
                      className="text-xs font-semibold text-[#1E3A8A] hover:text-[#EA580C] cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {displayError && <ErrorAlertBox message={displayError} compact />}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-4 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Signing In...' : 'Sign In to Portal'}
                </button>

                <p className="text-xs text-[#64748B] text-center pt-1">
                  No public registration. Accounts are provisioned solely by the institute Admin.
                </p>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8] text-xs text-[#334155] leading-relaxed">
                  <div className="flex items-center gap-2 font-semibold text-[#0D1B2A] mb-1">
                    <ShieldCheck className="w-4 h-4 text-[#1E3A8A]" />
                    Institute Admin Access
                  </div>
                  Sign in with your verified Google Admin account ({INSTITUTE_CONFIG.adminEmail}) to
                  manage students, teachers, study notes, attendance, and activity logs.
                </div>

                {displayError && <ErrorAlertBox message={displayError} compact />}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleAdminGoogle}
                  className="w-full py-3 px-4 rounded-xl bg-[#0D1B2A] text-white text-sm font-bold hover:bg-[#1E3A8A] transition-colors disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" />
                  {submitting ? 'Authenticating...' : 'Continue with Google (Admin)'}
                </button>
              </div>
            )}

            {showForgotHelp && (
              <div className="mt-5 p-4 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-[#334155] space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  Need a Password Reset?
                </div>
                <p className="leading-relaxed">
                  Student and Teacher passwords are managed by the Admin desk. Contact the Admin to
                  reset your account and force a new password on your next sign-in.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={resetWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] text-white font-semibold hover:bg-[#047857]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp Admin
                  </a>
                  <a
                    href={INSTITUTE_CONFIG.whatsappChannelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#059669]/40 bg-white text-[#047857] font-semibold hover:bg-emerald-50"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Support Channel
                  </a>
                  <a
                    href={INSTITUTE_CONFIG.phoneHref}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8D2C5] bg-white text-[#0F172A] font-semibold hover:bg-[#FAF8F5]"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {INSTITUTE_CONFIG.phone}
                  </a>
                  <a
                    href={INSTITUTE_CONFIG.secondaryPhoneHref}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D8D2C5] bg-white text-[#0F172A] font-semibold hover:bg-[#FAF8F5]"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {INSTITUTE_CONFIG.secondaryPhone}
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
