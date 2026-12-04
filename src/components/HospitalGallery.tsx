import React, { useState, useEffect } from 'react';
import {
  MapPin,
  X,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Camera,
} from 'lucide-react';

import atriumHero from '../assets/images/hospital_atrium_hero_1796158282438.jpg';
import doctorCare from '../assets/images/doctor_patient_care_1796158286230.jpg';
import diagnosticSuite from '../assets/images/global_diagnostic_suite_1796158286037.jpg';
import healingGarden from '../assets/images/healing_garden_courtyard_1796158286282.jpg';
import pediatricLounge from '../assets/images/pediatric_family_lounge_1796158288467.jpg';
import wellnessCare from '../assets/images/wellness_preventive_care_1796158285879.jpg';
import dentalSuite from '../assets/images/dental_care_suite_1796335379435.jpg';
import pharmacyLounge from '../assets/images/hospital_pharmacy_lounge_1796335364972.jpg';
import cardiologyLab from '../assets/images/cardiology_wellness_lab_1796335364930.jpg';
import maternitySuite from '../assets/images/maternity_family_suite_1796335366877.jpg';
import rooftopTerrace from '../assets/images/rooftop_rehab_terrace_1796335367490.jpg';
import telehealthDoctor from '../assets/images/telehealth_doctor_studio_1796335383002.jpg';
import clinicalAtrium from '../assets/images/clinical_hospital_atrium_1796063778451.jpg';

type GalleryCategory = 'All Spaces' | 'Clinical Suites' | 'Patient & Family' | 'Gardens & Calm';

interface GalleryItem {
  id: string;
  src: string;
  title: string;
  wing: string;
  location: string;
  category: Exclude<GalleryCategory, 'All Spaces'>;
  description: string;
  featured?: boolean;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-atrium',
    src: atriumHero,
    title: 'Main Sunlit Glass Atrium',
    wing: 'International Arrivals & Reception',
    location: 'Global Flagship Campus',
    category: 'Gardens & Calm',
    description: 'Daylight-filled reception pavilion designed to calm first-time visitors with warm timber arches and living trees.',
    featured: true,
  },
  {
    id: 'gal-telehealth',
    src: telehealthDoctor,
    title: 'Direct Telehealth Physician Studio',
    wing: 'Online Consultation Wing',
    location: '24/7 Global Care Desk',
    category: 'Clinical Suites',
    description: 'Acoustically warm consultation studios where admin-verified doctors conduct private video and voice appointments.',
  },
  {
    id: 'gal-dental',
    src: dentalSuite,
    title: 'Oral Health & Dental Pavilion',
    wing: 'Dental & Restorative Care',
    location: 'Nordic Daylight Wing',
    category: 'Clinical Suites',
    description: 'Floor-to-ceiling greenery views paired with gentle ergonomic dental suites that ease appointment nerves.',
  },
  {
    id: 'gal-pharmacy',
    src: pharmacyLounge,
    title: 'Botanical E-Pharmacy & Consultation Counter',
    wing: 'Medication Safety & Dispensing',
    location: 'Sunlit Amber Pavilion',
    category: 'Clinical Suites',
    description: 'Open pharmacist counseling tables where prescriptions are verified against SHA-256 receipts before pickup or delivery.',
  },
  {
    id: 'gal-cardiology',
    src: cardiologyLab,
    title: 'Heart Health & Preventive Cardiology Studio',
    wing: 'Cardiovascular Wellness',
    location: 'East Pavilion',
    category: 'Clinical Suites',
    description: 'Warm coral seating and calm diagnostic suites focused on preventive blood pressure, rhythm, and lipid care.',
  },
  {
    id: 'gal-maternity',
    src: maternitySuite,
    title: 'Maternity & Family Recovery Suite',
    wing: 'Maternal & Newborn Care',
    location: 'South Sunlit Wing',
    category: 'Patient & Family',
    description: 'Residential-style sunlit suites with natural linen, oak furnishings, and space for loved ones to stay close.',
  },
  {
    id: 'gal-rooftop',
    src: rooftopTerrace,
    title: 'Rooftop Healing Terrace & Rehab Walk',
    wing: 'Physical Recovery & Fresh Air',
    location: 'Sky Garden Level',
    category: 'Gardens & Calm',
    description: 'Outdoor walking boardwalks, lavender planters, and shaded timber pergolas overlooking the city skyline.',
    featured: true,
  },
  {
    id: 'gal-pediatric',
    src: pediatricLounge,
    title: 'Family & Pediatric Waiting Lounge',
    wing: 'Family Care Pavilion',
    location: 'West Courtyard',
    category: 'Patient & Family',
    description: 'Bright, welcoming lounge spaces designed for parents and children preparing calmly for checkups.',
  },
  {
    id: 'gal-garden',
    src: healingGarden,
    title: 'Botanical Courtyard Healing Garden',
    wing: 'Restorative Landscape',
    location: 'Central Sanctuary',
    category: 'Gardens & Calm',
    description: 'Quiet garden benches surrounded by water features and lush foliage for mindful breathing between visits.',
  },
  {
    id: 'gal-doctor',
    src: doctorCare,
    title: 'Attending Physician Consultation Room',
    wing: 'Internal Medicine Wing',
    location: 'Clinical Care Floor',
    category: 'Clinical Suites',
    description: 'Unhurried face-to-face consultation rooms built around transparent conversation and shared digital records.',
  },
  {
    id: 'gal-diagnostic',
    src: diagnosticSuite,
    title: 'Global Diagnostic & Lab Imaging Center',
    wing: 'Laboratory & Diagnostics',
    location: 'Precision Wing',
    category: 'Clinical Suites',
    description: 'Rapid PCR, hematology, and imaging labs that anchor verified results straight into patient records.',
  },
  {
    id: 'gal-wellness',
    src: wellnessCare,
    title: 'Preventive Wellness & Nutrition Lounge',
    wing: 'Lifestyle & Preventive Medicine',
    location: 'Garden Level',
    category: 'Patient & Family',
    description: 'Warm nutrition and preventive care workshops helping families build lifelong daily wellness routines.',
  },
  {
    id: 'gal-hall',
    src: clinicalAtrium,
    title: 'Architectural Care Promenade',
    wing: 'Main Hospital Concourse',
    location: 'Central Connector',
    category: 'Gardens & Calm',
    description: 'Clear wayfinding and warm natural materials uniting every specialist wing under one calm roof.',
  },
];

