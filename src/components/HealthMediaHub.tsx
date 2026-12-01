import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Wind,
  HeartPulse,
  Film,
  ChevronRight,
  ChevronLeft,
  Clock,
  CheckCircle2,
} from 'lucide-react';

import wellnessCare from '../assets/images/wellness_preventive_care_1796158285879.jpg';
import healingGarden from '../assets/images/healing_garden_courtyard_1796158286282.jpg';
import doctorCare from '../assets/images/doctor_patient_care_1796158286230.jpg';
import diagnosticSuite from '../assets/images/global_diagnostic_suite_1796158286037.jpg';

interface WellnessStory {
  id: string;
  title: string;
  duration: string;
  category: string;
  coverImage: string;
  chapters: {
    heading: string;
    body: string;
    takeaway: string;
  }[];
}

const WELLNESS_STORIES: WellnessStory[] = [
  {
    id: 'story-heart',
    title: 'Everyday Heart & Blood Pressure Mastery',
    duration: '3 min interactive reel',
    category: 'Cardiology & Prevention',
    coverImage: wellnessCare,
    chapters: [
      {
        heading: 'Chapter 1: Morning Hydration & Circulation',
        body: 'Starting the morning with 350ml of water before caffeine helps stabilize blood volume and reduces early-morning vascular stiffness.',
        takeaway: 'Keep a glass of water by your bedside before checking messages.',
      },
      {
        heading: 'Chapter 2: The 15-Minute Brisk Walk Effect',
        body: 'A brisk post-meal walk improves peripheral glucose uptake and gently lowers systolic blood pressure for up to 12 hours.',
        takeaway: 'Aim for 10 to 15 minutes after your heaviest meal of the day.',
      },
      {
        heading: 'Chapter 3: Accurate Home Readings',
        body: 'Rest seated with feet flat and back supported for 5 full minutes before taking a blood pressure reading; record both morning and evening averages.',
        takeaway: 'Bring your 7-day average to your Hospi-Chain physician visit.',
      },
    ],
  },
  {
    id: 'story-sleep',
    title: 'Restorative Sleep & Immune Recovery',
    duration: '2.5 min interactive reel',
    category: 'Rest & Recovery',
    coverImage: healingGarden,
    chapters: [
      {
        heading: 'Chapter 1: Daylight Anchoring',
        body: 'Ten minutes of natural outdoor sunlight within an hour of waking sets your circadian clock so melatonin rises naturally at night.',
        takeaway: 'Step onto a balcony or near an open window every morning.',
      },
      {
        heading: 'Chapter 2: The Evening Wind-Down',
        body: 'Dimming overhead screens 45 minutes before bed lowers cortisol and deepens slow-wave sleep where immune cells repair tissue.',
        takeaway: 'Pair warm light with 3 cycles of 4-7-8 breathing.',
      },
    ],
  },
  {
    id: 'story-consult',
    title: 'Getting the Most From Your Online Consultation',
    duration: '2 min interactive reel',
    category: 'Patient Readiness',
    coverImage: doctorCare,
    chapters: [
      {
        heading: 'Chapter 1: Timeline Clarity',
        body: 'Noting the exact day symptoms began, peak temperature readings, and what makes symptoms better or worse helps your doctor reach a precise diagnosis quickly.',
        takeaway: 'Jot down 3 key milestones before opening Voice Consult or Clinical Desk.',
      },
      {
        heading: 'Chapter 2: Medication & Allergy Snapshot',
        body: 'Have current prescription dosages, over-the-counter remedies, and known drug allergies handy so pharmacy safety checks pass smoothly.',
        takeaway: 'Your verified prescriptions are sealed automatically to your blockchain vault.',
      },
    ],
  },
  {
    id: 'story-labs',
    title: 'Understanding Lab Reports & Vital Signs',
    duration: '3 min interactive reel',
    category: 'Diagnostics Literacy',
    coverImage: diagnosticSuite,
    chapters: [
      {
        heading: 'Chapter 1: Fever, Pulse & Oxygen Saturation',
        body: 'Normal resting oxygen saturation (SpO2) is 95–100%. Sustained readings below 94% or breathing faster than 24 breaths/min warrant prompt physician review.',
        takeaway: 'Track trends over time rather than a single isolated number.',
      },
      {
        heading: 'Chapter 2: Cryptographically Verified Results',
        body: 'Every lab report on Hospi-Chain carries a SHA-256 checksum so any receiving hospital globally can confirm your test result has never been altered.',
        takeaway: 'Inspect any record receipt inside the Chain Explorer at any time.',
      },
    ],
  },
];

