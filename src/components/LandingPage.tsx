import React, { useEffect, useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { HospiChainLogo } from './HospiChainLogo';
import { validateStrongPassword, validateUsernameFormat } from '../firebase';
import {
  ShieldCheck,
  Globe,
  Stethoscope,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
  X,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  UserPlus,
  Eye,
  EyeOff,
  CheckCircle2,
  Circle,
  Volume2,
  Square,
  Accessibility,
} from 'lucide-react';

import atriumHero from '../assets/images/hospital_atrium_hero_1796158282438.jpg';
import telehealthDoctor from '../assets/images/telehealth_doctor_studio_1796335383002.jpg';
import dentalSuite from '../assets/images/dental_care_suite_1796335379435.jpg';
import pharmacyLounge from '../assets/images/hospital_pharmacy_lounge_1796335364972.jpg';
import rooftopTerrace from '../assets/images/rooftop_rehab_terrace_1796335367490.jpg';
import maternitySuite from '../assets/images/maternity_family_suite_1796335366877.jpg';

const SHOWCASE_SLIDES = [
  { src: atriumHero, caption: 'Global Online Hospital' },
  { src: telehealthDoctor, caption: 'Live Doctor Video Visits' },
  { src: dentalSuite, caption: 'Dental & Specialist Care' },
  { src: pharmacyLounge, caption: 'Verified E-Prescriptions' },
  { src: rooftopTerrace, caption: 'Patient Wellness Lounge' },
  { src: maternitySuite, caption: 'Family & Maternity Care' },
];

export const LandingPage: React.FC = () => {
  const {
    signInWithGoogle,
    signInWithGoogleRedirect,
    signUpWithUsername,
    signInWithUsername,
    isSigningIn,
    authError,
    clearAuthError,
  } = useHospital();

  const { isReading, readPageAloud, openA11yPanel } = useAccessibility();

  const [slideIndex, setSlideIndex] = useState(0);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const [authTab, setAuthTab] = useState<'google' | 'password'>('google');
  const [passwordMode, setPasswordMode] = useState<'signin' | 'signup'>('signup');
  const [usernameInput, setUsernameInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, []);

  const currentSlide = SHOWCASE_SLIDES[slideIndex];
  const passwordCheck = validateStrongPassword(passwordInput);
  const usernameCheck = validateUsernameFormat(usernameInput);

  const handlePrevSlide = () => {
    setSlideIndex((prev) => (prev - 1 + SHOWCASE_SLIDES.length) % SHOWCASE_SLIDES.length);
  };

  const handleNextSlide = () => {
    setSlideIndex((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
  };

  const handlePasswordAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (passwordMode === 'signup') {
      if (!usernameCheck.valid) {
        setLocalError(usernameCheck.error || 'Enter a valid unique username.');
        return;
      }
      if (!passwordCheck.valid) {
        setLocalError(
          passwordCheck.error || 'Password must include letters, a number, and a symbol.'
        );
        return;
      }
      await signUpWithUsername({
        username: usernameCheck.normalized,
        password: passwordInput,
        displayName: displayNameInput.trim() || usernameCheck.normalized,
      });
    } else {
      if (!usernameInput.trim() || !passwordInput) {
        setLocalError('Enter your username and password.');
        return;
      }
      await signInWithUsername({
        identifier: usernameInput.trim(),
        password: passwordInput,
      });
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-slate-950 text-white font-sans flex flex-col">
      {/* WCAG Skip Link */}
      <a href="#main-content" className="skip-link">
        Skip to sign in
      </a>

      {/* Animated Background Photo Showcase */}
      <div className="absolute inset-0 z-0" aria-hidden="true">
        {SHOWCASE_SLIDES.map((slide, idx) => {
          const isActive = idx === slideIndex;
          return (
            <div
              key={slide.caption}
              className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
                isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <img
                src={slide.src}
                alt=""
                className={`h-full w-full object-cover transition-transform duration-[7000ms] ease-out ${
                  isActive ? 'scale-105' : 'scale-100'
                }`}
              />
            </div>
          );
        })}
        <div className="absolute inset-0 bg-gradient-to-r from-teal-950/92 via-slate-950/80 to-slate-950/60" />
      </div>

      {/* Simple Top Bar with Read Aloud & Accessibility */}
      <header className="relative z-20 w-full max-w-[1320px] mx-auto px-4 sm:px-8 pt-5 pb-2 flex items-center justify-between gap-3">
        <div className="bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-xl shadow-md">
          <HospiChainLogo size="md" showWordmark />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={readPageAloud}
            aria-pressed={isReading}
            aria-label={isReading ? 'Stop reading page aloud' : 'Read page aloud'}
            className={`min-h-[44px] px-3.5 rounded-xl font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer ${
              isReading
                ? 'bg-rose-600 text-white'
                : 'bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white'
            }`}
          >
            {isReading ? (
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isReading ? 'Stop' : 'Read Aloud'}</span>
          </button>

          <button
            type="button"
            onClick={openA11yPanel}
            aria-label="Open accessibility settings: text size and high contrast"
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Accessibility className="h-5 w-5" aria-hidden="true" />
            <span className="hidden sm:inline">Accessibility</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-20 flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-8 py-6 lg:py-10 flex items-center focus:outline-none"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center w-full">
          {/* Left Column: Big Headline + 3 Short Highlights */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-4">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
                Online Hospital.{' '}
                <span className="text-teal-300">Records You Trust.</span>
              </h1>
              <p className="text-lg sm:text-xl text-slate-100 max-w-xl leading-snug font-medium">
                See verified doctors online and keep tamper-proof medical records.
              </p>
            </div>

            {/* 3 Scannable Big-Text Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 max-w-2xl">
              <div className="rounded-2xl bg-teal-900/60 backdrop-blur-md border border-teal-300/30 p-4 space-y-1.5">
                <Stethoscope className="h-6 w-6 text-teal-200" aria-hidden="true" />
                <h2 className="text-lg font-bold text-white">Verified Doctors</h2>
                <p className="text-sm text-teal-50">Live video &amp; voice care.</p>
              </div>
              <div className="rounded-2xl bg-rose-950/55 backdrop-blur-md border border-rose-300/30 p-4 space-y-1.5">
                <ShieldCheck className="h-6 w-6 text-rose-200" aria-hidden="true" />
                <h2 className="text-lg font-bold text-white">Safe Records</h2>
                <p className="text-sm text-rose-50">Locked on blockchain.</p>
              </div>
              <div className="rounded-2xl bg-amber-950/55 backdrop-blur-md border border-amber-300/30 p-4 space-y-1.5">
                <Globe className="h-6 w-6 text-amber-200" aria-hidden="true" />
                <h2 className="text-lg font-bold text-white">Care Lounge</h2>
                <p className="text-sm text-amber-50">30 videos &amp; clinics.</p>
              </div>
            </div>

            {/* Compact Photo Slide Controls */}
            <div className="hidden sm:flex items-center justify-between gap-4 pt-3 max-w-2xl border-t border-white/15">
              <p className="text-base font-semibold text-white">{currentSlide.caption}</p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevSlide}
                  aria-label="Previous hospital photo"
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextSlide}
                  aria-label="Next hospital photo"
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Clean Big-Text Sign-In Card */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <section
              aria-labelledby="signin-card-title"
              className="w-full max-w-md rounded-2xl bg-[#FFFDF9] text-slate-900 shadow-2xl border border-amber-200/70 overflow-hidden"
            >
              <div className="h-2 w-full bg-gradient-to-r from-teal-600 via-amber-500 to-rose-500" aria-hidden="true" />

              <div className="p-6 sm:p-7 space-y-5">
                <div>
                  <h2 id="signin-card-title" className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                    Sign In
                  </h2>
                  <p className="text-base text-slate-700 mt-1">
                    Choose Google or a unique username.
                  </p>
                </div>

                {/* Auth Method Switcher */}
                <div
                  role="tablist"
                  aria-label="Sign in method"
                  className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-amber-50 border border-amber-200"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authTab === 'google'}
                    onClick={() => {
                      setAuthTab('google');
                      setLocalError(null);
                      clearAuthError();
                    }}
                    className={`min-h-[44px] rounded-lg text-sm font-bold transition-all cursor-pointer ${
                      authTab === 'google'
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'text-slate-800 hover:text-slate-950'
                    }`}
                  >
                    Google
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authTab === 'password'}
                    onClick={() => {
                      setAuthTab('password');
                      setLocalError(null);
                      clearAuthError();
                    }}
                    className={`min-h-[44px] rounded-lg text-sm font-bold transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      authTab === 'password'
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'text-slate-800 hover:text-slate-950'
                    }`}
                  >
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    <span>Username</span>
                  </button>
                </div>

                {authTab === 'google' ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => signInWithGoogle()}
                      disabled={isSigningIn}
                      className="w-full min-h-[54px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base flex items-center justify-center gap-3 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isSigningIn ? (
                        <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
                      ) : (
                        <span className="h-7 w-7 rounded-full bg-white flex items-center justify-center shrink-0">
                          <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                          </svg>
                        </span>
                      )}
                      <span>{isSigningIn ? 'Connecting…' : 'Continue with Google'}</span>
                      {!isSigningIn && <ArrowRight className="h-5 w-5 ml-auto" aria-hidden="true" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => signInWithGoogleRedirect()}
                      disabled={isSigningIn}
                      className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 hover:border-teal-500 bg-white text-slate-800 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      Use Full-Page Google Sign-In
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('password');
                        setPasswordMode('signup');
                      }}
                      className="w-full min-h-[48px] px-4 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <UserPlus className="h-4 w-4 text-amber-800" aria-hidden="true" />
                      <span>Create Username &amp; Password</span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handlePasswordAuthSubmit} className="space-y-4">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-bold text-slate-900">
                        {passwordMode === 'signup' ? 'New Account' : 'Sign In'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPasswordMode((m) => (m === 'signup' ? 'signin' : 'signup'));
                          setLocalError(null);
                          clearAuthError();
                        }}
                        className="min-h-[40px] px-2 font-bold text-teal-800 hover:underline cursor-pointer"
                      >
                        {passwordMode === 'signup' ? 'Sign in instead' : 'Create account'}
                      </button>
                    </div>

                    {passwordMode === 'signup' && (
                      <div>
                        <label htmlFor="auth-fullname" className="block text-sm font-bold text-slate-800 mb-1">
                          Full Name
                        </label>
                        <input
                          id="auth-fullname"
                          type="text"
                          value={displayNameInput}
                          onChange={(e) => setDisplayNameInput(e.target.value)}
                          placeholder="Your name"
                          className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white text-base text-slate-900"
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="auth-username" className="block text-sm font-bold text-slate-800 mb-1">
                        {passwordMode === 'signup' ? 'Unique Username' : 'Username'}
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-base font-mono" aria-hidden="true">
                          @
                        </span>
                        <input
                          id="auth-username"
                          type="text"
                          required
                          autoComplete="username"
                          aria-describedby="username-hint"
                          value={usernameInput}
                          onChange={(e) => setUsernameInput(e.target.value)}
                          placeholder="your_username"
                          className="w-full min-h-[48px] pl-8 pr-3.5 rounded-xl border border-slate-300 bg-white text-base text-slate-900 font-mono"
                        />
                      </div>
                      {passwordMode === 'signup' && usernameInput.trim().length > 0 && (
                        <p
                          id="username-hint"
                          className={`text-sm mt-1 font-medium ${
                            usernameCheck.valid ? 'text-teal-800' : 'text-rose-700'
                          }`}
                        >
                          {usernameCheck.valid
                            ? `Available format: @${usernameCheck.normalized}`
                            : usernameCheck.error}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="auth-password" className="block text-sm font-bold text-slate-800 mb-1">
                        Password {passwordMode === 'signup' && '(Must include a symbol)'}
                      </label>
                      <div className="relative">
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete={passwordMode === 'signup' ? 'new-password' : 'current-password'}
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder={passwordMode === 'signup' ? 'Care#2026!' : 'Enter password'}
                          className="w-full min-h-[48px] pl-3.5 pr-12 rounded-xl border border-slate-300 bg-white text-base text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                        </button>
                      </div>

                      {passwordMode === 'signup' && (
                        <div className="mt-2 rounded-xl bg-slate-50 border border-slate-200 p-3 grid grid-cols-2 gap-2 text-xs font-semibold">
                          <span className={passwordCheck.hasMinLength ? 'text-teal-800 inline-flex items-center gap-1' : 'text-slate-600 inline-flex items-center gap-1'}>
                            {passwordCheck.hasMinLength ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />}
                            <span>8+ chars</span>
                          </span>
                          <span className={passwordCheck.hasLetter ? 'text-teal-800 inline-flex items-center gap-1' : 'text-slate-600 inline-flex items-center gap-1'}>
                            {passwordCheck.hasLetter ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />}
                            <span>Letter</span>
                          </span>
                          <span className={passwordCheck.hasNumber ? 'text-teal-800 inline-flex items-center gap-1' : 'text-slate-600 inline-flex items-center gap-1'}>
                            {passwordCheck.hasNumber ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Circle className="h-4 w-4 shrink-0" aria-hidden="true" />}
                            <span>Number</span>
                          </span>
                          <span className={passwordCheck.hasSymbol ? 'text-teal-800 inline-flex items-center gap-1' : 'text-rose-700 inline-flex items-center gap-1'}>
                            {passwordCheck.hasSymbol ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />}
                            <span>Symbol (!@#$)</span>
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isSigningIn}
                      className="w-full min-h-[52px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
                    >
                      {isSigningIn ? <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ArrowRight className="h-5 w-5" aria-hidden="true" />}
                      <span>
                        {isSigningIn
                          ? 'Signing in…'
                          : passwordMode === 'signup'
                          ? 'Create Account'
                          : 'Sign In'}
                      </span>
                    </button>
                  </form>
                )}

                {/* Inline Error Box */}
                {(localError || authError) && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-950 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <AlertCircle className="h-5 w-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <p className="font-semibold leading-snug">
                          {localError || authError?.message}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setLocalError(null);
                          clearAuthError();
                        }}
                        aria-label="Dismiss error"
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded hover:bg-rose-100 text-rose-800 cursor-pointer shrink-0"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    {authError && (authError.domainToAdd || authError.actionUrl) && (
                      <div className="flex flex-wrap items-center gap-2 pl-7">
                        {authError.domainToAdd && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(authError.domainToAdd!);
                              setCopiedDomain(true);
                              setTimeout(() => setCopiedDomain(false), 2000);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-rose-200 font-mono text-xs text-rose-900 cursor-pointer"
                          >
                            {copiedDomain ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                            <span>{copiedDomain ? 'Copied' : authError.domainToAdd}</span>
                          </button>
                        )}
                        {authError.actionUrl && (
                          <a
                            href={authError.actionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold underline text-rose-800"
                          >
                            <span>{authError.actionLabel || 'Console'}</span>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <p className="pt-3 border-t border-amber-200/70 text-sm text-slate-700 font-medium">
                  Patients enter right away. Doctors require admin verification.
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};
