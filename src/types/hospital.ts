export type ClinicianRole = 'Doctor' | 'Dentist' | 'Surgeon';
export type RequestedRole = 'Patient' | ClinicianRole;
export type UserRole = 'Patient' | ClinicianRole | 'Admin';
export type VerificationStatus = 'approved' | 'pending' | 'rejected';

export type WorkspaceTab =
  | 'lounge'
  | 'consult'
  | 'directory'
  | 'patient'
  | 'doctor'
  | 'wards'
  | 'labs'
  | 'pharmacy'
  | 'referrals'
  | 'admin'
  | 'epidemiology'
  | 'ledger';

export type AssistantSpecialty = 'general' | 'dental' | 'pharmacy' | 'mental' | 'triage';

export interface CommunityTip {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  category: string;
  title: string;
  body: string;
  helpfulCount: number;
  createdAt: number;
}

export interface WellnessCheckinEntry {
  dateKey: string;
  waterGlasses: number;
  movementMins: number;
  sleepHours: number;
  calmMinutes: number;
  mood: 'Energized' | 'Calm' | 'Steady' | 'Tired' | 'Recovering';
}

export interface UserProfile {
  id: string;
  username?: string;
  name: string;
  role: UserRole;
  requestedRole: RequestedRole;
  verificationStatus: VerificationStatus;
  isSuperAdmin: boolean;
  verifiedBy?: string;
  verifiedAt?: number;
  rejectionReason?: string;
  walletAddress: string;
  licenseNumber?: string;
  specialty?: string;
  jurisdiction?: string;
  country?: string;
  city?: string;
  facilityName?: string;
  onboarded?: boolean;
  identityHash?: string;
  email?: string;
  avatarUrl?: string;
}

export interface RegisteredUserRecord {
  uid: string;
  username?: string;
  email: string;
  displayName: string;
  role: UserRole;
  requestedRole: RequestedRole;
  verificationStatus: VerificationStatus;
  verifiedBy?: string;
  verifiedAt?: number;
  rejectionReason?: string;
  city?: string;
  country?: string;
  specialty?: string;
  facilityName?: string;
  walletAddress?: string;
  onboarded: boolean;
  createdAt?: number;
}

export interface AdminRosterEntry {
  uid: string;
  email: string;
  displayName: string;
  grantedBy: string;
  createdAt?: number;
}

export interface VerifiedClinicianCard {
  clinicianUid: string;
  displayName: string;
  role: ClinicianRole;
  specialty?: string;
  facilityName?: string;
  city?: string;
  country?: string;
  active: boolean;
}

export type TriageSeverity = 'Low' | 'Moderate' | 'High' | 'Critical';

export type SymptomCategory =
  | 'Respiratory'
  | 'Viral Hemorrhagic'
  | 'Gastrointestinal'
  | 'Dermatological / Pox'
  | 'General Communicable';

export interface SymptomIntake {
  id: string;
  patientId: string;
  patientName: string;
  patientAddress: string;
  category: SymptomCategory;
  temperature: number; // Celsius
  onsetDate: string;
  visibleSigns: string[];
  exposureDays: number;
  testAttachmentName?: string;
  clinicalNotes: string;
  ipfsHash: string;
  submittedAt: number;
  status: 'Pending_Triage' | 'In_Consultation' | 'Diagnosed' | 'Discharged';
  severity: TriageSeverity;
  assignedDoctor?: string;
  blockNumber?: number;
  txHash?: string;
}

export interface ConsultationSession {
  id: string;
  intakeId: string;
  patientAddress: string;
  patientName: string;
  doctorAddress: string;
  doctorName: string;
  startedAt: number;
  endedAt?: number;
  status: 'Waiting' | 'Active' | 'Completed';
  roomToken: string;
  patientVitals?: {
    temperature?: number;
    spO2?: number;
    heartRate?: number;
    respiratoryRate?: number;
  };
}

export interface OnChainRecord {
  consultationId: string;
  patient: string;
  doctor: string;
  ipfsClinicalHash: string;
  timestamp: number;
  isCommunicable: boolean;
  quarantineEnforced: boolean;
  quarantineExpiration: number;
  pathogenRef: string;
  icd11Code: string;
  txHash: string;
  blockNumber: number;
  prescriptionId?: string;
}