// 4-7-8 Guided Breathing Phase Calculator (19s full cycle)
function getBreathPhase(cycleSec: number): {
  label: string;
  instruction: string;
  progress: number;
  scale: number;
} {
  if (cycleSec < 4) {
    const t = cycleSec / 4;
    return {
      label: 'Inhale Gently',
      instruction: 'Breathe in smoothly through your nose',
      progress: t,
      scale: 0.45 + 0.5 * t,
    };
  }
  if (cycleSec < 11) {
    const t = (cycleSec - 4) / 7;
    return {
      label: 'Hold Softly',
      instruction: 'Keep shoulders relaxed and still',
      progress: t,
      scale: 0.95,
    };
  }
  const t = (cycleSec - 11) / 8;
  return {
    label: 'Exhale Slowly',
    instruction: 'Release air evenly through pursed lips',
    progress: t,
    scale: 0.95 - 0.5 * t,
  };
}

export const HealthMediaHub: React.FC = () => {
  // Interactive 4-7-8 Guided Breathing Canvas Studio
  const [isBreathingActive, setIsBreathingActive] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Interactive Chaptered Wellness Story Player
  const [activeStoryIdx, setActiveStoryIdx] = useState(0);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [isStoryPlaying, setIsStoryPlaying] = useState(false);

  const activeStory = WELLNESS_STORIES[activeStoryIdx];
  const activeChapter = activeStory.chapters[chapterIdx] || activeStory.chapters[0];

  // Smooth 60fps Canvas Animation for Guided Breathing
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let localElapsed = elapsedSec;

    const renderFrame = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      if (isBreathingActive) {
        localElapsed += dt;
        setElapsedSec(localElapsed);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          const cycle = localElapsed % 19;
          const phase = getBreathPhase(cycle);

          // Warm clinical teal-emerald organic backdrop
          const bgGrad = ctx.createRadialGradient(w / 2, h / 2, 16, w / 2, h / 2, w * 0.55);
          bgGrad.addColorStop(0, '#0f766e');
          bgGrad.addColorStop(0.55, '#115e59');
          bgGrad.addColorStop(1, '#042f2e');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, w, h);

          // Concentric breath ripples
          const baseRadius = Math.min(w, h) * 0.34 * phase.scale;
          for (let ring = 3; ring >= 1; ring--) {
            ctx.beginPath();
            const r = baseRadius + ring * 22 + Math.sin(localElapsed * 1.4 + ring) * 4;
            ctx.arc(w / 2, h / 2, Math.max(10, r), 0, Math.PI * 2);
            ctx.fillStyle = `rgba(94, 234, 212, ${0.07 * (4 - ring)})`;
            ctx.fill();
          }

          // Primary luminous breathing orb
          const orbGrad = ctx.createRadialGradient(
            w / 2 - baseRadius * 0.2,
            h / 2 - baseRadius * 0.2,
            6,
            w / 2,
            h / 2,
            Math.max(20, baseRadius)
          );
          orbGrad.addColorStop(0, '#fef3c7');
          orbGrad.addColorStop(0.45, '#5eead4');
          orbGrad.addColorStop(1, '#0d9488');

          ctx.beginPath();
          ctx.arc(w / 2, h / 2, Math.max(20, baseRadius), 0, Math.PI * 2);
          ctx.fillStyle = orbGrad;
          ctx.fill();

          // Subtle ring outline
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.36, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBreathingActive]);

  // Auto-advance chapters when story playback is active
  useEffect(() => {
    if (!isStoryPlaying) return;
    const timer = window.setInterval(() => {
      setChapterIdx((prev) => {
        if (prev + 1 < activeStory.chapters.length) return prev + 1;
        setIsStoryPlaying(false);
        return prev;
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isStoryPlaying, activeStory.chapters.length]);

  const cycleSec = elapsedSec % 19;
  const breathPhase = getBreathPhase(cycleSec);
  const completedCycles = Math.floor(elapsedSec / 19);

  return (
    <div className="space-y-6">
      {/* Section Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-700 dark:text-teal-400">
            Interactive Wellness &amp; Patient Media Studio
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
            Health Media &amp; Guided Relaxation Hub
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Calm your pulse with our live 4-7-8 breathing studio or watch interactive medical reels while waiting for your doctor.
          </p>
        </div>
      </div>

      {/* Top Interactive Split: Breathing Studio + Story Reel Player */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left 5 cols: Live 4-7-8 Breathing Canvas Player */}
        <div className="xl:col-span-5 rounded-2xl bg-slate-900 text-white border border-slate-800 overflow-hidden shadow-sm flex flex-col">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wind className="h-4 w-4 text-teal-300" />
              <h3 className="text-sm font-semibold">4-7-8 Heart-Rate Calm Studio</h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-teal-200">
              {completedCycles} {completedCycles === 1 ? 'cycle' : 'cycles'}
            </span>
          </div>

          <div className="relative flex-1 min-h-[270px] flex items-center justify-center bg-teal-950">
            <canvas
              ref={canvasRef}
              width={480}
              height={300}
              className="w-full h-[270px] object-cover"
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <span className="text-xl font-bold tracking-tight text-slate-950 drop-shadow-xs">
                {breathPhase.label}
              </span>
              <span className="text-xs font-medium text-slate-900/90 mt-1 max-w-[200px]">
                {breathPhase.instruction}
              </span>
            </div>
          </div>

          <div className="p-4 bg-slate-950/80 border-t border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsBreathingActive((prev) => !prev)}
                className="h-9 px-4 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isBreathingActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isBreathingActive ? 'Pause' : 'Resume'}</span>
              </button>
              <button
                type="button"
                onClick={() => setElapsedSec(0)}
                className="h-9 px-3 rounded-lg border border-white/15 hover:bg-white/10 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-300 font-mono tabular-nums">
              <HeartPulse className="h-3.5 w-3.5 text-amber-400" />
              <span>4s · 7s · 8s</span>
            </div>
          </div>
        </div>

        {/* Right 7 cols: Playable Interactive Chaptered Health Reel */}
        <div className="xl:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs flex flex-col">
          <div className="relative h-56 sm:h-64 bg-slate-900 overflow-hidden">
            <img
              src={activeStory.coverImage}
              alt={activeStory.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

            {/* Chapter Progress Bars */}
            <div className="absolute top-3 left-4 right-4 flex items-center gap-1.5">
              {activeStory.chapters.map((ch, idx) => (
                <button
                  key={ch.heading}
                  type="button"
                  onClick={() => setChapterIdx(idx)}
                  aria-label={`Jump to chapter ${idx + 1}`}
                  className="h-1.5 flex-1 rounded-full bg-white/30 overflow-hidden cursor-pointer"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      idx <= chapterIdx ? 'w-full bg-amber-400' : 'w-0'
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="absolute bottom-4 left-5 right-5 text-white space-y-1">
              <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                <Film className="h-3.5 w-3.5" />
                <span>{activeStory.category}</span>
                <span className="text-white/40">·</span>
                <span className="inline-flex items-center gap-1 text-slate-200 font-normal">
                  <Clock className="h-3 w-3" />
                  {activeStory.duration}
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold tracking-tight">{activeStory.title}</h3>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                {activeChapter.heading}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeChapter.body}
              </p>
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900 px-3.5 py-2.5 flex items-start gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Key takeaway:</strong> {activeChapter.takeaway}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsStoryPlaying((p) => !p)}
                  className="h-9 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isStoryPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isStoryPlaying ? 'Pause Reel' : 'Auto-Play Reel'}</span>
                </button>
                <button
                  type="button"
                  disabled={chapterIdx === 0}
                  onClick={() => setChapterIdx((c) => Math.max(0, c - 1))}
                  className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                  aria-label="Previous chapter"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={chapterIdx >= activeStory.chapters.length - 1}
                  onClick={() =>
                    setChapterIdx((c) => Math.min(activeStory.chapters.length - 1, c + 1))
                  }
                  className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                  aria-label="Next chapter"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                Chapter {chapterIdx + 1} of {activeStory.chapters.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Story Shelf Selector */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Browse Interactive Wellness Reels
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WELLNESS_STORIES.map((story, idx) => {
            const selected = idx === activeStoryIdx;
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => {
                  setActiveStoryIdx(idx);
                  setChapterIdx(0);
                  setIsStoryPlaying(true);
                }}
                className={`text-left rounded-xl overflow-hidden border transition-all cursor-pointer bg-white dark:bg-slate-900 ${
                  selected
                    ? 'border-teal-600 ring-1 ring-teal-600 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="h-28 overflow-hidden bg-slate-100 dark:bg-slate-800 relative">
                  <img
                    src={story.coverImage}
                    alt={story.title}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute bottom-2 right-2 h-7 w-7 rounded-full bg-slate-950/75 text-white flex items-center justify-center">
                    <Play className="h-3.5 w-3.5 ml-0.5" />
                  </div>
                </div>
                <div className="p-3.5 space-y-1">
                  <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                    {story.category}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                    {story.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {story.duration}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
