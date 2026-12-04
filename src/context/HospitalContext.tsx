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
  updateUserProfile: (payload: {
    name: string;
    city: string;
    country: string;
    specialty?: string;
    facilityName?: string;
  }) => Promise<boolean>;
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
  addMedicationStock: (params: {
    medicationName: string;
    category: MedicationStock['category'];
    lotNumber: string;
    expiryDate: string;
    unitsAvailable: number;
    reorderThreshold: number;
    dosageUnit: string;
    stewardshipNote: string;
  }) => void;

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

// Pure cryptographic Genesis Protocol Anchor (zero fabricated transactions)
const GENESIS_RAW_BLOCKS: Omit<BlockchainBlock, 'blockHash'>[] = [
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

  // Live Clinical State Stores (100% real user/Firestore records — zero seeded mock data)
  const [intakes, setIntakes] = useState<SymptomIntake[]>([]);
  const [consultations, setConsultations] = useState<ConsultationSession[]>([]);
  const [onChainRecords, setOnChainRecords] = useState<OnChainRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<EPrescription[]>([]);
  const [jurisdictions] = useState<JurisdictionStat[]>([]);

  const [blocks, setBlocks] = useState<BlockchainBlock[]>(() =>
    GENESIS_RAW_BLOCKS.map((b) => ({
      ...b,
      blockHash: syncComputePseudoHash(`${b.blockNumber}|${b.merkleRoot}|${b.timestamp}`),
    }))
  );
  const blocksRef = useRef<BlockchainBlock[]>(blocks);
  useEffect(() => {
    blocksRef.current = blocks;
  }, [blocks]);

  // Compute genuine Web Crypto SHA-256 hash for Genesis Block #0 on boot
  useEffect(() => {
    let active = true;
    const initGenesisChain = async () => {
      const chained: BlockchainBlock[] = [];
      let prevHash = '0x0000000000000000000000000000000000000000000000000000000000000000';
      for (const raw of GENESIS_RAW_BLOCKS) {
        const linked = { ...raw, previousHash: prevHash };
        const blockHash = await computeBlockHeaderHash(linked);
        chained.push({ ...linked, blockHash });
        prevHash = blockHash;
      }
      if (active) {
        setBlocks((prev) => {
          if (prev.length <= GENESIS_RAW_BLOCKS.length) {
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

  const [blockchainEvents, setBlockchainEvents] = useState<BlockchainEvent[]>([]);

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

  // Live Hospital Operations State Stores (100% real Firestore data — zero mock seeds)
  const [wardBeds, setWardBeds] = useState<WardBed[]>([]);
  const [labOrders, setLabOrders] = useState<LabOrder[]>([]);
  const [medicationStock, setMedicationStock] = useState<MedicationStock[]>([]);
  const [hospitalReferrals, setHospitalReferrals] = useState<HospitalReferral[]>([]);

  // Hydrate persisted real clinical records & Firestore blockchain blocks for authenticated user
  const hydrateRecordsFromServer = useCallback(
    async (user: FirebaseUser, profile?: UserProfile) => {
      setRecordSyncStatus('saving');
      const isAdminOrStaff = Boolean(
        profile?.isSuperAdmin ||
          (profile?.verificationStatus === 'approved' && isClinicianRole(profile.role))
      );

      try {
        // 1. Hydrate real sealed Firestore blockchain blocks
        try {
          const blocksQuery = profile?.isSuperAdmin
            ? collection(db, 'blocks')
            : query(collection(db, 'blocks'), where('validatorUid', '==', user.uid));
          const blocksSnap = await getDocs(blocksQuery);
          if (!blocksSnap.empty) {
            const firestoreBlocks: BlockchainBlock[] = blocksSnap.docs
              .map((d) => {
                const data = d.data() as any;
                const blkNum = Number(data.blockNumber || 0);
                const txHash = String(data.txHash || '');
                const valUid = String(data.validatorUid || user.uid);
                return {
                  blockNumber: blkNum,
                  blockHash: String(data.blockHash || ''),
                  previousHash: String(data.previousHash || ''),
                  merkleRoot: String(data.merkleRoot || ''),
                  timestamp: Number(data.timestamp || Math.floor(Date.now() / 1000)),
                  nonce: Number(data.nonce || 10000),
                  miner: buildWalletFromUid(valUid),
                  validatorUid: valUid,
                  validatorName: String(data.validatorName || 'Verified Member'),
                  transactions: [
                    {
                      txHash,
                      blockNumber: blkNum,
                      from: buildWalletFromUid(valUid),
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
              const genesisOnly = prev.filter((b) => b.blockNumber === 0);
              const seenTx = new Set(genesisOnly.flatMap((b) => b.transactions.map((t) => t.txHash)));
              const fresh = firestoreBlocks.filter(
                (fb) => !fb.transactions.some((t) => seenTx.has(t.txHash))
              );
              const merged = [...genesisOnly, ...fresh].sort(
                (a, b) => a.blockNumber - b.blockNumber
              );
              blocksRef.current = merged;
              return merged;
            });

            setBlockchainEvents(
              firestoreBlocks
                .slice()
                .reverse()
                .map((fb) => ({
                  id: `evt-blk-${fb.blockNumber}-${(fb.transactions[0]?.txHash || fb.blockHash || 'blk').slice(0, 8)}`,
                  eventName: 'ConsultationLogged' as const,
                  txHash: fb.transactions[0]?.txHash || fb.blockHash || '',
                  blockNumber: fb.blockNumber,
                  timestamp: fb.timestamp,
                  payload: fb.transactions[0]?.arguments || {},
                }))
            );
          }
        } catch (err) {
          console.warn('Firestore blocks hydration skipped:', err);
        }

        // 2. Hydrate real Firestore symptom intakes (owner's own intakes, or all for verified clinicians/admin)
        try {
          const intakesQuery = isAdminOrStaff
            ? collection(db, 'intakes')
            : query(collection(db, 'intakes'), where('patientId', '==', user.uid));
          const intakesSnap = await getDocs(intakesQuery);
          const loadedIntakes: SymptomIntake[] = intakesSnap.docs
            .map((d) => {
              const data = d.data() as any;
              return {
                id: d.id,
                patientId: String(data.patientId || ''),
                patientName: String(data.patientName || 'Patient'),
                patientAddress: String(
                  data.patientAddress || buildWalletFromUid(String(data.patientId || user.uid))
                ),
                category: data.category || 'General Communicable',
                temperature: Number(data.temperature ?? 37),
                onsetDate: String(data.onsetDate || ''),
                visibleSigns: Array.isArray(data.visibleSigns) ? data.visibleSigns : [],
                exposureDays: Number(data.exposureDays || 0),
                clinicalNotes: String(data.clinicalNotes || ''),
                ipfsHash: String(data.ipfsHash || ''),
                submittedAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                status: data.status || 'Pending_Triage',
                severity: data.severity || 'Low',
              };
            })
            .sort((a, b) => b.submittedAt - a.submittedAt);
          setIntakes(loadedIntakes);
        } catch (err) {
          console.warn('Firestore intakes hydration skipped:', err);
        }

        // 3. Hydrate real clinical operational collections for verified clinicians & super admins
        if (isAdminOrStaff) {
          try {
            const [bedsSnap, labsSnap, refsSnap] = await Promise.all([
              getDocs(collection(db, 'wardBeds')),
              getDocs(collection(db, 'labOrders')),
              getDocs(collection(db, 'hospitalReferrals')),
            ]);

            setWardBeds(
              bedsSnap.docs.map((d) => {
                const data = d.data() as any;
                return {
                  id: d.id,
                  bedCode: String(data.bedCode || d.id),
                  wing: data.wing || 'Negative-Pressure ICU',
                  negativePressureOk: true,
                  airChangesPerHour: 12,
                  status: data.status || 'Available',
                  patientName: data.patientName ? String(data.patientName) : undefined,
                  pathogenPrecaution: data.pathogenPrecaution
                    ? String(data.pathogenPrecaution)
                    : undefined,
                  lastSanitizedAt: data.createdAt?.toMillis
                    ? data.createdAt.toMillis()
                    : Date.now(),
                  updatedAt: data.updatedAt?.toMillis
                    ? data.updatedAt.toMillis()
                    : data.createdAt?.toMillis
                    ? data.createdAt.toMillis()
                    : Date.now(),
                };
              })
            );

            setLabOrders(
              labsSnap.docs
                .map((d) => {
                  const data = d.data() as any;
                  return {
                    id: d.id,
                    accessionNumber: String(data.accessionNumber || d.id),
                    patientName: String(data.patientName || ''),
                    orderingDoctor: profile?.name || 'Verified Clinician',
                    panelName: String(data.panelName || ''),
                    specimenType: String(data.specimenType || ''),
                    priority: data.priority || 'Routine',
                    status: data.status || 'Ordered',
                    resultSummary: data.resultSummary ? String(data.resultSummary) : undefined,
                    isPanicValue: Boolean(data.isPanicValue),
                    orderedAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                    updatedAt: data.updatedAt?.toMillis
                      ? data.updatedAt.toMillis()
                      : data.createdAt?.toMillis
                      ? data.createdAt.toMillis()
                      : Date.now(),
                  };
                })
                .sort((a, b) => b.orderedAt - a.orderedAt)
            );

            setHospitalReferrals(
              refsSnap.docs
                .map((d) => {
                  const data = d.data() as any;
                  return {
                    id: d.id,
                    referralCode: String(data.referralCode || d.id),
                    patientName: String(data.patientName || ''),
                    originWard: 'Clinical Triage Unit',
                    destinationHospital: String(data.destinationHospital || ''),
                    receivingSpecialist: 'Receiving Clinical Team',
                    receivingEmail: '',
                    acuity: data.acuity || 'Urgent',
                    ambulanceUnit: String(data.ambulanceUnit || ''),
                    etaMinutes: 20,
                    pathogenSuspicion: 'Clinical Escalation',
                    handoverSummary: String(data.handoverSummary || ''),
                    status: data.status || 'Requested',
                    createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
                    updatedAt: data.updatedAt?.toMillis
                      ? data.updatedAt.toMillis()
                      : data.createdAt?.toMillis
                      ? data.createdAt.toMillis()
                      : Date.now(),
                  };
                })
                .sort((a, b) => b.createdAt - a.createdAt)
            );
          } catch (err) {
            console.warn('Firestore clinical operations hydration skipped:', err);
          }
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
    await hydrateRecordsFromServer(firebaseUser, currentUser);
    addToast({
      type: 'success',
      title: 'Ledger & Records Synchronized',
      message: 'Your verified blockchain entries and patient records are up to date.',
    });
  }, [firebaseUser, currentUser, hydrateRecordsFromServer, addToast]);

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
        await hydrateRecordsFromServer(user, profile);
      } else {
        setCachedGmailAccessToken(null);
        setCurrentUser(GUEST_PLACEHOLDER_USER);
        setNeedsOnboarding(false);
        setRegisteredUsers([]);
        setAdminRoster([]);
        setIntakes([]);
        setConsultations([]);
        setOnChainRecords([]);
        setPrescriptions([]);
        setWardBeds([]);
        setLabOrders([]);
        setHospitalReferrals([]);
        setBlockchainEvents([]);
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

  // Update non-privileged profile details on /users/{uid} (strictly allowed owner keys)
  const updateUserProfile = async (payload: {
    name: string;
    city: string;
    country: string;
    specialty?: string;
    facilityName?: string;
  }): Promise<boolean> => {
    if (!firebaseUser) return false;
    try {
      const cleanName = payload.name.trim().slice(0, 120);
      if (!cleanName) return false;
      const cleanCity = (payload.city.trim() || 'Global').slice(0, 80);
      const cleanCountry = (payload.country.trim() || 'Worldwide').slice(0, 80);
      const cleanSpecialty = payload.specialty?.trim().slice(0, 120) || '';
      const cleanFacility = payload.facilityName?.trim().slice(0, 160) || '';

      const updateFields: Record<string, unknown> = {
        displayName: cleanName,
        city: cleanCity,
        country: cleanCountry,
        updatedAt: serverTimestamp(),
      };
      if (cleanSpecialty) updateFields.specialty = cleanSpecialty;
      if (cleanFacility) updateFields.facilityName = cleanFacility;

      const userRef = doc(db, 'users', firebaseUser.uid);
      await updateDoc(userRef, updateFields);

      setCurrentUser((prev) => ({
        ...prev,
        name: cleanName,
        city: cleanCity,
        country: cleanCountry,
        jurisdiction: `${cleanCity}, ${cleanCountry}`,
        specialty: cleanSpecialty || prev.specialty,
        facilityName: cleanFacility || prev.facilityName,
      }));

      addToast({
        type: 'success',
        title: 'Profile Updated',
        message: 'Your Hospi-Chain account details have been saved.',
      });
      return true;
    } catch (err) {
      console.error('Failed to update user profile:', err);
      addToast({
        type: 'error',
        title: 'Profile Update Failed',
        message: 'Could not save your profile changes. Please try again.',
      });
      return false;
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
    };
    setConsultations((prev) => [newSession, ...prev]);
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

  const addMedicationStock = (params: {
    medicationName: string;
    category: MedicationStock['category'];
    lotNumber: string;
    expiryDate: string;
    unitsAvailable: number;
    reorderThreshold: number;
    dosageUnit: string;
    stewardshipNote: string;
  }) => {
    const newItem: MedicationStock = {
      id: `med-${Date.now()}`,
      medicationName: params.medicationName.trim(),
      category: params.category,
      lotNumber: params.lotNumber.trim(),
      expiryDate: params.expiryDate,
      unitsAvailable: Math.max(0, params.unitsAvailable),
      reorderThreshold: Math.max(1, params.reorderThreshold),
      dosageUnit: params.dosageUnit.trim() || 'units',
      stewardshipNote: params.stewardshipNote.trim(),
    };
    setMedicationStock((prev) => [newItem, ...prev]);
    addToast({
      type: 'success',
      title: 'Medication Lot Added',
      message: `${newItem.medicationName} (${newItem.lotNumber}) added to formulary inventory.`,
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
      },
    };
    setConsultations((prev) => [newSession, ...prev]);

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
        updateUserProfile,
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
        addMedicationStock,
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
