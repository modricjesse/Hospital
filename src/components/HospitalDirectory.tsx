import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import {
  Search,
  MapPin,
  ShieldCheck,
  Video,
  Building2,
  Clock,
  Globe,
  Stethoscope,
  Phone,
} from 'lucide-react';

import atriumHero from '../assets/images/hospital_atrium_hero_1796158282438.jpg';
import cardiologyLab from '../assets/images/cardiology_wellness_lab_1796335364930.jpg';
import dentalSuite from '../assets/images/dental_care_suite_1796335379435.jpg';
import pharmacyLounge from '../assets/images/hospital_pharmacy_lounge_1796335364972.jpg';
import maternitySuite from '../assets/images/maternity_family_suite_1796335366877.jpg';
import rooftopTerrace from '../assets/images/rooftop_rehab_terrace_1796335367490.jpg';

interface PartnerHospital {
  id: string;
  name: string;
  city: string;
  country: string;
  region: 'Europe' | 'Americas' | 'Africa' | 'Asia-Pacific';
  hours: string;
  emergencyReady: boolean;
  departments: string[];
  image: string;
  phone: string;
}

const PARTNER_HOSPITALS: PartnerHospital[] = [
  {
    id: 'hosp-lon',
    name: 'St. Thomas International Care Pavilion',
    city: 'London',
    country: 'United Kingdom',
    region: 'Europe',
    hours: 'Open 24/7',
    emergencyReady: true,
    departments: ['General Medicine', 'Cardiology', 'Diagnostic Labs', 'E-Pharmacy'],
    image: atriumHero,
    phone: '+44 20 7188 7188',
  },
  {
    id: 'hosp-nyc',
    name: 'Hudson River Metropolitan Medical Center',
    city: 'New York',
    country: 'United States',
    region: 'Americas',
    hours: 'Open 24/7',
    emergencyReady: true,
    departments: ['Urgent Triage', 'Dental Surgery', 'Cardiology', 'Pediatrics'],
    image: cardiologyLab,
    phone: '+1 212 555 0148',
  },
  {
    id: 'hosp-los',
    name: 'Victoria Island Coastal Hospital Hub',
    city: 'Lagos',
    country: 'Nigeria',
    region: 'Africa',
    hours: 'Open 24/7',
    emergencyReady: true,
    departments: ['Internal Medicine', 'Maternity', 'E-Pharmacy', 'Diagnostic Labs'],
    image: maternitySuite,
    phone: '+234 1 555 0192',
  },
  {
    id: 'hosp-sin',
    name: 'Pacific Botanical Medical Pavilion',
    city: 'Singapore',
    country: 'Singapore',
    region: 'Asia-Pacific',
    hours: 'Open 24/7',
    emergencyReady: true,
    departments: ['Dental Care', 'Preventive Cardiology', 'Mental Calm', 'Diagnostics'],
    image: dentalSuite,
    phone: '+65 6555 0183',
  },
  {
    id: 'hosp-nbo',
    name: 'East Africa Highland Care Campus',
    city: 'Nairobi',
    country: 'Kenya',
    region: 'Africa',
    hours: 'Open 24/7',
    emergencyReady: true,
    departments: ['Family Medicine', 'Pediatrics', 'E-Pharmacy', 'Urgent Triage'],
    image: pharmacyLounge,
    phone: '+254 20 555 0164',
  },
  {
    id: 'hosp-tyo',
    name: 'Shibuya Sky Garden Rehabilitation Hospital',
    city: 'Tokyo',
    country: 'Japan',
    region: 'Asia-Pacific',
    hours: 'Open 24/7',
    emergencyReady: true,
    departments: ['Physical Rehab', 'General Care', 'Sleep & Calm', 'Diagnostics'],
    image: rooftopTerrace,
    phone: '+81 3 5555 0175',
  },
];

interface HospitalDirectoryProps {
  onLaunchCall?: (consultId: string) => void;
}

