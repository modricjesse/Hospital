import React, { useState } from 'react';
import {
  Camera,
  MapPin,
  X,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ShieldCheck,
  Building2,
} from 'lucide-react';

import atriumHero from '../assets/images/hospital_atrium_hero_1796158282438.jpg';
import doctorCare from '../assets/images/doctor_patient_care_1796158286230.jpg';
import diagnosticSuite from '../assets/images/global_diagnostic_suite_1796158286037.jpg';
import healingGarden from '../assets/images/healing_garden_courtyard_1796158286282.jpg';
import pediatricLounge from '../assets/images/pediatric_family_lounge_1796158288467.jpg';
import wellnessCare from '../assets/images/wellness_preventive_care_1796158285879.jpg';

type GalleryCategory = 'All' | 'Architecture' | 'Patient Care' | 'Diagnostics' | 'Wellness Spaces';

interface GalleryItem {
  id: string;
  title: string;
  category: Exclude<GalleryCategory, 'All'>;
  hub: string;
  description: string;
  highlight: string;
  image: string;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-atrium',
    title: 'Central Glass & Timber Care Atrium',
    category: 'Architecture',
    hub: 'Zurich & Global Flagship Pavilion',
    description:
      'Daylight-filled arrival hall designed around natural acoustics, indoor botanical terraces, and stress-reducing wayfinding.',
    highlight: 'LEED Platinum Clinical Architecture',
    image: atriumHero,
  },
  {
    id: 'gal-consult',
    title: 'Attending Physician Consultation Suite',
    category: 'Patient Care',
    hub: 'London & New York Partner Wings',
    description:
      'Private, sunlit consultation rooms equipped for seamless bedside dialogue and cross-border specialist consultations.',
    highlight: 'SHA-256 Chart Verification',
    image: doctorCare,
  },
  {
    id: 'gal-diagnostics',
    title: 'Rapid Molecular Diagnostics & Imaging Wing',
    category: 'Diagnostics',
    hub: 'Singapore & Tokyo Clinical Nodes',
    description:
      'High-throughput molecular virology, precision imaging, and automated specimen tracking with real-time clinician alerts.',
    highlight: 'ISO 15189 Accredited Lab',
    image: diagnosticSuite,
  },
  {
    id: 'gal-garden',
    title: 'Skyline Therapeutic Healing Garden',
    category: 'Wellness Spaces',
    hub: 'Sydney & São Paulo Recovery Terraces',
    description:
      'Open-air restorative garden courtyard helping recovering patients and visiting families decompress between appointments.',
    highlight: 'Biophilic Recovery Design',
    image: healingGarden,
  },
  {
    id: 'gal-family',
    title: 'Pediatric & Family Waiting Pavilion',
    category: 'Patient Care',
    hub: 'Toronto & Nairobi Care Centers',
    description:
      'Warm timber seating, calming botanical murals, and acoustic alcoves crafted to keep families comfortable while waiting.',
    highlight: 'Family-Centered Care Standard',
    image: pediatricLounge,
  },
  {
    id: 'gal-preventive',
    title: 'Preventive Cardiology & Nutrition Studio',
    category: 'Wellness Spaces',
    hub: 'Global Preventive Health Network',
    description:
      'Dedicated lifestyle medicine and preventive care desk guiding daily hydration, nutrition, blood pressure, and sleep habits.',
    highlight: 'Holistic Preventive Medicine',
    image: wellnessCare,
  },
];

const CATEGORIES: GalleryCategory[] = [
  'All',
  'Architecture',
  'Patient Care',
  'Diagnostics',
  'Wellness Spaces',
];

export const HospitalGallery: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<GalleryCategory>('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const visibleItems =
    selectedCategory === 'All'
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((item) => item.category === selectedCategory);

  const openLightbox = (index: number) => setLightboxIdx(index);
  const closeLightbox = () => setLightboxIdx(null);

  const handlePrev = () => {
    if (lightboxIdx === null) return;
    setLightboxIdx((lightboxIdx - 1 + visibleItems.length) % visibleItems.length);
  };

  const handleNext = () => {
    if (lightboxIdx === null) return;
    setLightboxIdx((lightboxIdx + 1) % visibleItems.length);
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-700 text-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-300">
              <Camera className="h-4 w-4" />
              <span>Global Virtual Hospital Tour</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Inside the Hospi-Chain Global Network
            </h2>
            <p className="text-sm text-teal-50/90 leading-relaxed">
              Explore our sunlit clinical atriums, family lounges, diagnostic suites, and healing gardens across partner hospitals worldwide while you wait for your consultation.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-teal-50 shrink-0">
            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-4 py-3">
              <div className="text-lg font-bold font-mono tabular-nums">6 Continents</div>
              <div className="text-teal-100">Connected Care Hubs</div>
            </div>
            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-xl px-4 py-3">
              <div className="text-lg font-bold font-mono tabular-nums">24/7</div>
              <div className="text-teal-100">Attending Physicians</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setLightboxIdx(null);
                }}
                className={`h-9 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Click any space for full-screen virtual tour
        </span>
      </div>

      {/* Editorial Photo Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {visibleItems.map((item, idx) => (
          <article
            key={item.id}
            onClick={() => openLightbox(idx)}
            className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col"
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
              <img
                src={item.image}
                alt={item.title}
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent opacity-70 group-hover:opacity-85 transition-opacity" />
              <div className="absolute top-3 right-3 h-8 w-8 rounded-lg bg-slate-950/55 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Maximize2 className="h-4 w-4" />
              </div>
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white">
                <span className="inline-flex items-center gap-1 font-medium">
                  <MapPin className="h-3.5 w-3.5 text-amber-300" />
                  <span>{item.hub}</span>
                </span>
              </div>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                  {item.category}
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{item.highlight}</span>
                </span>
                <span className="font-medium text-teal-700 dark:text-teal-400">Tour →</span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Accredited Partner Network Strip */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Borderless Hospital Portability
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Your SHA-256 verified chart travels securely with you across any accredited hospital worldwide.
            </p>
          </div>
        </div>
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
          London · New York · Lagos · Nairobi · Singapore · Tokyo · Sydney
        </div>
      </div>

      {/* Interactive Lightbox Modal */}
      {lightboxIdx !== null && visibleItems[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          onClick={closeLightbox}
        >
          <div
            className="relative w-full max-w-4xl rounded-2xl bg-slate-900 border border-white/15 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeLightbox}
              aria-label="Close virtual tour"
              className="absolute top-4 right-4 z-20 h-9 w-9 rounded-lg bg-slate-950/75 hover:bg-slate-950 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative aspect-[16/10] bg-slate-950">
              <img
                src={visibleItems[lightboxIdx].image}
                alt={visibleItems[lightboxIdx].title}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-slate-950/70 hover:bg-slate-950 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-slate-950/70 hover:bg-slate-950 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-amber-300">
                  {visibleItems[lightboxIdx].hub} · {visibleItems[lightboxIdx].category}
                </div>
                <h3 className="text-lg font-bold">{visibleItems[lightboxIdx].title}</h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                  {visibleItems[lightboxIdx].description}
                </p>
              </div>
              <div className="text-xs font-mono text-slate-400 shrink-0">
                {lightboxIdx + 1} / {visibleItems.length}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
