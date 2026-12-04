import React, { useEffect, useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { formatRoleLabel, isClinicianRole } from '../lib/rbac';
import { formatAddress, formatTxHash } from '../utils/crypto';
import type { WorkspaceTab } from '../types/hospital';
import {
  X,
  ShieldCheck,
  Mail,
  AtSign,
  MapPin,
  Building2,
  Stethoscope,
  Copy,
  Check,
  Edit3,
  Save,
  LogOut,
  FileText,
  Crown,
  KeyRound,
  Activity,
  Pill,
  Blocks,
  RefreshCw,
} from 'lucide-react';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab?: (tab: WorkspaceTab) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  onNavigateTab,
}) => {
  const {
    currentUser,
    firebaseUser,
    updateUserProfile,
    signOutFirebase,
    intakes,
    prescriptions,
    blocks,
  } = useHospital();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedField, setCopiedField] = useState<'wallet' | 'hash' | null>(null);

  const [nameInput, setNameInput] = useState(currentUser.name);
  const [cityInput, setCityInput] = useState(currentUser.city || '');
  const [countryInput, setCountryInput] = useState(currentUser.country || '');
  const [specialtyInput, setSpecialtyInput] = useState(currentUser.specialty || '');
  const [facilityInput, setFacilityInput] = useState(currentUser.facilityName || '');

  useEffect(() => {
    if (isOpen) {
      setNameInput(currentUser.name);
      setCityInput(currentUser.city || '');
      setCountryInput(currentUser.country || '');
      setSpecialtyInput(currentUser.specialty || '');
      setFacilityInput(currentUser.facilityName || '');
      setIsEditing(false);
    }
  }, [
    isOpen,
    currentUser.name,
    currentUser.city,
    currentUser.country,
    currentUser.specialty,
    currentUser.facilityName,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isUsernameAccount = Boolean(
    currentUser.username || firebaseUser?.email?.endsWith('@members.hospichain.org')
  );
  const showClinicianFields =
    currentUser.isSuperAdmin ||
    isClinicianRole(currentUser.role) ||
    currentUser.requestedRole !== 'Patient';

  const myIntakeCount = intakes.filter(
    (i) => i.patientId === currentUser.id || i.patientAddress === currentUser.walletAddress
  ).length;
  const myRxCount = prescriptions.filter(
    (p) => p.patientAddress === currentUser.walletAddress
  ).length;

  const copyValue = (text: string, field: 'wallet' | 'hash') => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 1800);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setIsSaving(true);
    const ok = await updateUserProfile({
      name: nameInput.trim(),
      city: cityInput.trim() || 'Global',
      country: countryInput.trim() || 'Worldwide',
      specialty: specialtyInput.trim() || undefined,
      facilityName: facilityInput.trim() || undefined,
    });
    setIsSaving(false);
    if (ok) {
      setIsEditing(false);
    }
  };

  const roleLabel = formatRoleLabel(currentUser.role, currentUser.isSuperAdmin);
  const locationText = [currentUser.city, currentUser.country].filter(Boolean).join(', ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-profile-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Warm Teal + Amber Profile Header Banner */}
        <div className="relative bg-gradient-to-r from-teal-700 via-teal-600 to-amber-500 px-6 pt-5 pb-6 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="absolute top-4 right-4 h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 inline-flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-4 pr-8">
            <div className="h-16 w-16 rounded-full overflow-hidden bg-white/20 ring-3 ring-white/40 shrink-0 flex items-center justify-center shadow-md">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-2xl font-bold text-white">
                  {currentUser.name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="user-profile-modal-title"
                  className="text-lg font-bold text-white truncate"
                >
                  {currentUser.name}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-teal-50">
                {currentUser.username ? (
                  <span className="inline-flex items-center gap-1 font-medium">
                    <AtSign className="h-3.5 w-3.5" />
                    <span>{currentUser.username}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 truncate max-w-[260px]">
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{currentUser.email || firebaseUser?.email}</span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white/20 backdrop-blur-xs text-[11px] font-semibold text-white">
                  {currentUser.isSuperAdmin ? (
                    <Crown className="h-3 w-3 text-amber-200" />
                  ) : (
                    <ShieldCheck className="h-3 w-3 text-emerald-200" />
                  )}
                  <span>{roleLabel}</span>
                </span>
                <span className="text-[11px] text-amber-100 font-medium">
                  {isUsernameAccount ? 'Username Account' : 'Google Account'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Profile Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {isEditing ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Edit Profile Details
                </h3>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={cityInput}
                      onChange={(e) => setCityInput(e.target.value)}
                      placeholder="e.g. London, Lagos, Toronto"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Country
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={countryInput}
                      onChange={(e) => setCountryInput(e.target.value)}
                      placeholder="e.g. United Kingdom"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                {showClinicianFields && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Clinical Specialty
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={specialtyInput}
                        onChange={(e) => setSpecialtyInput(e.target.value)}
                        placeholder="e.g. General Medicine, Dental"
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Hospital / Clinic
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={facilityInput}
                        onChange={(e) => setFacilityInput(e.target.value)}
                        placeholder="Hospital or Practice Name"
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !nameInput.trim()}
                  className="h-9 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>{isSaving ? 'Saving…' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Activity Summary Row */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/60 dark:border-teal-900/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-teal-800 dark:text-teal-300">
                    <Activity className="h-3.5 w-3.5" />
                    <span>Check-Ins</span>
                  </div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {myIntakeCount}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                    <Pill className="h-3.5 w-3.5" />
                    <span>Prescriptions</span>
                  </div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {myRxCount}
                  </div>
                </div>
                <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/50 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-rose-800 dark:text-rose-300">
                    <Blocks className="h-3.5 w-3.5" />
                    <span>Chain Blocks</span>
                  </div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {blocks.length}
                  </div>
                </div>
              </div>

              {/* Account Details List */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Account Status</span>
                  </span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400 capitalize">
                    {currentUser.verificationStatus} · {roleLabel}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    <span>Location</span>
                  </span>
                  <span className="font-medium text-slate-900 dark:text-white text-right">
                    {locationText || 'Global'}
                  </span>
                </div>

                {currentUser.specialty && (
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-2">
                      <Stethoscope className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                      <span>Specialty</span>
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white text-right">
                      {currentUser.specialty}
                    </span>
                  </div>
                )}

                {currentUser.facilityName && (
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-2">
                      <Building2 className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      <span>Facility</span>
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white text-right">
                      {currentUser.facilityName}
                    </span>
                  </div>
                )}

                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-2 shrink-0">
                    <KeyRound className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Ledger Identity</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyValue(currentUser.walletAddress, 'wallet')}
                    title="Copy Hospi-Chain wallet address"
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                  >
                    <span>{formatAddress(currentUser.walletAddress)}</span>
                    {copiedField === 'wallet' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </button>
                </div>

                {currentUser.identityHash && (
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">
                      SHA-256 Proof
                    </span>
                    <button
                      type="button"
                      onClick={() => copyValue(currentUser.identityHash || '', 'hash')}
                      title="Copy SHA-256 identity proof hash"
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                    >
                      <span>{formatTxHash(currentUser.identityHash)}</span>
                      {copiedField === 'hash' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="h-9 px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Profile</span>
                  </button>

                  {onNavigateTab && currentUser.role === 'Patient' && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab('patient');
                        onClose();
                      }}
                      className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <FileText className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                      <span>My Records</span>
                    </button>
                  )}

                  {onNavigateTab && currentUser.isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab('admin');
                        onClose();
                      }}
                      className="h-9 px-3.5 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Crown className="h-3.5 w-3.5" />
                      <span>Admin Control</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    signOutFirebase();
                  }}
                  className="h-9 px-3.5 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
