import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useAccessibility } from '../context/AccessibilityContext';
import type { WorkspaceTab } from '../types/hospital';
import { HospitalGallery } from './HospitalGallery';
import { HealthMediaHub } from './HealthMediaHub';
import {
  CheckSquare,
  Square,
  MessageSquareText,
  FileText,
  Camera,
  Film,
  BookOpen,
  ShieldCheck,
  ArrowRight,
  HeartHandshake,
  ChevronDown,
  ChevronUp,
  Stethoscope,
  MapPin,
  Compass,
} from 'lucide-react';

import pediatricLounge from '../assets/images/pediatric_family_lounge_1796158288467.jpg';
import wellnessCare from '../assets/images/wellness_preventive_care_1796158285879.jpg';
import healingGarden from '../assets/images/healing_garden_courtyard_1796158286282.jpg';

interface PatientWaitingLoungeProps {
  onNavigateTab: (tab: WorkspaceTab) => void;
}

const PRE_VISIT_ITEMS = [
  { id: 'prep-temp', label: 'Temperature or blood pressure noted' },
  { id: 'prep-meds', label: 'Current medicines ready' },
  { id: 'prep-allergy', label: 'Allergies listed' },
  { id: 'prep-questions', label: 'Main questions ready' },
];

const CARE_GUIDES = [
  {
    id: 'guide-hydration',
    title: 'Fever & Hydration',
    image: wellnessCare,
    tips: [
      'Sip water or electrolytes every 15 minutes.',
      'Wear light cotton clothes; avoid ice baths.',
      'Get urgent help for fever above 39.5°C or chest pain.',
    ],
  },
  {
    id: 'guide-family',
    title: 'Family Video Visits',
    image: pediatricLounge,
    tips: [
      'Sit facing bright natural light.',
      'Keep water and medicine bottles nearby.',
      'Write down dosage instructions.',
    ],
  },
  {
    id: 'guide-calm',
    title: 'Stay Calm Before Visits',
    image: healingGarden,
    tips: [
      'Take 3 slow deep breaths in the Videos tab.',
      'Ask your doctor to explain anything in simple words.',
      'All visit notes stay safely saved in My Records.',
    ],
  },
];

