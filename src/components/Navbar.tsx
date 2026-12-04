import React, { useEffect, useRef, useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useTheme } from '../context/ThemeContext';
import { GmailAssistantModal } from './GmailAssistantModal';
import { UserProfileModal } from './UserProfileModal';
import { HospiChainLogo } from './HospiChainLogo';
import { formatTxHash, formatAddress } from '../utils/crypto';
import type { WorkspaceTab } from '../types/hospital';
import {
  getAllowedTabsForUser,
  getHomeTabForUser,
  formatRoleLabel,
  isApprovedClinician,
} from '../lib/rbac';
import {
  Activity,
  Stethoscope,
  Globe,
  BedDouble,
  FlaskConical,
  Pill,
  Ambulance,
  MessageSquareText,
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
  ShieldCheck,
  Crown,
  Compass,
} from 'lucide-react';

export type { WorkspaceTab };

interface SidebarProps {
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  onOpenDispatch: () => void;
  onOpenProfile?: () => void;
}

interface NavItem {
  id: WorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ALL_NAV_GROUPS: {
  label: string;
  items: NavItem[];
}[] = [
  {
    label: 'Administration',
    items: [{ id: 'admin', label: 'Admin Control', icon: Crown }],
  },
  {
    label: 'Patient Care',
    items: [
      { id: 'lounge', label: 'Waiting Room', icon: HeartHandshake },
      { id: 'consult', label: 'Doctors & Consult', icon: MessageSquareText },
      { id: 'directory', label: 'Directory & Wellness', icon: Compass },
      { id: 'patient', label: 'My Records', icon: Activity },
    ],
  },
  {
    label: 'Clinical Workspace',
    items: [
      { id: 'doctor', label: 'Triage Queue', icon: Stethoscope },
      { id: 'wards', label: 'Wards', icon: BedDouble },
      { id: 'labs', label: 'Labs', icon: FlaskConical },
      { id: 'pharmacy', label: 'Pharmacy', icon: Pill },
      { id: 'referrals', label: 'Referrals', icon: Ambulance },
    ],
  },
  {
    label: 'Global Oversight & Ledger',
    items: [
      { id: 'epidemiology', label: 'Global Health Map', icon: Globe },
      { id: 'ledger', label: 'Chain Explorer', icon: Blocks },
    ],
  },
];

const WORKSPACE_LABELS: Record<WorkspaceTab, { title: string; subtitle: string }> = {
  admin: {
    title: 'Super Admin Control',
    subtitle: 'Authorize clinicians, verify medical staff, and manage global hospital roles',
  },
  lounge: {
    title: 'Waiting Room',
    subtitle: 'Verified doctors on duty, visit checklist, wellness studio, and hospital tour',
  },
  consult: {
    title: 'Doctors & Consult',
    subtitle: 'Direct doctor video calls, specialist desks, voice studio, and worldwide hospital finder',
  },
  directory: {
    title: 'Directory & Wellness',
    subtitle: 'Verified doctors, medical departments, daily wellness streaks, and community health tips',
  },
  patient: {
    title: 'My Records',
    subtitle: 'Your symptom check-ins, prescriptions, clearance pass, and tamper-proof receipts',
  },
  doctor: {
    title: 'Triage Queue',
    subtitle: 'Patient queue management, clinical diagnosis, and medication issuance',
  },
  wards: {
    title: 'Wards',
    subtitle: 'Isolation bed allocation, negative-pressure capacity, and turnover status',
  },
  labs: {
    title: 'Labs',
    subtitle: 'Diagnostic laboratory order queue, specimen tracking, and verified results',
  },
  pharmacy: {
    title: 'Pharmacy',
    subtitle: 'Verified prescription dispensing, clinical safety checks, and formulary stock',
  },
  referrals: {
    title: 'Referrals',
    subtitle: 'Inter-hospital emergency transfers, ambulance dispatch, and handovers',
  },
  epidemiology: {
    title: 'Global Health Map',
    subtitle: 'Worldwide hospital locator, live routing, and multi-continent surveillance hubs',
  },
  ledger: {
    title: 'Chain Explorer',
    subtitle: 'Live SHA-256 hash-chained blocks, audit receipts, and tamper verification',
  },
};

export const ClinicalSidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  menuOpen,
  setMenuOpen,
  onOpenDispatch,
  onOpenProfile,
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
    registeredUsers,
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

