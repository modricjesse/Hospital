import React from 'react';
import { useHospital } from '../context/HospitalContext';
import { HospiChainLogo } from './HospiChainLogo';
import {
  Clock,
  ShieldAlert,
  RefreshCw,
  LogOut,
  CheckCircle2,
  MapPin,
  Mail,
} from 'lucide-react';

export const PendingVerificationGate: React.FC = () => {
  const {
    currentUser,
    firebaseUser,
    refreshAccountStatus,
    isRefreshingAccount,
    signOutFirebase,
  } = useHospital();

  const isRejected = currentUser.verificationStatus === 'rejected';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        {/* Header Band */}
        <div
          className={`px-6 sm:px-8 py-6 text-white ${
            isRejected
              ? 'bg-red-800 dark:bg-red-950'
              : 'bg-slate-900 dark:bg-slate-950 border-b border-slate-800'
          }`}
        >
          <div className="bg-white/95 inline-flex px-2.5 py-1.5 rounded-lg mb-4">
            <HospiChainLogo size="sm" showWordmark />
          </div>
          <div className="flex items-start gap-3">
            <div
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                isRejected ? 'bg-red-700/80' : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {isRejected ? (
                <ShieldAlert className="h-5 w-5 text-white" />
              ) : (
                <Clock className="h-5 w-5 text-amber-300" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                {isRejected
                  ? 'Account Verification Not Approved'
                  : 'This Account Has Not Been Verified Yet'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-1 leading-relaxed">
                {isRejected
                  ? 'A Hospi-Chain administrator declined this clinical access request.'
                  : `Your ${currentUser.requestedRole} account is waiting for administrator authorization before you can enter clinical rooms or view patient data.`}
              </p>
            </div>
          </div>
        </div>

        {/* Account Details Body */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-white">
                {currentUser.name}
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-md ${
                  isRejected
                    ? 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300'
                    : 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300'
                }`}
              >
                {isRejected ? 'Not Approved' : 'Pending Admin Verification'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{firebaseUser?.email || currentUser.email}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                <span>Requested Role: {currentUser.requestedRole}</span>
              </div>
              {(currentUser.city || currentUser.country) && (
                <div className="flex items-center gap-1.5 sm:col-span-2">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>
                    {[currentUser.city, currentUser.country].filter(Boolean).join(', ')}
                    {currentUser.facilityName ? ` · ${currentUser.facilityName}` : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          {isRejected && currentUser.rejectionReason && (
            <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-3.5 text-xs text-red-900 dark:text-red-200 leading-relaxed">
              <span className="font-semibold block mb-1">Administrator Note:</span>
              {currentUser.rejectionReason}
            </div>
          )}

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {isRejected
              ? 'If you believe this was a mistake or want your account updated, contact your Hospi-Chain Super Admin to review your account from the Admin Console.'
              : 'Once a Super Admin authorizes your role from the Admin Console, click the button below to enter your verified clinical workspace immediately.'}
          </p>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={signOutFirebase}
              className="w-full sm:w-auto h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>

            <button
              type="button"
              onClick={refreshAccountStatus}
              disabled={isRefreshingAccount}
              className="w-full sm:w-auto h-10 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshingAccount ? 'animate-spin' : ''}`}
              />
              <span>
                {isRefreshingAccount ? 'Checking Status…' : 'Check Verification Status'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
