import React, { useEffect, useRef } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useTheme } from '../context/ThemeContext';
import { GmailAssistantModal } from './GmailAssistantModal';
import { HospiChainLogo } from './HospiChainLogo';
import { formatTxHash, formatAddress } from '../utils/crypto';
import {
  Activity,
  Stethoscope,
  Globe,
  BedDouble,
  FlaskConical,
  Pill,
  Ambulance,
  MessageSquareText,
  AudioLines,
  Blocks,
  Mail,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Check,
  RefreshCw,
  HeartHandshake,
  Camera,
  Film,
  ShieldCheck,
} from 'lucide-react';

export type WorkspaceTab =
  | 'lounge'
  | 'patient'
  | 'gallery'
  | 'media'
  | 'doctor'
  | 'epidemiology'
  | 'wards'
  | 'labs'
  | 'pharmacy'
  | 'referrals'
  | 'chatbot'
  | 'voice'
  | 'ledger';

interface SidebarProps {
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  onOpenDispatch: () => void;
}

const NAV_GROUPS: {
  label: string;
  items: { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    label: 'Patient & Waiting Lounge',
    items: [
      { id: 'lounge', label: 'Waiting Lounge', icon: HeartHandshake },
      { id: 'patient', label: 'Patient Care & Intake', icon: Activity },
      { id: 'gallery', label: 'Hospital Gallery', icon: Camera },
      { id: 'media', label: 'Wellness Media Hub', icon: Film },
    ],
  },
  {
    label: 'Clinical & Global Care',
    items: [
      { id: 'chatbot', label: 'Clinical Desk', icon: MessageSquareText },
      { id: 'voice', label: 'Voice Consult', icon: AudioLines },
      { id: 'doctor', label: 'Physician Triage', icon: Stethoscope },
      { id: 'epidemiology', label: 'Global Health Map', icon: Globe },
    ],
  },
  {
    label: 'Hospital Operations',
    items: [
      { id: 'wards', label: 'Isolation Wards', icon: BedDouble },
      { id: 'labs', label: 'Diagnostic Labs', icon: FlaskConical },
      { id: 'pharmacy', label: 'E-Pharmacy Desk', icon: Pill },
      { id: 'referrals', label: 'Referrals & EMS', icon: Ambulance },
    ],
  },
  {
    label: 'Blockchain Core',
    items: [{ id: 'ledger', label: 'Chain Explorer & Vault', icon: Blocks }],
  },
];

const WORKSPACE_LABELS: Record<WorkspaceTab, { title: string; subtitle: string }> = {
  lounge: {
    title: 'Patient Waiting Lounge',
    subtitle: 'Pre-visit preparation, live queue status, and illustrated care guides',
  },
  patient: {
    title: 'Patient Care & Intake',
    subtitle: 'Symptom intake, telehealth access, clearance pass, and verified prescriptions',
  },
  gallery: {
    title: 'Hospital Gallery & Virtual Tour',
    subtitle: 'Explore global accredited hospital suites, diagnostics wings, and healing gardens',
  },
  media: {
    title: 'Wellness Media Hub',
    subtitle: 'Guided 4-7-8 breathing studio and interactive chaptered health reels',
  },
  doctor: {
    title: 'Physician Triage',
    subtitle: 'Patient queue management, clinical diagnosis, and medication issuance',
  },
  epidemiology: {
    title: 'Global Health Map',
    subtitle: 'Worldwide hospital locator, live routing, and multi-continent surveillance hubs',
  },
  wards: {
    title: 'Isolation Wards & Bed Capacity',
    subtitle: 'Negative-pressure ICU allocation, patient bed assignment, and turnover status',
  },
  labs: {
    title: 'Diagnostic Laboratory Queue',
    subtitle: 'Molecular PCR and pathology order tracking, verification, and panic alerts',
  },
  pharmacy: {
    title: 'E-Pharmacy & Dispensing Desk',
    subtitle: 'Verified prescription dispensing, clinical safety checks, and formulary stock',
  },
  referrals: {
    title: 'Inter-Hospital Referrals & EMS',
    subtitle: 'Global tertiary center transfers, ambulance dispatch, and structured handovers',
  },
  chatbot: {
    title: 'Clinical Desk',
    subtitle: 'Interactive consultation with an attending physician and global facility guidance',
  },
  voice: {
    title: 'Voice Consult',
    subtitle: 'Real-time spoken consultation with live clinical transcription',
  },
  ledger: {
    title: 'Chain Explorer & Integrity Vault',
    subtitle: 'Live SHA-256 hash-chained blocks, transaction receipts, and tamper verification',
  },
};

