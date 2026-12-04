import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { ClinicianRole, RequestedRole } from '../types/hospital';
import { HospiChainLogo } from './HospiChainLogo';
import {
  User,
  Stethoscope,
  MapPin,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Compass,
  Volume2,
  Accessibility,
} from 'lucide-react';

const CLINICIAN_TITLES: { value: ClinicianRole; label: string }[] = [
  { value: 'Doctor', label: 'Doctor' },
  { value: 'Dentist', label: 'Dentist' },
  { value: 'Surgeon', label: 'Surgeon' },
];

export const OnboardingModal: React.FC = () => {
  const { currentUser, firebaseUser, completeUserOnboarding, isSavingOnboarding, signOutFirebase } =
    useHospital();
  const { readPageAloud, openA11yPanel } = useAccessibility();

  const [name, setName] = useState(currentUser.name || firebaseUser?.displayName || '');
  const [accountTrack, setAccountTrack] = useState<'Patient' | 'Clinician'>('Patient');
  const [clinicianTitle, setClinicianTitle] = useState<ClinicianRole>('Doctor');
  const [city, setCity] = useState(currentUser.city || '');
  const [country, setCountry] = useState(currentUser.country || '');
  const [specialty, setSpecialty] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [formError, setFormError] = useState('');

  const handleDetectLocation = () => {
    if (!navigator.geolocation) return;
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data?.address || {};
            const detectedCity =
              addr.city || addr.town || addr.village || addr.state_district || addr.state || '';
            const detectedCountry = addr.country || '';
            if (detectedCity) setCity(detectedCity);
            if (detectedCountry) setCountry(detectedCountry);
          }
        } catch {
          // Manual entry fallback
        } finally {
          setIsLocating(false);
        }
      },
      () => setIsLocating(false),
      { timeout: 6000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('Enter your full name.');
      return;
    }
    if (!city.trim() || !country.trim()) {
      setFormError('Enter your city and country.');
      return;
    }

    const requestedRole: RequestedRole =
      accountTrack === 'Patient' ? 'Patient' : clinicianTitle;

    await completeUserOnboarding({
      name: name.trim(),
      requestedRole,
      city: city.trim(),
      country: country.trim(),
      specialty: accountTrack === 'Clinician' ? specialty.trim() : undefined,
      facilityName: accountTrack === 'Clinician' ? facilityName.trim() : undefined,
    });
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="bg-teal-800 dark:bg-teal-950 px-6 sm:px-8 py-6 text-white space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="bg-white/95 inline-flex px-2.5 py-1.5 rounded-lg">
              <HospiChainLogo size="sm" showWordmark />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={readPageAloud}
                aria-label="Read page aloud"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer"
              >
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={openA11yPanel}
                aria-label="Open accessibility settings"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-amber-400 text-slate-950 inline-flex items-center justify-center cursor-pointer"
              >
                <Accessibility className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Set Up Your Account
          </h1>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          {/* Role Selection */}
          <fieldset className="space-y-2.5">
            <legend className="text-base font-bold text-slate-900 dark:text-white">
              Account Type
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={accountTrack === 'Patient'}
                onClick={() => setAccountTrack('Patient')}
                className={`min-h-[76px] p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  accountTrack === 'Patient'
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 ring-2 ring-teal-600'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                  <User className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  <span>Patient</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">
                  Instant access
                </p>
              </button>

              <button
                type="button"
                aria-pressed={accountTrack === 'Clinician'}
                onClick={() => setAccountTrack('Clinician')}
                className={`min-h-[76px] p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  accountTrack === 'Clinician'
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 ring-2 ring-teal-600'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
                  <Stethoscope className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  <span>Medical Staff</span>
                </div>
                <p className="text-sm text-amber-800 dark:text-amber-300 mt-1 font-medium">
                  Admin approval needed
                </p>
              </button>
            </div>
          </fieldset>

          {accountTrack === 'Clinician' && (
            <div className="space-y-3 rounded-xl border border-amber-300 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-950 dark:text-amber-200">
                <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0" aria-hidden="true" />
                <span>Admin verifies staff before clinical access.</span>
              </div>

              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Medical staff title">
                {CLINICIAN_TITLES.map((item) => {
                  const selected = clinicianTitle === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setClinicianTitle(item.value)}
                      className={`min-h-[48px] px-3 rounded-xl border text-base font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Full Name */}
          <div className="space-y-1.5">
            <label htmlFor="onboarding-name" className="block text-sm font-bold text-slate-800 dark:text-slate-200">
              Full Name
            </label>
            <input
              id="onboarding-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-white"
            />
          </div>

          {/* City & Country */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-teal-600" aria-hidden="true" />
                <span>Location</span>
              </span>
              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={isLocating}
                className="min-h-[40px] px-2 inline-flex items-center gap-1.5 text-sm font-bold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer disabled:opacity-60"
              >
                <Compass className={`h-4 w-4 ${isLocating ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{isLocating ? 'Locating…' : 'Use GPS'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="onboarding-city" className="sr-only">City</label>
                <input
                  id="onboarding-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="onboarding-country" className="sr-only">Country</label>
                <input
                  id="onboarding-country"
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Country"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {accountTrack === 'Clinician' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="onboarding-specialty" className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
                  Specialty (Optional)
                </label>
                <input
                  id="onboarding-specialty"
                  type="text"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="e.g. Family Medicine"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="onboarding-facility" className="block text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
                  Clinic (Optional)
                </label>
                <input
                  id="onboarding-facility"
                  type="text"
                  value={facilityName}
                  onChange={(e) => setFacilityName(e.target.value)}
                  placeholder="Hospital name"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {formError && (
            <p role="alert" className="text-sm font-bold text-red-700 dark:text-red-400">
              {formError}
            </p>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={signOutFirebase}
              className="min-h-[48px] px-4 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Switch account
            </button>
            <button
              type="submit"
              disabled={isSavingOnboarding}
              className="min-h-[52px] px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
            >
              {isSavingOnboarding ? (
                <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              )}
              <span>
                {isSavingOnboarding
                  ? 'Saving…'
                  : accountTrack === 'Clinician'
                  ? `Request ${clinicianTitle} Access`
                  : 'Enter Hospital'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </main>
  );
};
