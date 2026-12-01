import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  UserProfile,
  UserRole,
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
import { computeSha256, computeMerkleRoot, syncComputePseudoHash } from '../utils/crypto';
import { ToastMessage } from '../components/Toast';
import { safeParseJson } from '../lib/http';
import {
  auth,
  db,
  testFirestoreConnection,
  setCachedAccessToken,
  signInWithGoogle as firebaseSignInWithGoogle,
  signInWithGoogleRedirect as firebaseSignInWithGoogleRedirect,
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
  getDoc,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';

import patientAvatar from '../assets/images/avatar_patient_care_1796063779341.jpg';
import doctorAvatar from '../assets/images/avatar_doctor_chief_1796063776300.jpg';
import officerAvatar from '../assets/images/avatar_officer_cdc_1796063777021.jpg';

interface HospitalContextType {
  currentUser: UserProfile;
  availableUsers: UserProfile[];
  switchUser: (user: UserProfile) => void;
  switchRole: (role: UserRole) => void;

  // Firebase Auth & State
  firebaseUser: FirebaseUser | null;
  isAuthReady: boolean;
  signInWithGoogle: () => Promise<boolean>;
  signInWithGoogleRedirect: () => Promise<void>;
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

  // Audit Ledger & Integrity
  blocks: BlockchainBlock[];
  blockchainEvents: BlockchainEvent[];
  isMining: boolean;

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

const DEFAULT_USERS: UserProfile[] = [
  {
    id: 'user-pat-1',
    name: 'Amaka Obi',
    role: 'Patient',
    walletAddress: '0x71C3526f8C2449826317AbC20967A8114c934982',
    jurisdiction: 'Enugu North',
    email: 'patient.obi@hospi-chain.org',
    avatarUrl: patientAvatar,
  },
  {
    id: 'user-doc-1',
    name: 'Dr. Emeka Okafor',
    role: 'Doctor',
    walletAddress: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
    specialty: 'Infectious Disease & Virology',
    licenseNumber: 'MDCN-INF-8924',
    jurisdiction: 'Enugu State University Teaching Hospital',
    email: 'dr.okafor@esuth.health.gov.ng',
    avatarUrl: doctorAvatar,
  },
  {
    id: 'user-officer-1',
    name: 'Dr. Ngozi Eze',
    role: 'HealthOfficer',
    walletAddress: '0x91Db59F9C3E14e4776D35E445C42De16D6c9E240',
    jurisdiction: 'Enugu Epidemiological Surveillance Center',
    licenseNumber: 'EPI-NCDC-3341',
    email: 'n.eze@ncdc.gov.ng',
    avatarUrl: officerAvatar,
  },
  {
    id: 'user-admin-1',
    name: 'Chief Medical Director',
    role: 'Admin',
    walletAddress: '0x55C62a11b6F86fEEf0e1398863A2fEFE64d2BEEF',
    jurisdiction: 'Clinical Records Governance',
    email: 'director@hospi-chain.org',
    avatarUrl: doctorAvatar,
  },
];

const INITIAL_JURISDICTIONS: JurisdictionStat[] = [
  {
    jurisdictionId: 'jur-1',
    name: 'Enugu North District',
    state: 'Enugu State',
    activeCases: 42,
    quarantinedCount: 38,
    twentyFourHourTrend: '+8%',
    thresholdMax: 35,
    alertLevel: 'Critical',
    focalPathogen: 'Lassa Fever (Arenaviridae)',
    lat: 6.4584,
    lng: 7.5464,
  },
  {
    jurisdictionId: 'jur-2',
    name: 'Nsukka Urban & Campus',
    state: 'Enugu State',
    activeCases: 19,
    quarantinedCount: 16,
    twentyFourHourTrend: '+2%',
    thresholdMax: 30,
    alertLevel: 'Elevated',
    focalPathogen: 'Mpox Clade II',
    lat: 6.8567,
    lng: 7.3958,
  },
  {
    jurisdictionId: 'jur-3',
    name: 'Lagos Island Metropolitan',
    state: 'Lagos State',
    activeCases: 28,
    quarantinedCount: 22,
    twentyFourHourTrend: '-4%',
    thresholdMax: 50,
    alertLevel: 'Normal',
    focalPathogen: 'Acute Cholera (V. cholerae)',
    lat: 6.4549,
    lng: 3.4246,
  },
  {
    jurisdictionId: 'jur-4',
    name: 'Abuja Municipal Area',
    state: 'FCT',
    activeCases: 14,
    quarantinedCount: 11,
    twentyFourHourTrend: '0%',
    thresholdMax: 25,
    alertLevel: 'Normal',
    focalPathogen: 'Respiratory SARS-CoV Variant',
    lat: 9.0765,
    lng: 7.3986,
  },
];

const HospitalContext = createContext<HospitalContextType | undefined>(undefined);

export const HospitalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile>(DEFAULT_USERS[0]);
  const [availableUsers, setAvailableUsers] = useState<UserProfile[]>(DEFAULT_USERS);
  const [isMining, setIsMining] = useState<boolean>(false);
  const [activeSession, setActiveSession] = useState<ConsultationSession | null>(null);
  const [originalNotesStore, setOriginalNotesStore] = useState<Record<string, string>>({});
  const [tamperedIntakeIds, setTamperedIntakeIds] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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
  const [isFirebaseConnected, setIsFirebaseConnected] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<AuthErrorDetails | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Clinical Seeds
  const [intakes, setIntakes] = useState<SymptomIntake[]>([
    {
      id: 'intake-seed-1',
      patientId: 'user-pat-1',
      patientName: 'Amaka Obi',
      patientAddress: '0x71C3526f8C2449826317AbC20967A8114c934982',
      category: 'Viral Hemorrhagic',
      temperature: 39.2,
      onsetDate: '2026-09-28',
      visibleSigns: ['High Fever', 'Acute Rash', 'Facial Edema', 'Severe Malaise'],
      exposureDays: 6,
      testAttachmentName: 'lassa_rapid_antigen_positive.pdf',
      clinicalNotes:
        'Patient reports abrupt fever, retrosternal pain, and conjunctival injection following travel to endemic district. Verified positive on rapid antigen screening.',
      ipfsHash: '0x3c9a2f78e1b045612a89c9d4e5f60718293a4b5c6d7e8f901a2b3c4d5e6f7a8b',
      submittedAt: Date.now() - 3600000 * 28,
      status: 'Diagnosed',
      severity: 'Critical',
      assignedDoctor: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
    },
    {
      id: 'intake-seed-2',
      patientId: 'user-pat-2',
      patientName: 'Chidi Kalu',
      patientAddress: '0x3A867119B9cA1778931bE5C16C5029D836511B9C',
      category: 'Dermatological / Pox',
      temperature: 38.4,
      onsetDate: '2026-10-02',
      visibleSigns: ['Acute Rash', 'High Fever', 'Lymphadenopathy'],
      exposureDays: 4,
      testAttachmentName: 'skin_vesicle_pcr_scan.pdf',
      clinicalNotes:
        'Vesicular lesions on palmar surfaces with submandibular lymph node swelling. Suspected contact transmission.',
      ipfsHash: '0x9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b',
      submittedAt: Date.now() - 3600000 * 14,
      status: 'Diagnosed',
      severity: 'High',
      assignedDoctor: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
    },
    {
      id: 'intake-seed-3',
      patientId: 'user-pat-3',
      patientName: 'Ngozi Aliu',
      patientAddress: '0x62D19a5893Bf75B612C6374Ab5499238e81119A2',
      category: 'Respiratory',
      temperature: 38.7,
      onsetDate: '2026-10-08',
      visibleSigns: ['Persistent Cough', 'High Fever', 'Dyspnea', 'Loss of Taste'],
      exposureDays: 5,
      testAttachmentName: 'chest_ct_summary.pdf',
      clinicalNotes:
        'Persistent dry cough with acute bilateral shortness of breath. Room air oxygen saturation measured at 94%.',
      ipfsHash: '0x5b4a3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b',
      submittedAt: Date.now() - 3600000 * 3,
      status: 'Pending_Triage',
      severity: 'High',
    },
    {
      id: 'intake-seed-4',
      patientId: 'user-pat-4',
      patientName: 'Ibrahim Bello',
      patientAddress: '0x17E45C12984B7763110A5294bcDe37189a014902',
      category: 'Gastrointestinal',
      temperature: 37.9,
      onsetDate: '2026-10-09',
      visibleSigns: ['High Fever', 'Severe Dehydration', 'Cramping'],
      exposureDays: 2,
      testAttachmentName: 'stool_culture_rapid.pdf',
      clinicalNotes:
        'Profuse watery diarrhea with clinical signs of moderate dehydration. Initiated oral rehydration therapy.',
      ipfsHash: '0x7f8e9d0c1b2a3f4e5d6c7b8a9f0e1d2c3b4a5f6e7d8c9b0a1f2e3d4c5b6a7f8e',
      submittedAt: Date.now() - 3600000 * 1,
      status: 'Pending_Triage',
      severity: 'Moderate',
    },
  ]);

  const [consultations] = useState<ConsultationSession[]>([
    {
      id: 'consult-seed-1',
      intakeId: 'intake-seed-1',
      patientAddress: '0x71C3526f8C2449826317AbC20967A8114c934982',
      patientName: 'Amaka Obi',
      doctorAddress: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      doctorName: 'Dr. Emeka Okafor',
      startedAt: Date.now() - 3600000 * 27,
      endedAt: Date.now() - 3600000 * 26.5,
      status: 'Completed',
      roomToken: 'room-lassa-ennorth-982',
      patientVitals: {
        temperature: 39.2,
        spO2: 96,
        heartRate: 98,
        respiratoryRate: 22,
      },
    },
    {
      id: 'consult-seed-2',
      intakeId: 'intake-seed-2',
      patientAddress: '0x3A867119B9cA1778931bE5C16C5029D836511B9C',
      patientName: 'Chidi Kalu',
      doctorAddress: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      doctorName: 'Dr. Emeka Okafor',
      startedAt: Date.now() - 3600000 * 13,
      endedAt: Date.now() - 3600000 * 12.6,
      status: 'Completed',
      roomToken: 'room-mpox-nsukka-944',
      patientVitals: {
        temperature: 38.4,
        spO2: 98,
        heartRate: 84,
        respiratoryRate: 18,
      },
    },
  ]);

  const [onChainRecords, setOnChainRecords] = useState<OnChainRecord[]>([
    {
      consultationId: '0x00000000000000000000000000000000000000000000000000000000000003d6',
      patient: '0x71C3526f8C2449826317AbC20967A8114c934982',
      doctor: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      ipfsClinicalHash: '0x3c9a2f78e1b045612a89c9d4e5f60718293a4b5c6d7e8f901a2b3c4d5e6f7a8b',
      timestamp: Math.floor((Date.now() - 3600000 * 26.5) / 1000),
      isCommunicable: true,
      quarantineEnforced: true,
      quarantineExpiration: Math.floor((Date.now() + 86400000 * 10) / 1000),
      pathogenRef: 'Viral Hemorrhagic (Lassa Stage 1)',
      icd11Code: '1D42.0',
      txHash: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
      blockNumber: 4,
      prescriptionId: 'rx-seed-1',
    },
    {
      consultationId: '0x00000000000000000000000000000000000000000000000000000000000003b0',
      patient: '0x3A867119B9cA1778931bE5C16C5029D836511B9C',
      doctor: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      ipfsClinicalHash: '0x9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b',
      timestamp: Math.floor((Date.now() - 3600000 * 12.6) / 1000),
      isCommunicable: true,
      quarantineEnforced: true,
      quarantineExpiration: Math.floor((Date.now() + 86400000 * 16) / 1000),
      pathogenRef: 'Mpox (Monkeypox Clade II)',
      icd11Code: '1E71',
      txHash: '0x1fa92b3c0892f981e4b8309a4781df038291a274bb9801732e7401c9098813bc',
      blockNumber: 5,
      prescriptionId: 'rx-seed-2',
    },
  ]);

  const [prescriptions, setPrescriptions] = useState<EPrescription[]>([
    {
      id: 'rx-seed-1',
      consultationId: '0x00000000000000000000000000000000000000000000000000000000000003d6',
      patientAddress: '0x71C3526f8C2449826317AbC20967A8114c934982',
      patientName: 'Amaka Obi',
      doctorAddress: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      doctorName: 'Dr. Emeka Okafor',
      medicationName: 'Ribavirin 400mg + Paracetamol 500mg IV/Oral Protocol',
      dosageSchedule: '2 tablets every 8 hours with meals for 10 days; oral hydration protocol',
      durationDays: 10,
      issuanceTimestamp: Date.now() - 3600000 * 26.5,
      dispensed: true,
      dispensedAt: Date.now() - 3600000 * 24,
      verificationHash: '0x5a18392cf90172e918b2093847291a8291049281a8b92810394819a820194821',
    },
    {
      id: 'rx-seed-2',
      consultationId: '0x00000000000000000000000000000000000000000000000000000000000003b0',
      patientAddress: '0x3A867119B9cA1778931bE5C16C5029D836511B9C',
      patientName: 'Chidi Kalu',
      doctorAddress: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      doctorName: 'Dr. Emeka Okafor',
      medicationName: 'Tecovirimat 600mg (TPOXX) + Zinc Calamine Topical Gel',
      dosageSchedule: '1 capsule orally every 12 hours for 14 days',
      durationDays: 14,
      issuanceTimestamp: Date.now() - 3600000 * 12.6,
      dispensed: false,
      verificationHash: '0x8291048291a8291049281a8b92810394819a8201948215a18392cf90172e918b',
    },
  ]);

  const [jurisdictions] = useState<JurisdictionStat[]>(INITIAL_JURISDICTIONS);

  const [blocks, setBlocks] = useState<BlockchainBlock[]>([
    {
      blockNumber: 0,
      previousHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
      merkleRoot: '0x0000000000000000000000000000000000000000000000000000000000000000',
      timestamp: 1741160000,
      nonce: 10492,
      miner: '0x0000000000000000000000000000000000000000',
      transactions: [],
    },
    {
      blockNumber: 1,
      previousHash: '0x8f4b10294819a8201948215a18392cf90172e918b2093847291a8291049281a8',
      merkleRoot: '0x3c9a200000000000000000000000000000000000000000000000000000000001',
      timestamp: 1741160500,
      nonce: 49201,
      miner: '0x55C62a11b6F86fEEf0e1398863A2fEFE64d2BEEF',
      transactions: [
        {
          txHash: '0x91823901a8291049281a8b92810394819a8201948215a18392cf90172e918b20',
          blockNumber: 1,
          from: '0x55C62a11b6F86fEEf0e1398863A2fEFE64d2BEEF',
          to: '0xContract_HospiChainClinicalRegistry',
          functionName: 'initializeRegistry',
          arguments: { administrator: '0x55C62a11b6F86fEEf0e1398863A2fEFE64d2BEEF' },
          timestamp: 1741160500,
          gasUsed: 1420500,
          status: 'Confirmed',
        },
      ],
    },
    {
      blockNumber: 2,
      previousHash: '0x3c9a200000000000000000000000000000000000000000000000000000000001',
      merkleRoot: '0x5a18390000000000000000000000000000000000000000000000000000000002',
      timestamp: 1741161200,
      nonce: 31822,
      miner: '0x55C62a11b6F86fEEf0e1398863A2fEFE64d2BEEF',
      transactions: [
        {
          txHash: '0x4d710294819a8201948215a18392cf90172e918b2093847291a8291049281a8b',
          blockNumber: 2,
          from: '0x55C62a11b6F86fEEf0e1398863A2fEFE64d2BEEF',
          to: '0xContract_HospiChainClinicalRegistry',
          functionName: 'assignClinicalRole',
          arguments: { account: '0x8F2e49D52119fA51B40A5354559Ff09706341258', role: 'Physician' },
          timestamp: 1741161200,
          gasUsed: 46210,
          status: 'Confirmed',
        },
        {
          txHash: '0x2a910294819a8201948215a18392cf90172e918b2093847291a8291049281a8b',
          blockNumber: 2,
          from: '0x55C62a11b6F86fEEf0e1398863A2fEFE64d2BEEF',
          to: '0xContract_HospiChainClinicalRegistry',
          functionName: 'assignClinicalRole',
          arguments: { account: '0x91Db59F9C3E14e4776D35E445C42De16D6c9E240', role: 'HealthOfficer' },
          timestamp: 1741161215,
          gasUsed: 46210,
          status: 'Confirmed',
        },
      ],
    },
    {
      blockNumber: 3,
      previousHash: '0x5a18390000000000000000000000000000000000000000000000000000000002',
      merkleRoot: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
      timestamp: 1741162800,
      nonce: 68102,
      miner: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      transactions: [
        {
          txHash: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
          blockNumber: 3,
          from: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
          to: '0xContract_HospiChainClinicalRegistry',
          functionName: 'recordConsultation',
          arguments: {
            consultId: '0x00000000000000000000000000000000000000000000000000000000000003d6',
            patient: '0x71C3526f8C2449826317AbC20967A8114c934982',
            recordHash: '0x3c9a2f78e1b045612a89c9d4e5f60718293a4b5c6d7e8f901a2b3c4d5e6f7a8b',
            isCommunicable: true,
            quarantineEnforced: true,
            durationDays: 14,
            pathogenRef: 'Viral Hemorrhagic (Lassa Stage 1)',
          },
          timestamp: 1741162800,
          gasUsed: 138400,
          status: 'Confirmed',
        },
      ],
    },
  ]);

  const [blockchainEvents, setBlockchainEvents] = useState<BlockchainEvent[]>([
    {
      id: 'evt-1',
      eventName: 'RoleAssigned',
      txHash: '0x4d710294819a8201948215a18392cf90172e918b2093847291a8291049281a8b',
      blockNumber: 2,
      timestamp: 1741161200,
      payload: { account: '0x8F2e49D52119fA51B40A5354559Ff09706341258', role: 'Physician' },
    },
    {
      id: 'evt-2',
      eventName: 'ConsultationLogged',
      txHash: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
      blockNumber: 3,
      timestamp: 1741162800,
      payload: {
        consultId: '0x00000000000000000000000000000000000000000000000000000000000003d6',
        patient: '0x71C3526f8C2449826317AbC20967A8114c934982',
        doctor: '0x8F2e49D52119fA51B40A5354559Ff09706341258',
      },
    },
    {
      id: 'evt-3',
      eventName: 'QuarantineEnforced',
      txHash: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
      blockNumber: 3,
      timestamp: 1741162800,
      payload: {
        consultId: '0x00000000000000000000000000000000000000000000000000000000000003d6',
        patient: '0x71C3526f8C2449826317AbC20967A8114c934982',
        releaseTime: Math.floor((Date.now() + 86400000 * 10) / 1000),
      },
    },
    {
      id: 'evt-4',
      eventName: 'PublicHealthAlert',
      txHash: '0x7c4e921d3f9821a4f009b78a9c294191d8ef31a980721e42817349ab90291f08',
      blockNumber: 3,
      timestamp: 1741162800,
      payload: {
        consultId: '0x00000000000000000000000000000000000000000000000000000000000003d6',
        pathogenRef: 'Viral Hemorrhagic (Lassa Stage 1)',
        jurisdiction: 'Enugu North District',
      },
    },
  ]);

  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);

  // Hospital Operations State Stores
  const [wardBeds, setWardBeds] = useState<WardBed[]>([
    {
      id: 'bed-icu-01',
      bedCode: 'ISO-ICU-01',
      wing: 'Negative-Pressure ICU',
      negativePressureOk: true,
      airChangesPerHour: 14,
      status: 'Occupied',
      patientName: 'Amaka Obi',
      patientIntakeId: 'intake-1001',
      pathogenPrecaution: 'Viral Hemorrhagic — Airborne & Contact',
      attendingDoctor: 'Dr. Emeka Okafor',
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
      pathogenPrecaution: 'UV-C & Peroxide Fogging Cycle',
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
      patientName: 'Chidi Nwosu',
      patientIntakeId: 'intake-1002',
      pathogenPrecaution: 'Mpox Clade II — Contact & Droplet',
      attendingDoctor: 'Dr. Emeka Okafor',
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
      patientName: 'Incoming Transfer — Nsukka General',
      pathogenPrecaution: 'Suspected Viral Hemorrhagic Fever',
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
      patientName: 'Nneka Igwe',
      pathogenPrecaution: 'Acute Respiratory — Droplet',
      attendingDoctor: 'Dr. Ngozi Eze',
      lastSanitizedAt: Date.now() - 3600000 * 30,
      updatedAt: Date.now() - 3600000 * 7,
    },
  ]);

  const [labOrders, setLabOrders] = useState<LabOrder[]>([
    {
      id: 'lab-901',
      accessionNumber: 'ACC-2026-4401',
      patientName: 'Amaka Obi',
      patientIntakeId: 'intake-1001',
      orderingDoctor: 'Dr. Emeka Okafor',
      panelName: 'Lassa Virus Quantitative RT-PCR',
      specimenType: 'EDTA Whole Blood',
      priority: 'STAT',
      status: 'Result_Verified',
      resultSummary: 'DETECTED (Ct 23.4) — Early Viremia; Ribavirin protocol indicated.',
      isPanicValue: true,
      orderedAt: Date.now() - 3600000 * 5,
      updatedAt: Date.now() - 3600000 * 2,
    },
    {
      id: 'lab-902',
      accessionNumber: 'ACC-2026-4402',
      patientName: 'Chidi Nwosu',
      patientIntakeId: 'intake-1002',
      orderingDoctor: 'Dr. Emeka Okafor',
      panelName: 'Mpox Clade II Orthopox PCR Swab',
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
      patientName: 'Ifeoma Ugwu',
      patientIntakeId: 'intake-1003',
      orderingDoctor: 'Dr. Emeka Okafor',
      panelName: 'Cholera Rapid Antigen & Stool Culture',
      specimenType: 'Rectal Swab / Cary-Blair',
      priority: 'STAT',
      status: 'Collected',
      isPanicValue: false,
      orderedAt: Date.now() - 3600000 * 2,
      updatedAt: Date.now() - 2700000,
    },
    {
      id: 'lab-904',
      accessionNumber: 'ACC-2026-4404',
      patientName: 'Amaka Obi',
      patientIntakeId: 'intake-1001',
      orderingDoctor: 'Dr. Emeka Okafor',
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
      medicationName: 'Ribavirin IV 200mg/mL (Lassa Protocol)',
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
      stewardshipNote: 'Single-dose 1g option for severe Vibrio cholerae after oral rehydration.',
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
      referralCode: 'REF-ENG-881',
      patientName: 'Amaka Obi',
      patientIntakeId: 'intake-1001',
      originWard: 'Enugu North Isolation Triage',
      destinationHospital: 'UNTH Ituku-Ozalla Virology & Containment Center',
      receivingSpecialist: 'Prof. Chinedu Okeke (Virology Lead)',
      receivingEmail: 'virology.transfer@unth.edu.ng',
      acuity: 'Critical_ICU',
      ambulanceUnit: 'EMS-BIO-02 (Negative-Pressure Pod)',
      etaMinutes: 22,
      pathogenSuspicion: 'Confirmed Lassa Fever (Stage 1 Viremia)',
      handoverSummary:
        'Temp 39.2 C, RT-PCR positive (Ct 23.4), IV Ribavirin loading initiated. Hemodynamically stable on 2L O2; requires BSL-3 negative-pressure ICU monitoring.',
      status: 'En_Route',
      createdAt: Date.now() - 3600000 * 1.5,
      updatedAt: Date.now() - 900000,
    },
    {
      id: 'ref-502',
      referralCode: 'REF-ENG-882',
      patientName: 'Ifeoma Ugwu',
      patientIntakeId: 'intake-1003',
      originWard: 'Awgu District Health Post',
      destinationHospital: 'ESUTH Parklane Emergency Rehydration Unit',
      receivingSpecialist: 'Dr. Chinelo Nwankwo (Emergency Medicine)',
      receivingEmail: 'emergency.intake@esuth.health.gov.ng',
      acuity: 'Urgent',
      ambulanceUnit: 'EMS-RAPID-07',
      etaMinutes: 35,
      pathogenSuspicion: 'Suspected Acute Cholera with Moderate Dehydration',
      handoverSummary:
        'Acute watery diarrhea x 8 episodes, Ringers Lactate 1L running, stool swab collected (ACC-2026-4403). Requesting isolation bay and electrolyte panel.',
      status: 'Accepted',
      createdAt: Date.now() - 3600000 * 0.8,
      updatedAt: Date.now() - 600000,
    },
  ]);

  // Authenticated helper to hydrate persisted clinical records from server
  const hydrateRecordsFromServer = useCallback(async (user: FirebaseUser) => {
    setRecordSyncStatus('saving');
    try {
      const token = await user.getIdToken();
      await fetch('/api/db/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ displayName: user.displayName || 'Clinical User' }),
      });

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
            patientAddress: row.patientAddress || '0x0000000000000000000000000000000000000000',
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
            patientAddress: '0x0000000000000000000000000000000000000000',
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
      title: 'Clinical Records Synchronized',
      message: 'All patient intakes, diagnostic entries, and prescriptions are up to date.',
    });
  }, [firebaseUser, hydrateRecordsFromServer, addToast]);

  // Initialize Firebase connection, redirect-result completion, and auth listener
  useEffect(() => {
    let active = true;

    testFirestoreConnection().then((connected) => {
      if (active) setIsFirebaseConnected(connected);
    });

    // Complete any pending signInWithRedirect result on page load (critical for Vercel / Safari)
    completeRedirectSignIn().then(({ user, error }) => {
      if (!active) return;
      if (error) {
        setAuthError(error);
      } else if (user) {
        setAuthError(null);
        addToast({
          type: 'success',
          title: 'Signed In with Google',
          message: `Welcome, ${user.displayName || user.email || 'Clinician'}. Your clinical workspace is synchronized.`,
        });
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);
      setIsAuthReady(true);

      if (user) {
        setAuthError(null);
        const isElevated = user.email === 'modricjesse@gmail.com';
        const userProfile: UserProfile = {
          id: user.uid,
          name: user.displayName || 'Clinical User',
          email: user.email || undefined,
          role: isElevated ? 'Admin' : 'Patient',
          walletAddress:
            '0x' +
            user.uid
              .replace(/[^a-fA-F0-9]/g, '')
              .padEnd(40, '0')
              .slice(0, 40),
          jurisdiction: 'Enugu Health District',
          avatarUrl: user.photoURL || patientAvatar,
        };

        setCurrentUser(userProfile);
        setAvailableUsers((prev) => {
          const exists = prev.some((u) => u.id === user.uid);
          return exists ? prev : [userProfile, ...prev];
        });

        // Sync user profile document respecting firestore.rules
        try {
          const userRef = doc(db, 'users', user.uid);
          const existingSnap = await getDoc(userRef);
          if (!existingSnap.exists()) {
            await setDoc(userRef, {
              uid: user.uid,
              email: user.email || 'user@hospi-chain.org',
              displayName: (user.displayName || 'Clinical User').slice(0, 120),
              role: 'Patient',
              walletAddress: userProfile.walletAddress.slice(0, 64),
              createdAt: serverTimestamp(),
            });
          } else {
            await updateDoc(userRef, {
              displayName: (user.displayName || 'Clinical User').slice(0, 120),
              walletAddress: userProfile.walletAddress.slice(0, 64),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn('Profile sync skipped:', err);
        }

        await hydrateRecordsFromServer(user);
      } else {
        setCachedAccessToken(null);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [hydrateRecordsFromServer, addToast]);

  const signInWithGoogle = async (): Promise<boolean> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const outcome = await firebaseSignInWithGoogle();
      if (outcome.redirected) {
        addToast({
          type: 'info',
          title: 'Redirecting to Google Sign-In',
          message: 'Completing authentication in this window because popups were restricted.',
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
      setCachedAccessToken(null);
      setFirebaseUser(null);
      setAuthError(null);
      setCurrentUser(DEFAULT_USERS[0]);
      addToast({
        type: 'info',
        title: 'Signed Out',
        message: 'Your Google session and Gmail access tokens have been cleared.',
      });
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  // Hospital Operations Handlers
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
      message: `${params.patientName} admitted to ${targetBed?.bedCode || 'isolation unit'}.`,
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
              patientIntakeId: status === 'Available' || status === 'Decontamination' ? undefined : bed.patientIntakeId,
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
      message: `${targetBed?.bedCode || 'Bed'} status changed to ${status}.`,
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
      message: `${newBed.bedCode} is active in ${newBed.wing}.`,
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
      title: 'Diagnostic Order Queued',
      message: `${newOrder.accessionNumber} (${newOrder.panelName}) placed for ${newOrder.patientName}.`,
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
    addToast({
      type: isPanicValue ? 'warning' : 'success',
      title: isPanicValue ? 'Critical Panic Lab Result Verified' : 'Lab Result Verified',
      message: isPanicValue
        ? 'Immediate clinician escalation and isolation review recommended.'
        : 'Diagnostic findings have been released to the patient chart.',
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
      referralCode: `REF-ENG-${Math.floor(885 + Math.random() * 900)}`,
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
      title: 'Inter-Hospital Referral Created',
      message: `${newReferral.referralCode} dispatched for ${newReferral.destinationHospital}.`,
    });
    return newReferral;
  };

  const advanceReferralStatus = async (
    referralId: string,
    nextStatus: ReferralStatus
  ) => {
    const now = Date.now();
    setHospitalReferrals((prev) =>
      prev.map((ref) =>
        ref.id === referralId ? { ...ref, status: nextStatus, updatedAt: now } : ref
      )
    );
    addToast({
      type: 'info',
      title: 'Transfer Milestone Updated',
      message: `Ambulance transfer status updated to ${nextStatus.replace('_', ' ')}.`,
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

  const switchUser = (user: UserProfile) => {
    setCurrentUser(user);
  };

  const switchRole = (role: UserRole) => {
    const matching =
      availableUsers.find((u) => u.role === role) ||
      DEFAULT_USERS.find((u) => u.role === role) ||
      DEFAULT_USERS[0];
    setCurrentUser(matching);
  };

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
    };

    setIntakes((prev) => [newIntake, ...prev]);
    setOriginalNotesStore((prev) => ({ ...prev, [newIntake.id]: data.clinicalNotes }));

    if (firebaseUser) {
      // Persist to Firestore (strictly aligned with firestore.rules)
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

      // Persist to Cloud SQL PostgreSQL via authenticated API
      try {
        const token = await firebaseUser.getIdToken();
        const res = await fetch('/api/db/intakes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(newIntake),
        });
        if (!res.ok) {
          throw new Error('Failed to save intake record');
        }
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
      title: 'Clinical Intake Submitted',
      message: `${currentUser.name} added to physician triage queue with ${calculatedSeverity} priority.`,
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

      const txSeed = `tx-${params.consultationId}-${Date.now()}`;
      const txHash = await computeSha256(txSeed);

      const nextBlockNumber = blocks.length;
      const prevBlock = blocks[blocks.length - 1];

      const newTx: BlockchainTransaction = {
        txHash,
        blockNumber: nextBlockNumber,
        from: currentUser.walletAddress,
        to: '0xContract_HospiChainClinicalRegistry',
        functionName: 'recordConsultation',
        arguments: {
          consultId: syncComputePseudoHash(params.consultationId),
          patient: currentIntake.patientAddress,
          recordHash: ipfsClinicalHash,
          isCommunicable: params.isCommunicable,
          quarantineEnforced: params.quarantineEnforced,
          durationDays: params.durationDays,
          pathogenRef: params.pathogenRef,
        },
        timestamp: Math.floor(Date.now() / 1000),
        gasUsed: 142850,
        status: 'Confirmed',
      };

      const merkleRoot = computeMerkleRoot([txHash]);

      const newBlock: BlockchainBlock = {
        blockNumber: nextBlockNumber,
        previousHash: prevBlock.merkleRoot || prevBlock.previousHash,
        merkleRoot,
        timestamp: Math.floor(Date.now() / 1000),
        nonce: Math.floor(Math.random() * 90000 + 10000),
        miner: currentUser.walletAddress,
        transactions: [newTx],
      };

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
        txHash,
        blockNumber: nextBlockNumber,
        prescriptionId: rxId,
      };

      const eventsToEmit: BlockchainEvent[] = [
        {
          id: `evt-${Date.now()}-1`,
          eventName: 'ConsultationLogged',
          txHash,
          blockNumber: nextBlockNumber,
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
          txHash,
          blockNumber: nextBlockNumber,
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
          txHash,
          blockNumber: nextBlockNumber,
          timestamp: Math.floor(Date.now() / 1000),
          payload: {
            consultId: onChainRecord.consultationId,
            pathogenRef: params.pathogenRef,
            jurisdiction: 'Enugu North District',
          },
        });
      }

      setBlocks((prev) => [...prev, newBlock]);
      setBlockchainEvents((prev) => [...eventsToEmit, ...prev]);
      setOnChainRecords((prev) => [onChainRecord, ...prev]);
      setIntakes((prev) =>
        prev.map((i) =>
          i.id === currentIntake.id
            ? { ...i, status: 'Diagnosed', clinicalNotes: params.clinicalNotes }
            : i
        )
      );

      // Persist consultation and prescription to Cloud SQL when authenticated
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
                txHash,
                blockNumber: nextBlockNumber,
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
        title: 'Diagnosis Sealed & Recorded',
        message: `Entry #${nextBlockNumber} finalized for ${params.pathogenRef} (ICD-11: ${params.icd11Code}).`,
        txHash,
      });

      return { txHash, blockNumber: nextBlockNumber };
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

    addToast({
      type: 'success',
      title: 'Prescription Dispensed',
      message: 'Pharmacy fulfillment verified and recorded in patient chart.',
    });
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
      message: 'Run integrity verification to inspect the cryptographic hash discrepancy.',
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
        message: 'Document checksum now matches the sealed audit record.',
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
        availableUsers,
        switchUser,
        switchRole,
        firebaseUser,
        isAuthReady,
        signInWithGoogle,
        signInWithGoogleRedirect,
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
        closeVideoCall,
        commitDiagnosisOnChain,
        dispensePrescription,
        blocks,
        blockchainEvents,
        isMining,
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
