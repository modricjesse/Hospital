import React from 'react';
import { useHospital } from '../context/HospitalContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { HospiChainLogo } from './HospiChainLogo';
import {
  Clock,
  ShieldAlert,
  RefreshCw,
  LogOut,
  CheckCircle2,
  MapPin,
  Mail,
  Volume2,
  Accessibility,
} from 'lucide-react';

export const PendingVerificationGate: React.FC = () => {
  const {
    currentUser,
    firebaseUser,
    refreshAccountStatus,
    isRefreshingAccount,
    signOutFirebase,
  } = useHospital();
  const { readPageAloud, openA11yPanel } = useAccessibility();

  const isRejected = currentUser.verificationStatus === 'rejected';

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        {/* Header Band */}
        <div
          className={`px-6 sm:px-8 py-6 text-white space-y-4 ${
            isRejected ? 'bg-red-800 dark:bg-red-950' : 'bg-slate-900 dark:bg-slate-950'
          }`}
        >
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

          <div className="flex items-start gap-3">
            <div
              className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${
                isRejected ? 'bg-red-700' : 'bg-amber-500/20 text-amber-300'
              }`}
              aria-hidden="true"
            >
              {isRejected ? <ShieldAlert className="h-6 w-6 text-white" /> : <Clock className="h-6 w-6 text-amber-300" />}
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                {isRejected ? 'Account Not Approved' : 'Waiting for Admin Verification'}
              </h1>
              <p className="text-base text-slate-100 mt-1">
                {isRejected
                  ? 'Your clinician request was declined by the admin.'
                  : `Your ${currentUser.requestedRole} account is pending admin approval.`}
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5 text-base">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold text-slate-900 dark:text-white">{currentUser.name}</span>
              <span
                className={`text-sm font-bold ${
                  isRejected ? 'text-red-700 dark:text-red-400' : 'text-amber-800 dark:text-amber-300'
                }`}
              >
                {isRejected ? 'Declined' : 'Pending'}
              </span>
            </div>

            <div className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="truncate">{firebaseUser?.email || currentUser.email}</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
                <span>Role: {currentUser.requestedRole}</span>
              </div>
              {(currentUser.city || currentUser.country) && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>{[currentUser.city, currentUser.country].filter(Boolean).join(', ')}</span>
                </div>
              )}
            </div>
          </div>

          {isRejected && currentUser.rejectionReason && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <span className="font-bold block mb-1">Admin Note:</span>
              {currentUser.rejectionReason}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={signOutFirebase}
              className="min-h-[48px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>

            <button
              type="button"
              onClick={refreshAccountStatus}
              disabled={isRefreshingAccount}
              className="min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`h-5 w-5 ${isRefreshingAccount ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRefreshingAccount ? 'Checking…' : 'Check Status'}</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