export const ClinicalSidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  menuOpen,
  setMenuOpen,
  onOpenDispatch,
}) => {
  const {
    currentUser,
    firebaseUser,
    signOutFirebase,
    intakes,
    labOrders,
    prescriptions,
    hospitalReferrals,
    blocks,
  } = useHospital();

  const autoHideTimerRef = useRef<number | null>(null);

  const resetAutoHideTimer = () => {
    if (autoHideTimerRef.current) {
      window.clearTimeout(autoHideTimerRef.current);
    }
    autoHideTimerRef.current = window.setTimeout(() => {
      setMenuOpen(false);
    }, 10000);
  };

  // Start 10-second inactivity auto-hide timer whenever the drawer opens; close on Escape
  useEffect(() => {
    if (!menuOpen) {
      if (autoHideTimerRef.current) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      return;
    }

    resetAutoHideTimer();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      } else {
        resetAutoHideTimer();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (autoHideTimerRef.current) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuOpen]);

  const pendingCount = intakes.filter((i) => i.status === 'Pending_Triage').length;
  const activeLabsCount = labOrders.filter((o) => o.status !== 'Result_Verified').length;
  const pendingRxCount = prescriptions.filter((p) => !p.dispensed).length;
  const activeReferralsCount = hospitalReferrals.filter((r) => r.status !== 'Admitted').length;

  const getTabCounter = (id: WorkspaceTab): number => {
    if (id === 'doctor') return pendingCount;
    if (id === 'labs') return activeLabsCount;
    if (id === 'pharmacy') return pendingRxCount;
    if (id === 'referrals') return activeReferralsCount;
    if (id === 'ledger') return blocks.length;
    return 0;
  };

  return (
    <>
      {/* Backdrop overlay: click anywhere outside to fold menu away */}
      <div
        aria-hidden={!menuOpen}
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] transition-opacity duration-200 ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Pop-In / Pop-Out Services Drawer */}
      <aside
        aria-label="Hospi-Chain Services Menu"
        onMouseMove={menuOpen ? resetAutoHideTimer : undefined}
        onTouchStart={menuOpen ? resetAutoHideTimer : undefined}
        className={`fixed top-0 left-0 bottom-0 z-50 w-[290px] max-w-[86vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl transform transition-transform duration-250 ease-out flex flex-col select-none ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
          <HospiChainLogo size="md" showWordmark showSubtitle />
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close services menu"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* All Hospital Services */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                const count = getTabCounter(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? 'text-teal-700 dark:text-teal-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {count > 0 && (
                      <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          {/* Direct Gmail Clinical Dispatch */}
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Communications
            </div>
            <button
              type="button"
              onClick={() => {
                onOpenDispatch();
                setMenuOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <Mail className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
              <span>Gmail Clinical Dispatch</span>
            </button>
          </div>
        </nav>

        {/* Real Verified User Account Footer (Zero Demo Role Switcher) */}
        <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-950/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-full overflow-hidden bg-teal-50 dark:bg-teal-950 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-sm font-bold text-teal-700 dark:text-teal-300">
                  {currentUser.name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {currentUser.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {currentUser.role} · {currentUser.jurisdiction || 'Global Network'}
              </div>
              <div className="text-[10px] font-mono text-teal-700 dark:text-teal-400 truncate">
                {formatAddress(currentUser.walletAddress)}
              </div>
            </div>
          </div>

          {firebaseUser && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs">
              <span
                className="text-slate-500 dark:text-slate-400 truncate max-w-[165px]"
                title={firebaseUser.email || ''}
              >
                {firebaseUser.email}
              </span>
              <button
                type="button"
                onClick={signOutFirebase}
                className="text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1 font-medium cursor-pointer shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

interface TopHeaderProps {
  activeTab: WorkspaceTab;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenDispatch: () => void;
}

export const ClinicalHeader: React.FC<TopHeaderProps> = ({
  activeTab,
  menuOpen,
  onToggleMenu,
  onNavigateTab,
  onOpenDispatch,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { recordSyncStatus, syncRecords, blocks, chainVerified, currentUser, signOutFirebase } =
    useHospital();
  const meta = WORKSPACE_LABELS[activeTab];
  const latestBlock = blocks[blocks.length - 1];

  return (
    <header className="h-15 sticky top-0 z-30 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Three-Stroke Services Button beside Hospi-Chain Brand + Active View */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleMenu}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close Hospi-Chain services menu' : 'Open Hospi-Chain services menu'}
          title="Open Hospi-Chain Services"
          className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 ${
            menuOpen
              ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('lounge')}
          className="cursor-pointer shrink-0"
          title="Hospi-Chain Home"
        >
          <HospiChainLogo size="sm" showWordmark />
        </button>

        <span className="text-slate-300 dark:text-slate-700 hidden md:inline">/</span>
        <h1 className="font-semibold text-sm text-slate-900 dark:text-white truncate hidden md:block">
          {meta.title}
        </h1>
      </div>

      {/* Right: Live Blockchain Ticker, Sync, Dispatch, Theme, Profile */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Live Blockchain Core Ticker */}
        <button
          type="button"
          onClick={() => onNavigateTab('ledger')}
          title="Inspect live SHA-256 Blockchain Explorer"
          className="hidden xl:inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-teal-200/80 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/50 hover:bg-teal-100/70 dark:hover:bg-teal-950 text-xs transition-colors cursor-pointer"
        >
          <ShieldCheck
            className={`h-3.5 w-3.5 shrink-0 ${
              chainVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'
            }`}
          />
          <span className="font-mono font-semibold text-teal-900 dark:text-teal-200 tabular-nums">
            Block #{latestBlock?.blockNumber ?? 0}
          </span>
          {latestBlock?.blockHash && (
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {formatTxHash(latestBlock.blockHash)}
            </span>
          )}
        </button>

        {/* Subtle Record Sync */}
        <button
          type="button"
          onClick={syncRecords}
          className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="Synchronize blockchain & clinical records"
        >
          {recordSyncStatus === 'saving' ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-teal-600 dark:text-teal-400" />
              <span>Saving…</span>
            </>
          ) : (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Synced</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenDispatch}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Mail className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
          <span className="hidden sm:inline">Dispatch</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* Real User Mini Avatar + Sign-Out */}
        <div className="hidden sm:flex items-center gap-2 pl-2 ml-1 border-l border-slate-200 dark:border-slate-800">
          {currentUser.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.name}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full border border-slate-200 dark:border-slate-700 object-cover"
            />
          ) : (
            <div className="h-8 w-8 rounded-full bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 flex items-center justify-center text-xs font-bold">
              {currentUser.name.charAt(0).toUpperCase()}
            </div>
          )}
          <button
            type="button"
            onClick={signOutFirebase}
            title="Sign out of Hospi-Chain"
            aria-label="Sign out"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};

export { GmailAssistantModal };
