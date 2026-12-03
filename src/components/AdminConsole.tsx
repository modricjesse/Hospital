import React, { useEffect, useMemo, useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { ClinicianRole, RegisteredUserRecord } from '../types/hospital';
import { CLINICIAN_ROLES, PRIMARY_SUPER_ADMIN_EMAIL, isClinicianRole } from '../lib/rbac';
import {
  ShieldCheck,
  ShieldAlert,
  UserCheck,
  UserX,
  Users,
  Stethoscope,
  Crown,
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

type AdminFilter = 'pending' | 'clinicians' | 'patients' | 'admins' | 'rejected' | 'all';

export const AdminConsole: React.FC = () => {
  const {
    currentUser,
    registeredUsers,
    adminRoster,
    isLoadingAdminData,
    fetchAdminDirectory,
    approveClinicianAccount,
    rejectClinicianAccount,
    updateUserRoleAsAdmin,
    grantSuperAdmin,
    revokeSuperAdmin,
  } = useHospital();

  const [filter, setFilter] = useState<AdminFilter>('pending');
  const [searchTerm, setSearchTerm] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [roleSelections, setRoleSelections] = useState<Record<string, ClinicianRole>>({});
  const [rejectingUid, setRejectingUid] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (currentUser.isSuperAdmin) {
      fetchAdminDirectory();
    }
  }, [currentUser.isSuperAdmin, fetchAdminDirectory]);

  const adminUidSet = useMemo(() => new Set(adminRoster.map((a) => a.uid)), [adminRoster]);

  const isUserAdmin = (u: RegisteredUserRecord) =>
    u.role === 'Admin' ||
    u.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL ||
    adminUidSet.has(u.uid);

  const counts = useMemo(() => {
    let pending = 0;
    let clinicians = 0;
    let patients = 0;
    let admins = 0;
    let rejected = 0;

    registeredUsers.forEach((u) => {
      if (isUserAdmin(u)) {
        admins += 1;
      } else if (u.verificationStatus === 'pending') {
        pending += 1;
      } else if (u.verificationStatus === 'rejected') {
        rejected += 1;
      } else if (isClinicianRole(u.role) && u.verificationStatus === 'approved') {
        clinicians += 1;
      } else {
        patients += 1;
      }
    });

    return { pending, clinicians, patients, admins, rejected, all: registeredUsers.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registeredUsers, adminUidSet]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return registeredUsers.filter((u) => {
      const adminFlag = isUserAdmin(u);
      const matchesTab =
        filter === 'all'
          ? true
          : filter === 'pending'
          ? !adminFlag && u.verificationStatus === 'pending'
          : filter === 'clinicians'
          ? !adminFlag && isClinicianRole(u.role) && u.verificationStatus === 'approved'
          : filter === 'patients'
          ? !adminFlag && u.role === 'Patient' && u.verificationStatus === 'approved'
          : filter === 'admins'
          ? adminFlag
          : !adminFlag && u.verificationStatus === 'rejected';

      if (!matchesTab) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        u.requestedRole.toLowerCase().includes(q) ||
        (u.city || '').toLowerCase().includes(q) ||
        (u.facilityName || '').toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registeredUsers, filter, searchTerm, adminUidSet]);

  const getSelectedClinicianRole = (u: RegisteredUserRecord): ClinicianRole => {
    if (roleSelections[u.uid]) return roleSelections[u.uid];
    if (isClinicianRole(u.requestedRole)) return u.requestedRole;
    if (isClinicianRole(u.role)) return u.role;
    return 'Doctor';
  };

  const handleApprove = async (u: RegisteredUserRecord) => {
    setBusyUid(u.uid);
    try {
      const roleToAssign = getSelectedClinicianRole(u);
      await approveClinicianAccount(u, roleToAssign);
    } finally {
      setBusyUid(null);
    }
  };

  const handleConfirmReject = async (u: RegisteredUserRecord) => {
    setBusyUid(u.uid);
    try {
      await rejectClinicianAccount(u, rejectReason);
      setRejectingUid(null);
      setRejectReason('');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSetPatient = async (u: RegisteredUserRecord) => {
    setBusyUid(u.uid);
    try {
      await updateUserRoleAsAdmin(u, 'Patient');
    } finally {
      setBusyUid(null);
    }
  };

  const handleGrantAdmin = async (u: RegisteredUserRecord) => {
    setBusyUid(u.uid);
    try {
      await grantSuperAdmin(u);
    } finally {
      setBusyUid(null);
    }
  };

  const handleRevokeAdmin = async (u: RegisteredUserRecord) => {
    setBusyUid(u.uid);
    try {
      await revokeSuperAdmin(u);
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
            <Crown className="h-3.5 w-3.5" />
            <span>Super Admin Authorization Control</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
            Role Verification &amp; User Access
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Verify Doctors, Dentists, and Surgeons before they can access clinical records, or manage Super Admin privileges.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchAdminDirectory()}
          disabled={isLoadingAdminData}
          className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoadingAdminData ? 'animate-spin' : ''}`} />
          <span>Refresh Directory</span>
        </button>
      </div>

      {/* Live Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setFilter('pending')}
          className={`text-left rounded-xl border p-4 bg-white dark:bg-slate-900 transition-colors cursor-pointer ${
            filter === 'pending'
              ? 'border-amber-500 ring-1 ring-amber-500/40'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Pending Verification</span>
            <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {counts.pending}
          </div>
          <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
            {counts.pending > 0 ? 'Awaiting your approval' : 'Queue all clear'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('clinicians')}
          className={`text-left rounded-xl border p-4 bg-white dark:bg-slate-900 transition-colors cursor-pointer ${
            filter === 'clinicians'
              ? 'border-teal-600 ring-1 ring-teal-600/40'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Verified Clinicians</span>
            <Stethoscope className="h-4 w-4 text-teal-700 dark:text-teal-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {counts.clinicians}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Doctors, Dentists &amp; Surgeons
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('patients')}
          className={`text-left rounded-xl border p-4 bg-white dark:bg-slate-900 transition-colors cursor-pointer ${
            filter === 'patients'
              ? 'border-teal-600 ring-1 ring-teal-600/40'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Registered Patients</span>
            <Users className="h-4 w-4 text-slate-500 dark:text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {counts.patients}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Active 3-tab patient accounts
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter('admins')}
          className={`text-left rounded-xl border p-4 bg-white dark:bg-slate-900 transition-colors cursor-pointer ${
            filter === 'admins'
              ? 'border-teal-600 ring-1 ring-teal-600/40'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Super Admins</span>
            <Crown className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {counts.admins}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Authorized governance roster
          </div>
        </button>
      </div>

      {/* Filter Bar & Search */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {(
              [
                { id: 'pending', label: `Pending (${counts.pending})` },
                { id: 'clinicians', label: `Verified Staff (${counts.clinicians})` },
                { id: 'patients', label: `Patients (${counts.patients})` },
                { id: 'admins', label: `Super Admins (${counts.admins})` },
                { id: 'rejected', label: `Declined (${counts.rejected})` },
                { id: 'all', label: `All (${counts.all})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-teal-700 dark:bg-teal-500 text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, email, role, city…"
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {/* User Directory Table */}
        <div className="overflow-x-auto">
          {isLoadingAdminData && registeredUsers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Loading registered Hospi-Chain accounts…
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-10 text-center space-y-1.5">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {filter === 'pending'
                  ? 'No clinician verification requests waiting'
                  : 'No matching accounts in this view'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {filter === 'pending'
                  ? 'When a Doctor, Dentist, or Surgeon signs up, their account will appear here locked until you approve it.'
                  : 'Try switching filter tabs or clearing your search query.'}
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Role / Specialty</th>
                  <th className="py-3 px-4">Location &amp; Practice</th>
                  <th className="py-3 px-4 text-right">Admin Authorization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => {
                  const adminFlag = isUserAdmin(u);
                  const isPrimaryOwner =
                    u.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL;
                  const isBusy = busyUid === u.uid;
                  const isRejectOpen = rejectingUid === u.uid;

                  return (
                    <React.Fragment key={u.uid}>
                      <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 align-top">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {u.displayName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {u.email}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {adminFlag ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                              <Crown className="h-3.5 w-3.5" />
                              <span>{isPrimaryOwner ? 'Primary Owner' : 'Super Admin'}</span>
                            </span>
                          ) : u.verificationStatus === 'pending' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                              <Clock className="h-3.5 w-3.5" />
                              <span>Pending Approval</span>
                            </span>
                          ) : u.verificationStatus === 'rejected' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Not Approved</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Verified</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-xs">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {adminFlag
                              ? 'Super Admin'
                              : u.verificationStatus === 'pending'
                              ? `Requested: ${u.requestedRole}`
                              : u.role}
                          </div>
                          {u.specialty && (
                            <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                              {u.specialty}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                          <div>{[u.city, u.country].filter(Boolean).join(', ') || '—'}</div>
                          {u.facilityName && (
                            <div className="text-slate-500 mt-0.5">{u.facilityName}</div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {adminFlag ? (
                              isPrimaryOwner ? (
                                <span className="text-xs text-slate-400">Protected Owner</span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRevokeAdmin(u)}
                                  className="h-8 px-3 rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium cursor-pointer disabled:opacity-50"
                                >
                                  Revoke Admin
                                </button>
                              )
                            ) : (
                              <>
                                {/* Clinical Role Picker + Approve/Update */}
                                <select
                                  aria-label={`Assign clinical role for ${u.displayName}`}
                                  value={getSelectedClinicianRole(u)}
                                  onChange={(e) =>
                                    setRoleSelections((prev) => ({
                                      ...prev,
                                      [u.uid]: e.target.value as ClinicianRole,
                                    }))
                                  }
                                  className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
                                >
                                  {CLINICIAN_ROLES.map((r) => (
                                    <option key={r} value={r}>
                                      {r}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleApprove(u)}
                                  className="h-8 px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  <UserCheck className="h-3.5 w-3.5" />
                                  <span>
                                    {u.verificationStatus === 'pending'
                                      ? 'Approve'
                                      : isClinicianRole(u.role)
                                      ? 'Update Title'
                                      : 'Authorize'}
                                  </span>
                                </button>

                                {u.verificationStatus === 'pending' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setRejectingUid(isRejectOpen ? null : u.uid);
                                      setRejectReason('');
                                    }}
                                    className="h-8 px-3 rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  >
                                    <UserX className="h-3.5 w-3.5" />
                                    <span>Decline</span>
                                  </button>
                                )}

                                {(isClinicianRole(u.role) || u.verificationStatus === 'rejected') && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleSetPatient(u)}
                                    className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer disabled:opacity-50"
                                  >
                                    Set Patient
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleGrantAdmin(u)}
                                  title="Promote to Super Admin"
                                  className="h-8 px-2.5 rounded-lg border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-xs font-medium cursor-pointer disabled:opacity-50"
                                >
                                  Make Admin
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Inline Decline Reason Drawer */}
                      {isRejectOpen && (
                        <tr className="bg-red-50/60 dark:bg-red-950/20">
                          <td colSpan={5} className="px-4 py-3">
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              <input
                                type="text"
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder="Optional note shown to the applicant (e.g. Please contact hospital admin to confirm license)"
                                className="flex-1 h-9 px-3 rounded-lg border border-red-200 dark:border-red-900 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleConfirmReject(u)}
                                  className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  Confirm Decline
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRejectingUid(null)}
                                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Security Architecture Note */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-400">
        <ShieldCheck className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-slate-900 dark:text-white">Database-enforced security:</strong> Every role approval, denial, or Super Admin change updates Firestore access controls immediately and seals an immutable audit record on the Hospi-Chain ledger. Regular accounts cannot elevate themselves to Doctor, Dentist, Surgeon, or Admin.
        </p>
      </div>
    </div>
  );
};
