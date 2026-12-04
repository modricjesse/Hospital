import React from 'react';
import type { AssistantSpecialty } from '../types/hospital';
import {
  Stethoscope,
  Smile,
  HeartPulse,
  Baby,
  Pill,
  FlaskConical,
  HeartHandshake,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';

import doctorCare from '../assets/images/doctor_patient_care_1796158286230.jpg';
import dentalSuite from '../assets/images/dental_care_suite_1796335379435.jpg';
import cardiologyLab from '../assets/images/cardiology_wellness_lab_1796335364930.jpg';
import maternitySuite from '../assets/images/maternity_family_suite_1796335366877.jpg';
import pharmacyLounge from '../assets/images/hospital_pharmacy_lounge_1796335364972.jpg';
import diagnosticSuite from '../assets/images/global_diagnostic_suite_1796158286037.jpg';
import healingGarden from '../assets/images/healing_garden_courtyard_1796158286282.jpg';
import rooftopTerrace from '../assets/images/rooftop_rehab_terrace_1796335367490.jpg';

interface DepartmentCard {
  id: string;
  name: string;
  tagline: string;
  image: string;
  accent: string;
  specialty: AssistantSpecialty;
  icon: React.ComponentType<{ className?: string }>;
  treats: string[];
  prepTip: string;
}

const DEPARTMENTS: DepartmentCard[] = [
  {
    id: 'dept-general',
    name: 'General & Family Medicine',
    tagline: 'Primary visits, fevers, preventive checkups, and chronic care coordination',
    image: doctorCare,
    accent: 'bg-teal-700',
    specialty: 'general',
    icon: Stethoscope,
    treats: ['Everyday fevers & coughs', 'Annual wellness reviews', 'Blood pressure & diabetes care'],
    prepTip: 'Note your temperature and current medications before connecting.',
  },
  {
    id: 'dept-dental',
    name: 'Dental & Oral Health',
    tagline: 'Toothaches, gum wellness, wisdom teeth, and restorative dental guidance',
    image: dentalSuite,
    accent: 'bg-cyan-700',
    specialty: 'dental',
    icon: Smile,
    treats: ['Tooth sensitivity & cavities', 'Swollen or bleeding gums', 'Jaw pain & urgent dental care'],
    prepTip: 'Note whether cold, heat, or biting triggers the discomfort.',
  },
  {
    id: 'dept-cardiology',
    name: 'Cardiology & Heart Wellness',
    tagline: 'Blood pressure optimization, heart rhythm screening, and vascular prevention',
    image: cardiologyLab,
    accent: 'bg-rose-600',
    specialty: 'general',
    icon: HeartPulse,
    treats: ['Hypertension tracking', 'Cholesterol & lipid planning', 'Palpitation screening'],
    prepTip: 'Keep your latest seated blood pressure readings handy.',
  },
  {
    id: 'dept-family',
    name: 'Maternity, Family & Pediatrics',
    tagline: 'Gentle care for expectant parents, infants, children, and growing families',
    image: maternitySuite,
    accent: 'bg-amber-600',
    specialty: 'general',
    icon: Baby,
    treats: ['Pediatric fevers & rashes', 'Postpartum & newborn care', 'Vaccination schedules'],
    prepTip: 'Sit in bright daylight so clinicians can evaluate skin tone clearly.',
  },
  {
    id: 'dept-pharmacy',
    name: 'Global E-Pharmacy & Med Safety',
    tagline: 'Blockchain-verified prescriptions, interaction screening, and safe dosing',
    image: pharmacyLounge,
    accent: 'bg-amber-700',
    specialty: 'pharmacy',
    icon: Pill,
    treats: ['Drug-drug interaction checks', 'Antibiotic & antiviral timing', 'OTC relief comparisons'],
    prepTip: 'Have the exact bottle strength (mg) and supplements list ready.',
  },
  {
    id: 'dept-labs',
    name: 'Diagnostic Labs & Pathology',
    tagline: 'Rapid PCR panels, blood chemistry interpretation, and tamper-proof lab receipts',
    image: diagnosticSuite,
    accent: 'bg-teal-800',
    specialty: 'general',
    icon: FlaskConical,
    treats: ['CBC & metabolic panels', 'Infectious respiratory PCR', 'Thyroid & vitamin checks'],
    prepTip: 'Hydrate with plain water before morning fasting blood draws.',
  },
  {
    id: 'dept-mental',
    name: 'Mental Calm & Sleep Studio',
    tagline: 'Evidence-based stress relief, restorative sleep habits, and emotional support',
    image: healingGarden,
    accent: 'bg-rose-500',
    specialty: 'mental',
    icon: HeartHandshake,
    treats: ['Pre-visit anxiety & stress', 'Insomnia & circadian reset', 'Burnout recovery pacing'],
    prepTip: 'Try 3 cycles of 4-7-8 breathing in our Media Hub anytime.',
  },
  {
    id: 'dept-triage',
    name: 'Urgent Triage & Recovery',
    tagline: 'Rapid red-flag screening, isolation safety, and post-illness rehabilitation',
    image: rooftopTerrace,
    accent: 'bg-orange-600',
    specialty: 'triage',
    icon: ShieldAlert,
    treats: ['Acute high fever assessment', 'Breathing & chest red flags', 'Safe return-to-activity plans'],
    prepTip: 'For severe chest pain or trouble breathing, call local emergency services immediately.',
  },
];

interface DepartmentsGuideProps {
  onConsultSpecialty: (specialty: AssistantSpecialty) => void;
}

export const DepartmentsGuide: React.FC<DepartmentsGuideProps> = ({ onConsultSpecialty }) => {
  return (
    <section aria-labelledby="departments-guide-heading" className="space-y-5">
      <h2 id="departments-guide-heading" className="text-2xl font-bold text-slate-900 dark:text-white">
        Hospital Departments
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {DEPARTMENTS.map((dept) => {
          const Icon = dept.icon;
          return (
            <article
              key={dept.id}
              className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row hover:border-teal-500 transition-colors"
            >
              <div className="relative sm:w-44 h-44 sm:h-auto shrink-0 bg-slate-900 overflow-hidden">
                <img
                  src={dept.image}
                  alt={dept.name}
                  className="h-full w-full object-cover"
                />
                <span
                  className={`absolute top-3 left-3 h-10 w-10 rounded-xl ${dept.accent} text-white flex items-center justify-center shadow-md`}
                  aria-hidden="true"
                >
                  <Icon className="h-5 w-5" />
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white leading-snug">
                    {dept.name}
                  </h3>
                  <p className="text-base text-slate-700 dark:text-slate-300 leading-snug">
                    {dept.tagline}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onConsultSpecialty(dept.specialty)}
                  className="min-h-[48px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer self-start"
                >
                  <span>Consult</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
