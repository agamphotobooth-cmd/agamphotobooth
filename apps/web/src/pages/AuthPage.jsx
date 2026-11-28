import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Building2,
  KeyRound,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Check,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { getRememberSession, setRememberSession } from '../lib/authStorage';
import { useAuth } from '../context/AuthContext';
import { BrandHeaderLogo, ViewfinderLogo } from '../components/BrandMark';

function GoogleLogo() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

const INPUT_CLASS =
  'w-full h-11 sm:h-12 rounded-lg bg-[#18181B] border border-zinc-800 pl-10 pr-3.5 text-sm sm:text-[15px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500 transition';

export default function AuthPage() {
  const { user, loading: authLoading, recoveryUserId, beginRecovery, finishRecovery } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('signin');
  const [otpPurpose, setOtpPurpose] = useState('signup');

  const [studioName, setStudioName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(getRememberSession);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    const isRecovering =
      mode === 'reset-password' || (mode === 'verify-otp' && otpPurpose === 'recovery');
    if (!authLoading && user && recoveryUserId === user.id) {
      setMode('reset-password');
      return;
    }
    if (!authLoading && user && !isRecovering) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, authLoading, mode, otpPurpose, recoveryUserId, navigate]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const clearAlerts = () => {
    setErrorMsg('');
    setSuccessMsg('');
  };

  const switchMode = (nextMode) => {
    clearAlerts();
    setMode(nextMode);
  };

  const ensureConfigured = () => {
    if (!isSupabaseConfigured || !supabase) {
      setErrorMsg('Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env.');
      return false;
    }
    return true;
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    clearAlerts();
    if (!ensureConfigured()) return;

    setSubmitting(true);
    try {
      finishRecovery();
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setOtpPurpose('signup');
          setMode('verify-otp');
          setSuccessMsg('Your email is not verified yet. Enter the OTP sent to your email or resend a new code.');
          return;
        }
        throw error;
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    clearAlerts();
    if (!ensureConfigured()) return;
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { studio_name: studioName.trim() || 'My Wedding Studio' },
        },
      });
      if (error) throw error;

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setErrorMsg('An account with this email already exists. Please sign in or reset your password.');
        return;
      }

      if (data.session) {
        await supabase.auth.signOut();
        setErrorMsg(
          "Email OTP verification is turned OFF in Supabase. Enable 'Confirm email' under Authentication → Sign In / Providers → Email."
        );
        return;
      }

      setOtpPurpose('signup');
      setOtpCode('');
      setResendCooldown(30);
      setMode('verify-otp');
      setSuccessMsg(`We sent a verification OTP code to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtpLogin = async (e) => {
    e.preventDefault();
    clearAlerts();
    if (!ensureConfigured()) return;

    setSubmitting(true);
    try {
      finishRecovery();
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: false },
      });
      if (error) throw error;
      setOtpPurpose('email');
      setOtpCode('');
      setResendCooldown(30);
      setMode('verify-otp');
      setSuccessMsg(`One-time login code sent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not send OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    clearAlerts();
    if (!ensureConfigured()) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      setOtpPurpose('recovery');
      setOtpCode('');
      setResendCooldown(30);
      setMode('verify-otp');
      setSuccessMsg(`Password recovery OTP sent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not send recovery email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    clearAlerts();
    if (!ensureConfigured()) return;

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otpCode.trim(),
        type: otpPurpose,
      });
      if (error) throw error;

      if (otpPurpose === 'recovery') {
        beginRecovery(data?.user?.id || data?.session?.user?.id);
        setMode('reset-password');
        setSuccessMsg('OTP verified. Set your new password below.');
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setErrorMsg(err.message || 'Invalid or expired OTP code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || !ensureConfigured()) return;
    clearAlerts();
    setSubmitting(true);
    try {
      if (otpPurpose === 'signup') {
        const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
        if (error) throw error;
      } else if (otpPurpose === 'recovery') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithOtp({ email: email.trim() });
        if (error) throw error;
      }
      setResendCooldown(30);
      setSuccessMsg(`A fresh OTP has been sent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to resend OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    clearAlerts();
    if (!ensureConfigured()) return;
    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      finishRecovery();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Could not update password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    clearAlerts();
    if (!ensureConfigured()) return;
    finishRecovery();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/dashboard` },
    });
    if (error) setErrorMsg(error.message);
  };

  const titles = {
    signin: {
      heading: 'Studio Portal',
      sub: 'Sign in to manage events, DSLR cameras & live QR galleries.',
    },
    signup: {
      heading: 'Create Studio Account',
      sub: 'Register your studio and verify your email via OTP.',
    },
    'otp-login': {
      heading: 'Email OTP Sign In',
      sub: 'Receive a 6-digit one-time verification code in your inbox.',
    },
    'verify-otp': {
      heading: 'Verify Email OTP',
      sub: `Enter the 6-digit code sent to ${email || 'your email'}.`,
    },
    forgot: {
      heading: 'Reset Password',
      sub: 'We will send a verification OTP to your registered email.',
    },
    'reset-password': {
      heading: 'Set New Password',
      sub: 'Choose a strong password for your studio workspace.',
    },
  };

  const currentTitle = titles[mode];

  return (
    <div className="relative min-h-[100dvh] lg:h-[100dvh] w-full overflow-x-hidden lg:overflow-hidden bg-[#09090B] text-zinc-100 flex flex-col">
      {/* Responsive Animated Studio Background Layer */}
      <div
        className="pointer-events-none fixed inset-0 w-full h-full bg-cover bg-[position:18%_center] sm:bg-[position:30%_center] lg:bg-center bg-no-repeat animate-studio-bg"
        style={{ backgroundImage: "url('/studio-bg.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-black/60 via-black/35 to-black/65 lg:bg-black/30"
        aria-hidden="true"
      />

      {/* Top-Left Brand Header */}
      <header className="relative sm:absolute sm:top-7 sm:left-10 z-10 w-full sm:w-auto px-6 sm:px-0 pt-5 sm:pt-0 flex justify-center sm:justify-start">
        <BrandHeaderLogo />
      </header>

      {/* Centered Authentication Card */}
      <main className="relative z-10 flex-1 w-full px-4 sm:px-6 py-6 flex items-center justify-center">
        <div className="w-full max-w-[460px] rounded-xl studio-card-surface p-6 sm:p-8">
          {/* Card Header */}
          <div className="text-center mb-6">
            <div className="mb-3">
              <ViewfinderLogo />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-100">
              {currentTitle.heading}
            </h2>
            <p className="text-sm text-zinc-400 mt-1.5">
              {currentTitle.sub}
            </p>
          </div>

            {/* Alerts */}
            {errorMsg && (
              <div className="mb-3.5 flex items-start gap-2 rounded-xl bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="mb-3.5 flex items-start gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* MODE: SIGN IN */}
            {mode === 'signin' && (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-[#F8FAFC]/85 mb-1.5">
                    Email
                  </label>
                  <div className="relative group">
                    <Mail className="w-[18px] h-[18px] text-[#A1A1AA] group-focus-within:text-[#F59E0B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="studio@agam.in"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-medium text-[#F8FAFC]/85 mb-1.5">
                    Password
                  </label>
                  <div className="relative group">
                    <Lock className="w-[18px] h-[18px] text-[#A1A1AA] group-focus-within:text-[#F59E0B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className={`${INPUT_CLASS} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-[#F8FAFC] transition"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm pt-0.5">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer text-[#A1A1AA] hover:text-[#F8FAFC] select-none transition group">
                    <input
                      type="checkbox"
                      checked={keepSignedIn}
                       onChange={(e) => {
                         setKeepSignedIn(e.target.checked);
                         setRememberSession(e.target.checked);
                       }}
                      className="sr-only"
                    />
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                        keepSignedIn
                          ? 'bg-amber-500 border-amber-500'
                          : 'bg-[#18181B] border-zinc-700 group-hover:border-zinc-500'
                      }`}
                    >
                      {keepSignedIn && <Check className="w-3 h-3 text-zinc-950 stroke-[3]" />}
                    </span>
                    Keep me signed in
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-[#F59E0B] hover:text-amber-300 font-medium transition"
                  >
                    Forgot?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 sm:h-[50px] rounded-xl studio-primary-btn text-[#0F1115] font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <span>Sign In to Studio</span>
                      <ArrowRight className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                    </>
                  )}
                </button>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-grow border-t border-zinc-800/90" />
                  <span className="px-3 text-xs sm:text-sm text-[#A1A1AA]">or</span>
                  <div className="flex-grow border-t border-zinc-800/90" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full h-11 sm:h-12 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 px-4 text-sm font-medium text-zinc-100 flex items-center justify-center gap-2.5 transition"
                >
                  <GoogleLogo />
                  <span>Continue with Google</span>
                </button>

                <div className="pt-1 flex items-center justify-between text-xs sm:text-sm text-[#A1A1AA]">
                  <button
                    type="button"
                    onClick={() => switchMode('otp-login')}
                    className="hover:text-[#F59E0B] transition"
                  >
                    Sign in with Email OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="text-[#F59E0B] hover:text-amber-300 font-semibold transition"
                  >
                    Create Account
                  </button>
                </div>
              </form>
            )}

            {/* MODE: SIGN UP (CREATE ACCOUNT) */}
            {mode === 'signup' && (
              <form onSubmit={handleSignUp} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#F8FAFC]/85 mb-1.5">
                    Studio Name
                  </label>
                  <div className="relative group">
                    <Building2 className="w-4 h-4 text-[#A1A1AA] group-focus-within:text-[#F59E0B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition" />
                    <input
                      type="text"
                      required
                      value={studioName}
                      onChange={(e) => setStudioName(e.target.value)}
                      placeholder="e.g., Kaveri Wedding Studio"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#F8FAFC]/85 mb-1.5">
                    Email
                  </label>
                  <div className="relative group">
                    <Mail className="w-4 h-4 text-[#A1A1AA] group-focus-within:text-[#F59E0B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="studio@agam.in"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#F8FAFC]/85 mb-1.5">
                    Password
                  </label>
                  <div className="relative group">
                    <Lock className="w-4 h-4 text-[#A1A1AA] group-focus-within:text-[#F59E0B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className={`${INPUT_CLASS} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-[#F8FAFC]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl studio-primary-btn text-[#0F1115] font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Create Account & Send OTP</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#F59E0B] pt-1 transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Already have an account? Sign In
                </button>
              </form>
            )}

            {/* MODE: PASSWORDLESS EMAIL OTP LOGIN */}
            {mode === 'otp-login' && (
              <form onSubmit={handleSendOtpLogin} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#F8FAFC]/85 mb-1.5">
                    Registered Email
                  </label>
                  <div className="relative group">
                    <Mail className="w-4 h-4 text-[#A1A1AA] group-focus-within:text-[#F59E0B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="studio@agam.in"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl studio-primary-btn text-[#0F1115] font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Send 6-Digit Login OTP</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#F59E0B] pt-1 transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Password Sign In
                </button>
              </form>
            )}

            {/* MODE: FORGOT PASSWORD */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgotPassword} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#F8FAFC]/85 mb-1.5">
                    Account Email
                  </label>
                  <div className="relative group">
                    <Mail className="w-4 h-4 text-[#A1A1AA] group-focus-within:text-[#F59E0B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="studio@agam.in"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl studio-primary-btn text-[#0F1115] font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Send Recovery OTP</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-[#A1A1AA] hover:text-[#F59E0B] pt-1 transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Sign In
                </button>
              </form>
            )}

            {/* MODE: VERIFY EMAIL OTP */}
            {mode === 'verify-otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                <div>
                  <label className="flex items-center gap-2 text-xs font-medium text-[#F8FAFC]/85 mb-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    6-Digit Email OTP
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\s+/g, ''))}
                    placeholder="Enter 6-digit code"
                    className="w-full h-12 rounded-xl bg-black/35 backdrop-blur-md border border-amber-500/20 px-4 text-center text-lg tracking-[0.35em] font-semibold text-[#F8FAFC] placeholder:text-[#A1A1AA]/60 placeholder:tracking-normal placeholder:text-sm focus:outline-none focus:bg-black/50 focus:border-[#F59E0B] focus:ring-2 focus:ring-[#F59E0B]/20 transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl studio-primary-btn text-[#0F1115] font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Verify & Continue</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="inline-flex items-center gap-1 text-[#A1A1AA] hover:text-[#F8FAFC] transition"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={handleResendOtp}
                    className="text-[#F59E0B] hover:text-amber-300 disabled:text-zinc-500 font-medium transition"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}

            {/* MODE: SET NEW PASSWORD AFTER RECOVERY OTP */}
            {mode === 'reset-password' && (
              <form onSubmit={handleResetPassword} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#F8FAFC]/85 mb-1.5">
                    New Password
                  </label>
                  <div className="relative group">
                    <Lock className="w-4 h-4 text-[#A1A1AA] group-focus-within:text-[#F59E0B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl studio-primary-btn text-[#0F1115] font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Update Password & Enter Studio</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </main>
    </div>
  );
}
