import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useTheme } from '../context/ThemeContext';
import { UserRole } from '../types/hospital';
import { GmailAssistantModal } from './GmailAssistantModal';
import {
  Activity,
  Stethoscope,
  Globe,
  MessageSquareText,
  AudioLines,
  FileCheck2,
  Mail,
  Sun,
  Moon,
  LogIn,
  LogOut,
  Menu,
  X,
  Check,
  RefreshCw,
  ChevronDown,
} from 'lucide-react';

export type WorkspaceTab =
  | 'patient'
  | 'doctor'
  | 'epidemiology'
  | 'chatbot'
  | 'voice'
  | 'ledger';

interface SidebarProps {
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  onOpenDispatch: () => void;
}

const NAV_GROUPS: {
  label: string;
  items: { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    label: 'Clinical Operations',
    items: [
      { id: 'patient', label: 'Patient Care', icon: Activity },
      { id: 'doctor', label: 'Physician Triage', icon: Stethoscope },
      { id: 'epidemiology', label: 'Outbreak Surveillance', icon: Globe },
    ],
  },
  {
    label: 'Clinical Support',
    items: [
      { id: 'chatbot', label: 'Clinical Desk', icon: MessageSquareText },
      { id: 'voice', label: 'Voice Consult', icon: AudioLines },
    ],
  },
  {
    label: 'Records & Governance',
    items: [{ id: 'ledger', label: 'Audit Ledger', icon: FileCheck2 }],
  },
];

const WORKSPACE_LABELS: Record<WorkspaceTab, { title: string; subtitle: string }> = {
  patient: {
    title: 'Patient Care',
    subtitle: 'Symptom intake, telehealth access, clearance pass, and prescriptions',
  },
  doctor: {
    title: 'Physician Triage',
    subtitle: 'Patient queue management, clinical diagnosis, and medication issuance',
  },
  epidemiology: {
    title: 'Outbreak Surveillance',
    subtitle: 'Regional outbreak map, hospital routing, and pathogen prevalence analytics',
  },
  chatbot: {
    title: 'Clinical Desk',
    subtitle: 'Infectious disease reference, medical literature search, and facility lookup',
  },
  voice: {
    title: 'Voice Consult',
    subtitle: 'Real-time spoken triage guidance with live clinical transcription',
  },
  ledger: {
    title: 'Audit Ledger',
    subtitle: 'Cryptographic record verification, clinical registry, and integrity checks',
  },
};

export const ClinicalSidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  mobileOpen,
  setMobileOpen,
  onOpenDispatch,
}) => {
  const {
    currentUser,
    switchRole,
    firebaseUser,
    signInWithGoogle,
    signOutFirebase,
    addToast,
    intakes,
  } = useHospital();
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const pendingCount = intakes.filter((i) => i.status === 'Pending_Triage').length;

  const handleSelectRole = (role: UserRole) => {
    switchRole(role);
    setRoleMenuOpen(false);
    if (role === 'Patient') setActiveTab('patient');
    else if (role === 'Doctor') setActiveTab('doctor');
    else if (role === 'HealthOfficer') setActiveTab('epidemiology');
    else if (role === 'Admin') setActiveTab('ledger');
  };

  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogle();
      addToast({
        type: 'success',
        title: 'Signed In',
        message: 'Your Google account is connected for clinical records and Gmail dispatch.',
      });
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Sign-In Canceled',
        message: err?.message || 'Unable to complete Google sign-in.',
      });
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 select-none">
      {/* Brand Lockup */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-teal-700 dark:bg-teal-500 flex items-center justify-center text-white dark:text-slate-950 shadow-xs">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <div className="font-semibold text-sm tracking-tight text-slate-900 dark:text-white leading-none">
              Hospi-Chain
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-none">
              Clinical Health Network
            </div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {group.label}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileOpen(false);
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
                  {item.id === 'doctor' && pendingCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] font-mono font-medium rounded-md bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 tabular-nums">
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}

        {/* Direct Clinical Dispatch Item */}
        <div className="space-y-1">
          <div className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Communications
          </div>
          <button
            onClick={() => {
              onOpenDispatch();
              setMobileOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            <Mail className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
            <span>Clinical Dispatch</span>
          </button>
        </div>
      </nav>

      {/* Role & Account Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-50/60 dark:bg-slate-950/40 shrink-0">
        {/* Clinical Perspective Switcher */}
        <div className="relative">
          <button
            onClick={() => setRoleMenuOpen((prev) => !prev)}
            className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
          >
            <div className="h-9 w-9 rounded-full overflow-hidden bg-teal-50 dark:bg-teal-950 border border-slate-200 dark:border-slate-700 shrink-0">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-xs font-semibold text-teal-700 dark:text-teal-300">
                  {currentUser.name.charAt(0)}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {currentUser.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {currentUser.role === 'HealthOfficer' ? 'Public Health Officer' : currentUser.role}
              </div>
            </div>
            <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
          </button>

          {roleMenuOpen && (
            <div className="absolute bottom-full left-0 right-0 mb-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-1.5 z-30">
              <div className="px-2.5 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Switch Clinical Role
              </div>
              {(
                [
                  { role: 'Patient', label: 'Patient Care View' },
                  { role: 'Doctor', label: 'Attending Physician' },
                  { role: 'HealthOfficer', label: 'Public Health Officer' },
                  { role: 'Admin', label: 'Records Administrator' },
                ] as { role: UserRole; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.role}
                  onClick={() => handleSelectRole(opt.role)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    currentUser.role === opt.role
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{opt.label}</span>
                  {currentUser.role === opt.role && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Google Auth Button */}
        {firebaseUser ? (
          <div className="flex items-center justify-between px-2 py-1 text-xs">
            <span className="text-slate-500 dark:text-slate-400 truncate max-w-[160px]" title={firebaseUser.email || ''}>
              {firebaseUser.email}
            </span>
            <button
              onClick={signOutFirebase}
              className="text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1 font-medium cursor-pointer shrink-0"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <button
            onClick={handleGoogleSignIn}
            className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogIn className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
            <span>Sign in with Google</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-[272px] max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

interface TopHeaderProps {
  activeTab: WorkspaceTab;
  onOpenMobileMenu: () => void;
  onOpenDispatch: () => void;
}

export const ClinicalHeader: React.FC<TopHeaderProps> = ({
  activeTab,
  onOpenMobileMenu,
  onOpenDispatch,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { recordSyncStatus, syncRecords } = useHospital();
  const meta = WORKSPACE_LABELS[activeTab];

  return (
    <header className="h-14 sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex items-center gap-2 text-sm">
          <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">Hospi-Chain</span>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
          <h1 className="font-semibold text-slate-900 dark:text-white truncate">{meta.title}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Subtle Clinical Record Commit Confirmation */}
        <button
          onClick={syncRecords}
          className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="Synchronize patient records"
        >
          {recordSyncStatus === 'saving' ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-teal-600 dark:text-teal-400" />
              <span>Saving…</span>
            </>
          ) : (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Records saved</span>
            </>
          )}
        </button>

        <button
          onClick={onOpenDispatch}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Mail className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
          <span className="hidden sm:inline">Dispatch</span>
        </button>

        <button
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
};

// Re-export GmailAssistantModal for App shell
export { GmailAssistantModal };
