import React, { useEffect, useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { HospiChainLogo } from './HospiChainLogo';
import { formatTxHash } from '../utils/crypto';
import {
  ShieldCheck,
  Globe,
  Stethoscope,
  RefreshCw,
  ArrowRight,
  Blocks,
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

import atriumHero from '../assets/images/hospital_atrium_hero_1796158282438.jpg';
import doctorCare from '../assets/images/doctor_patient_care_1796158286230.jpg';
import diagnosticSuite from '../assets/images/global_diagnostic_suite_1796158286037.jpg';
import healingGarden from '../assets/images/healing_garden_courtyard_1796158286282.jpg';

const SHOWCASE_SLIDES = [
  {
    src: atriumHero,
    caption: 'Sunlit International Care Pavilion',
    location: 'Connected Across 6 Continents',
    detail: '24/7 physician consultations, worldwide hospital routing, and immutable patient charts.',
  },
  {
    src: doctorCare,
    caption: 'Human-First Attending Physicians',
    location: 'Direct Voice & Video Consultations',
    detail: 'Real-time clinical conversations, triage guidance, and verified digital prescriptions.',
  },
  {
    src: diagnosticSuite,
    caption: 'Precision Laboratory & Diagnostics',
    location: 'Cryptographically Sealed Lab Results',
    detail: 'Every test order, verified diagnosis, and prescription is anchored with SHA-256 proofs.',
  },
  {
    src: healingGarden,
    caption: 'Restorative Patient Experience',
    location: 'Waiting Lounge & Guided Wellness Hub',
    detail: 'Calm recovery guides, breathing studios, and virtual tours while your doctor reviews your chart.',
  },
];

export const LandingPage: React.FC = () => {
  const {
    signInWithGoogle,
    signInWithGoogleRedirect,
    isSigningIn,
    authError,
    clearAuthError,
    blocks,
  } = useHospital();

  const [slideIndex, setSlideIndex] = useState(0);
  const [copiedDomain, setCopiedDomain] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const currentSlide = SHOWCASE_SLIDES[slideIndex];
  const latestBlock = blocks[blocks.length - 1];

  const handlePrevSlide = () => {
    setSlideIndex((prev) => (prev - 1 + SHOWCASE_SLIDES.length) % SHOWCASE_SLIDES.length);
  };

  const handleNextSlide = () => {
    setSlideIndex((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-slate-950 text-white font-sans flex flex-col">
      {/* Animated Full-Bleed Hospital Photo Showcase */}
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
        {/* Warm Editorial Contrast Scrim for Crisp Typography */}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/88 via-slate-950/65 to-teal-950/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/45" />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-20 w-full max-w-[1360px] mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-xl shadow-sm">
            <HospiChainLogo size="md" showWordmark showSubtitle />
          </div>
        </div>

        {/* Live Blockchain Heartbeat Readout */}
        <div className="hidden md:flex items-center gap-4 text-xs text-slate-200 bg-slate-900/65 backdrop-blur-md border border-white/15 rounded-xl px-4 py-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
            <Blocks className="h-3.5 w-3.5" />
            <span>SHA-256 Ledger Active</span>
          </span>
          <span className="text-white/25">|</span>
          <span className="font-mono tabular-nums text-slate-100">
            Height #{latestBlock?.blockNumber ?? 0}
          </span>
          {latestBlock?.blockHash && (
            <>
              <span className="text-white/25">|</span>
              <span className="font-mono text-slate-300">
                {formatTxHash(latestBlock.blockHash)}
              </span>
            </>
          )}
        </div>
      </header>

      {/* Main Split Editorial Hero + Floating Sign-In Card */}
      <main className="relative z-20 flex-1 w-full max-w-[1360px] mx-auto px-5 sm:px-8 py-8 lg:py-12 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center w-full">
          {/* Left Column: Welcome to Hospi-Chain Storytelling */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-amber-300">
                Global Online Hospital &amp; Verified Health Ledger
              </p>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
                Welcome to{' '}
                <span className="text-teal-300">Hospi-Chain</span>
              </h1>
              <p className="text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
                Care without borders, backed by cryptographic trust. Connect with attending physicians worldwide, locate hospitals anywhere on Earth, and keep every diagnosis, lab result, and prescription sealed on an immutable SHA-256 blockchain.
              </p>
            </div>

            {/* Three Grounded Value Pillars */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 max-w-2xl">
              <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-4 space-y-1.5">
                <Globe className="h-5 w-5 text-teal-300" />
                <h2 className="text-sm font-semibold text-white">Worldwide Care</h2>
                <p className="text-xs text-slate-200/90 leading-relaxed">
                  Real-time global hospital locator, live clinical consults, and borderless referrals.
                </p>
              </div>
              <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-4 space-y-1.5">
                <ShieldCheck className="h-5 w-5 text-amber-300" />
                <h2 className="text-sm font-semibold text-white">Blockchain Core</h2>
                <p className="text-xs text-slate-200/90 leading-relaxed">
                  Every intake, lab order, bed transfer, and prescription is hash-chained and tamper-evident.
                </p>
              </div>
              <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-4 space-y-1.5">
                <Stethoscope className="h-5 w-5 text-emerald-300" />
                <h2 className="text-sm font-semibold text-white">Verified Members</h2>
                <p className="text-xs text-slate-200/90 leading-relaxed">
                  Real Google-authenticated patients and licensed clinicians with zero simulated profiles.
                </p>
              </div>
            </div>

            {/* Active Photo Story Indicator & Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 max-w-2xl border-t border-white/15">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-teal-300">{currentSlide.location}</p>
                <p className="text-sm font-medium text-white truncate">{currentSlide.caption}</p>
                <p className="text-xs text-slate-300 mt-0.5">{currentSlide.detail}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevSlide}
                  aria-label="Previous hospital showcase image"
                  className="h-8 w-8 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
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
                  className="h-8 w-8 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Floating Crisp Sign-In Card */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-md rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200/80 p-7 sm:p-8 space-y-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700">
                  <ShieldCheck className="h-4 w-4 text-teal-600" />
                  <span>Verified Hospital Access</span>
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Sign in to enter the hospital
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Authenticate with your real Google account to access consultations, global hospital maps, pharmacy dispensing, and your personal blockchain health vault.
                </p>
              </div>

              {/* Primary Google Sign-In CTA */}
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
                  className="w-full h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium text-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  Having popup trouble? Use Full-Page Google Redirect
                </button>
              </div>

              {/* Compact Inline Auth Notice Box (small, clean, non-intrusive) */}
              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50/90 p-3 text-xs text-red-900 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="font-semibold">{authError.title}</p>
                        <p className="text-red-800 mt-0.5 leading-snug">{authError.message}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearAuthError}
                      aria-label="Dismiss error"
                      className="p-0.5 rounded hover:bg-red-100 text-red-700 cursor-pointer shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pl-6">
                    {authError.domainToAdd && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(authError.domainToAdd!);
                          setCopiedDomain(true);
                          setTimeout(() => setCopiedDomain(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-red-200 font-mono text-[11px] text-red-900 cursor-pointer"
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
                        className="inline-flex items-center gap-1 font-semibold underline text-red-800"
                      >
                        <span>{authError.actionLabel || 'Firebase Console'}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* What happens after sign-in */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-800">First-time visit?</span>
                  <span className="text-teal-700 font-medium">30-second profile setup</span>
                </div>
                <p className="leading-relaxed">
                  Choose whether you are joining as a <strong className="text-slate-800">Patient</strong> or a <strong className="text-slate-800">Doctor / Clinician</strong>, set your city and country, and your cryptographic identity is sealed immediately onto the ledger.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="relative z-20 w-full max-w-[1360px] mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300/80">
        <span>Hospi-Chain Global Online Hospital Network</span>
        <span className="font-mono">SHA-256 Tamper-Evident Clinical Ledger</span>
      </footer>
    </div>
  );
};
