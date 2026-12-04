import React, { useEffect, useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { HospiChainLogo } from './HospiChainLogo';
import { validateStrongPassword, validateUsernameFormat } from '../firebase';
import {
  ShieldCheck,
  Globe,
  Stethoscope,
  RefreshCw,
  ArrowRight,
  Lock,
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
} from 'lucide-react';

import atriumHero from '../assets/images/hospital_atrium_hero_1796158282438.jpg';
import telehealthDoctor from '../assets/images/telehealth_doctor_studio_1796335383002.jpg';
import dentalSuite from '../assets/images/dental_care_suite_1796335379435.jpg';
import pharmacyLounge from '../assets/images/hospital_pharmacy_lounge_1796335364972.jpg';
import rooftopTerrace from '../assets/images/rooftop_rehab_terrace_1796335367490.jpg';
import maternitySuite from '../assets/images/maternity_family_suite_1796335366877.jpg';

const SHOWCASE_SLIDES = [
  {
    src: atriumHero,
    caption: 'Global Online Hospital',
    location: 'Open Worldwide · 24/7 Care',
    detail: 'Visit verified doctors online, explore hospital departments, and keep tamper-proof medical records.',
  },
  {
    src: telehealthDoctor,
    caption: 'Direct Doctor Video & Voice Visits',
    location: 'Admin-Verified Physicians',
    detail: 'Connect directly with licensed doctors, dentists, and surgeons verified by hospital administration.',
  },
  {
    src: dentalSuite,
    caption: 'Dental, Family & Specialist Wings',
    location: '8 Integrated Care Departments',
    detail: 'Get focused guidance for dental care, prescriptions, heart health, and everyday family wellness.',
  },
  {
    src: pharmacyLounge,
    caption: 'Blockchain-Sealed Prescriptions',
    location: 'Protected by SHA-256 Ledger',
    detail: 'Every prescription, diagnosis, and lab result is permanently sealed so nobody can forge or alter it.',
  },
  {
    src: rooftopTerrace,
    caption: 'Relaxing Waiting Lounge & Media Hub',
    location: '30+ Health & Calming Channels',
    detail: 'Enjoy guided breathing, wellness reels, and calming entertainment while preparing for your visit.',
  },
  {
    src: maternitySuite,
    caption: 'Warm Care Built for Families',
    location: 'Personal Daily Wellness Streaks',
    detail: 'Track hydration, sleep, and daily recovery habits alongside community health tips.',
  },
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
    blocks,
  } = useHospital();

  const [slideIndex, setSlideIndex] = useState(0);
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Auth Card Mode: Google (Primary) vs. Unique Username + Password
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
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const currentSlide = SHOWCASE_SLIDES[slideIndex];
  const latestBlock = blocks[blocks.length - 1];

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
          passwordCheck.error || 'Password must contain characters, numbers, and a special symbol.'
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
        setLocalError('Enter your username and password to continue.');
        return;
      }
      await signInWithUsername({
        identifier: usernameInput.trim(),
        password: passwordInput,
      });
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-slate-950 text-white font-sans flex flex-col">
      {/* Animated Full-Bleed Sunlit Hospital Photo Showcase */}
      <div className="absolute inset-0 z-0">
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
                alt={slide.caption}
                className={`h-full w-full object-cover transition-transform duration-[7000ms] ease-out ${
                  isActive ? 'scale-105' : 'scale-100'
                }`}
              />
            </div>
          );
        })}
        {/* Warm Vibrant Teal + Sunlit Amber + Coral Editorial Scrim */}
        <div className="absolute inset-0 bg-gradient-to-r from-teal-950/92 via-slate-950/75 to-amber-950/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-teal-950/40" />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-20 w-full max-w-[1360px] mx-auto px-5 sm:px-8 pt-6 pb-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-xl shadow-md">
            <HospiChainLogo size="md" showWordmark showSubtitle />
          </div>
        </div>

        {/* Tamper-Proof Record Ledger Strip */}
        <div className="hidden md:flex items-center gap-3 text-xs text-slate-100 bg-teal-950/75 backdrop-blur-md border border-teal-400/25 rounded-xl px-4 py-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            <span>Blockchain-Protected Records</span>
          </span>
          <span className="text-white/25">|</span>
          <span className="font-mono tabular-nums text-teal-100">
            {latestBlock?.blockNumber ?? 0} Sealed Blocks
          </span>
        </div>
      </header>

      {/* Main Split Editorial Hero + Floating Colorful Sign-In Card */}
      <main className="relative z-20 flex-1 w-full max-w-[1360px] mx-auto px-5 sm:px-8 py-6 lg:py-10 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center w-full">
          {/* Left Column: Clear 5-Word Headline & Warm Value Cards */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-4">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.18em] text-amber-300">
                Welcome to Hospi-Chain
              </p>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
                Online Hospital.{' '}
                <span className="text-teal-300">Records You Trust.</span>
              </h1>
              <p className="text-base sm:text-lg text-slate-100 max-w-2xl leading-relaxed">
                Meet verified doctors worldwide, unwind in our 30+ channel wellness lounge, and keep every prescription and lab result sealed on blockchain so nobody can secretly change your medical history.
              </p>
            </div>

            {/* Colorful Warm Accent Cards (Vibrant Teal, Warm Coral, Sunlit Amber) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1 max-w-2xl">
              <div className="rounded-xl bg-teal-900/50 backdrop-blur-md border border-teal-300/25 p-4 space-y-1.5">
                <div className="h-8 w-8 rounded-lg bg-teal-500/25 text-teal-200 flex items-center justify-center">
                  <Stethoscope className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-semibold text-white">Verified Doctors</h2>
                <p className="text-xs text-teal-50/90 leading-relaxed">
                  Direct calls with admin-approved doctors, dentists, and surgeons, plus 5 specialized care desks.
                </p>
              </div>
              <div className="rounded-xl bg-rose-950/45 backdrop-blur-md border border-rose-300/25 p-4 space-y-1.5">
                <div className="h-8 w-8 rounded-lg bg-rose-500/25 text-rose-200 flex items-center justify-center">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-semibold text-white">Tamper-Proof Records</h2>
                <p className="text-xs text-rose-50/90 leading-relaxed">
                  Every visit note, clearance pass, and prescription carries a verified SHA-256 receipt you own.
                </p>
              </div>
              <div className="rounded-xl bg-amber-950/45 backdrop-blur-md border border-amber-300/25 p-4 space-y-1.5">
                <div className="h-8 w-8 rounded-lg bg-amber-500/25 text-amber-200 flex items-center justify-center">
                  <Globe className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-semibold text-white">Global Care Hub</h2>
                <p className="text-xs text-amber-50/90 leading-relaxed">
                  Explore 8 hospital departments, 30+ health and relaxation videos, and worldwide clinics.
                </p>
              </div>
            </div>

            {/* Active Photo Story Indicator & Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 max-w-2xl border-t border-white/15">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-amber-300">{currentSlide.location}</p>
                <p className="text-sm font-semibold text-white truncate">{currentSlide.caption}</p>
                <p className="text-xs text-slate-200/90 mt-0.5">{currentSlide.detail}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevSlide}
                  aria-label="Previous hospital showcase image"
                  className="h-8 w-8 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-1.5 px-1">
                  {SHOWCASE_SLIDES.map((s, idx) => (
                    <button
                      key={s.caption}
                      type="button"
                      onClick={() => setSlideIndex(idx)}
                      aria-label={`View slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === slideIndex ? 'w-6 bg-amber-400' : 'w-1.5 bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleNextSlide}
                  aria-label="Next hospital showcase image"
                  className="h-8 w-8 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Floating Colorful Sign-In & Account Creation Card */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-md rounded-2xl bg-[#FFFDF9] text-slate-900 shadow-2xl border border-amber-200/60 overflow-hidden">
              {/* Warm Colorful Top Accent Ribbon */}
              <div className="h-1.5 w-full bg-gradient-to-r from-teal-600 via-amber-500 to-rose-500" />

              <div className="p-6 sm:p-7 space-y-5">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
                    <ShieldCheck className="h-4 w-4 text-teal-600" />
                    <span>Member Access</span>
                  </div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    Enter Hospi-Chain
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Sign in with Google or create your own unique username and symbol-protected password.
                  </p>
                </div>

                {/* Auth Method Switcher */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-amber-50/90 border border-amber-200/70">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('google');
                      setLocalError(null);
                      clearAuthError();
                    }}
                    className={`h-9 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      authTab === 'google'
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    Google Sign-In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('password');
                      setLocalError(null);
                      clearAuthError();
                    }}
                    className={`h-9 rounded-lg text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      authTab === 'password'
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Username &amp; Password</span>
                  </button>
                </div>

                {authTab === 'google' ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => signInWithGoogle()}
                      disabled={isSigningIn}
                      className="w-full h-12 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 active:bg-teal-900 text-white font-semibold text-sm flex items-center justify-center gap-3 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isSigningIn ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <span className="h-6 w-6 rounded-full bg-white flex items-center justify-center shrink-0">
                          <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
                            <path
                              fill="#EA4335"
                              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                            />
                            <path
                              fill="#4285F4"
                              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                            />
                            <path
                              fill="#34A853"
                              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                            />
                          </svg>
                        </span>
                      )}
                      <span>{isSigningIn ? 'Connecting to Google…' : 'Continue with Google'}</span>
                      {!isSigningIn && <ArrowRight className="h-4 w-4 ml-auto" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => signInWithGoogleRedirect()}
                      disabled={isSigningIn}
                      className="w-full h-10 px-4 rounded-xl border border-slate-200 hover:border-teal-300 bg-white hover:bg-teal-50/40 text-slate-700 font-medium text-xs transition-colors cursor-pointer disabled:opacity-60"
                    >
                      Popup blocked? Use Full-Page Google Sign-In
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('password');
                        setPasswordMode('signup');
                      }}
                      className="w-full h-10 px-4 rounded-xl border border-amber-300/80 bg-amber-50/70 hover:bg-amber-100/70 text-amber-950 font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5 text-amber-700" />
                      <span>Or Create Unique Username &amp; Password</span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handlePasswordAuthSubmit} className="space-y-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {passwordMode === 'signup' ? 'Create Unique Account' : 'Sign In With Username'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPasswordMode((m) => (m === 'signup' ? 'signin' : 'signup'));
                          setLocalError(null);
                          clearAuthError();
                        }}
                        className="font-semibold text-teal-700 hover:text-teal-900 underline cursor-pointer"
                      >
                        {passwordMode === 'signup' ? 'Already have one? Sign in' : 'Need a username? Create one'}
                      </button>
                    </div>

                    {passwordMode === 'signup' && (
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={displayNameInput}
                          onChange={(e) => setDisplayNameInput(e.target.value)}
                          placeholder="e.g., Amara Okafor"
                          className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {passwordMode === 'signup' ? 'Unique Username' : 'Username or Email'}
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-mono">
                          @
                        </span>
                        <input
                          type="text"
                          required
                          autoComplete="username"
                          value={usernameInput}
                          onChange={(e) => setUsernameInput(e.target.value)}
                          placeholder={passwordMode === 'signup' ? 'choose_unique_handle' : 'your_username'}
                          className="w-full h-10 pl-7 pr-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 font-mono focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                        />
                      </div>
                      {passwordMode === 'signup' && usernameInput.trim().length > 0 && (
                        <p
                          className={`text-[11px] mt-1 ${
                            usernameCheck.valid ? 'text-teal-700' : 'text-rose-600'
                          }`}
                        >
                          {usernameCheck.valid
                            ? `Handle reserved as @${usernameCheck.normalized}`
                            : usernameCheck.error}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Password {passwordMode === 'signup' && '(Must include a symbol)'}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete={passwordMode === 'signup' ? 'new-password' : 'current-password'}
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder={
                            passwordMode === 'signup' ? 'e.g., CareHub#2026!' : 'Enter your password'
                          }
                          className="w-full h-10 pl-3 pr-10 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>

                      {/* Strict Live Password Symbol Checklist on Signup */}
                      {passwordMode === 'signup' && (
                        <div className="mt-2 rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1.5 ${
                              passwordCheck.hasMinLength ? 'text-teal-700 font-medium' : 'text-slate-500'
                            }`}
                          >
                            {passwordCheck.hasMinLength ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                            ) : (
                              <Circle className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                            )}
                            <span>8+ characters</span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 ${
                              passwordCheck.hasLetter ? 'text-teal-700 font-medium' : 'text-slate-500'
                            }`}
                          >
                            {passwordCheck.hasLetter ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                            ) : (
                              <Circle className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                            )}
                            <span>Letters (A–Z)</span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 ${
                              passwordCheck.hasNumber ? 'text-teal-700 font-medium' : 'text-slate-500'
                            }`}
                          >
                            {passwordCheck.hasNumber ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                            ) : (
                              <Circle className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                            )}
                            <span>Number (0–9)</span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 ${
                              passwordCheck.hasSymbol
                                ? 'text-teal-700 font-semibold'
                                : 'text-rose-700 font-semibold'
                            }`}
                          >
                            {passwordCheck.hasSymbol ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                            ) : (
                              <AlertCircle className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                            )}
                            <span>Symbol (!@#$%)</span>
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isSigningIn}
                      className="w-full h-11 px-4 rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 hover:from-teal-800 hover:to-teal-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
                    >
                      {isSigningIn ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4" />
                      )}
                      <span>
                        {isSigningIn
                          ? 'Authenticating…'
                          : passwordMode === 'signup'
                          ? 'Create Unique Account'
                          : 'Sign In to Hospital'}
                      </span>
                    </button>
                  </form>
                )}

                {/* Compact Inline Validation or Auth Notice Box */}
                {(localError || authError) && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50/90 p-3 text-xs text-rose-900 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {localError ? 'Check Account Details' : authError?.title}
                          </p>
                          <p className="text-rose-800 mt-0.5 leading-snug">
                            {localError || authError?.message}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setLocalError(null);
                          clearAuthError();
                        }}
                        aria-label="Dismiss error"
                        className="p-0.5 rounded hover:bg-rose-100 text-rose-700 cursor-pointer shrink-0"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {authError && (authError.domainToAdd || authError.actionUrl) && (
                      <div className="flex flex-wrap items-center gap-2 pl-6">
                        {authError.domainToAdd && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(authError.domainToAdd!);
                              setCopiedDomain(true);
                              setTimeout(() => setCopiedDomain(false), 2000);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-rose-200 font-mono text-[11px] text-rose-900 cursor-pointer"
                          >
                            {copiedDomain ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedDomain ? 'Copied' : authError.domainToAdd}</span>
                          </button>
                        )}
                        {authError.actionUrl && (
                          <a
                            href={authError.actionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold underline text-rose-800"
                          >
                            <span>{authError.actionLabel || 'Firebase Console'}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Plain-English Access & Role Protection Summary */}
                <div className="pt-3.5 border-t border-amber-200/60 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">Verified Hospital Roles</span>
                    <span className="text-teal-700 font-semibold">Protected Access</span>
                  </div>
                  <p className="leading-relaxed">
                    <strong className="text-slate-800">Patients</strong> enter immediately for doctors, wellness media, and private records.{' '}
                    <strong className="text-slate-800">Doctors, Dentists &amp; Surgeons</strong> are verified by the hospital administrator first.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Clean Editorial Footer */}
      <footer className="relative z-20 w-full max-w-[1360px] mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200/85">
        <span>Hospi-Chain Global Online Hospital</span>
        <span>Verified Clinicians · Tamper-Proof Health Records</span>
      </footer>
    </div>
  );
};
