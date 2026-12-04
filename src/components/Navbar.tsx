import React, { useEffect, useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useTheme } from '../context/ThemeContext';
import { useAccessibility } from '../context/AccessibilityContext';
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
  Accessibility,
  Volume2,
  Square,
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
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ALL_NAV_GROUPS: {
  label: string;
  items: NavItem[];
}[] = [
  {
    label: 'Admin',
    items: [{ id: 'admin', label: 'Admin Control', shortLabel: 'Admin', icon: Crown }],
  },
  {
    label: 'Patient Care',
    items: [
      { id: 'lounge', label: 'Waiting Room', shortLabel: 'Waiting', icon: HeartHandshake },
      { id: 'consult', label: 'Doctors & Consult', shortLabel: 'Doctors', icon: MessageSquareText },
      { id: 'directory', label: 'Directory', shortLabel: 'Directory', icon: Compass },
      { id: 'patient', label: 'My Records', shortLabel: 'Records', icon: Activity },
    ],
  },
  {
    label: 'Clinical Tools',
    items: [
      { id: 'doctor', label: 'Triage Queue', shortLabel: 'Queue', icon: Stethoscope },
      { id: 'wards', label: 'Wards', shortLabel: 'Wards', icon: BedDouble },
      { id: 'labs', label: 'Labs', shortLabel: 'Labs', icon: FlaskConical },
      { id: 'pharmacy', label: 'Pharmacy', shortLabel: 'Rx', icon: Pill },
      { id: 'referrals', label: 'Referrals', shortLabel: 'Transfers', icon: Ambulance },
    ],
  },
  {
    label: 'Ledger & Map',
    items: [
      { id: 'epidemiology', label: 'Health Map', shortLabel: 'Map', icon: Globe },
      { id: 'ledger', label: 'Chain Explorer', shortLabel: 'Ledger', icon: Blocks },
    ],
  },
];