  const allowedSet = new Set(getAllowedTabsForUser(currentUser));
  const visibleGroups = ALL_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => allowedSet.has(item.id)),
  })).filter((group) => group.items.length > 0);

  const canUseDispatch = currentUser.isSuperAdmin || isApprovedClinician(currentUser);
  const pendingApprovalsCount = registeredUsers.filter(
    (u) => u.verificationStatus === 'pending' && u.role !== 'Admin'
  ).length;
  const pendingCount = intakes.filter((i) => i.status === 'Pending_Triage').length;
  const activeLabsCount = labOrders.filter((o) => o.status !== 'Result_Verified').length;
  const pendingRxCount = prescriptions.filter((p) => !p.dispensed).length;
  const activeReferralsCount = hospitalReferrals.filter((r) => r.status !== 'Admitted').length;

  const getTabCounter = (id: WorkspaceTab): number => {
    if (id === 'admin') return pendingApprovalsCount;
    if (id === 'doctor') return pendingCount;
    if (id === 'labs') return activeLabsCount;
    if (id === 'pharmacy') return pendingRxCount;
    if (id === 'referrals') return activeReferralsCount;
    if (id === 'ledger') return blocks.length;
    return 0;
  };

  return (
    <>
      {/* Backdrop overlay */}
      <div
        aria-hidden={!menuOpen}
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] transition-opacity duration-200 ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Role-Scoped Pop-In / Pop-Out Drawer */}
      <aside
        aria-label="Hospi-Chain Navigation Menu"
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
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Role-Filtered Services */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {visibleGroups.map((group) => (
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
                        ? 'bg-gradient-to-r from-teal-50 to-amber-50/70 dark:from-teal-950/70 dark:to-teal-900/30 text-teal-800 dark:text-teal-300 border border-teal-200/60 dark:border-teal-800/50'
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
                      <span
                        className={`text-[11px] font-mono font-semibold tabular-nums ${
                          item.id === 'admin'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          {/* Clinical Dispatch (Verified Clinicians & Super Admins only) */}
          {canUseDispatch && (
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
          )}
        </nav>

        {/* Real Verified User Account Footer */}
        <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-950/50 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenProfile?.();
            }}
            title="View your profile"
            className="w-full text-left flex items-center gap-2.5 rounded-xl p-1.5 -m-1.5 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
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
              <div className="text-[11px] text-teal-700 dark:text-teal-400 font-medium truncate">
                {formatRoleLabel(currentUser.role, currentUser.isSuperAdmin)}
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                {formatAddress(currentUser.walletAddress)}
              </div>
            </div>
          </button>

          {firebaseUser && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs">
              <span
                className="text-slate-500 dark:text-slate-400 truncate max-w-[165px]"
                title={currentUser.username ? `@${currentUser.username}` : firebaseUser.email || ''}
              >
                {currentUser.username ? `@${currentUser.username}` : firebaseUser.email}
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
  onOpenProfile?: () => void;
}

export const ClinicalHeader: React.FC<TopHeaderProps> = ({
  activeTab,
  menuOpen,
  onToggleMenu,
  onNavigateTab,
  onOpenDispatch,
  onOpenProfile,
}) => {
  const { theme, toggleTheme } = useTheme();
  const [localProfileOpen, setLocalProfileOpen] = useState(false);
  const {
    recordSyncStatus,
    syncRecords,
    blocks,
    chainVerified,
    currentUser,
    signOutFirebase,
    registeredUsers,
  } = useHospital();

  const meta = WORKSPACE_LABELS[activeTab];
  const latestBlock = blocks[blocks.length - 1];
  const allowedTabs = getAllowedTabsForUser(currentUser);
  const homeTab = getHomeTabForUser(currentUser);
  const canUseDispatch = currentUser.isSuperAdmin || isApprovedClinician(currentUser);
  const showInlineTabs = !currentUser.isSuperAdmin; // Patients (3 tabs) & Clinicians (5 tabs) get clean direct header tabs!

  const pendingApprovalsCount = registeredUsers.filter(
    (u) => u.verificationStatus === 'pending' && u.role !== 'Admin'
  ).length;

  const flatItemMap = new Map<WorkspaceTab, NavItem>();
  ALL_NAV_GROUPS.forEach((g) => g.items.forEach((i) => flatItemMap.set(i.id, i)));

  return (
    <header className="h-15 sticky top-0 z-30 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Menu Toggle + Brand + Active View or Scoped Tabs */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleMenu}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          title="Open Menu"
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
          onClick={() => onNavigateTab(homeTab)}
          className="cursor-pointer shrink-0"
          title="Hospi-Chain Home"
        >
          <HospiChainLogo size="sm" showWordmark />
        </button>

        {showInlineTabs ? (
          <nav
            aria-label="Workspace Tabs"
            className="hidden lg:flex items-center gap-1 ml-2 pl-3 border-l border-slate-200 dark:border-slate-800"
          >
            {allowedTabs.map((tabId) => {
              const item = flatItemMap.get(tabId);
              if (!item) return null;
              const Icon = item.icon;
              const isActive = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => onNavigateTab(tabId)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-teal-600 to-teal-700 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-amber-50/80 dark:hover:bg-slate-800 hover:text-teal-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        ) : (
          <>
            <span className="text-slate-300 dark:text-slate-700 hidden md:inline">/</span>
            <h1 className="font-semibold text-sm text-slate-900 dark:text-white truncate hidden md:block">
              {meta.title}
            </h1>
          </>
        )}
      </div>

      {/* Right: Role Badge / Admin Queue / Sync / Dispatch / Theme / Profile */}
      <div className="flex items-center gap-2 shrink-0">
        {currentUser.isSuperAdmin && (
          <button
            type="button"
            onClick={() => onNavigateTab('admin')}
            className={`hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              pendingApprovalsCount > 0
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Crown className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span>
              {pendingApprovalsCount > 0
                ? `${pendingApprovalsCount} Pending Approval`
                : 'Admin Control'}
            </span>
          </button>
        )}

        {/* Blockchain Ticker: Super Admin opens Chain Explorer; Patient opens My Records; Clinician shows read-only seal */}
        {currentUser.isSuperAdmin ? (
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
        ) : (
          <span
            className="hidden xl:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs text-slate-600 dark:text-slate-300"
            title="All actions are sealed on the tamper-proof Hospi-Chain ledger"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="font-medium">
              {formatRoleLabel(currentUser.role, currentUser.isSuperAdmin)}
            </span>
          </span>
        )}

        {/* Record Sync */}
        <button
          type="button"
          onClick={syncRecords}
          className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="Synchronize records"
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

        {canUseDispatch && (
          <button
            type="button"
            onClick={onOpenDispatch}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Mail className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
            <span className="hidden sm:inline">Dispatch</span>
          </button>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* Real User Mini Avatar (Clickable to View Profile) + Sign-Out */}
        <div className="flex items-center gap-2 pl-2 ml-1 border-l border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => (onOpenProfile ? onOpenProfile() : setLocalProfileOpen(true))}
            title={`View profile (${currentUser.name})`}
            aria-label="View your profile"
            className="h-8 w-8 rounded-full overflow-hidden ring-2 ring-transparent hover:ring-teal-500/70 focus:outline-none focus:ring-teal-600 transition-all cursor-pointer shrink-0 flex items-center justify-center bg-teal-100 dark:bg-teal-950"
          >
            {currentUser.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-teal-800 dark:text-teal-300">
                {currentUser.name.charAt(0).toUpperCase()}
              </span>
            )}
          </button>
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

      {!onOpenProfile && (
        <UserProfileModal
          isOpen={localProfileOpen}
          onClose={() => setLocalProfileOpen(false)}
          onNavigateTab={onNavigateTab}
        />
      )}
    </header>
  );
};

export { GmailAssistantModal, UserProfileModal };
