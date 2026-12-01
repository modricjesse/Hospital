import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { HospiChainLogo } from './HospiChainLogo';
import {
  User,
  Stethoscope,
  MapPin,
  ShieldCheck,
  RefreshCw,
  Building2,
  Compass,
} from 'lucide-react';

export const OnboardingModal: React.FC = () => {
  const { currentUser, firebaseUser, completeUserOnboarding, isSavingOnboarding, signOutFirebase } =
    useHospital();

  const [name, setName] = useState(currentUser.name || firebaseUser?.displayName || '');
  const [role, setRole] = useState<'Patient' | 'Doctor'>('Patient');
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
          // Allow manual input if reverse geocoding is unavailable
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setIsLocating(false);
      },
      { timeout: 6000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!city.trim() || !country.trim()) {
      setFormError('Please enter your city and country so Hospi-Chain can personalize global hospital maps.');
      return;
    }

    await completeUserOnboarding({
      name: name.trim(),
      role,
      city: city.trim(),
      country: country.trim(),
      specialty: role === 'Doctor' ? specialty.trim() : undefined,
      facilityName: role === 'Doctor' ? facilityName.trim() : undefined,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        {/* Top Accent Header */}
        <div className="bg-teal-800 dark:bg-teal-950 px-6 sm:px-8 py-6 text-white flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="bg-white/95 inline-flex px-2.5 py-1.5 rounded-lg mb-2">
              <HospiChainLogo size="sm" showWordmark />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Complete Your Verified Profile
            </h1>
            <p className="text-xs sm:text-sm text-teal-100">
              Signed in as {firebaseUser?.email}. Your profile is anchored to your SHA-256 health wallet.
            </p>
          </div>
          {firebaseUser?.photoURL && (
            <img
              src={firebaseUser.photoURL}
              alt={name || 'Account'}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-full border-2 border-white/40 object-cover shrink-0"
            />
          )}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          {/* Role Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              How are you using Hospi-Chain?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('Patient')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  role === 'Patient'
                    ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 ring-1 ring-teal-600'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2.5 mb-1.5">
                  <User
                    className={`h-4 w-4 ${
                      role === 'Patient' ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    Patient / Visitor
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                  Consult physicians, manage prescriptions, explore wellness guides, and find hospitals worldwide.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setRole('Doctor')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  role === 'Doctor'
                    ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 ring-1 ring-teal-600'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2.5 mb-1.5">
                  <Stethoscope
                    className={`h-4 w-4 ${
                      role === 'Doctor' ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    Doctor / Clinician
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                  Triage incoming patients, manage wards, verify lab orders, dispense e-prescriptions, and issue referrals.
                </p>
              </button>
            </div>
          </div>

          {/* Full Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="onboarding-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Full Name
            </label>
            <input
              id="onboarding-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Dr. Maya Lin or Daniel Carter"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Location Row */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-teal-600" />
                <span>Your Location (Global Care Routing)</span>
              </label>
              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={isLocating}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer disabled:opacity-60"
              >
                <Compass className={`h-3.5 w-3.5 ${isLocating ? 'animate-spin' : ''}`} />
                <span>{isLocating ? 'Locating…' : 'Detect my city'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City (e.g. London, Toronto, Lagos)"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <input
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Country (e.g. United Kingdom, USA)"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Optional Clinician Fields */}
          {role === 'Doctor' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Clinical Specialty
                </label>
                <input
                  type="text"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="e.g. Internal Medicine"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  <span>Hospital / Practice</span>
                </label>
                <input
                  type="text"
                  value={facilityName}
                  onChange={(e) => setFacilityName(e.target.value)}
                  placeholder="e.g. St. Jude International"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          )}

          {formError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>
          )}

          {/* Actions */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={signOutFirebase}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Switch Google account
            </button>
            <button
              type="submit"
              disabled={isSavingOnboarding}
              className="w-full sm:w-auto h-11 px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSavingOnboarding ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>{isSavingOnboarding ? 'Sealing Identity Block…' : 'Enter Hospi-Chain'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