export const HospitalDirectory: React.FC<HospitalDirectoryProps> = ({ onLaunchCall }) => {
  const { verifiedClinicians, startDirectDoctorCall } = useHospital();
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState<'All' | PartnerHospital['region']>('All');

  const filteredHospitals = PARTNER_HOSPITALS.filter((h) => {
    if (regionFilter !== 'All' && h.region !== regionFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        h.name.toLowerCase().includes(q) ||
        h.city.toLowerCase().includes(q) ||
        h.country.toLowerCase().includes(q) ||
        h.departments.some((d) => d.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const filteredClinicians = verifiedClinicians.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.displayName.toLowerCase().includes(q) ||
      c.role.toLowerCase().includes(q) ||
      (c.specialty || '').toLowerCase().includes(q) ||
      (c.city || '').toLowerCase().includes(q) ||
      (c.country || '').toLowerCase().includes(q)
    );
  });

  const handleCallDoctor = (doc: {
    clinicianUid?: string;
    displayName: string;
    role?: string;
    specialty?: string;
  }) => {
    const session = startDirectDoctorCall(doc);
    onLaunchCall?.(session.id);
  };

  return (
    <div className="space-y-6">
      {/* Search & Region Filter Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search verified doctors, cities, or hospital departments…"
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
          />
        </div>

        <div className="inline-flex flex-wrap gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 self-start">
          {(['All', 'Europe', 'Americas', 'Africa', 'Asia-Pacific'] as const).map((region) => (
            <button
              key={region}
              type="button"
              onClick={() => setRegionFilter(region)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                regionFilter === region
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {region}
            </button>
          ))}
        </div>
      </div>

      {/* Section 1: Live Admin-Verified Clinicians Roster */}
      <div className="rounded-2xl border border-teal-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <span>Admin-Verified Doctors, Dentists &amp; Surgeons</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Every practitioner listed here has been reviewed and approved by Hospi-Chain administration.
            </p>
          </div>
          <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 inline-flex items-center gap-1">
            <ShieldCheck className="h-4 w-4" />
            <span>{filteredClinicians.length} verified clinicians</span>
          </span>
        </div>

        {filteredClinicians.length === 0 ? (
          <div className="rounded-xl border border-amber-200/70 dark:border-slate-800 bg-amber-50/50 dark:bg-slate-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Verified Doctors, Dentists, and Surgeons appear here automatically once approved by a Super Admin. You can start an on-duty direct video call anytime.
            </p>
            <button
              type="button"
              onClick={() =>
                handleCallDoctor({
                  displayName: 'On-Duty Attending Physician',
                  role: 'Doctor',
                  specialty: 'General Medicine',
                })
              }
              className="h-9 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Video className="h-3.5 w-3.5" />
              <span>Call On-Duty Physician</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredClinicians.map((doc) => (
              <div
                key={doc.clinicianUid}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FCFBF8] dark:bg-slate-950/60 p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {doc.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {doc.displayName}
                    </div>
                    <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                      Verified {doc.role}
                      {doc.specialty ? ` · ${doc.specialty}` : ''}
                    </div>
                    {(doc.facilityName || doc.city || doc.country) && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mt-1">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {[doc.facilityName, doc.city, doc.country].filter(Boolean).join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCallDoctor(doc)}
                  className="w-full h-9 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Video className="h-3.5 w-3.5" />
                  <span>Direct Video Call</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Global Partner Hospital Network */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Building2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>Global Partner Hospital Campuses ({filteredHospitals.length})</span>
          </h3>
          <span className="text-xs text-slate-500 inline-flex items-center gap-1">
            <Globe className="h-3.5 w-3.5" />
            <span>Worldwide Care Network</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredHospitals.map((hospital) => (
            <div
              key={hospital.id}
              className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col hover:border-teal-400 transition-colors"
            >
              <div className="relative h-40 bg-slate-900 overflow-hidden">
                <img
                  src={hospital.image}
                  alt={hospital.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-teal-700/90 text-white text-[10px] font-bold uppercase tracking-wider">
                  {hospital.region}
                </span>
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <div className="text-xs font-semibold text-amber-300 inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    <span>
                      {hospital.city}, {hospital.country}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold leading-snug">{hospital.name}</h4>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{hospital.hours}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                      <Phone className="h-3 w-3" />
                      <span>{hospital.phone}</span>
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong className="text-slate-800 dark:text-white">Wings:</strong>{' '}
                    {hospital.departments.join(' · ')}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleCallDoctor({
                      displayName: `${hospital.city} Care Desk`,
                      role: 'Doctor',
                      specialty: hospital.departments[0],
                    })
                  }
                  className="w-full h-9 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-700 hover:text-white text-teal-900 dark:text-teal-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Connect to Campus Care Desk
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
