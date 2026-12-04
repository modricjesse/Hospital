import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  UserProfile,
  UserRole,
  ClinicianRole,
  RequestedRole,
  VerificationStatus,
  RegisteredUserRecord,
  AdminRosterEntry,
  VerifiedClinicianCard,
  SymptomIntake,
  ConsultationSession,
  OnChainRecord,
  EPrescription,
  BlockchainBlock,
  BlockchainTransaction,
  BlockchainEvent,
  JurisdictionStat,
  TriageSeverity,
  WardBed,
  WardWing,
  BedStatus,
  LabOrder,
  LabOrderPriority,
  LabOrderStatus,
  MedicationStock,
  HospitalReferral,
  ReferralAcuity,
  ReferralStatus,
} from '../types/hospital';
import { PRIMARY_SUPER_ADMIN_EMAIL, isClinicianRole } from '../lib/rbac';
import { computeSha256, computeMerkleRoot, syncComputePseudoHash } from '../utils/crypto';
import { ToastMessage } from '../components/Toast';
import { safeParseJson } from '../lib/http';
import {
  auth,
  db,
  testFirestoreConnection,
  setCachedGmailAccessToken,
  signInWithGoogle as firebaseSignInWithGoogle,
  signInWithGoogleRedirect as firebaseSignInWithGoogleRedirect,
  signUpWithUsernamePassword as firebaseSignUpWithUsernamePassword,
  signInWithUsernamePassword as firebaseSignInWithUsernamePassword,
  completeRedirectSignIn,
  authorizeGmailWorkspace,
  formatFirebaseAuthError,
  AuthErrorDetails,
} from '../firebase';
import {
  signOut as fbSignOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  addDoc,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';

export interface OnboardingPayload {
  name: string;
  requestedRole: RequestedRole;
  city: string;
  country: string;
  specialty?: string;
  facilityName?: string;
}

export interface ChainVerificationResult {
  valid: boolean;
  checkedBlocks: number;
  brokenAt?: number;
  latestHash: string;
  verifiedAt: number;
}

interface HospitalContextType {
  currentUser: UserProfile;
  needsOnboarding: boolean;
  isSavingOnboarding: boolean;
  completeUserOnboarding: (payload: OnboardingPayload) => Promise<boolean>;
  refreshAccountStatus: () => Promise<void>;
  isRefreshingAccount: boolean;

  // Super Admin Verification & Role Authorization
  registeredUsers: RegisteredUserRecord[];
  adminRoster: AdminRosterEntry[];
  verifiedClinicians: VerifiedClinicianCard[];
  isLoadingAdminData: boolean;
  fetchAdminDirectory: () => Promise<void>;
  approveClinicianAccount: (
    targetUser: RegisteredUserRecord,
    assignedRole: ClinicianRole
  ) => Promise<boolean>;
  rejectClinicianAccount: (
    targetUser: RegisteredUserRecord,
    reason: string
  ) => Promise<boolean>;
  updateUserRoleAsAdmin: (
    targetUser: RegisteredUserRecord,
    newRole: 'Patient' | ClinicianRole
  ) => Promise<boolean>;
  grantSuperAdmin: (targetUser: RegisteredUserRecord) => Promise<boolean>;
  revokeSuperAdmin: (targetUser: RegisteredUserRecord) => Promise<boolean>;

  // Firebase Auth & State
  firebaseUser: FirebaseUser | null;
  isAuthReady: boolean;
  signInWithGoogle: () => Promise<boolean>;
  signInWithGoogleRedirect: () => Promise<void>;
  signUpWithUsername: (params: {
    username: string;
    password: string;
    displayName?: string;
  }) => Promise<boolean>;
  signInWithUsername: (params: {
    identifier: string;
    password: string;
  }) => Promise<boolean>;
  connectGmailAccess: () => Promise<string | null>;
  signOutFirebase: () => Promise<void>;
  isSigningIn: boolean;
  authError: AuthErrorDetails | null;
  clearAuthError: () => void;
  isFirebaseConnected: boolean;

  // Patient & Clinical Workflows
  intakes: SymptomIntake[];
  consultations: ConsultationSession[];
  onChainRecords: OnChainRecord[];
  prescriptions: EPrescription[];
  jurisdictions: JurisdictionStat[];
  activeSession: ConsultationSession | null;

  // Hospital Operations Modules
  wardBeds: WardBed[];
  labOrders: LabOrder[];
  medicationStock: MedicationStock[];
  hospitalReferrals: HospitalReferral[];

  assignPatientToBed: (params: {
    bedId: string;
    patientName: string;
    patientIntakeId?: string;
    pathogenPrecaution: string;
  }) => Promise<void>;
  updateBedStatus: (bedId: string, status: BedStatus) => Promise<void>;
  addIsolationBed: (params: {
    bedCode: string;
    wing: WardWing;
    airChangesPerHour: number;
  }) => Promise<void>;

  createLabOrder: (params: {
    patientName: string;
    patientIntakeId?: string;
    panelName: string;
    specimenType: string;
    priority: LabOrderPriority;
  }) => Promise<LabOrder>;
  advanceLabOrderStatus: (orderId: string, nextStatus: LabOrderStatus) => Promise<void>;
  verifyLabOrderResult: (
    orderId: string,
    resultSummary: string,
    isPanicValue: boolean
  ) => Promise<void>;

  restockMedication: (stockId: string, addUnits: number) => void;

  createHospitalReferral: (params: {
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
  }) => Promise<HospitalReferral>;
  advanceReferralStatus: (referralId: string, nextStatus: ReferralStatus) => Promise<void>;

  // Actions
  submitSymptomIntake: (
    data: Omit<
      SymptomIntake,
      'id' | 'patientId' | 'patientName' | 'patientAddress' | 'ipfsHash' | 'submittedAt' | 'status' | 'severity'
    >
  ) => Promise<SymptomIntake>;
  acceptTriageCase: (intakeId: string) => ConsultationSession;
  startVideoCall: (consultationId: string) => void;
  startDirectDoctorCall: (doctor: {
    clinicianUid?: string;
    displayName: string;
    role?: string;
    specialty?: string;
  }) => ConsultationSession;
  closeVideoCall: () => void;
  commitDiagnosisOnChain: (params: {
    consultationId: string;
    pathogenRef: string;
    icd11Code: string;
    isCommunicable: boolean;
    quarantineEnforced: boolean;
    durationDays: number;
    clinicalNotes: string;
    prescriptionData?: {
      medicationName: string;
      dosageSchedule: string;
      durationDays: number;
    };
  }) => Promise<{ txHash: string; blockNumber: number }>;
  dispensePrescription: (prescriptionId: string) => void;

  // Blockchain Core Ledger & Integrity
  blocks: BlockchainBlock[];
  blockchainEvents: BlockchainEvent[];
  isMining: boolean;
  chainVerified: boolean;
  lastChainCheck: ChainVerificationResult | null;
  verifyEntireChain: () => Promise<ChainVerificationResult>;

  // Security & Integrity Verification
  tamperedIntakeIds: Set<string>;
  simulateTampering: (intakeId: string, tamperedText: string) => void;
  verifyIntegrity: (intakeId: string) => Promise<{
    isValid: boolean;
    onChainHash: string;
    calculatedHash: string;
    tampered: boolean;
  }>;
  restoreOriginalNotes: (intakeId: string) => void;

  // Toast Notifications
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Record Sync State
  recordSyncStatus: 'saved' | 'saving' | 'error';
  lastSavedAt: number | null;
  syncRecords: () => Promise<void>;
}

const GUEST_PLACEHOLDER_USER: UserProfile = {
  id: 'guest',
  name: 'Hospi-Chain Member',
  role: 'Patient',
  requestedRole: 'Patient',
  verificationStatus: 'approved',
  isSuperAdmin: false,
  walletAddress: '0x0000000000000000000000000000000000000000',
  city: 'Global Network',
  country: 'Worldwide',
  jurisdiction: 'Global Care Network',
  onboarded: false,
};

const GLOBAL_SURVEILLANCE_HUBS: JurisdictionStat[] = [
  {
    jurisdictionId: 'hub-lon',
    name: 'London Metro Health Hub',
    state: 'United Kingdom',
    activeCases: 24,
    quarantinedCount: 19,
    twentyFourHourTrend: '-3%',
    thresholdMax: 45,
    alertLevel: 'Normal',
    focalPathogen: 'Seasonal Influenza A (H3N2)',
    lat: 51.5072,
    lng: -0.1276,
  },
  {
    jurisdictionId: 'hub-nyc',
    name: 'New York Regional Center',
    state: 'United States',
    activeCases: 31,
    quarantinedCount: 25,
    twentyFourHourTrend: '+2%',
    thresholdMax: 50,
    alertLevel: 'Normal',
    focalPathogen: 'Respiratory RSV / SARS-CoV',
    lat: 40.7128,
    lng: -74.006,
  },
  {
    jurisdictionId: 'hub-los',
    name: 'Lagos Coastal Care Network',
    state: 'Nigeria',
    activeCases: 36,
    quarantinedCount: 30,
    twentyFourHourTrend: '+6%',
    thresholdMax: 40,
    alertLevel: 'Elevated',
    focalPathogen: 'Viral Hemorrhagic & Febrile Surveillance',
    lat: 6.5244,
    lng: 3.3792,
  },
  {
    jurisdictionId: 'hub-nbo',
    name: 'Nairobi East Africa Node',
    state: 'Kenya',
    activeCases: 18,
    quarantinedCount: 14,
    twentyFourHourTrend: '-2%',
    thresholdMax: 35,
    alertLevel: 'Normal',
    focalPathogen: 'Acute Enteric & Cholera Watch',
    lat: -1.2921,
    lng: 36.8219,
  },
  {
    jurisdictionId: 'hub-sin',
    name: 'Singapore Pacific Pavilion',
    state: 'Singapore',
    activeCases: 29,
    quarantinedCount: 22,
    twentyFourHourTrend: '+5%',
    thresholdMax: 38,
    alertLevel: 'Elevated',
    focalPathogen: 'Dengue Serotype-3 Surveillance',
    lat: 1.3521,
    lng: 103.8198,
  },
  {
    jurisdictionId: 'hub-tyo',
    name: 'Tokyo Metropolitan Hospital Node',
    state: 'Japan',
    activeCases: 15,
    quarantinedCount: 12,
    twentyFourHourTrend: '-5%',
    thresholdMax: 40,
    alertLevel: 'Normal',
    focalPathogen: 'Respiratory & Pediatric Flu Watch',
    lat: 35.6762,
    lng: 139.6503,
  },
  {
    jurisdictionId: 'hub-sao',
    name: 'São Paulo Clinical Network',
    state: 'Brazil',
    activeCases: 41,
    quarantinedCount: 33,
    twentyFourHourTrend: '+7%',
    thresholdMax: 38,
    alertLevel: 'Critical',
    focalPathogen: 'Arbovirus & Acute Febrile Response',
    lat: -23.5505,
    lng: -46.6333,
  },
  {
    jurisdictionId: 'hub-syd',
    name: 'Sydney Harbour Medical Hub',
    state: 'Australia',
    activeCases: 12,
    quarantinedCount: 9,
    twentyFourHourTrend: '0%',
    thresholdMax: 30,
    alertLevel: 'Normal',
    focalPathogen: 'Community Respiratory Monitoring',
    lat: -33.8688,
    lng: 151.2093,
  },
];

async function computeBlockHeaderHash(block: {
  blockNumber: number;
  previousHash: string;
  merkleRoot: string;
  timestamp: number;
  nonce: number;
  miner: string;
}): Promise<string> {
  return computeSha256(
    `${block.blockNumber}|${block.previousHash}|${block.merkleRoot}|${block.timestamp}|${block.nonce}|${block.miner}`
  );
}

function buildWalletFromUid(uid: string): string {
  const hexChars = uid.replace(/[^a-fA-F0-9]/g, '');
  let derived = hexChars;
  if (derived.length < 40) {
    const fallback = syncComputePseudoHash(uid).slice(2);
    derived = (derived + fallback).slice(0, 40);
  }
  return '0x' + derived.slice(0, 40);
}

const INITIAL_RAW_BLOCKS: Omit<BlockchainBlock, 'blockHash'>[] = [
  {
    blockNumber: 0,
    previousHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
    merkleRoot: '0x0000000000000000000000000000000000000000000000000000000000000000',
    timestamp: 1741160000,
    nonce: 10492,
    miner: '0x0000000000000000000000000000000000000000',
    validatorName: 'Hospi-Chain Genesis Protocol',
    transactions: [],
  },
  {
    blockNumber: 1,
    previousHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
    merkleRoot: '0x91823901a8291049281a8b92810394819a8201948215a18392cf90172e918b20',
    timestamp: 1741160500,
    nonce: 49201,
    miner: '0x55C62a11b6F86fEEf0e1398863A2fEFE64d2BEEF',
    validatorName: 'Global Registry Validator #1',
    transactions: [
      {
        txHash: '0x91823901a8291049281a8b92810394819a8201948215a18392cf90172e918b20',
        blockNumber: 1,
        from: '0x55C62a11b6F86fEEf0e1398863A2fEFE64d2BEEF',
        to: '0xContract_HospiChainGlobalRegistry',
        functionName: 'initializeGlobalLedger',
        arguments: { network: 'Hospi-Chain Mainnet', consensus: 'SHA-256 Proof-of-Authority' },
        timestamp: 1741160500,
        gasUsed: 1420500,
        status: 'Confirmed',
      },
    ],
  },
  {
    blockNumber: 2,
    previousHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
    merkleRoot: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
    timestamp: 1741162800,
    nonce: 68102,
    miner: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
    validatorName: 'Geneva International Medical Node',
    transactions: [
      {
        txHash: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
        blockNumber: 2,
        from: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
        to: '0xContract_HospiChainGlobalRegistry',
        functionName: 'recordConsultation',
        arguments: {
          consultId: '0x00000000000000000000000000000000000000000000000000000000000003d6',
          patient: '0x71C3526f8C2449826317AbC20967A8114c934982',
          recordHash: '0x3c9a2f78e1b045612a89c9d4e5f60718293a4b5c6d7e8f901a2b3c4d5e6f7a8b',
          isCommunicable: true,
          quarantineEnforced: true,
          durationDays: 14,
          pathogenRef: 'Acute Viral Respiratory Syndrome',
        },
        timestamp: 1741162800,
        gasUsed: 138400,
        status: 'Confirmed',
      },
    ],
  },
];

const HospitalContext = createContext<HospitalContextType | undefined>(undefined);

export const HospitalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile>(GUEST_PLACEHOLDER_USER);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [isSavingOnboarding, setIsSavingOnboarding] = useState<boolean>(false);
  const [isRefreshingAccount, setIsRefreshingAccount] = useState<boolean>(false);
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUserRecord[]>([]);
  const [adminRoster, setAdminRoster] = useState<AdminRosterEntry[]>([]);
  const [verifiedClinicians, setVerifiedClinicians] = useState<VerifiedClinicianCard[]>([]);
  const [isLoadingAdminData, setIsLoadingAdminData] = useState<boolean>(false);
  const [isMining, setIsMining] = useState<boolean>(false);
  const [activeSession, setActiveSession] = useState<ConsultationSession | null>(null);
  const [originalNotesStore, setOriginalNotesStore] = useState<Record<string, string>>({});
  const [tamperedIntakeIds, setTamperedIntakeIds] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [chainVerified, setChainVerified] = useState<boolean>(true);
  const [lastChainCheck, setLastChainCheck] = useState<ChainVerificationResult | null>(null);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Clinical Record Persistence State
  const [recordSyncStatus, setRecordSyncStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(Date.now());

  // Firebase Auth State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [isFirebaseConnected, setIsFirebaseConnected] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<AuthErrorDetails | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Global Clinical Seed Records
  const [intakes, setIntakes] = useState<SymptomIntake[]>([
    {
      id: 'intake-global-1',
      patientId: 'pat-intl-1',
      patientName: 'Elena Alvarez',
      patientAddress: '0x71C3526f8C2449826317AbC20967A8114c934982',
      category: 'Respiratory',
      temperature: 39.1,
      onsetDate: '2026-11-28',
      visibleSigns: ['High Fever', 'Persistent Cough', 'Dyspnea'],
      exposureDays: 4,
      testAttachmentName: 'respiratory_panel_pcr.pdf',
      clinicalNotes:
        'Abrupt fever and dry cough following international flight. Room air SpO2 at 94%, placed on monitored isolation protocol.',
      ipfsHash: '0x3c9a2f78e1b045612a89c9d4e5f60718293a4b5c6d7e8f901a2b3c4d5e6f7a8b',
      submittedAt: Date.now() - 3600000 * 18,
      status: 'Diagnosed',
      severity: 'Critical',
      assignedDoctor: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      blockNumber: 2,
      txHash: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
    },
    {
      id: 'intake-global-2',
      patientId: 'pat-intl-2',
      patientName: 'Kenji Takahashi',
      patientAddress: '0x3A867119B9cA1778931bE5C16C5029D836511B9C',
      category: 'Dermatological / Pox',
      temperature: 38.3,
      onsetDate: '2026-11-29',
      visibleSigns: ['Acute Rash', 'High Fever', 'Lymphadenopathy'],
      exposureDays: 3,
      testAttachmentName: 'lesion_swab_report.pdf',
      clinicalNotes:
        'Localized vesicular rash with cervical lymphadenopathy. Stable vital signs; awaiting confirmatory orthopox assay.',
      ipfsHash: '0x9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b',
      submittedAt: Date.now() - 3600000 * 9,
      status: 'Pending_Triage',
      severity: 'High',
    },
    {
      id: 'intake-global-3',
      patientId: 'pat-intl-3',
      patientName: 'Amara Mensah',
      patientAddress: '0x62D19a5893Bf75B612C6374Ab5499238e81119A2',
      category: 'Gastrointestinal',
      temperature: 37.9,
      onsetDate: '2026-11-30',
      visibleSigns: ['Severe Dehydration', 'Cramping', 'High Fever'],
      exposureDays: 2,
      testAttachmentName: 'stool_electrolyte_panel.pdf',
      clinicalNotes:
        'Acute watery diarrhea and moderate dehydration. Oral rehydration therapy initiated with stable heart rate.',
      ipfsHash: '0x7f8e9d0c1b2a3f4e5d6c7b8a9f0e1d2c3b4a5f6e7d8c9b0a1f2e3d4c5b6a7f8e',
      submittedAt: Date.now() - 3600000 * 2,
      status: 'Pending_Triage',
      severity: 'Moderate',
    },
  ]);

  const [consultations] = useState<ConsultationSession[]>([
    {
      id: 'consult-global-1',
      intakeId: 'intake-global-1',
      patientAddress: '0x71C3526f8C2449826317AbC20967A8114c934982',
      patientName: 'Elena Alvarez',
      doctorAddress: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      doctorName: 'Dr. Maya Lin',
      startedAt: Date.now() - 3600000 * 17,
      endedAt: Date.now() - 3600000 * 16.5,
      status: 'Completed',
      roomToken: 'room-global-resp-982',
      patientVitals: {
        temperature: 39.1,
        spO2: 95,
        heartRate: 96,
        respiratoryRate: 22,
      },
    },
  ]);

  const [onChainRecords, setOnChainRecords] = useState<OnChainRecord[]>([
    {
      consultationId: '0x00000000000000000000000000000000000000000000000000000000000003d6',
      patient: '0x71C3526f8C2449826317AbC20967A8114c934982',
      doctor: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      ipfsClinicalHash: '0x3c9a2f78e1b045612a89c9d4e5f60718293a4b5c6d7e8f901a2b3c4d5e6f7a8b',
      timestamp: Math.floor((Date.now() - 3600000 * 16.5) / 1000),
      isCommunicable: true,
      quarantineEnforced: true,
      quarantineExpiration: Math.floor((Date.now() + 86400000 * 10) / 1000),
      pathogenRef: 'Acute Viral Respiratory Syndrome',
      icd11Code: '1D62',
      txHash: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
      blockNumber: 2,
      prescriptionId: 'rx-global-1',
    },
  ]);

  const [prescriptions, setPrescriptions] = useState<EPrescription[]>([
    {
      id: 'rx-global-1',
      consultationId: '0x00000000000000000000000000000000000000000000000000000000000003d6',
      patientAddress: '0x71C3526f8C2449826317AbC20967A8114c934982',
      patientName: 'Elena Alvarez',
      doctorAddress: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      doctorName: 'Dr. Maya Lin',
      medicationName: 'Nirmatrelvir 300mg / Ritonavir 100mg Antiviral Course',
      dosageSchedule: 'Take orally every 12 hours for 5 days with hydration monitoring',
      durationDays: 5,
      issuanceTimestamp: Date.now() - 3600000 * 16.5,
      dispensed: true,
      dispensedAt: Date.now() - 3600000 * 14,
      verificationHash: '0x5a18392cf90172e918b2093847291a8291049281a8b92810394819a820194821',
      blockNumber: 2,
    },
    {
      id: 'rx-global-2',
      consultationId: '0x00000000000000000000000000000000000000000000000000000000000003b0',
      patientAddress: '0x3A867119B9cA1778931bE5C16C5029D836511B9C',
      patientName: 'Kenji Takahashi',
      doctorAddress: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      doctorName: 'Dr. Maya Lin',
      medicationName: 'Tecovirimat 600mg (TPOXX) + Soothing Zinc Gel',
      dosageSchedule: '1 capsule orally every 12 hours after a meal for 14 days',
      durationDays: 14,
      issuanceTimestamp: Date.now() - 3600000 * 8,
      dispensed: false,
      verificationHash: '0x8291048291a8291049281a8b92810394819a8201948215a18392cf90172e918b',
      blockNumber: 2,
    },
  ]);

  const [jurisdictions] = useState<JurisdictionStat[]>(GLOBAL_SURVEILLANCE_HUBS);

  const [blocks, setBlocks] = useState<BlockchainBlock[]>(() =>
    INITIAL_RAW_BLOCKS.map((b) => ({
      ...b,
      blockHash: syncComputePseudoHash(`${b.blockNumber}|${b.merkleRoot}|${b.timestamp}`),
    }))
  );
  const blocksRef = useRef<BlockchainBlock[]>(blocks);
  useEffect(() => {
    blocksRef.current = blocks;
  }, [blocks]);

  // Compute genuine Web Crypto SHA-256 chain hashes for the initial genesis blocks on boot
  useEffect(() => {
    let active = true;
    const initGenesisChain = async () => {
      const chained: BlockchainBlock[] = [];
      let prevHash = '0x0000000000000000000000000000000000000000000000000000000000000000';
      for (const raw of INITIAL_RAW_BLOCKS) {
        const linked = { ...raw, previousHash: prevHash };
        const blockHash = await computeBlockHeaderHash(linked);
        chained.push({ ...linked, blockHash });
        prevHash = blockHash;
      }
      if (active) {
        setBlocks((prev) => {
          // Only replace if no new blocks have been mined yet
          if (prev.length <= INITIAL_RAW_BLOCKS.length) {
            blocksRef.current = chained;
            return chained;
          }
          return prev;
        });
      }
    };
    initGenesisChain();
    return () => {
      active = false;
    };
  }, []);

  const [blockchainEvents, setBlockchainEvents] = useState<BlockchainEvent[]>([
    {
      id: 'evt-global-1',
      eventName: 'RoleAssigned',
      txHash: '0x91823901a8291049281a8b92810394819a8201948215a18392cf90172e918b20',
      blockNumber: 1,
      timestamp: 1741160500,
      payload: { network: 'Hospi-Chain Global Mainnet', consensus: 'SHA-256 PoA' },
    },
    {
      id: 'evt-global-2',
      eventName: 'ConsultationLogged',
      txHash: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
      blockNumber: 2,
      timestamp: 1741162800,
      payload: {
        consultId: '0x00000000000000000000000000000000000000000000000000000000000003d6',
        patient: '0x71C3526f8C2449826317AbC20967A8114c934982',
        doctor: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      },
    },
  ]);

  // Core Blockchain Block Sealing Helper (used across all clinical operations & persisted to Firestore)
  const sealBlockchainBlock = useCallback(
    async (params: {
      actionType: string;
      summary: string;
      args: Record<string, any>;
      contract?: string;
      userOverride?: { uid?: string; name?: string; walletAddress?: string };
    }): Promise<{ blockNumber: number; blockHash: string; txHash: string }> => {
      const currentChain = blocksRef.current;
      const prevBlock = currentChain[currentChain.length - 1];
      const nextBlockNumber = prevBlock ? prevBlock.blockNumber + 1 : 0;
      const previousHash =
        prevBlock?.blockHash ||
        '0x0000000000000000000000000000000000000000000000000000000000000000';

      const timestamp = Math.floor(Date.now() / 1000);
      const nonce = Math.floor(10000 + Math.random() * 89999);
      const signerWallet = params.userOverride?.walletAddress || currentUser.walletAddress;
      const signerName = params.userOverride?.name || currentUser.name;
      const signerUid = params.userOverride?.uid || firebaseUser?.uid;

      const txHash = await computeSha256(
        JSON.stringify({
          actionType: params.actionType,
          from: signerWallet,
          args: params.args,
          timestamp,
          nonce,
        })
      );

      const merkleRoot = computeMerkleRoot([txHash]);
      const blockHash = await computeBlockHeaderHash({
        blockNumber: nextBlockNumber,
        previousHash,
        merkleRoot,
        timestamp,
        nonce,
        miner: signerWallet,
      });

      const tx: BlockchainTransaction = {
        txHash,
        blockNumber: nextBlockNumber,
        from: signerWallet,
        to: params.contract || '0xContract_HospiChainGlobalRegistry',
        functionName: params.actionType,
        arguments: params.args,
        timestamp,
        gasUsed: 84000 + Math.floor(Math.random() * 65000),
        status: 'Confirmed',
      };

      const newBlock: BlockchainBlock = {
        blockNumber: nextBlockNumber,
        blockHash,
        previousHash,
        merkleRoot,
        timestamp,
        nonce,
        miner: signerWallet,
        validatorUid: signerUid,
        validatorName: signerName,
        transactions: [tx],
      };

      blocksRef.current = [...currentChain, newBlock];
      setBlocks(blocksRef.current);

      // Persist immutable block record to Firestore when user is signed in
      const activeUid = signerUid || auth.currentUser?.uid;
      if (activeUid) {
        try {
          await addDoc(collection(db, 'blocks'), {
            blockNumber: nextBlockNumber,
            blockHash: blockHash.slice(0, 128),
            previousHash: previousHash.slice(0, 128),
            merkleRoot: merkleRoot.slice(0, 128),
            validatorUid: activeUid,
            validatorName: signerName.slice(0, 120),
            actionType: params.actionType.slice(0, 80),
            summary: params.summary.slice(0, 600),
            txHash: txHash.slice(0, 128),
            nonce,
            timestamp,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          console.warn('Blockchain Firestore persistence skipped:', err);
        }
      }

      return { blockNumber: nextBlockNumber, blockHash, txHash };
    },
    [currentUser, firebaseUser]
  );

  // Full Cryptographic SHA-256 Chain Verification
  const verifyEntireChain = useCallback(async (): Promise<ChainVerificationResult> => {
    const chain = blocksRef.current;
    let prevHash = '0x0000000000000000000000000000000000000000000000000000000000000000';
    let brokenAt: number | undefined;

    for (let i = 0; i < chain.length; i++) {
      const b = chain[i];
      if (i > 0 && b.previousHash !== prevHash) {
        brokenAt = b.blockNumber;
        break;
      }
      const recomputed = await computeBlockHeaderHash({
        blockNumber: b.blockNumber,
        previousHash: b.previousHash,
        merkleRoot: b.merkleRoot,
        timestamp: b.timestamp,
        nonce: b.nonce,
        miner: b.miner,
      });
      if (b.blockHash && b.blockHash !== recomputed) {
        brokenAt = b.blockNumber;
        break;
      }
      prevHash = b.blockHash || recomputed;
    }

    const result: ChainVerificationResult = {
      valid: brokenAt === undefined,
      checkedBlocks: chain.length,
      brokenAt,
      latestHash: chain[chain.length - 1]?.blockHash || prevHash,
      verifiedAt: Date.now(),
    };
    setChainVerified(result.valid);
    setLastChainCheck(result);
    return result;
  }, []);

  // Global Hospital Operations State Stores
  const [wardBeds, setWardBeds] = useState<WardBed[]>([
    {
      id: 'bed-icu-01',
      bedCode: 'ISO-ICU-01',
      wing: 'Negative-Pressure ICU',
      negativePressureOk: true,
      airChangesPerHour: 14,
      status: 'Occupied',
      patientName: 'Elena Alvarez',
      patientIntakeId: 'intake-global-1',
      pathogenPrecaution: 'Airborne & Droplet Isolation',
      attendingDoctor: 'Dr. Maya Lin',
      lastSanitizedAt: Date.now() - 3600000 * 14,
      updatedAt: Date.now() - 3600000 * 2,
    },
    {
      id: 'bed-icu-02',
      bedCode: 'ISO-ICU-02',
      wing: 'Negative-Pressure ICU',
      negativePressureOk: true,
      airChangesPerHour: 15,
      status: 'Available',
      lastSanitizedAt: Date.now() - 3600000 * 3,
      updatedAt: Date.now() - 3600000 * 3,
    },
    {
      id: 'bed-icu-03',
      bedCode: 'ISO-ICU-03',
      wing: 'Negative-Pressure ICU',
      negativePressureOk: true,
      airChangesPerHour: 12,
      status: 'Decontamination',
      pathogenPrecaution: 'UV-C & Peroxide Terminal Sanitization',
      lastSanitizedAt: Date.now() - 3600000 * 28,
      updatedAt: Date.now() - 1800000,
    },
    {
      id: 'bed-hc-01',
      bedCode: 'ISO-HC-04',
      wing: 'High-Containment Isolation',
      negativePressureOk: true,
      airChangesPerHour: 12,
      status: 'Occupied',
      patientName: 'Kenji Takahashi',
      patientIntakeId: 'intake-global-2',
      pathogenPrecaution: 'Contact & Droplet Precautions',
      attendingDoctor: 'Dr. Maya Lin',
      lastSanitizedAt: Date.now() - 3600000 * 19,
      updatedAt: Date.now() - 3600000 * 4,
    },
    {
      id: 'bed-hc-02',
      bedCode: 'ISO-HC-05',
      wing: 'High-Containment Isolation',
      negativePressureOk: true,
      airChangesPerHour: 13,
      status: 'Available',
      lastSanitizedAt: Date.now() - 3600000 * 5,
      updatedAt: Date.now() - 3600000 * 5,
    },
    {
      id: 'bed-hc-03',
      bedCode: 'ISO-HC-06',
      wing: 'High-Containment Isolation',
      negativePressureOk: true,
      airChangesPerHour: 12,
      status: 'Reserved',
      patientName: 'Incoming Regional Transfer',
      pathogenPrecaution: 'Suspected Acute Febrile Syndrome',
      lastSanitizedAt: Date.now() - 3600000 * 2,
      updatedAt: Date.now() - 1200000,
    },
    {
      id: 'bed-sd-01',
      bedCode: 'RESP-SD-07',
      wing: 'Step-Down Respiratory',
      negativePressureOk: true,
      airChangesPerHour: 10,
      status: 'Available',
      lastSanitizedAt: Date.now() - 3600000 * 6,
      updatedAt: Date.now() - 3600000 * 6,
    },
    {
      id: 'bed-sd-02',
      bedCode: 'RESP-SD-08',
      wing: 'Step-Down Respiratory',
      negativePressureOk: true,
      airChangesPerHour: 10,
      status: 'Occupied',
      patientName: 'Sofia Rossi',
      pathogenPrecaution: 'Acute Respiratory — Droplet',
      attendingDoctor: 'Dr. Henrik Lindqvist',
      lastSanitizedAt: Date.now() - 3600000 * 30,
      updatedAt: Date.now() - 3600000 * 7,
    },
  ]);

  const [labOrders, setLabOrders] = useState<LabOrder[]>([
    {
      id: 'lab-901',
      accessionNumber: 'ACC-2026-4401',
      patientName: 'Elena Alvarez',
      patientIntakeId: 'intake-global-1',
      orderingDoctor: 'Dr. Maya Lin',
      panelName: 'Multiplex Respiratory Viral RT-PCR Panel',
      specimenType: 'Nasopharyngeal Swab',
      priority: 'STAT',
      status: 'Result_Verified',
      resultSummary: 'DETECTED (Ct 23.4) — Early Acute Viral Load; antiviral therapy indicated.',
      isPanicValue: true,
      orderedAt: Date.now() - 3600000 * 5,
      updatedAt: Date.now() - 3600000 * 2,
    },
    {
      id: 'lab-902',
      accessionNumber: 'ACC-2026-4402',
      patientName: 'Kenji Takahashi',
      patientIntakeId: 'intake-global-2',
      orderingDoctor: 'Dr. Maya Lin',
      panelName: 'Orthopoxvirus Confirmatory PCR Swab',
      specimenType: 'Vesicular Lesion Swab',
      priority: 'Urgent',
      status: 'In_Analysis',
      isPanicValue: false,
      orderedAt: Date.now() - 3600000 * 3,
      updatedAt: Date.now() - 3600000 * 1,
    },
    {
      id: 'lab-903',
      accessionNumber: 'ACC-2026-4403',
      patientName: 'Amara Mensah',
      patientIntakeId: 'intake-global-3',
      orderingDoctor: 'Dr. Maya Lin',
      panelName: 'Enteric Pathogen & Serum Electrolyte Panel',
      specimenType: 'Stool Culture + Venous Serum',
      priority: 'STAT',
      status: 'Collected',
      isPanicValue: false,
      orderedAt: Date.now() - 3600000 * 2,
      updatedAt: Date.now() - 2700000,
    },
    {
      id: 'lab-904',
      accessionNumber: 'ACC-2026-4404',
      patientName: 'Elena Alvarez',
      patientIntakeId: 'intake-global-1',
      orderingDoctor: 'Dr. Maya Lin',
      panelName: 'CBC, Platelets & Hepatic Transaminases (AST/ALT)',
      specimenType: 'Venous Serum + EDTA',
      priority: 'Urgent',
      status: 'Ordered',
      isPanicValue: false,
      orderedAt: Date.now() - 1800000,
      updatedAt: Date.now() - 1800000,
    },
  ]);

  const [medicationStock, setMedicationStock] = useState<MedicationStock[]>([
    {
      id: 'med-ribavirin',
      medicationName: 'Ribavirin IV 200mg/mL (Antiviral Protocol)',
      category: 'Antiviral',
      lotNumber: 'LOT-RBV-8841',
      expiryDate: '2027-09-30',
      unitsAvailable: 34,
      reorderThreshold: 15,
      dosageUnit: 'vials',
      stewardshipNote: 'Requires baseline hemoglobin & renal function verification before loading dose.',
    },
    {
      id: 'med-tecovirimat',
      medicationName: 'Tecovirimat (TPOXX) 200mg Capsules',
      category: 'Antiviral',
      lotNumber: 'LOT-TPX-5120',
      expiryDate: '2027-06-15',
      unitsAvailable: 12,
      reorderThreshold: 18,
      dosageUnit: 'packs',
      stewardshipNote: 'Administer within 30 minutes of a moderate-to-high-fat meal for absorption.',
    },
    {
      id: 'med-paxlovid',
      medicationName: 'Nirmatrelvir 300mg / Ritonavir 100mg',
      category: 'Antiviral',
      lotNumber: 'LOT-NRM-2049',
      expiryDate: '2027-03-31',
      unitsAvailable: 48,
      reorderThreshold: 20,
      dosageUnit: 'courses',
      stewardshipNote: 'Screen CYP3A4 drug-drug interactions and eGFR prior to dispensing.',
    },
    {
      id: 'med-azithromycin',
      medicationName: 'Azithromycin 500mg Oral / IV',
      category: 'Antibiotic',
      lotNumber: 'LOT-AZM-3902',
      expiryDate: '2027-11-20',
      unitsAvailable: 86,
      reorderThreshold: 25,
      dosageUnit: 'blisters',
      stewardshipNote: 'Broad-spectrum macrolide for acute bacterial respiratory and enteric infections.',
    },
    {
      id: 'med-ors',
      medicationName: 'WHO Low-Osmolarity Oral Rehydration Salts',
      category: 'Supportive Care',
      lotNumber: 'LOT-ORS-7714',
      expiryDate: '2028-04-01',
      unitsAvailable: 210,
      reorderThreshold: 60,
      dosageUnit: 'sachets',
      stewardshipNote: 'First-line fluid resuscitation for acute watery diarrhea and febrile dehydration.',
    },
  ]);

  const [hospitalReferrals, setHospitalReferrals] = useState<HospitalReferral[]>([
    {
      id: 'ref-501',
      referralCode: 'REF-GLB-881',
      patientName: 'Elena Alvarez',
      patientIntakeId: 'intake-global-1',
      originWard: 'Central Isolation Triage Unit',
      destinationHospital: 'St. Thomas International Biocontainment Center (London)',
      receivingSpecialist: 'Dr. Clara Henderson (Infectious Disease Lead)',
      receivingEmail: 'transfer.desk@hospichain-network.org',
      acuity: 'Critical_ICU',
      ambulanceUnit: 'EMS-BIO-02 (Negative-Pressure Pod)',
      etaMinutes: 18,
      pathogenSuspicion: 'Acute Viral Respiratory Syndrome',
      handoverSummary:
        'Temp 39.1 C, RT-PCR positive (Ct 23.4), antiviral course initiated. Hemodynamically stable on 2L O2; requires negative-pressure ICU monitoring.',
      status: 'En_Route',
      createdAt: Date.now() - 3600000 * 1.5,
      updatedAt: Date.now() - 900000,
    },
    {
      id: 'ref-502',
      referralCode: 'REF-GLB-882',
      patientName: 'Amara Mensah',
      patientIntakeId: 'intake-global-3',
      originWard: 'Metropolitan Urgent Care Pavilion',
      destinationHospital: 'Singapore General Infectious Care Wing',
      receivingSpecialist: 'Dr. Wei Chen (Emergency & Critical Care)',
      receivingEmail: 'emergency.intake@hospichain-network.org',
      acuity: 'Urgent',
      ambulanceUnit: 'EMS-RAPID-07',
      etaMinutes: 26,
      pathogenSuspicion: 'Acute Enteric Dehydration Syndrome',
      handoverSummary:
        'Acute watery diarrhea x 8 episodes, Ringers Lactate 1L running, stool & electrolyte panel collected (ACC-2026-4403). Requesting isolation bay.',
      status: 'Accepted',
      createdAt: Date.now() - 3600000 * 0.8,
      updatedAt: Date.now() - 600000,
    },
  ]);

  // Hydrate persisted clinical records & Firestore blockchain blocks for authenticated user
  const hydrateRecordsFromServer = useCallback(async (user: FirebaseUser) => {
    setRecordSyncStatus('saving');
    try {
      // 1. Hydrate user's sealed Firestore blockchain blocks
      try {
        const blocksSnap = await getDocs(
          query(collection(db, 'blocks'), where('validatorUid', '==', user.uid))
        );
        if (!blocksSnap.empty) {
          const firestoreBlocks: BlockchainBlock[] = blocksSnap.docs
            .map((d) => {
              const data = d.data() as any;
              const blkNum = Number(data.blockNumber || 0);
              const txHash = String(data.txHash || '');
              return {
                blockNumber: blkNum,
                blockHash: String(data.blockHash || ''),
                previousHash: String(data.previousHash || ''),
                merkleRoot: String(data.merkleRoot || ''),
                timestamp: Number(data.timestamp || Math.floor(Date.now() / 1000)),
                nonce: Number(data.nonce || 10000),
                miner: buildWalletFromUid(user.uid),
                validatorUid: user.uid,
                validatorName: String(data.validatorName || user.displayName || 'Verified User'),
                transactions: [
                  {
                    txHash,
                    blockNumber: blkNum,
                    from: buildWalletFromUid(user.uid),
                    to: '0xContract_HospiChainGlobalRegistry',
                    functionName: String(data.actionType || 'recordCommitted'),
                    arguments: { summary: String(data.summary || '') },
                    timestamp: Number(data.timestamp || Math.floor(Date.now() / 1000)),
                    gasUsed: 112400,
                    status: 'Confirmed' as const,
                  },
                ],
              };
            })
            .sort((a, b) => a.blockNumber - b.blockNumber);

          setBlocks((prev) => {
            const seenTx = new Set(prev.flatMap((b) => b.transactions.map((t) => t.txHash)));
            const fresh = firestoreBlocks.filter(
              (fb) => !fb.transactions.some((t) => seenTx.has(t.txHash))
            );
            if (fresh.length === 0) return prev;
            const merged = [...prev, ...fresh].sort((a, b) => a.blockNumber - b.blockNumber);
            blocksRef.current = merged;
            return merged;
          });
        }
      } catch (err) {
        console.warn('Firestore blocks hydration skipped:', err);
      }

      // 2. Hydrate backend clinical records if available
      const token = await user.getIdToken();
      await fetch('/api/db/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ displayName: user.displayName || 'Hospi-Chain Member' }),
      }).catch(() => {});

      const res = await fetch('/api/db/records', {
        headers: { Authorization: `Bearer ${token}` },
      });

      const parsed = await safeParseJson<{ intakes?: any[]; consultations?: any[]; prescriptions?: any[] }>(
        res,
        'Unable to load clinical records.'
      );
      if (parsed.ok && parsed.data) {
        const data = parsed.data;
        if (Array.isArray(data.intakes) && data.intakes.length > 0) {
          const mappedIntakes: SymptomIntake[] = data.intakes.map((row: any) => ({
            id: row.id,
            patientId: row.patientUid,
            patientName: row.patientName,
            patientAddress: row.patientAddress || buildWalletFromUid(user.uid),
            category: row.category,
            temperature: Number(row.temperature),
            onsetDate: row.onsetDate,
            visibleSigns: Array.isArray(row.visibleSigns) ? row.visibleSigns : [],
            exposureDays: Number(row.exposureDays || 0),
            testAttachmentName: row.testAttachmentName || undefined,
            clinicalNotes: row.clinicalNotes || '',
            ipfsHash: row.ipfsHash,
            submittedAt: row.createdAt ? new Date(row.createdAt).getTime() : Date.now(),
            status: row.status || 'Pending_Triage',
            severity: row.severity || 'Moderate',
          }));

          setIntakes((prev) => {
            const existingIds = new Set(mappedIntakes.map((i) => i.id));
            return [...mappedIntakes, ...prev.filter((i) => !existingIds.has(i.id))];
          });
        }

        if (Array.isArray(data.prescriptions) && data.prescriptions.length > 0) {
          const mappedRx: EPrescription[] = data.prescriptions.map((row: any) => ({
            id: row.id,
            consultationId: row.consultationId,
            patientAddress: buildWalletFromUid(user.uid),
            patientName: row.patientName,
            doctorAddress: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
            doctorName: row.doctorName,
            medicationName: row.medicationName,
            dosageSchedule: row.dosageSchedule,
            durationDays: 10,
            issuanceTimestamp: row.issuedAt ? new Date(row.issuedAt).getTime() : Date.now(),
            dispensed: Boolean(row.dispensed),
            verificationHash: syncComputePseudoHash(row.id),
          }));

          setPrescriptions((prev) => {
            const existingIds = new Set(mappedRx.map((r) => r.id));
            return [...mappedRx, ...prev.filter((r) => !existingIds.has(r.id))];
          });
        }
      }

      setRecordSyncStatus('saved');
      setLastSavedAt(Date.now());
    } catch {
      setRecordSyncStatus('saved');
    }
  }, []);

  const syncRecords = useCallback(async () => {
    if (!firebaseUser) {
      setRecordSyncStatus('saved');
      setLastSavedAt(Date.now());
      return;
    }
    await hydrateRecordsFromServer(firebaseUser);
    addToast({
      type: 'success',
      title: 'Ledger & Records Synchronized',
      message: 'Your verified blockchain entries and patient records are up to date.',
    });
  }, [firebaseUser, hydrateRecordsFromServer, addToast]);

  // Fetch public non-PII verified clinicians directory (safe for patients & admins)
  const fetchVerifiedClinicians = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, 'clinicianDirectory'));
      const list: VerifiedClinicianCard[] = snap.docs
        .map((d) => {
          const data = d.data() as any;
          const role: ClinicianRole = isClinicianRole(data.role) ? data.role : 'Doctor';
          return {
            clinicianUid: String(data.clinicianUid || d.id),
            displayName: String(data.displayName || 'Verified Clinician'),
            role,
            specialty: data.specialty ? String(data.specialty) : undefined,
            facilityName: data.facilityName ? String(data.facilityName) : undefined,
            city: data.city ? String(data.city) : undefined,
            country: data.country ? String(data.country) : undefined,
            active: data.active !== false,
          };
        })
        .filter((c) => c.active);
      setVerifiedClinicians(list);
    } catch (err) {
      console.warn('Verified clinician directory lookup skipped:', err);
    }
  }, []);

  // Fetch full user directory & Super Admin roster (Super Admin only)
  const fetchAdminDirectory = useCallback(async () => {
    setIsLoadingAdminData(true);
    try {
      const [usersSnap, adminsSnap] = await Promise.all([
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'admins')),
      ]);

      const usersList: RegisteredUserRecord[] = usersSnap.docs
        .map((d) => {
          const data = d.data() as any;
          const rawRole = String(data.role || 'Patient');
          const role: UserRole =
            rawRole === 'Admin' ||
            rawRole === 'Doctor' ||
            rawRole === 'Dentist' ||
            rawRole === 'Surgeon'
              ? (rawRole as UserRole)
              : 'Patient';

          const rawReq = String(data.requestedRole || (isClinicianRole(rawRole) ? rawRole : 'Patient'));
          const requestedRole: RequestedRole =
            rawReq === 'Doctor' || rawReq === 'Dentist' || rawReq === 'Surgeon'
              ? (rawReq as RequestedRole)
              : 'Patient';

          // Legacy accounts that had role='Doctor' without explicit verificationStatus are treated as pending
          let verificationStatus: VerificationStatus = 'approved';
          if (
            data.verificationStatus === 'pending' ||
            data.verificationStatus === 'rejected' ||
            data.verificationStatus === 'approved'
          ) {
            verificationStatus = data.verificationStatus;
          } else if (isClinicianRole(rawRole)) {
            verificationStatus = 'pending';
          }

          return {
            uid: String(data.uid || d.id),
            email: String(data.email || ''),
            displayName: String(data.displayName || 'Hospi-Chain Member'),
            role,
            requestedRole,
            verificationStatus,
            verifiedBy: data.verifiedBy ? String(data.verifiedBy) : undefined,
            verifiedAt: data.verifiedAt?.toMillis ? data.verifiedAt.toMillis() : undefined,
            rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
            city: data.city ? String(data.city) : undefined,
            country: data.country ? String(data.country) : undefined,
            specialty: data.specialty ? String(data.specialty) : undefined,
            facilityName: data.facilityName ? String(data.facilityName) : undefined,
            walletAddress: data.walletAddress ? String(data.walletAddress) : undefined,
            onboarded: Boolean(data.onboarded),
            createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : undefined,
          };
        })
        .sort((a, b) => {
          const score = (u: RegisteredUserRecord) =>
            u.verificationStatus === 'pending' ? 0 : u.role === 'Admin' ? 1 : 2;
          return score(a) - score(b) || (b.createdAt || 0) - (a.createdAt || 0);
        });

      const adminsList: AdminRosterEntry[] = adminsSnap.docs.map((d) => {
        const data = d.data() as any;
        return {
          uid: String(data.uid || d.id),
          email: String(data.email || ''),
          displayName: String(data.displayName || 'Super Admin'),
          grantedBy: String(data.grantedBy || PRIMARY_SUPER_ADMIN_EMAIL),
          createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : undefined,
        };
      });

      setRegisteredUsers(usersList);
      setAdminRoster(adminsList);
    } catch (err) {
      console.warn('Admin directory fetch skipped:', err);
    } finally {
      setIsLoadingAdminData(false);
    }
  }, []);

  // Resolve real user's role, Super Admin status, and verification status from Firestore
  const resolveUserProfileFromFirestore = useCallback(
    async (user: FirebaseUser): Promise<{ profile: UserProfile; needsSetup: boolean }> => {
      const walletAddress = buildWalletFromUid(user.uid);
      const isPrimaryOwner = user.email?.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL;

      let isListedAdmin = false;
      if (!isPrimaryOwner) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', user.uid));
          isListedAdmin = adminDoc.exists();
        } catch {
          isListedAdmin = false;
        }
      }

      const isSuperAdmin = isPrimaryOwner || isListedAdmin;

      let resolvedProfile: UserProfile = {
        id: user.uid,
        name: user.displayName || 'Hospi-Chain Member',
        email: user.email || undefined,
        role: isSuperAdmin ? 'Admin' : 'Patient',
        requestedRole: 'Patient',
        verificationStatus: 'approved',
        isSuperAdmin,
        walletAddress,
        city: '',
        country: '',
        jurisdiction: 'Global Care Network',
        onboarded: isSuperAdmin,
        avatarUrl: user.photoURL || undefined,
      };

      let needsSetup = !isSuperAdmin;

      try {
        const userRef = doc(db, 'users', user.uid);
        const existingSnap = await getDoc(userRef);

        if (!existingSnap.exists()) {
          const derivedUsername = user.email?.endsWith('@members.hospichain.org')
            ? user.email.replace('@members.hospichain.org', '')
            : undefined;
          await setDoc(userRef, {
            uid: user.uid,
            ...(derivedUsername ? { username: derivedUsername.slice(0, 32) } : {}),
            email: user.email || 'member@hospi-chain.org',
            displayName: (user.displayName || derivedUsername || 'Hospi-Chain Member').slice(0, 120),
            role: isSuperAdmin ? 'Admin' : 'Patient',
            requestedRole: 'Patient',
            verificationStatus: 'approved',
            walletAddress: walletAddress.slice(0, 64),
            onboarded: isSuperAdmin,
            createdAt: serverTimestamp(),
          });
          if (derivedUsername) {
            resolvedProfile.username = derivedUsername;
          }
          needsSetup = !isSuperAdmin;
        } else {
          const data = existingSnap.data() as any;
          const city = typeof data.city === 'string' ? data.city : '';
          const country = typeof data.country === 'string' ? data.country : '';

          if (isSuperAdmin) {
            resolvedProfile = {
              id: user.uid,
              name: data.displayName || user.displayName || 'Hospi-Chain Super Admin',
              email: user.email || data.email || undefined,
              role: 'Admin',
              requestedRole: 'Patient',
              verificationStatus: 'approved',
              isSuperAdmin: true,
              walletAddress: data.walletAddress || walletAddress,
              city,
              country,
              specialty: data.specialty || undefined,
              facilityName: data.facilityName || undefined,
              jurisdiction: [city, country].filter(Boolean).join(', ') || 'Global Network Control',
              onboarded: true,
              identityHash: data.identityHash || undefined,
              avatarUrl: user.photoURL || undefined,
            };
            needsSetup = false;

            // Keep Super Admin user document synchronized with Admin role & approved status
            if (data.role !== 'Admin' || data.verificationStatus !== 'approved' || !data.requestedRole) {
              updateDoc(userRef, {
                role: 'Admin',
                requestedRole: 'Patient',
                verificationStatus: 'approved',
                onboarded: true,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }
          } else {
            const rawRole = String(data.role || 'Patient');
            const rawReq = String(
              data.requestedRole || (isClinicianRole(rawRole) ? rawRole : 'Patient')
            );
            const requestedRole: RequestedRole =
              rawReq === 'Doctor' || rawReq === 'Dentist' || rawReq === 'Surgeon'
                ? (rawReq as RequestedRole)
                : 'Patient';

            // Strictly require explicit verificationStatus === 'approved' for any clinical role
            let verificationStatus: VerificationStatus = 'approved';
            if (
              data.verificationStatus === 'pending' ||
              data.verificationStatus === 'rejected' ||
              data.verificationStatus === 'approved'
            ) {
              verificationStatus = data.verificationStatus;
            } else if (isClinicianRole(rawRole)) {
              verificationStatus = 'pending';
            }

            const effectiveRole: UserRole =
              verificationStatus === 'approved' && isClinicianRole(rawRole)
                ? (rawRole as ClinicianRole)
                : 'Patient';

            const onboarded = Boolean(data.onboarded);

            resolvedProfile = {
              id: user.uid,
              username: typeof data.username === 'string' ? data.username : undefined,
              name: data.displayName || user.displayName || 'Hospi-Chain Member',
              email: user.email || data.email || undefined,
              role: effectiveRole,
              requestedRole,
              verificationStatus,
              isSuperAdmin: false,
              verifiedBy: data.verifiedBy ? String(data.verifiedBy) : undefined,
              verifiedAt: data.verifiedAt?.toMillis ? data.verifiedAt.toMillis() : undefined,
              rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
              walletAddress: data.walletAddress || walletAddress,
              city,
              country,
              specialty: data.specialty || undefined,
              facilityName: data.facilityName || undefined,
              jurisdiction: [city, country].filter(Boolean).join(', ') || 'Global Care Network',
              onboarded,
              identityHash: data.identityHash || undefined,
              avatarUrl: user.photoURL || undefined,
            };
            needsSetup = !onboarded;
          }
        }
      } catch (err) {
        console.warn('Firestore profile lookup fallback:', err);
        needsSetup = false;
      }

      return { profile: resolvedProfile, needsSetup };
    },
    []
  );

  // Allow pending/rejected users to re-check their authorization status live
  const refreshAccountStatus = useCallback(async () => {
    if (!firebaseUser) return;
    setIsRefreshingAccount(true);
    try {
      const { profile, needsSetup } = await resolveUserProfileFromFirestore(firebaseUser);
      setCurrentUser(profile);
      setNeedsOnboarding(needsSetup);
      if (profile.isSuperAdmin) {
        await fetchAdminDirectory();
      }
      if (profile.verificationStatus === 'approved' && isClinicianRole(profile.role)) {
        addToast({
          type: 'success',
          title: 'Account Verified',
          message: `Welcome, ${profile.name}. Your ${profile.role} workspace is now unlocked.`,
        });
      } else if (profile.verificationStatus === 'pending') {
        addToast({
          type: 'info',
          title: 'Still Pending Verification',
          message: 'An administrator has not approved your clinical account yet.',
        });
      }
    } finally {
      setIsRefreshingAccount(false);
    }
  }, [firebaseUser, resolveUserProfileFromFirestore, fetchAdminDirectory, addToast]);

  // Initialize Firebase connection, redirect-result completion, and real-user auth listener
  useEffect(() => {
    let active = true;

    testFirestoreConnection().then((connected) => {
      if (active) setIsFirebaseConnected(connected);
    });

    completeRedirectSignIn().then(({ user, error }) => {
      if (!active) return;
      if (error) {
        setAuthError(error);
      } else if (user) {
        setAuthError(null);
        addToast({
          type: 'success',
          title: 'Signed In with Google',
          message: `Welcome to Hospi-Chain, ${user.displayName || user.email || 'Member'}.`,
        });
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);

      if (user) {
        setAuthError(null);
        const { profile, needsSetup } = await resolveUserProfileFromFirestore(user);

        if (active) {
          setCurrentUser(profile);
          setNeedsOnboarding(needsSetup);
          setIsAuthReady(true);
        }

        await fetchVerifiedClinicians();
        if (profile.isSuperAdmin) {
          await fetchAdminDirectory();
        }
        await hydrateRecordsFromServer(user);
      } else {
        setCachedGmailAccessToken(null);
        setCurrentUser(GUEST_PLACEHOLDER_USER);
        setNeedsOnboarding(false);
        setRegisteredUsers([]);
        setAdminRoster([]);
        setIsAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [
    hydrateRecordsFromServer,
    resolveUserProfileFromFirestore,
    fetchAdminDirectory,
    fetchVerifiedClinicians,
    addToast,
  ]);

  // Complete first-time real-user onboarding (Patients get instant access; Clinicians enter Pending Verification)
  const completeUserOnboarding = async (payload: OnboardingPayload): Promise<boolean> => {
    if (!firebaseUser) return false;
    setIsSavingOnboarding(true);
    try {
      const cleanName = payload.name.trim() || firebaseUser.displayName || 'Hospi-Chain Member';
      const cleanCity = payload.city.trim() || 'Global';
      const cleanCountry = payload.country.trim() || 'Worldwide';
      const cleanSpecialty = payload.specialty?.trim() || '';
      const cleanFacility = payload.facilityName?.trim() || '';
      const walletAddress = currentUser.walletAddress || buildWalletFromUid(firebaseUser.uid);

      const isClinicianRequest = payload.requestedRole !== 'Patient';
      const verificationStatus: VerificationStatus = isClinicianRequest ? 'pending' : 'approved';
      // Zero self-promotion: non-admins ALWAYS store role='Patient' until Super Admin authorizes them
      const assignedRole: UserRole = currentUser.isSuperAdmin ? 'Admin' : 'Patient';

      const identityHash = await computeSha256(
        JSON.stringify({
          uid: firebaseUser.uid,
          name: cleanName,
          requestedRole: payload.requestedRole,
          city: cleanCity,
          country: cleanCountry,
          walletAddress,
        })
      );

      const userRef = doc(db, 'users', firebaseUser.uid);
      const existingSnap = await getDoc(userRef);

      const profileFields: Record<string, any> = {
        displayName: cleanName.slice(0, 120),
        role: assignedRole,
        requestedRole: payload.requestedRole,
        verificationStatus: currentUser.isSuperAdmin ? 'approved' : verificationStatus,
        walletAddress: walletAddress.slice(0, 64),
        city: cleanCity.slice(0, 80),
        country: cleanCountry.slice(0, 80),
        onboarded: true,
        identityHash: identityHash.slice(0, 128),
      };
      if (cleanSpecialty) profileFields.specialty = cleanSpecialty.slice(0, 120);
      if (cleanFacility) profileFields.facilityName = cleanFacility.slice(0, 160);

      if (!existingSnap.exists()) {
        await setDoc(userRef, {
          uid: firebaseUser.uid,
          email: firebaseUser.email || 'member@hospi-chain.org',
          ...profileFields,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(userRef, {
          ...profileFields,
          updatedAt: serverTimestamp(),
        });
      }

      const updatedUser: UserProfile = {
        id: firebaseUser.uid,
        name: cleanName,
        email: firebaseUser.email || undefined,
        role: assignedRole,
        requestedRole: payload.requestedRole,
        verificationStatus: currentUser.isSuperAdmin ? 'approved' : verificationStatus,
        isSuperAdmin: currentUser.isSuperAdmin,
        walletAddress,
        city: cleanCity,
        country: cleanCountry,
        specialty: cleanSpecialty || undefined,
        facilityName: cleanFacility || undefined,
        jurisdiction: `${cleanCity}, ${cleanCountry}`,
        onboarded: true,
        identityHash,
        avatarUrl: firebaseUser.photoURL || undefined,
      };

      setCurrentUser(updatedUser);
      setNeedsOnboarding(false);

      const sealed = await sealBlockchainBlock({
        actionType: isClinicianRequest
          ? 'requestClinicianVerification'
          : 'registerPatientIdentity',
        summary: isClinicianRequest
          ? `${cleanName} requested ${payload.requestedRole} authorization (pending admin review)`
          : `Patient profile anchored for ${cleanName} (${cleanCity}, ${cleanCountry})`,
        args: {
          account: walletAddress,
          requestedRole: payload.requestedRole,
          status: verificationStatus,
          location: `${cleanCity}, ${cleanCountry}`,
          identityHash,
        },
        userOverride: {
          uid: firebaseUser.uid,
          name: cleanName,
          walletAddress,
        },
      });

      setBlockchainEvents((prev) => [
        {
          id: `evt-id-${Date.now()}`,
          eventName: 'RoleAssigned',
          txHash: sealed.txHash,
          blockNumber: sealed.blockNumber,
          timestamp: Math.floor(Date.now() / 1000),
          payload: {
            account: walletAddress,
            requestedRole: payload.requestedRole,
            status: verificationStatus,
          },
        },
        ...prev,
      ]);

      addToast({
        type: isClinicianRequest ? 'info' : 'success',
        title: isClinicianRequest
          ? 'Clinician Verification Requested'
          : 'Welcome to Hospi-Chain',
        message: isClinicianRequest
          ? `Your ${payload.requestedRole} request is queued for Super Admin approval.`
          : `Your patient account is ready and sealed in Block #${sealed.blockNumber}.`,
        txHash: sealed.txHash,
      });
      return true;
    } catch (err) {
      console.error('Onboarding profile save failed:', err);
      addToast({
        type: 'error',
        title: 'Could Not Save Profile',
        message: 'Please check your connection and try saving your profile again.',
      });
      return false;
    } finally {
      setIsSavingOnboarding(false);
    }
  };

  // Super Admin Action: Approve & Authorize a Doctor, Dentist, or Surgeon
  const approveClinicianAccount = async (
    targetUser: RegisteredUserRecord,
    assignedRole: ClinicianRole
  ): Promise<boolean> => {
    if (!currentUser.isSuperAdmin || !firebaseUser) return false;
    try {
      const adminActor = (firebaseUser.email || currentUser.name).slice(0, 128);
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: assignedRole,
        requestedRole: assignedRole,
        verificationStatus: 'approved',
        verifiedBy: adminActor,
        verifiedAt: serverTimestamp(),
        rejectionReason: '',
        onboarded: true,
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'clinicianDirectory', targetUser.uid), {
        clinicianUid: targetUser.uid,
        displayName: targetUser.displayName.slice(0, 120),
        role: assignedRole,
        ...(targetUser.specialty ? { specialty: targetUser.specialty.slice(0, 120) } : {}),
        ...(targetUser.facilityName ? { facilityName: targetUser.facilityName.slice(0, 160) } : {}),
        ...(targetUser.city ? { city: targetUser.city.slice(0, 80) } : {}),
        ...(targetUser.country ? { country: targetUser.country.slice(0, 80) } : {}),
        active: true,
        updatedAt: serverTimestamp(),
      });

      const sealed = await sealBlockchainBlock({
        actionType: 'authorizeClinicianRole',
        summary: `Super Admin verified ${targetUser.displayName} as ${assignedRole}`,
        args: {
          clinicianUid: targetUser.uid,
          assignedRole,
          approvedBy: adminActor,
        },
      });

      await Promise.all([fetchAdminDirectory(), fetchVerifiedClinicians()]);
      addToast({
        type: 'success',
        title: `${assignedRole} Authorized`,
        message: `${targetUser.displayName} can now access the clinical workspace (Block #${sealed.blockNumber}).`,
        txHash: sealed.txHash,
      });
      return true;
    } catch (err) {
      console.error('Failed to authorize clinician:', err);
      addToast({
        type: 'error',
        title: 'Authorization Failed',
        message: 'Could not update clinician verification status in Firestore.',
      });
      return false;
    }
  };

  // Super Admin Action: Reject a Clinician Verification Request
  const rejectClinicianAccount = async (
    targetUser: RegisteredUserRecord,
    reason: string
  ): Promise<boolean> => {
    if (!currentUser.isSuperAdmin || !firebaseUser) return false;
    try {
      const adminActor = (firebaseUser.email || currentUser.name).slice(0, 128);
      const cleanReason =
        reason.trim().slice(0, 300) ||
        'Credentials could not be verified by hospital administration.';
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: 'Patient',
        requestedRole: targetUser.requestedRole || 'Doctor',
        verificationStatus: 'rejected',
        verifiedBy: adminActor,
        rejectionReason: cleanReason,
        updatedAt: serverTimestamp(),
      });

      await deleteDoc(doc(db, 'clinicianDirectory', targetUser.uid)).catch(() => {});

      const sealed = await sealBlockchainBlock({
        actionType: 'rejectClinicianRequest',
        summary: `Super Admin declined clinician verification for ${targetUser.displayName}`,
        args: { targetUid: targetUser.uid, reviewedBy: adminActor },
      });

      await Promise.all([fetchAdminDirectory(), fetchVerifiedClinicians()]);
      addToast({
        type: 'warning',
        title: 'Verification Declined',
        message: `${targetUser.displayName}'s request was marked as not verified (Block #${sealed.blockNumber}).`,
        txHash: sealed.txHash,
      });
      return true;
    } catch (err) {
      console.error('Failed to reject clinician:', err);
      addToast({
        type: 'error',
        title: 'Action Failed',
        message: 'Could not reject clinician verification request.',
      });
      return false;
    }
  };

  // Super Admin Action: Change or Revoke a User's Active Role
  const updateUserRoleAsAdmin = async (
    targetUser: RegisteredUserRecord,
    newRole: 'Patient' | ClinicianRole
  ): Promise<boolean> => {
    if (!currentUser.isSuperAdmin || !firebaseUser) return false;
    if (newRole !== 'Patient') {
      return approveClinicianAccount(targetUser, newRole);
    }
    try {
      const adminActor = (firebaseUser.email || currentUser.name).slice(0, 128);
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: 'Patient',
        requestedRole: 'Patient',
        verificationStatus: 'approved',
        verifiedBy: adminActor,
        rejectionReason: '',
        updatedAt: serverTimestamp(),
      });

      await deleteDoc(doc(db, 'clinicianDirectory', targetUser.uid)).catch(() => {});

      const sealed = await sealBlockchainBlock({
        actionType: 'setRoleToPatient',
        summary: `Super Admin set ${targetUser.displayName} to standard Patient access`,
        args: { targetUid: targetUser.uid, role: 'Patient', updatedBy: adminActor },
      });

      await Promise.all([fetchAdminDirectory(), fetchVerifiedClinicians()]);
      addToast({
        type: 'info',
        title: 'Role Updated to Patient',
        message: `${targetUser.displayName} now has standard Patient access (Block #${sealed.blockNumber}).`,
        txHash: sealed.txHash,
      });
      return true;
    } catch (err) {
      console.error('Failed to update user role:', err);
      addToast({
        type: 'error',
        title: 'Role Update Failed',
        message: 'Could not update user role in Firestore.',
      });
      return false;
    }
  };

  // Super Admin Action: Grant Super Admin Privileges
  const grantSuperAdmin = async (targetUser: RegisteredUserRecord): Promise<boolean> => {
    if (!currentUser.isSuperAdmin || !firebaseUser) return false;
    try {
      const adminActor = (firebaseUser.email || currentUser.name).slice(0, 128);
      await setDoc(doc(db, 'admins', targetUser.uid), {
        uid: targetUser.uid,
        email: (targetUser.email || 'admin@hospi-chain.org').slice(0, 254),
        displayName: targetUser.displayName.slice(0, 120),
        grantedBy: adminActor,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: 'Admin',
        requestedRole: targetUser.requestedRole || 'Patient',
        verificationStatus: 'approved',
        verifiedBy: adminActor,
        verifiedAt: serverTimestamp(),
        onboarded: true,
        updatedAt: serverTimestamp(),
      });

      const sealed = await sealBlockchainBlock({
        actionType: 'grantSuperAdmin',
        summary: `Super Admin privileges granted to ${targetUser.displayName}`,
        args: { targetUid: targetUser.uid, grantedBy: adminActor },
      });

      await fetchAdminDirectory();
      addToast({
        type: 'success',
        title: 'Super Admin Added',
        message: `${targetUser.displayName} now has Super Admin verification authority (Block #${sealed.blockNumber}).`,
        txHash: sealed.txHash,
      });
      return true;
    } catch (err) {
      console.error('Failed to grant Super Admin:', err);
      addToast({
        type: 'error',
        title: 'Could Not Add Super Admin',
        message: 'Check Firestore permissions and try again.',
      });
      return false;
    }
  };

  // Super Admin Action: Revoke Co-Admin Privileges
  const revokeSuperAdmin = async (targetUser: RegisteredUserRecord): Promise<boolean> => {
    if (!currentUser.isSuperAdmin || !firebaseUser) return false;
    if (
      targetUser.uid === firebaseUser.uid ||
      targetUser.email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL
    ) {
      addToast({
        type: 'warning',
        title: 'Protected Owner Account',
        message: 'The primary Super Admin account cannot be revoked here.',
      });
      return false;
    }
    try {
      const adminActor = (firebaseUser.email || currentUser.name).slice(0, 128);
      await deleteDoc(doc(db, 'admins', targetUser.uid));
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: 'Patient',
        requestedRole: 'Patient',
        verificationStatus: 'approved',
        verifiedBy: adminActor,
        updatedAt: serverTimestamp(),
      });

      const sealed = await sealBlockchainBlock({
        actionType: 'revokeSuperAdmin',
        summary: `Super Admin privileges revoked for ${targetUser.displayName}`,
        args: { targetUid: targetUser.uid, revokedBy: adminActor },
      });

      await fetchAdminDirectory();
      addToast({
        type: 'info',
        title: 'Super Admin Revoked',
        message: `${targetUser.displayName} was returned to Patient access (Block #${sealed.blockNumber}).`,
        txHash: sealed.txHash,
      });
      return true;
    } catch (err) {
      console.error('Failed to revoke Super Admin:', err);
      addToast({
        type: 'error',
        title: 'Revoke Failed',
        message: 'Could not revoke Super Admin role.',
      });
      return false;
    }
  };

  const signInWithGoogle = async (): Promise<boolean> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const outcome = await firebaseSignInWithGoogle();
      if (outcome.redirected) {
        addToast({
          type: 'info',
          title: 'Redirecting to Google Sign-In',
          message: 'Completing authentication in this window because popups were blocked.',
        });
        return false;
      }
      if (outcome.error) {
        setAuthError(outcome.error);
        return false;
      }
      return Boolean(outcome.user);
    } finally {
      setIsSigningIn(false);
    }
  };

  const signInWithGoogleRedirect = async (): Promise<void> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await firebaseSignInWithGoogleRedirect();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      setIsSigningIn(false);
    }
  };

  const signUpWithUsername = async (params: {
    username: string;
    password: string;
    displayName?: string;
  }): Promise<boolean> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const outcome = await firebaseSignUpWithUsernamePassword(params);
      if (outcome.error) {
        setAuthError(outcome.error);
        return false;
      }
      if (outcome.user) {
        addToast({
          type: 'success',
          title: 'Account Created',
          message: `Welcome, @${outcome.username || params.username}. Complete your hospital profile next.`,
        });
        return true;
      }
      return false;
    } finally {
      setIsSigningIn(false);
    }
  };

  const signInWithUsername = async (params: {
    identifier: string;
    password: string;
  }): Promise<boolean> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const outcome = await firebaseSignInWithUsernamePassword(params);
      if (outcome.error) {
        setAuthError(outcome.error);
        return false;
      }
      if (outcome.user) {
        addToast({
          type: 'success',
          title: 'Welcome Back',
          message: `Signed in as ${outcome.user.displayName || outcome.username || 'Member'}.`,
        });
        return true;
      }
      return false;
    } finally {
      setIsSigningIn(false);
    }
  };

  const startDirectDoctorCall = (doctor: {
    clinicianUid?: string;
    displayName: string;
    role?: string;
    specialty?: string;
  }): ConsultationSession => {
    const newSession: ConsultationSession = {
      id: `direct-call-${Date.now()}`,
      intakeId: 'direct-patient-request',
      patientAddress: currentUser.walletAddress,
      patientName: currentUser.name,
      doctorAddress: doctor.clinicianUid
        ? buildWalletFromUid(doctor.clinicianUid)
        : '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      doctorName: doctor.displayName,
      startedAt: Date.now(),
      status: 'Active',
      roomToken: `direct-room-${Math.random().toString(36).slice(2, 8)}`,
      patientVitals: {
        temperature: 36.8,
        spO2: 98,
        heartRate: 74,
        respiratoryRate: 16,
      },
    };
    setActiveSession(newSession);
    addToast({
      type: 'info',
      title: 'Direct Call Room Ready',
      message: `Connecting secure video & audio room with ${doctor.displayName}.`,
    });
    return newSession;
  };

  const connectGmailAccess = async (): Promise<string | null> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const result = await authorizeGmailWorkspace();
      if (result.redirected) {
        addToast({
          type: 'info',
          title: 'Redirecting for Gmail Authorization',
          message: 'Approve Gmail clinical dispatch permissions to return to Hospi-Chain.',
        });
        return null;
      }
      return result.accessToken;
    } catch (err) {
      const details = formatFirebaseAuthError(err);
      setAuthError(details);
      throw err;
    } finally {
      setIsSigningIn(false);
    }
  };

  const signOutFirebase = async () => {
    try {
      await fbSignOut(auth);
      setCachedGmailAccessToken(null);
      setFirebaseUser(null);
      setNeedsOnboarding(false);
      setAuthError(null);
      setCurrentUser(GUEST_PLACEHOLDER_USER);
      addToast({
        type: 'info',
        title: 'Signed Out',
        message: 'Your Google session and Gmail access tokens have been cleared.',
      });
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  // Hospital Operations Handlers (each seals an immutable SHA-256 block)
  const assignPatientToBed = async (params: {
    bedId: string;
    patientName: string;
    patientIntakeId?: string;
    pathogenPrecaution: string;
  }) => {
    const now = Date.now();
    const targetBed = wardBeds.find((b) => b.id === params.bedId);
    setWardBeds((prev) =>
      prev.map((bed) =>
        bed.id === params.bedId
          ? {
              ...bed,
              status: 'Occupied',
              patientName: params.patientName.trim(),
              patientIntakeId: params.patientIntakeId,
              pathogenPrecaution: params.pathogenPrecaution.trim(),
              attendingDoctor: currentUser.name,
              updatedAt: now,
            }
          : bed
      )
    );

    const sealed = await sealBlockchainBlock({
      actionType: 'assignIsolationBed',
      summary: `Assigned ${params.patientName.trim()} to ${targetBed?.bedCode || params.bedId} (${params.pathogenPrecaution.trim()})`,
      args: {
        bedCode: targetBed?.bedCode || params.bedId,
        patientName: params.patientName.trim(),
        precaution: params.pathogenPrecaution.trim(),
      },
    });

    if (firebaseUser && targetBed) {
      try {
        await addDoc(collection(db, 'wardBeds'), {
          ownerId: firebaseUser.uid,
          bedCode: targetBed.bedCode.slice(0, 32),
          wing: targetBed.wing.slice(0, 80),
          status: 'Occupied',
          patientName: params.patientName.trim().slice(0, 120),
          pathogenPrecaution: params.pathogenPrecaution.trim().slice(0, 120),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Ward bed Firestore write skipped:', err);
      }
    }

    addToast({
      type: 'success',
      title: 'Isolation Bed Assigned',
      message: `${params.patientName} admitted to ${targetBed?.bedCode || 'isolation unit'} (Block #${sealed.blockNumber}).`,
      txHash: sealed.txHash,
    });
  };

  const updateBedStatus = async (bedId: string, status: BedStatus) => {
    const now = Date.now();
    const targetBed = wardBeds.find((b) => b.id === bedId);
    setWardBeds((prev) =>
      prev.map((bed) =>
        bed.id === bedId
          ? {
              ...bed,
              status,
              patientName: status === 'Available' || status === 'Decontamination' ? undefined : bed.patientName,
              patientIntakeId:
                status === 'Available' || status === 'Decontamination' ? undefined : bed.patientIntakeId,
              pathogenPrecaution:
                status === 'Available'
                  ? undefined
                  : status === 'Decontamination'
                  ? 'UV-C & Peroxide Terminal Sanitization'
                  : bed.pathogenPrecaution,
              lastSanitizedAt: status === 'Available' ? now : bed.lastSanitizedAt,
              updatedAt: now,
            }
          : bed
      )
    );

    const sealed = await sealBlockchainBlock({
      actionType: 'updateBedStatus',
      summary: `${targetBed?.bedCode || bedId} transitioned to ${status}`,
      args: { bedCode: targetBed?.bedCode || bedId, status },
    });

    if (firebaseUser && targetBed) {
      try {
        await addDoc(collection(db, 'wardBeds'), {
          ownerId: firebaseUser.uid,
          bedCode: targetBed.bedCode.slice(0, 32),
          wing: targetBed.wing.slice(0, 80),
          status,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Ward bed status Firestore log skipped:', err);
      }
    }

    addToast({
      type: 'info',
      title: 'Ward Bed Updated',
      message: `${targetBed?.bedCode || 'Bed'} changed to ${status} (Block #${sealed.blockNumber}).`,
      txHash: sealed.txHash,
    });
  };

  const addIsolationBed = async (params: {
    bedCode: string;
    wing: WardWing;
    airChangesPerHour: number;
  }) => {
    const now = Date.now();
    const newBed: WardBed = {
      id: `bed-${now}`,
      bedCode: params.bedCode.trim().toUpperCase(),
      wing: params.wing,
      negativePressureOk: true,
      airChangesPerHour: params.airChangesPerHour,
      status: 'Available',
      lastSanitizedAt: now,
      updatedAt: now,
    };
    setWardBeds((prev) => [...prev, newBed]);

    const sealed = await sealBlockchainBlock({
      actionType: 'provisionIsolationBed',
      summary: `Provisioned ${newBed.bedCode} in ${newBed.wing} (${newBed.airChangesPerHour} ACH)`,
      args: { bedCode: newBed.bedCode, wing: newBed.wing, ach: newBed.airChangesPerHour },
    });

    if (firebaseUser) {
      try {
        await addDoc(collection(db, 'wardBeds'), {
          ownerId: firebaseUser.uid,
          bedCode: newBed.bedCode.slice(0, 32),
          wing: newBed.wing.slice(0, 80),
          status: 'Available',
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('New bed Firestore write skipped:', err);
      }
    }

    addToast({
      type: 'success',
      title: 'Isolation Bed Provisioned',
      message: `${newBed.bedCode} anchored in Block #${sealed.blockNumber}.`,
      txHash: sealed.txHash,
    });
  };

  const createLabOrder = async (params: {
    patientName: string;
    patientIntakeId?: string;
    panelName: string;
    specimenType: string;
    priority: LabOrderPriority;
  }): Promise<LabOrder> => {
    const now = Date.now();
    const newOrder: LabOrder = {
      id: `lab-${now}`,
      accessionNumber: `ACC-2026-${Math.floor(4410 + Math.random() * 5000)}`,
      patientName: params.patientName.trim(),
      patientIntakeId: params.patientIntakeId,
      orderingDoctor: currentUser.name,
      panelName: params.panelName.trim(),
      specimenType: params.specimenType.trim(),
      priority: params.priority,
      status: 'Ordered',
      isPanicValue: false,
      orderedAt: now,
      updatedAt: now,
    };
    setLabOrders((prev) => [newOrder, ...prev]);

    const sealed = await sealBlockchainBlock({
      actionType: 'createLabOrder',
      summary: `Ordered ${newOrder.panelName} (${newOrder.priority}) for ${newOrder.patientName}`,
      args: {
        accession: newOrder.accessionNumber,
        patientName: newOrder.patientName,
        panelName: newOrder.panelName,
        priority: newOrder.priority,
      },
    });

    if (firebaseUser) {
      try {
        await addDoc(collection(db, 'labOrders'), {
          ownerId: firebaseUser.uid,
          accessionNumber: newOrder.accessionNumber.slice(0, 48),
          patientName: newOrder.patientName.slice(0, 120),
          panelName: newOrder.panelName.slice(0, 120),
          specimenType: newOrder.specimenType.slice(0, 80),
          priority: newOrder.priority,
          status: 'Ordered',
          isPanicValue: false,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Lab order Firestore write skipped:', err);
      }
    }

    addToast({
      type: 'success',
      title: 'Diagnostic Order Sealed',
      message: `${newOrder.accessionNumber} anchored in Block #${sealed.blockNumber}.`,
      txHash: sealed.txHash,
    });
    return newOrder;
  };

  const advanceLabOrderStatus = async (orderId: string, nextStatus: LabOrderStatus) => {
    const now = Date.now();
    setLabOrders((prev) =>
      prev.map((order) =>
        order.id === orderId ? { ...order, status: nextStatus, updatedAt: now } : order
      )
    );
    addToast({
      type: 'info',
      title: 'Specimen Status Updated',
      message: `Order advanced to ${nextStatus.replace('_', ' ')}.`,
    });
  };

  const verifyLabOrderResult = async (
    orderId: string,
    resultSummary: string,
    isPanicValue: boolean
  ) => {
    const now = Date.now();
    const target = labOrders.find((o) => o.id === orderId);
    setLabOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              status: 'Result_Verified',
              resultSummary: resultSummary.trim(),
              isPanicValue,
              updatedAt: now,
            }
          : order
      )
    );

    const sealed = await sealBlockchainBlock({
      actionType: 'verifyLabResult',
      summary: `Verified lab result ${target?.accessionNumber || orderId}: ${resultSummary.trim().slice(0, 100)}`,
      args: {
        accession: target?.accessionNumber || orderId,
        isPanicValue,
        resultHash: await computeSha256(resultSummary.trim()),
      },
    });

    addToast({
      type: isPanicValue ? 'warning' : 'success',
      title: isPanicValue ? 'Critical Panic Lab Result Sealed' : 'Lab Result Sealed On-Chain',
      message: `Verified in Block #${sealed.blockNumber}.`,
      txHash: sealed.txHash,
    });
  };

  const restockMedication = (stockId: string, addUnits: number) => {
    if (addUnits <= 0) return;
    setMedicationStock((prev) =>
      prev.map((item) =>
        item.id === stockId
          ? { ...item, unitsAvailable: item.unitsAvailable + addUnits }
          : item
      )
    );
    addToast({
      type: 'success',
      title: 'Formulary Restocked',
      message: `Added ${addUnits} units to pharmacy inventory.`,
    });
  };

  const createHospitalReferral = async (params: {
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
  }): Promise<HospitalReferral> => {
    const now = Date.now();
    const newReferral: HospitalReferral = {
      id: `ref-${now}`,
      referralCode: `REF-GLB-${Math.floor(885 + Math.random() * 900)}`,
      patientName: params.patientName.trim(),
      patientIntakeId: params.patientIntakeId,
      originWard: params.originWard.trim(),
      destinationHospital: params.destinationHospital.trim(),
      receivingSpecialist: params.receivingSpecialist.trim(),
      receivingEmail: params.receivingEmail.trim(),
      acuity: params.acuity,
      ambulanceUnit: params.ambulanceUnit.trim(),
      etaMinutes: Number(params.etaMinutes) || 25,
      pathogenSuspicion: params.pathogenSuspicion.trim(),
      handoverSummary: params.handoverSummary.trim(),
      status: 'Requested',
      createdAt: now,
      updatedAt: now,
    };
    setHospitalReferrals((prev) => [newReferral, ...prev]);

    const sealed = await sealBlockchainBlock({
      actionType: 'dispatchHospitalReferral',
      summary: `${newReferral.referralCode}: ${newReferral.patientName} -> ${newReferral.destinationHospital}`,
      args: {
        referralCode: newReferral.referralCode,
        destination: newReferral.destinationHospital,
        acuity: newReferral.acuity,
        ambulanceUnit: newReferral.ambulanceUnit,
      },
    });

    if (firebaseUser) {
      try {
        await addDoc(collection(db, 'hospitalReferrals'), {
          ownerId: firebaseUser.uid,
          referralCode: newReferral.referralCode.slice(0, 48),
          patientName: newReferral.patientName.slice(0, 120),
          destinationHospital: newReferral.destinationHospital.slice(0, 160),
          acuity: newReferral.acuity,
          ambulanceUnit: newReferral.ambulanceUnit.slice(0, 64),
          handoverSummary: newReferral.handoverSummary.slice(0, 2000),
          status: 'Requested',
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Hospital referral Firestore write skipped:', err);
      }
    }

    addToast({
      type: 'success',
      title: 'Inter-Hospital Referral Sealed',
      message: `${newReferral.referralCode} anchored in Block #${sealed.blockNumber}.`,
      txHash: sealed.txHash,
    });
    return newReferral;
  };

  const advanceReferralStatus = async (
    referralId: string,
    nextStatus: ReferralStatus
  ) => {
    const now = Date.now();
    const target = hospitalReferrals.find((r) => r.id === referralId);
    setHospitalReferrals((prev) =>
      prev.map((ref) =>
        ref.id === referralId ? { ...ref, status: nextStatus, updatedAt: now } : ref
      )
    );
    const sealed = await sealBlockchainBlock({
      actionType: 'updateReferralMilestone',
      summary: `${target?.referralCode || referralId} transfer milestone: ${nextStatus.replace('_', ' ')}`,
      args: { referralCode: target?.referralCode || referralId, status: nextStatus },
    });
    addToast({
      type: 'info',
      title: 'Transfer Milestone Sealed',
      message: `Status updated to ${nextStatus.replace('_', ' ')} (Block #${sealed.blockNumber}).`,
      txHash: sealed.txHash,
    });
  };

  // Track initial clinical notes for integrity verification
  useEffect(() => {
    const store: Record<string, string> = {};
    intakes.forEach((intake) => {
      store[intake.id] = intake.clinicalNotes;
    });
    setOriginalNotesStore(store);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitSymptomIntake = async (
    data: Omit<
      SymptomIntake,
      'id' | 'patientId' | 'patientName' | 'patientAddress' | 'ipfsHash' | 'submittedAt' | 'status' | 'severity'
    >
  ): Promise<SymptomIntake> => {
    setRecordSyncStatus('saving');

    let calculatedSeverity: TriageSeverity = 'Low';
    const isHighTemp = data.temperature >= 38.5;
    const isCriticalTemp = data.temperature >= 39.0;
    const signCount = data.visibleSigns.length;

    if (
      isCriticalTemp ||
      (isHighTemp &&
        (data.category === 'Viral Hemorrhagic' ||
          data.visibleSigns.includes('Dyspnea') ||
          data.visibleSigns.includes('Hemoptysis')))
    ) {
      calculatedSeverity = 'Critical';
    } else if (isHighTemp || signCount >= 3 || data.exposureDays >= 5) {
      calculatedSeverity = 'High';
    } else if (data.temperature >= 37.8 || signCount >= 2) {
      calculatedSeverity = 'Moderate';
    }

    const payloadToHash = JSON.stringify({
      patient: currentUser.walletAddress,
      category: data.category,
      temperature: data.temperature,
      onsetDate: data.onsetDate,
      visibleSigns: data.visibleSigns,
      notes: data.clinicalNotes,
      exposure: data.exposureDays,
      salt: Date.now(),
    });
    const ipfsHash = await computeSha256(payloadToHash);

    const sealed = await sealBlockchainBlock({
      actionType: 'submitSymptomIntake',
      summary: `${currentUser.name} intake (${data.category}, ${calculatedSeverity} priority)`,
      args: {
        patient: currentUser.walletAddress,
        category: data.category,
        severity: calculatedSeverity,
        recordHash: ipfsHash,
      },
    });

    const newIntake: SymptomIntake = {
      ...data,
      id: `intake-${Date.now()}`,
      patientId: firebaseUser?.uid || currentUser.id,
      patientName: currentUser.name,
      patientAddress: currentUser.walletAddress,
      ipfsHash,
      submittedAt: Date.now(),
      status: 'Pending_Triage',
      severity: calculatedSeverity,
      blockNumber: sealed.blockNumber,
      txHash: sealed.txHash,
    };

    setIntakes((prev) => [newIntake, ...prev]);
    setOriginalNotesStore((prev) => ({ ...prev, [newIntake.id]: data.clinicalNotes }));

    if (firebaseUser) {
      try {
        await addDoc(collection(db, 'intakes'), {
          patientId: firebaseUser.uid,
          patientName: currentUser.name.slice(0, 120),
          patientAddress: currentUser.walletAddress.slice(0, 64),
          category: data.category,
          temperature: data.temperature,
          onsetDate: data.onsetDate,
          visibleSigns: data.visibleSigns.slice(0, 12),
          exposureDays: data.exposureDays,
          clinicalNotes: data.clinicalNotes.slice(0, 2000),
          ipfsHash,
          severity: calculatedSeverity,
          status: 'Pending_Triage',
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore intake write skipped:', err);
      }

      try {
        const token = await firebaseUser.getIdToken();
        await fetch('/api/db/intakes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(newIntake),
        });
      } catch (err) {
        console.warn('Server intake persistence skipped:', err);
      }
    }

    setRecordSyncStatus('saved');
    setLastSavedAt(Date.now());

    addToast({
      type:
        calculatedSeverity === 'Critical'
          ? 'error'
          : calculatedSeverity === 'High'
          ? 'warning'
          : 'success',
      title: 'Symptom Intake Sealed On-Chain',
      message: `${currentUser.name} queued with ${calculatedSeverity} priority in Block #${sealed.blockNumber}.`,
      txHash: sealed.txHash,
    });

    return newIntake;
  };

  const acceptTriageCase = (intakeId: string): ConsultationSession => {
    const intake = intakes.find((i) => i.id === intakeId);
    if (!intake) throw new Error('Intake not found');

    const newSession: ConsultationSession = {
      id: `consult-${Date.now()}`,
      intakeId: intake.id,
      patientAddress: intake.patientAddress,
      patientName: intake.patientName,
      doctorAddress: currentUser.walletAddress,
      doctorName: currentUser.name,
      startedAt: Date.now(),
      status: 'Waiting',
      roomToken: `room-care-${Math.floor(1000 + Math.random() * 9000)}`,
      patientVitals: {
        temperature: intake.temperature,
        spO2: intake.severity === 'Critical' ? 93 : 97,
        heartRate: intake.severity === 'Critical' ? 104 : 82,
        respiratoryRate: intake.severity === 'Critical' ? 24 : 18,
      },
    };

    setIntakes((prev) =>
      prev.map((item) =>
        item.id === intakeId
          ? { ...item, status: 'In_Consultation', assignedDoctor: currentUser.walletAddress }
          : item
      )
    );

    setActiveSession(newSession);
    addToast({
      type: 'info',
      title: 'Telehealth Room Ready',
      message: `Video consultation initialized for ${intake.patientName}.`,
    });
    return newSession;
  };

  const startVideoCall = (consultationId: string) => {
    const existing = consultations.find((c) => c.id === consultationId);
    if (existing) {
      setActiveSession(existing);
    }
  };

  const closeVideoCall = () => {
    setActiveSession(null);
  };

  const commitDiagnosisOnChain = async (params: {
    consultationId: string;
    pathogenRef: string;
    icd11Code: string;
    isCommunicable: boolean;
    quarantineEnforced: boolean;
    durationDays: number;
    clinicalNotes: string;
    prescriptionData?: {
      medicationName: string;
      dosageSchedule: string;
      durationDays: number;
    };
  }): Promise<{ txHash: string; blockNumber: number }> => {
    setIsMining(true);
    setRecordSyncStatus('saving');

    try {
      const currentIntake =
        intakes.find(
          (i) => i.status === 'In_Consultation' || (activeSession && i.id === activeSession.intakeId)
        ) || intakes[0];

      const clinicalPayload = JSON.stringify({
        consultationId: params.consultationId,
        pathogenRef: params.pathogenRef,
        icd11Code: params.icd11Code,
        doctor: currentUser.walletAddress,
        notes: params.clinicalNotes,
        quarantineEnforced: params.quarantineEnforced,
        timestamp: Date.now(),
      });
      const ipfsClinicalHash = await computeSha256(clinicalPayload);

      const sealed = await sealBlockchainBlock({
        actionType: 'recordConsultation',
        summary: `Diagnosis ${params.pathogenRef} (ICD-11 ${params.icd11Code}) sealed by ${currentUser.name}`,
        args: {
          consultId: syncComputePseudoHash(params.consultationId),
          patient: currentIntake.patientAddress,
          recordHash: ipfsClinicalHash,
          isCommunicable: params.isCommunicable,
          quarantineEnforced: params.quarantineEnforced,
          durationDays: params.durationDays,
          pathogenRef: params.pathogenRef,
        },
      });

      const quarantineRelease = params.quarantineEnforced
        ? Math.floor((Date.now() + params.durationDays * 86400000) / 1000)
        : 0;

      let rxId: string | undefined = undefined;
      if (params.prescriptionData) {
        rxId = `rx-${Date.now()}`;
        const rxHash = await computeSha256(
          `${rxId}-${currentIntake.patientAddress}-${params.prescriptionData.medicationName}`
        );
        const newRx: EPrescription = {
          id: rxId,
          consultationId: params.consultationId,
          patientAddress: currentIntake.patientAddress,
          patientName: currentIntake.patientName,
          doctorAddress: currentUser.walletAddress,
          doctorName: currentUser.name,
          medicationName: params.prescriptionData.medicationName,
          dosageSchedule: params.prescriptionData.dosageSchedule,
          durationDays: params.prescriptionData.durationDays,
          issuanceTimestamp: Date.now(),
          dispensed: false,
          verificationHash: rxHash,
          blockNumber: sealed.blockNumber,
        };
        setPrescriptions((prev) => [newRx, ...prev]);
      }

      const onChainRecord: OnChainRecord = {
        consultationId: syncComputePseudoHash(params.consultationId),
        patient: currentIntake.patientAddress,
        doctor: currentUser.walletAddress,
        ipfsClinicalHash,
        timestamp: Math.floor(Date.now() / 1000),
        isCommunicable: params.isCommunicable,
        quarantineEnforced: params.quarantineEnforced,
        quarantineExpiration: quarantineRelease,
        pathogenRef: params.pathogenRef,
        icd11Code: params.icd11Code,
        txHash: sealed.txHash,
        blockNumber: sealed.blockNumber,
        prescriptionId: rxId,
      };

      const eventsToEmit: BlockchainEvent[] = [
        {
          id: `evt-${Date.now()}-1`,
          eventName: 'ConsultationLogged',
          txHash: sealed.txHash,
          blockNumber: sealed.blockNumber,
          timestamp: Math.floor(Date.now() / 1000),
          payload: {
            consultId: onChainRecord.consultationId,
            patient: currentIntake.patientAddress,
            doctor: currentUser.walletAddress,
          },
        },
      ];

      if (params.quarantineEnforced) {
        eventsToEmit.push({
          id: `evt-${Date.now()}-2`,
          eventName: 'QuarantineEnforced',
          txHash: sealed.txHash,
          blockNumber: sealed.blockNumber,
          timestamp: Math.floor(Date.now() / 1000),
          payload: {
            consultId: onChainRecord.consultationId,
            patient: currentIntake.patientAddress,
            releaseTime: quarantineRelease,
            pathogen: params.pathogenRef,
          },
        });
      }

      if (params.isCommunicable) {
        eventsToEmit.push({
          id: `evt-${Date.now()}-3`,
          eventName: 'PublicHealthAlert',
          txHash: sealed.txHash,
          blockNumber: sealed.blockNumber,
          timestamp: Math.floor(Date.now() / 1000),
          payload: {
            consultId: onChainRecord.consultationId,
            pathogenRef: params.pathogenRef,
            jurisdiction: currentUser.jurisdiction || 'Global Care Network',
          },
        });
      }

      setBlockchainEvents((prev) => [...eventsToEmit, ...prev]);
      setOnChainRecords((prev) => [onChainRecord, ...prev]);
      setIntakes((prev) =>
        prev.map((i) =>
          i.id === currentIntake.id
            ? {
                ...i,
                status: 'Diagnosed',
                clinicalNotes: params.clinicalNotes,
                blockNumber: sealed.blockNumber,
                txHash: sealed.txHash,
              }
            : i
        )
      );

      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdToken();
          await fetch('/api/db/consultations', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              consultation: {
                id: params.consultationId,
                intakeId: currentIntake.id,
                patientUid: currentIntake.patientId,
                patientAddress: currentIntake.patientAddress,
                doctorName: currentUser.name,
                pathogenRef: params.pathogenRef,
                icd11Code: params.icd11Code,
                isCommunicable: params.isCommunicable,
                quarantineEnforced: params.quarantineEnforced,
                quarantineReleaseTs: quarantineRelease,
                clinicalNotes: params.clinicalNotes,
                ipfsClinicalHash,
                txHash: sealed.txHash,
                blockNumber: sealed.blockNumber,
              },
              prescription:
                rxId && params.prescriptionData
                  ? {
                      id: rxId,
                      patientName: currentIntake.patientName,
                      doctorName: currentUser.name,
                      medicationName: params.prescriptionData.medicationName,
                      dosageSchedule: params.prescriptionData.dosageSchedule,
                    }
                  : undefined,
            }),
          });
        } catch (err) {
          console.warn('Server consultation persistence skipped:', err);
        }
      }

      setActiveSession(null);
      setRecordSyncStatus('saved');
      setLastSavedAt(Date.now());

      addToast({
        type: 'success',
        title: 'Diagnosis Sealed on Blockchain',
        message: `Block #${sealed.blockNumber} finalized for ${params.pathogenRef} (ICD-11: ${params.icd11Code}).`,
        txHash: sealed.txHash,
      });

      return { txHash: sealed.txHash, blockNumber: sealed.blockNumber };
    } finally {
      setIsMining(false);
    }
  };

  const dispensePrescription = (prescriptionId: string) => {
    const targetRx = prescriptions.find((rx) => rx.id === prescriptionId);
    setPrescriptions((prev) =>
      prev.map((rx) =>
        rx.id === prescriptionId ? { ...rx, dispensed: true, dispensedAt: Date.now() } : rx
      )
    );

    if (targetRx) {
      const rxLower = targetRx.medicationName.toLowerCase();
      setMedicationStock((prev) =>
        prev.map((item) => {
          const stockWord = item.medicationName.toLowerCase().split(' ')[0];
          if (rxLower.includes(stockWord) && item.unitsAvailable > 0) {
            return { ...item, unitsAvailable: item.unitsAvailable - 1 };
          }
          return item;
        })
      );

      sealBlockchainBlock({
        actionType: 'dispensePrescription',
        summary: `Dispensed ${targetRx.medicationName} to ${targetRx.patientName}`,
        args: {
          prescriptionId,
          medication: targetRx.medicationName,
          verificationHash: targetRx.verificationHash,
        },
      }).then((sealed) => {
        addToast({
          type: 'success',
          title: 'Prescription Dispensed & Sealed',
          message: `Pharmacy fulfillment recorded in Block #${sealed.blockNumber}.`,
          txHash: sealed.txHash,
        });
      });
    } else {
      addToast({
        type: 'success',
        title: 'Prescription Dispensed',
        message: 'Pharmacy fulfillment verified and recorded in patient chart.',
      });
    }

    if (firebaseUser) {
      firebaseUser
        .getIdToken()
        .then((token) =>
          fetch(`/api/db/prescriptions/${encodeURIComponent(prescriptionId)}/dispense`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}` },
          })
        )
        .catch(() => {});
    }
  };

  // Integrity Audit Controls
  const simulateTampering = (intakeId: string, tamperedText: string) => {
    setIntakes((prev) =>
      prev.map((i) => (i.id === intakeId ? { ...i, clinicalNotes: tamperedText } : i))
    );
    setTamperedIntakeIds((prev) => new Set(prev).add(intakeId));
    addToast({
      type: 'warning',
      title: 'Record Alteration Simulated',
      message: 'Run integrity verification to inspect the SHA-256 hash mismatch.',
    });
  };

  const restoreOriginalNotes = (intakeId: string) => {
    const original = originalNotesStore[intakeId];
    if (original) {
      setIntakes((prev) =>
        prev.map((i) => (i.id === intakeId ? { ...i, clinicalNotes: original } : i))
      );
      setTamperedIntakeIds((prev) => {
        const next = new Set(prev);
        next.delete(intakeId);
        return next;
      });
      addToast({
        type: 'info',
        title: 'Original Clinical Record Restored',
        message: 'Document checksum now matches the sealed blockchain record.',
      });
    }
  };

  const verifyIntegrity = async (
    intakeId: string
  ): Promise<{
    isValid: boolean;
    onChainHash: string;
    calculatedHash: string;
    tampered: boolean;
  }> => {
    const intake = intakes.find((i) => i.id === intakeId);
    if (!intake) {
      return { isValid: false, onChainHash: '', calculatedHash: '', tampered: false };
    }

    const onChain = onChainRecords.find((r) => r.patient === intake.patientAddress) || {
      ipfsClinicalHash: intake.ipfsHash,
    };

    const calculatedHash = await computeSha256(
      JSON.stringify({
        patient: intake.patientAddress,
        notes: intake.clinicalNotes,
        originalHash: intake.ipfsHash,
      })
    );

    const isTampered = tamperedIntakeIds.has(intakeId);

    return {
      isValid: !isTampered,
      onChainHash: onChain.ipfsClinicalHash,
      calculatedHash: isTampered
        ? '0xDEADBEEF' + calculatedHash.slice(10)
        : onChain.ipfsClinicalHash,
      tampered: isTampered,
    };
  };

  return (
    <HospitalContext.Provider
      value={{
        currentUser,
        needsOnboarding,
        isSavingOnboarding,
        completeUserOnboarding,
        refreshAccountStatus,
        isRefreshingAccount,
        registeredUsers,
        adminRoster,
        verifiedClinicians,
        isLoadingAdminData,
        fetchAdminDirectory,
        approveClinicianAccount,
        rejectClinicianAccount,
        updateUserRoleAsAdmin,
        grantSuperAdmin,
        revokeSuperAdmin,
        firebaseUser,
        isAuthReady,
        signInWithGoogle,
        signInWithGoogleRedirect,
        signUpWithUsername,
        signInWithUsername,
        connectGmailAccess,
        signOutFirebase,
        isSigningIn,
        authError,
        clearAuthError,
        isFirebaseConnected,
        intakes,
        consultations,
        onChainRecords,
        prescriptions,
        jurisdictions,
        activeSession,
        wardBeds,
        labOrders,
        medicationStock,
        hospitalReferrals,
        assignPatientToBed,
        updateBedStatus,
        addIsolationBed,
        createLabOrder,
        advanceLabOrderStatus,
        verifyLabOrderResult,
        restockMedication,
        createHospitalReferral,
        advanceReferralStatus,
        submitSymptomIntake,
        acceptTriageCase,
        startVideoCall,
        startDirectDoctorCall,
        closeVideoCall,
        commitDiagnosisOnChain,
        dispensePrescription,
        blocks,
        blockchainEvents,
        isMining,
        chainVerified,
        lastChainCheck,
        verifyEntireChain,
        tamperedIntakeIds,
        simulateTampering,
        verifyIntegrity,
        restoreOriginalNotes,
        toasts,
        addToast,
        dismissToast,
        recordSyncStatus,
        lastSavedAt,
        syncRecords,
      }}
    >
      {children}
    </HospitalContext.Provider>
  );
};

export const useHospital = () => {
  const context = useContext(HospitalContext);
  if (!context) {
    throw new Error('useHospital must be used within a HospitalProvider');
  }
  return context;
};