const WORKSPACE_LABELS: Record<WorkspaceTab, string> = {
  admin: 'Admin Control',
  lounge: 'Waiting Room',
  consult: 'Doctors & Consult',
  directory: 'Directory & Wellness',
  patient: 'My Records',
  doctor: 'Triage Queue',
  wards: 'Wards',
  labs: 'Labs',
  pharmacy: 'Pharmacy',
  referrals: 'Referrals',
  epidemiology: 'Health Map',
  ledger: 'Chain Explorer',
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
  const { openA11yPanel } = useAccessibility();

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen, setMenuOpen]);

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
        aria-hidden="true"
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px] transition-opacity duration-200 ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Role-Scoped Accessible Slide Drawer */}
      <aside
        role="dialog"
        aria-modal={menuOpen}
        aria-label="Hospi-Chain Menu"
        aria-hidden={!menuOpen}
        className={`fixed top-0 left-0 bottom-0 z-50 w-[300px] max-w-[88vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl transform transition-transform duration-200 ease-out flex flex-col ${
          menuOpen ? 'translate-x-0 visible' : '-translate-x-full invisible'
        }`}
      >
        {/* Drawer Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
          <HospiChainLogo size="md" showWordmark />
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close navigation menu"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Role-Filtered Services */}
        <nav aria-label="Main pages" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {visibleGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMenuOpen(false);
                    }}
                    className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-3.5 rounded-xl text-base font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-5 w-5 shrink-0 ${
                          isActive ? 'text-white' : 'text-teal-700 dark:text-teal-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {count > 0 && (
                      <span
                        className={`text-sm font-mono font-bold tabular-nums ${
                          isActive
                            ? 'text-amber-200'
                            : item.id === 'admin'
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

          {/* Accessibility & Clinical Dispatch Tools */}
          <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                openA11yPanel();
              }}
              className="w-full min-h-[48px] flex items-center gap-3 px-3.5 rounded-xl text-base font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-950 transition-colors cursor-pointer"
            >
              <Accessibility className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Accessibility &amp; Read Aloud</span>
            </button>

            {canUseDispatch && (
              <button
                type="button"
                onClick={() => {
                  onOpenDispatch();
                  setMenuOpen(false);
                }}
                className="w-full min-h-[48px] flex items-center gap-3 px-3.5 rounded-xl text-base font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Mail className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>Gmail Dispatch</span>
              </button>
            )}
          </div>
        </nav>

        {/* Real Verified User Account Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50 dark:bg-slate-950 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenProfile?.();
            }}
            aria-label={`View profile for ${currentUser.name}`}
            className="w-full min-h-[52px] text-left flex items-center gap-3 rounded-xl p-2 -m-1 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <div className="h-11 w-11 rounded-full overflow-hidden bg-teal-100 dark:bg-teal-950 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-base font-bold text-teal-800 dark:text-teal-200">
                  {currentUser.name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-white truncate">
                {currentUser.name}
              </div>
              <div className="text-xs text-teal-700 dark:text-teal-400 font-semibold truncate">
                {formatRoleLabel(currentUser.role, currentUser.isSuperAdmin)}
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                {formatAddress(currentUser.walletAddress)}
              </div>
            </div>
          </button>

          {firebaseUser && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-sm">
              <span className="text-slate-600 dark:text-slate-400 truncate max-w-[160px]">
                {currentUser.username ? `@${currentUser.username}` : firebaseUser.email}
              </span>
              <button
                type="button"
                onClick={signOutFirebase}
                className="min-h-[44px] px-2 text-slate-700 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1.5 font-bold cursor-pointer shrink-0"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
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
  const { isReading, readPageAloud, openA11yPanel } = useAccessibility();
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

  const activeTitle = WORKSPACE_LABELS[activeTab];
  const latestBlock = blocks[blocks.length - 1];
  const allowedTabs = getAllowedTabsForUser(currentUser);
  const homeTab = getHomeTabForUser(currentUser);
  const canUseDispatch = currentUser.isSuperAdmin || isApprovedClinician(currentUser);
  const showInlineTabs = !currentUser.isSuperAdmin;

  const pendingApprovalsCount = registeredUsers.filter(
    (u) => u.verificationStatus === 'pending' && u.role !== 'Admin'
  ).length;

  const flatItemMap = new Map<WorkspaceTab, NavItem>();
  ALL_NAV_GROUPS.forEach((g) => g.items.forEach((i) => flatItemMap.set(i.id, i)));

  return (
    <header className="h-14 sm:h-16 sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2">
      {/* Left: Menu + Brand + Scoped Desktop Tabs */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleMenu}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer shrink-0 ${
            menuOpen
              ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab(homeTab)}
          aria-label="Hospi-Chain Home"
          className="cursor-pointer shrink-0 min-h-[44px] inline-flex items-center"
        >
          <HospiChainLogo size="sm" showWordmark />
        </button>

        {showInlineTabs ? (
          <nav
            aria-label="Primary navigation"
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
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigateTab(tabId)}
                  className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-amber-50 dark:hover:bg-slate-800 hover:text-teal-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        ) : (
          <span className="hidden md:inline-block font-bold text-base text-slate-900 dark:text-white truncate pl-2 border-l border-slate-200 dark:border-slate-800">
            {activeTitle}
          </span>
        )}
      </div>

      {/* Right: Accessibility / Read Aloud + Key Controls + Profile Avatar */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* 1-Tap Read Aloud Toggle (visible on all screen sizes!) */}
        <button
          type="button"
          onClick={readPageAloud}
          aria-pressed={isReading}
          aria-label={isReading ? 'Stop reading page aloud' : 'Read page aloud'}
          title={isReading ? 'Stop reading aloud' : 'Read page aloud (Alt+R)'}
          className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border inline-flex items-center justify-center gap-1.5 text-sm font-bold transition-colors cursor-pointer ${
            isReading
              ? 'border-rose-600 bg-rose-600 text-white'
              : 'border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 hover:bg-teal-100'
          }`}
        >
          {isReading ? (
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          )}
          <span className="hidden xl:inline">{isReading ? 'Stop' : 'Read Aloud'}</span>
        </button>

        {/* Accessibility Options Drawer Button */}
        <button
          type="button"
          onClick={openA11yPanel}
          aria-label="Open accessibility settings: text size, high contrast, screen reader"
          title="Accessibility & Text Size (Alt+A)"
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
        >
          <Accessibility className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
        </button>

        {currentUser.isSuperAdmin && (
          <button
            type="button"
            onClick={() => onNavigateTab('admin')}
            className={`hidden md:inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
              pendingApprovalsCount > 0
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Crown className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>{pendingApprovalsCount > 0 ? `${pendingApprovalsCount} Pending` : 'Admin'}</span>
          </button>
        )}

        {currentUser.isSuperAdmin && (
          <button
            type="button"
            onClick={() => onNavigateTab('ledger')}
            aria-label={`Open Blockchain Explorer, Block ${latestBlock?.blockNumber ?? 0}`}
            className="hidden xl:inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50 dark:bg-teal-950/50 text-sm transition-colors cursor-pointer"
          >
            <ShieldCheck
              className={`h-4 w-4 shrink-0 ${
                chainVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'
              }`}
              aria-hidden="true"
            />
            <span className="font-mono font-bold text-teal-900 dark:text-teal-200 tabular-nums">
              #{latestBlock?.blockNumber ?? 0}
            </span>
            {latestBlock?.blockHash && (
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {formatTxHash(latestBlock.blockHash)}
              </span>
            )}
          </button>
        )}

        {/* Record Sync (Desktop only) */}
        <button
          type="button"
          onClick={syncRecords}
          aria-label="Synchronize records"
          className="hidden md:inline-flex items-center gap-1.5 min-h-[44px] px-2.5 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {recordSyncStatus === 'saving' ? (
            <RefreshCw className="h-4 w-4 animate-spin text-teal-600" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          )}
          <span className="hidden lg:inline">{recordSyncStatus === 'saving' ? 'Saving' : 'Synced'}</span>
        </button>

        {canUseDispatch && (
          <button
            type="button"
            onClick={onOpenDispatch}
            aria-label="Open Gmail Clinical Dispatch"
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Mail className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span className="hidden lg:inline">Dispatch</span>
          </button>
        )}

        {/* Dark / Light Mode Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="h-5 w-5 text-amber-400" aria-hidden="true" />
          ) : (
            <Moon className="h-5 w-5" aria-hidden="true" />
          )}
        </button>

        {/* User Avatar (Clickable to View Profile) + Sign-Out */}
        <div className="flex items-center gap-1 pl-1.5 border-l border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => (onOpenProfile ? onOpenProfile() : setLocalProfileOpen(true))}
            aria-label={`View your profile (${currentUser.name})`}
            className="min-h-[44px] min-w-[44px] rounded-full inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <span className="h-9 w-9 rounded-full overflow-hidden ring-2 ring-transparent hover:ring-teal-500 transition-all flex items-center justify-center bg-teal-100 dark:bg-teal-950">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-sm font-bold text-teal-800 dark:text-teal-200">
                  {currentUser.name.charAt(0).toUpperCase()}
                </span>
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={signOutFirebase}
            aria-label="Sign out of Hospi-Chain"
            className="hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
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

/* Mobile Thumb-Zone Bottom Navigation Bar (Visible on phones & tablets < lg) */
interface MobileBottomNavProps {
  activeTab: WorkspaceTab;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ activeTab, onNavigateTab }) => {
  const { currentUser } = useHospital();
  const allowedTabs = getAllowedTabsForUser(currentUser);

  const flatItemMap = new Map<WorkspaceTab, NavItem>();
  ALL_NAV_GROUPS.forEach((g) => g.items.forEach((i) => flatItemMap.set(i.id, i)));

  // Pick up to 4–5 most essential tabs for thumb reach on phones
  const primaryTabs: WorkspaceTab[] = currentUser.isSuperAdmin
    ? (['admin', 'lounge', 'consult', 'doctor', 'ledger'] as WorkspaceTab[]).filter((t) =>
        allowedTabs.includes(t)
      )
    : allowedTabs.slice(0, 5);

  if (primaryTabs.length === 0) return null;

  return (
    <nav
      aria-label="Mobile Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
    >
      <div
        className="grid items-center h-16 max-w-xl mx-auto px-1"
        style={{ gridTemplateColumns: `repeat(${primaryTabs.length}, minmax(0, 1fr))` }}
      >
        {primaryTabs.map((tabId) => {
          const item = flatItemMap.get(tabId);
          if (!item) return null;
          const Icon = item.icon;
          const isActive = activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onNavigateTab(tabId)}
              className={`min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer px-1 ${
                isActive
                  ? 'text-teal-700 dark:text-teal-300 font-bold'
                  : 'text-slate-600 dark:text-slate-400 font-medium hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span
                className={`px-3 py-1 rounded-full transition-colors ${
                  isActive ? 'bg-teal-100 dark:bg-teal-950' : ''
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs leading-none truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export { GmailAssistantModal, UserProfileModal };