const CATEGORIES: GalleryCategory[] = [
  'All Spaces',
  'Clinical Suites',
  'Patient & Family',
  'Gardens & Calm',
];

export const HospitalGallery: React.FC = () => {
  const [category, setCategory] = useState<GalleryCategory>('All Spaces');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const visibleItems =
    category === 'All Spaces'
      ? GALLERY_ITEMS
      : GALLERY_ITEMS.filter((item) => item.category === category);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % visibleItems.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + visibleItems.length) % visibleItems.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, visibleItems.length]);

  const activeLightbox = lightboxIdx !== null ? visibleItems[lightboxIdx] : null;

  return (
    <div className="space-y-5">
      {/* Header & Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-teal-700 dark:text-teal-400 inline-flex items-center gap-1.5">
            <Camera className="h-3.5 w-3.5" />
            <span>Virtual Hospital Photo Tour</span>
          </span>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            Explore Our {GALLERY_ITEMS.length} Sunlit Care Spaces
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Walk through our dental studios, pharmacy lounge, maternity suites, and rooftop healing gardens.
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 self-start">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setLightboxIdx(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Editorial Bento Photo Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleItems.map((item, idx) => (
          <div
            key={item.id}
            onClick={() => setLightboxIdx(idx)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setLightboxIdx(idx);
            }}
            className={`group relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 cursor-pointer shadow-xs hover:shadow-md transition-all ${
              item.featured && category === 'All Spaces'
                ? 'sm:col-span-2 aspect-[16/9] sm:aspect-[21/10]'
                : 'aspect-[4/3]'
            }`}
          >
            <img
              src={item.src}
              alt={item.title}
              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />

            <div className="absolute top-3 right-3 h-8 w-8 rounded-lg bg-slate-950/60 backdrop-blur-sm text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Maximize2 className="h-4 w-4" />
            </div>

            <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 text-white space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-amber-300">
                <span>{item.wing}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-0.5 text-teal-200">
                  <MapPin className="h-3 w-3" />
                  <span>{item.location}</span>
                </span>
              </div>
              <h4 className="text-base font-bold leading-snug">{item.title}</h4>
              <p className="text-xs text-slate-200/90 line-clamp-2 leading-relaxed">
                {item.description}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Fullscreen Editorial Lightbox Viewer */}
      {activeLightbox && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIdx(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            aria-label="Close photo viewer"
            className="absolute top-5 right-5 h-10 w-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <div
            className="max-w-5xl w-full space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-white/15 aspect-video">
              <img
                src={activeLightbox.src}
                alt={activeLightbox.title}
                className="h-full w-full object-cover"
              />

              <button
                type="button"
                onClick={() =>
                  setLightboxIdx((lightboxIdx - 1 + visibleItems.length) % visibleItems.length)
                }
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-xl bg-slate-950/70 hover:bg-slate-950 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxIdx((lightboxIdx + 1) % visibleItems.length)}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-xl bg-slate-950/70 hover:bg-slate-950 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-white px-1">
              <div>
                <p className="text-xs font-semibold text-amber-300">
                  {activeLightbox.wing} · {activeLightbox.location}
                </p>
                <h4 className="text-lg font-bold">{activeLightbox.title}</h4>
                <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                  {activeLightbox.description}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-400 shrink-0">
                {lightboxIdx + 1} / {visibleItems.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
