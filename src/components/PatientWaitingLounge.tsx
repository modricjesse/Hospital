import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import type { WorkspaceTab } from './Navbar';
import {
  CheckSquare,
  Square,
  MessageSquareText,
  AudioLines,
  Camera,
  Film,
  BookOpen,
  ShieldCheck,
  Clock,
  ArrowRight,
  HeartHandshake,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

import pediatricLounge from '../assets/images/pediatric_family_lounge_1796158288467.jpg';
import wellnessCare from '../assets/images/wellness_preventive_care_1796158285879.jpg';
import healingGarden from '../assets/images/healing_garden_courtyard_1796158286282.jpg';

interface PatientWaitingLoungeProps {
  onNavigateTab: (tab: WorkspaceTab) => void;
}

const PRE_VISIT_ITEMS = [
  {
    id: 'prep-temp',
    label: 'Recent temperature or blood pressure reading noted',
    hint: 'Even a home thermometer reading helps your physician assess urgency.',
  },
  {
    id: 'prep-meds',
    label: 'Current medications & supplements ready to share',
    hint: 'Include over-the-counter pain relievers or herbal teas taken in the last 48 hours.',
  },
  {
    id: 'prep-allergy',
    label: 'Known drug or food allergies reviewed',
    hint: 'Ensures safe e-prescription checks at our Global E-Pharmacy Desk.',
  },
  {
    id: 'prep-questions',
    label: 'Top 2 questions you want to ask the attending doctor',
    hint: 'Writing them down keeps consultations focused and reassuring.',
  },
];

const CARE_GUIDES = [
  {
    id: 'guide-hydration',
    title: 'Fever & Hydration Home Protocol',
    tag: 'Everyday Care',
    image: wellnessCare,
    summary: 'How to pace fluids, electrolytes, and cooling compresses safely while awaiting evaluation.',
    tips: [
      'Sip small amounts of water or oral rehydration solution every 15 minutes rather than large gulps.',
      'Dress in light breathable cotton layers; avoid ice baths which trigger shivering and raise core heat.',
      'Seek immediate urgent care if fever exceeds 39.5°C, or is paired with chest pain, confusion, or stiff neck.',
    ],
  },
  {
    id: 'guide-family',
    title: 'Preparing Children & Older Adults for Telehealth',
    tag: 'Family Guide',
    image: pediatricLounge,
    summary: 'Simple lighting, sound, and comfort tips for calm virtual consultations at home.',
    tips: [
      'Sit facing a sunlit window or warm lamp so your physician can clearly assess skin tone or rash.',
      'Keep a quiet room ready with a glass of water and a recent medication bottle within arm’s reach.',
      'Have a family member nearby to help jot down dosage schedules or follow-up steps.',
    ],
  },
  {
    id: 'guide-calm',
    title: 'Easing Pre-Appointment Anxiety',
    tag: 'Mind & Recovery',
    image: healingGarden,
    summary: 'Gentle grounding practices to settle your heart rate before stepping into a consultation.',
    tips: [
      'Try three slow cycles of 4-7-8 breathing in our Wellness Media Hub to relax your nervous system.',
      'Remember that every consultation note and prescription is private and cryptographically protected.',
      'Feel free to ask your doctor to repeat or clarify any medical term in plain everyday language.',
    ],
  },
];

export const PatientWaitingLounge: React.FC<PatientWaitingLoungeProps> = ({ onNavigateTab }) => {
  const { currentUser, intakes, blocks } = useHospital();
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set(['prep-temp']));
  const [expandedGuide, setExpandedGuide] = useState<string>('guide-hydration');

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const pendingIntakes = intakes.filter((i) => i.status === 'Pending_Triage');
  const myLatestIntake = intakes.find(
    (i) => i.patientId === currentUser.id || i.patientName === currentUser.name
  );
  const completedPrep = checkedIds.size;

  return (
    <div className="space-y-6">
      {/* Warm Hospitality Hero Card */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 text-white shadow-sm">
        <img
          src={pediatricLounge}
          alt="Hospi-Chain sunlit waiting lounge"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-teal-950/75 to-slate-950/45" />

        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-300">
              <HeartHandshake className="h-4 w-4" />
              <span>Patient Waiting Lounge</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome, {currentUser.name}
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed">
              Make yourself comfortable while our attending physicians review active intakes. Talk directly with a doctor in Clinical Desk or Voice Consult, or unwind with our hospital virtual tour and breathing studio.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onNavigateTab('chatbot')}
                className="h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <MessageSquareText className="h-4 w-4" />
                <span>Talk to a Doctor Now</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('voice')}
                className="h-10 px-4 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <AudioLines className="h-4 w-4" />
                <span>Start Voice Consult</span>
              </button>
            </div>
          </div>

          {/* Live Consultation Readiness Summary */}
          <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-4 sm:p-5 min-w-[250px] space-y-3">
            <div className="flex items-center justify-between text-xs text-teal-200">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="h-3.5 w-3.5" />
                <span>Live Queue Status</span>
              </span>
              <span className="font-mono">
                {pendingIntakes.length} active
              </span>
            </div>
            <div className="text-sm font-semibold text-white">
              {myLatestIntake
                ? `Your Intake: ${myLatestIntake.status.replace('_', ' ')}`
                : 'Ready for Immediate Consultation'}
            </div>
            <div className="text-xs text-slate-200/90 flex items-center justify-between pt-2 border-t border-white/15">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                <span>Ledger Height</span>
              </span>
              <span className="font-mono tabular-nums text-amber-300">
                #{blocks[blocks.length - 1]?.blockNumber ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Section: Interactive Pre-Visit Checklist + Quick Entertainment Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Pre-Visit Prep Checklist */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Pre-Consultation Preparation Checklist
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tick off these quick items so your attending physician has everything needed right away.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-400 shrink-0 tabular-nums">
              {completedPrep} / {PRE_VISIT_ITEMS.length} ready
            </span>
          </div>

          <div className="space-y-2.5">
            {PRE_VISIT_ITEMS.map((item) => {
              const checked = checkedIds.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleCheck(item.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                    checked
                      ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        checked
                          ? 'text-emerald-950 dark:text-emerald-200 line-through decoration-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {item.label}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.hint}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right 5 cols: Lounge Exploration Cards */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <button
            type="button"
            onClick={() => onNavigateTab('media')}
            className="flex-1 text-left rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/70 dark:from-amber-950/40 dark:to-slate-900 border border-amber-200/70 dark:border-amber-900/50 p-5 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="h-9 w-9 rounded-xl bg-amber-600 text-white flex items-center justify-center">
                <Film className="h-4 w-4" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Guided Breathing &amp; Health Reels
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Lower your pulse with our interactive 4-7-8 breathing studio and short chaptered medical reels.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <span>Open Wellness Hub</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('gallery')}
            className="flex-1 text-left rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50/70 dark:from-teal-950/40 dark:to-slate-900 border border-teal-200/70 dark:border-teal-900/50 p-5 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="h-9 w-9 rounded-xl bg-teal-700 text-white flex items-center justify-center">
                <Camera className="h-4 w-4" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Global Hospital Photo Gallery &amp; Tour
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Take a full-screen visual walk through our glass atriums, healing gardens, and international care suites.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300">
              <span>Explore Hospital Gallery</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      </div>

      {/* Illustrated Preventive Care Guides */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-teal-700 dark:text-teal-400" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Illustrated Care Guides
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {CARE_GUIDES.map((guide) => {
            const isOpen = expandedGuide === guide.id;
            return (
              <div
                key={guide.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
              >
                <div className="h-40 overflow-hidden bg-slate-100 dark:bg-slate-800 relative">
                  <img
                    src={guide.image}
                    alt={guide.title}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-950/70 text-white text-[11px] font-medium">
                    {guide.tag}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {guide.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {guide.summary}
                    </p>
                  </div>

                  {isOpen && (
                    <ul className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                      {guide.tips.map((tip) => (
                        <li key={tip} className="leading-relaxed">
                          • {tip}
                        </li>
                      ))}
                    </ul>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedGuide(isOpen ? '' : guide.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer pt-1"
                  >
                    <span>{isOpen ? 'Hide practical steps' : 'Read practical steps'}</span>
                    {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