export interface EPrescription {
  id: string;
  consultationId: string;
  patientAddress: string;
  patientName: string;
  doctorAddress: string;
  doctorName: string;
  medicationName: string;
  dosageSchedule: string;
  durationDays: number;
  issuanceTimestamp: number;
  dispensed: boolean;
  dispensedAt?: number;
  verificationHash: string;
  blockNumber?: number;
}

export interface BlockchainTransaction {
  txHash: string;
  blockNumber: number;
  from: string;
  to: string;
  functionName: string;
  arguments: Record<string, any>;
  timestamp: number;
  gasUsed: number;
  status: 'Confirmed' | 'Failed';
}

export interface BlockchainBlock {
  blockNumber: number;
  blockHash?: string;
  previousHash: string;
  merkleRoot: string;
  timestamp: number;
  nonce: number;
  miner: string;
  validatorUid?: string;
  validatorName?: string;
  transactions: BlockchainTransaction[];
}

export interface BlockchainEvent {
  id: string;
  eventName:
    | 'ConsultationLogged'
    | 'QuarantineEnforced'
    | 'PublicHealthAlert'
    | 'RoleAssigned';
  txHash: string;
  blockNumber: number;
  timestamp: number;
  payload: Record<string, any>;
}

export interface JurisdictionStat {
  jurisdictionId: string;
  name: string;
  state: string;
  lat: number;
  lng: number;
  activeCases: number;
  quarantinedCount: number;
  twentyFourHourTrend: string;
  thresholdMax: number;
  alertLevel: 'Normal' | 'Elevated' | 'Critical';
  focalPathogen: string;
}

export type WardWing =
  | 'Negative-Pressure ICU'
  | 'High-Containment Isolation'
  | 'Step-Down Respiratory';

export type BedStatus = 'Available' | 'Occupied' | 'Decontamination' | 'Reserved';

export interface WardBed {
  id: string;
  bedCode: string;
  wing: WardWing;
  negativePressureOk: boolean;
  airChangesPerHour: number;
  status: BedStatus;
  patientName?: string;
  patientIntakeId?: string;
  pathogenPrecaution?: string;
  attendingDoctor?: string;
  lastSanitizedAt: number;
  updatedAt: number;
}

export type LabOrderPriority = 'Routine' | 'Urgent' | 'STAT';
export type LabOrderStatus = 'Ordered' | 'Collected' | 'In_Analysis' | 'Result_Verified';

export interface LabOrder {
  id: string;
  accessionNumber: string;
  patientName: string;
  patientIntakeId?: string;
  orderingDoctor: string;
  panelName: string;
  specimenType: string;
  priority: LabOrderPriority;
  status: LabOrderStatus;
  resultSummary?: string;
  isPanicValue: boolean;
  orderedAt: number;
  updatedAt: number;
}

export interface MedicationStock {
  id: string;
  medicationName: string;
  category: 'Antiviral' | 'Antibiotic' | 'Supportive Care' | 'Prophylaxis';
  lotNumber: string;
  expiryDate: string;
  unitsAvailable: number;
  reorderThreshold: number;
  dosageUnit: string;
  stewardshipNote: string;
}

export type ReferralAcuity = 'Standard' | 'Urgent' | 'Critical_ICU';
export type ReferralStatus = 'Requested' | 'Accepted' | 'En_Route' | 'Admitted';

export interface HospitalReferral {
  id: string;
  referralCode: string;
  patientName: string;
  patientIntakeId?: string;
  originWard: string;
  destinationHospital: string;
  receivingSpecialist: string;
  receivingEmail: string;
  acuity: ReferralAcuity;
  ambulanceUnit: string;
  etaMinutes: number;
  pathogenSuspicion: string;
  handoverSummary: string;
  status: ReferralStatus;
  createdAt: number;
  updatedAt: number;
}

export interface DispatchDraft {
  recipient?: string;
  subject?: string;
  body?: string;
}
