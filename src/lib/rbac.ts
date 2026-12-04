import { ClinicianRole, UserProfile, UserRole, WorkspaceTab } from '../types/hospital';

export const PRIMARY_SUPER_ADMIN_EMAIL = 'modricjesse@gmail.com';

export const CLINICIAN_ROLES: ClinicianRole[] = ['Doctor', 'Dentist', 'Surgeon'];

export function isClinicianRole(role: string | undefined): role is ClinicianRole {
  return role === 'Doctor' || role === 'Dentist' || role === 'Surgeon';
}

export function isApprovedClinician(user: UserProfile): boolean {
  return (
    !user.isSuperAdmin &&
    user.verificationStatus === 'approved' &&
    isClinicianRole(user.role)
  );
}

export function isPendingOrRejectedAccount(user: UserProfile): boolean {
  if (user.isSuperAdmin) return false;
  return user.verificationStatus === 'pending' || user.verificationStatus === 'rejected';
}

export const PATIENT_TABS: WorkspaceTab[] = ['lounge', 'consult', 'directory', 'patient'];

export const CLINICIAN_TABS: WorkspaceTab[] = [
  'doctor',
  'wards',
  'labs',
  'pharmacy',
  'referrals',
];

export const SUPER_ADMIN_TABS: WorkspaceTab[] = [
  'admin',
  'doctor',
  'wards',
  'labs',
  'pharmacy',
  'referrals',
  'epidemiology',
  'ledger',
  'lounge',
  'consult',
  'directory',
  'patient',
];

export function getAllowedTabsForUser(user: UserProfile): WorkspaceTab[] {
  if (user.isSuperAdmin || user.role === 'Admin') {
    return SUPER_ADMIN_TABS;
  }
  if (isApprovedClinician(user)) {
    return CLINICIAN_TABS;
  }
  return PATIENT_TABS;
}

export function getHomeTabForUser(user: UserProfile): WorkspaceTab {
  if (user.isSuperAdmin || user.role === 'Admin') {
    return 'admin';
  }
  if (isApprovedClinician(user)) {
    return 'doctor';
  }
  return 'lounge';
}

export function formatRoleLabel(role: UserRole, isSuperAdmin: boolean): string {
  if (isSuperAdmin || role === 'Admin') return 'Super Admin';
  if (role === 'Doctor') return 'Verified Doctor';
  if (role === 'Dentist') return 'Verified Dentist';
  if (role === 'Surgeon') return 'Verified Surgeon';
  return 'Patient';
}