export const PatientWaitingLounge: React.FC<PatientWaitingLoungeProps> = ({ onNavigateTab }) => {
  const { currentUser, intakes, verifiedClinicians } = useHospital();
  const { announce } = useAccessibility();
  const [subView, setSubView] = useState<'overview' | 'wellness' | 'gallery'>('overview');
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [expandedGuide, setExpandedGuide] = useState<string>('');

  const toggleCheck = (id: string, label: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      const willCheck = !next.has(id);
      if (willCheck) next.add(id);
      else next.delete(id);
      announce(`${label}, ${willCheck ? 'checked' : 'unchecked'}`);
      return next;
    });
  };

  const myLatestIntake = intakes.find(
    (i) => i.patientId === currentUser.id || i.patientAddress === currentUser.walletAddress
  );
  const completedPrep = checkedIds.size;

  return (
    <div className="space-y-6">
      {/* Simple Big Sub-Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div
          role="tablist"
          aria-label="Waiting room sections"
          className="inline-flex flex-wrap items-center gap-1.5 bg-amber-50/80 dark:bg-slate-900 p-1.5 rounded-xl border border-amber-200/80 dark:border-slate-800"
        >
          {(
            [
              { id: 'overview', label: 'Waiting Room', icon: HeartHandshake },
              { id: 'wellness', label: 'Videos', icon: Film },
              { id: 'gallery', label: 'Hospital Tour', icon: Camera },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubView(tab.id)}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg text-sm sm:text-base font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-slate-800 dark:text-slate-300 hover:text-teal-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('consult')}
          className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-bold cursor-pointer shadow-sm"
        >
          <MessageSquareText className="h-5 w-5" aria-hidden="true" />
          <span>See a Doctor</span>
        </button>
      </div>

      {subView === 'wellness' && <HealthMediaHub />}
      {subView === 'gallery' && <HospitalGallery />}

      {subView === 'overview' && (
        <>
          {/* Clean High-Impact Welcome Banner */}
          <section
            aria-labelledby="lounge-welcome-heading"
            className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 text-white shadow-sm"
          >
            <img
              src={pediatricLounge}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-teal-950/80 to-slate-950/55" />

            <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 max-w-xl">
                <h1 id="lounge-welcome-heading" className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                  Welcome, {currentUser.name}
                </h1>
                <p className="text-base sm:text-lg text-slate-100">
                  {myLatestIntake
                    ? `Latest check-in: ${myLatestIntake.status.replace('_', ' ')}`
                    : 'Start a doctor call or explore wellness videos.'}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('consult')}
                    className="min-h-[50px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-base font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                  >
                    <MessageSquareText className="h-5 w-5" aria-hidden="true" />
                    <span>Talk to a Doctor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('patient')}
                    className="min-h-[50px] px-5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-base font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="h-5 w-5" aria-hidden="true" />
                    <span>My Records</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('directory')}
                    className="min-h-[50px] px-5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-base font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Compass className="h-5 w-5" aria-hidden="true" />
                    <span>Directory</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Verified Doctors Available */}
          <section
            aria-labelledby="verified-doctors-heading"
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="verified-doctors-heading"
                className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white inline-flex items-center gap-2"
              >
                <Stethoscope className="h-6 w-6 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>Verified Doctors</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('consult')}
                className="min-h-[44px] px-3 text-base font-bold text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Open Consult</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {verifiedClinicians.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-base text-slate-700 dark:text-slate-300">
                  24/7 Doctor Desk and Voice Consult are open now.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('consult')}
                  className="min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-bold shrink-0 cursor-pointer"
                >
                  Start Consult
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {verifiedClinicians.map((clinician) => (
                  <div
                    key={clinician.clinicianUid}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-lg font-bold text-slate-900 dark:text-white truncate">
                        {clinician.displayName}
                      </div>
                      <div className="text-sm font-semibold text-teal-700 dark:text-teal-400">
                        Verified {clinician.role}
                        {clinician.specialty ? ` · ${clinician.specialty}` : ''}
                      </div>
                      {(clinician.facilityName || clinician.city) && (
                        <div className="text-sm text-slate-600 dark:text-slate-400 inline-flex items-center gap-1">
                          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {[clinician.facilityName, clinician.city].filter(Boolean).join(', ')}
                          </span>
                        </div>
                      )}
                    </div>
                    <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" aria-hidden="true" />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Checklist + Quick Visual Shortcuts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section
              aria-labelledby="checklist-heading"
              className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 id="checklist-heading" className="text-xl font-bold text-slate-900 dark:text-white">
                  Visit Checklist
                </h2>
                <span className="text-base font-mono font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                  {completedPrep}/{PRE_VISIT_ITEMS.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {PRE_VISIT_ITEMS.map((item) => {
                  const checked = checkedIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleCheck(item.id, item.label)}
                      className={`w-full min-h-[54px] text-left px-4 py-3 rounded-xl border transition-colors flex items-center gap-3 cursor-pointer ${
                        checked
                          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <Square className="h-6 w-6 text-slate-400 shrink-0" aria-hidden="true" />
                      )}
                      <span
                        className={`text-base font-semibold ${
                          checked
                            ? 'text-emerald-950 dark:text-emerald-200 line-through'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="lg:col-span-5 flex flex-col gap-4">
              <button
                type="button"
                onClick={() => setSubView('wellness')}
                className="flex-1 min-h-[120px] text-left rounded-2xl bg-gradient-to-br from-amber-50 to-rose-50 dark:from-amber-950/40 dark:to-slate-900 border border-amber-200 dark:border-amber-900/50 p-5 hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="h-10 w-10 rounded-xl bg-amber-500 text-white flex items-center justify-center mb-2">
                    <Film className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    30 Wellness Videos
                  </h3>
                  <p className="text-base text-slate-700 dark:text-slate-300">
                    Health guides &amp; calming reels
                  </p>
                </div>
                <ArrowRight className="h-6 w-6 text-amber-700 dark:text-amber-300 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setSubView('gallery')}
                className="flex-1 min-h-[120px] text-left rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 dark:from-teal-950/40 dark:to-slate-900 border border-teal-200 dark:border-teal-900/50 p-5 hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="h-10 w-10 rounded-xl bg-teal-700 text-white flex items-center justify-center mb-2">
                    <Camera className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    Hospital Photo Tour
                  </h3>
                  <p className="text-base text-slate-700 dark:text-slate-300">
                    13 wards, gardens &amp; labs
                  </p>
                </div>
                <ArrowRight className="h-6 w-6 text-teal-700 dark:text-teal-300 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Compact Care Guides */}
          <section aria-labelledby="care-guides-heading" className="space-y-4">
            <h2
              id="care-guides-heading"
              className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white inline-flex items-center gap-2"
            >
              <BookOpen className="h-6 w-6 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Quick Care Guides</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {CARE_GUIDES.map((guide) => {
                const isOpen = expandedGuide === guide.id;
                return (
                  <article
                    key={guide.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
                  >
                    <div className="h-40 overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <img src={guide.image} alt={guide.title} className="h-full w-full object-cover" />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                        {guide.title}
                      </h3>

                      {isOpen && (
                        <ul className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm sm:text-base text-slate-700 dark:text-slate-300 list-disc pl-5">
                          {guide.tips.map((tip) => (
                            <li key={tip}>{tip}</li>
                          ))}
                        </ul>
                      )}

                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setExpandedGuide(isOpen ? '' : guide.id)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 text-base font-bold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        <span>{isOpen ? 'Hide tips' : 'Read tips'}</span>
                        {isOpen ? (
                          <ChevronUp className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-5 w-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
