import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { RegionalMapWidget } from './RegionalMapWidget';
import {
  Search,
  MapPin,
  ShieldCheck,
  Video,
  Building2,
  Globe,
  Stethoscope,
} from 'lucide-react';

interface HospitalDirectoryProps {
  onLaunchCall?: (consultId: string) => void;
}

export const HospitalDirectory: React.FC<HospitalDirectoryProps> = ({ onLaunchCall }) => {
  const { verifiedClinicians, startDirectDoctorCall, jurisdictions } = useHospital();
  const [search, setSearch] = useState('');
  const [selectedHubId, setSelectedHubId] = useState('');

  const filteredClinicians = verifiedClinicians.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.displayName.toLowerCase().includes(q) ||
      c.role.toLowerCase().includes(q) ||
      (c.specialty || '').toLowerCase().includes(q) ||
      (c.facilityName || '').toLowerCase().includes(q) ||
      (c.city || '').toLowerCase().includes(q) ||
      (c.country || '').toLowerCase().includes(q)
    );
  });

  // Real partner facilities derived strictly from verified clinicians' actual registered practices
  const registeredFacilities = Array.from(
    new Map(
      verifiedClinicians
        .filter((c) => Boolean(c.facilityName?.trim()))
        .map((c) => {
          const key = `${(c.facilityName || '').trim().toLowerCase()}|${(c.city || '').toLowerCase()}`;
          return [
            key,
            {
              key,
              facilityName: c.facilityName!.trim(),
              city: c.city || '',
              country: c.country || '',
              clinicians: verifiedClinicians.filter(
                (item) =>
                  item.facilityName?.trim().toLowerCase() === c.facilityName!.trim().toLowerCase()
              ),
            },
          ];
        })
    ).values()
  );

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
      {/* Search Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search verified doctors, specialties, cities, or clinics…"
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
          />
        </div>

        <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 inline-flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4" />
          <span>100% Live Verified Directory · Google Maps Real-Time Search</span>
        </span>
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
              Only real clinicians registered and explicitly authorized by a Hospi-Chain Super Admin appear here.
            </p>
          </div>
          <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 inline-flex items-center gap-1">
            <ShieldCheck className="h-4 w-4" />
            <span>{filteredClinicians.length} verified clinicians</span>
          </span>
        </div>

        {filteredClinicians.length === 0 ? (
          <div className="rounded-xl border border-amber-200/70 dark:border-slate-800 bg-amber-50/50 dark:bg-slate-950/50 p-5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {verifiedClinicians.length === 0
              ? 'No clinicians have been verified by a Super Admin yet. Once real Doctors, Dentists, or Surgeons sign up and receive Admin authorization, they appear here automatically for direct video consultations.'
              : 'No verified clinicians match your search filter.'}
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

      {/* Section 2: Registered Member Clinics (derived from verified clinicians) */}
      {registeredFacilities.length > 0 && (
        <div className="rounded-2xl border border-amber-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Building2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>Verified Member Facilities ({registeredFacilities.length})</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {registeredFacilities.map((fac) => (
              <div
                key={fac.key}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FCFBF8] dark:bg-slate-950/60 p-4 space-y-2"
              >
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {fac.facilityName}
                </div>
                {(fac.city || fac.country) && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{[fac.city, fac.country].filter(Boolean).join(', ')}</span>
                  </div>
                )}
                <div className="text-xs text-teal-700 dark:text-teal-400 font-medium">
                  {fac.clinicians.length} verified{' '}
                  {fac.clinicians.length === 1 ? 'clinician' : 'clinicians'} on Hospi-Chain
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 3: Live Worldwide Real Hospitals Search (Google Maps Places API) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Globe className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <span>Live Worldwide Hospital &amp; Clinic Finder</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Search real hospitals, emergency rooms, and pharmacies anywhere in the world with live ratings, addresses, and driving directions.
            </p>
          </div>
        </div>

        <RegionalMapWidget
          jurisdictions={jurisdictions}
          selectedId={selectedHubId}
          onSelect={setSelectedHubId}
        />
      </div>
    </div>
  );
};
