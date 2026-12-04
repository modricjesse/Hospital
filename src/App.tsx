import React, { useState, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import { HospitalProvider, useHospital } from './context/HospitalContext';
import { ThemeProvider } from './context/ThemeContext';
import { AccessibilityProvider, useAccessibility } from './context/AccessibilityContext';
import { AccessibilityDrawer } from './components/AccessibilityDrawer';
import {
  ClinicalSidebar,
  ClinicalHeader,
  MobileBottomNav,
  GmailAssistantModal,
  UserProfileModal,
  WorkspaceTab,
} from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { OnboardingModal } from './components/OnboardingModal';
import { PendingVerificationGate } from './components/PendingVerificationGate';
import { AdminConsole } from './components/AdminConsole';
import { PatientWaitingLounge } from './components/PatientWaitingLounge';
import { PatientConsultHub } from './components/PatientConsultHub';
import { DirectoryHub } from './components/DirectoryHub';
import { PatientPortal } from './components/PatientPortal';
import { DoctorPortal } from './components/DoctorPortal';
import { EpidemiologyDashboard } from './components/EpidemiologyDashboard';
import { WardBedManager } from './components/WardBedManager';
import { DiagnosticLabQueue } from './components/DiagnosticLabQueue';
import { PharmacyDispensingDesk } from './components/PharmacyDispensingDesk';
import { HospitalReferralBoard } from './components/HospitalReferralBoard';
import { LedgerExplorer } from './components/LedgerExplorer';
import { WebRtcConsultationModal } from './components/WebRtcConsultationModal';
import { ToastContainer } from './components/Toast';
import { HospiChainLogo } from './components/HospiChainLogo';
import { AssistantSpecialty, DispatchDraft } from './types/hospital';
import {
  getAllowedTabsForUser,
  getHomeTabForUser,
  isPendingOrRejectedAccount,
  isApprovedClinician,
} from './lib/rbac';
import { AlertTriangle, X, ExternalLink, Copy, Check, RefreshCw } from 'lucide-react';

const TAB_PAGE_TITLES: Record<WorkspaceTab, string> = {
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
  epidemiology: 'Global Health Map',
  ledger: 'Chain Explorer',
};

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ClinicalErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Clinical workspace boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-sm" role="alert">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                Workspace Recovery
              </h1>
            </div>
            <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-bold cursor-pointer"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AppContent: React.FC = () => {
  const {
    firebaseUser,
    isAuthReady,
    needsOnboarding,
    currentUser,
    toasts,
    dismissToast,
    closeVideoCall,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithGoogleRedirect,
    isSigningIn,
  } = useHospital();

  const { announce, stopReading } = useAccessibility();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('lounge');
  const [consultInitialMode, setConsultInitialMode] = useState<
    'direct' | 'assistants' | 'voice' | 'map'
  >('direct');
  const [consultSpecialty, setConsultSpecialty] = useState<AssistantSpecialty>('general');
  const [menuOpen, setMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [isDispatchOpen, setIsDispatchOpen] = useState(false);
  const [dispatchDraft, setDispatchDraft] = useState<DispatchDraft | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const allowedTabs = getAllowedTabsForUser(currentUser);
  const homeTab = getHomeTabForUser(currentUser);

  // Strict Route Guard: Ensure activeTab is ALWAYS permitted for the user's verified role
  useEffect(() => {
    if (!firebaseUser || needsOnboarding || isPendingOrRejectedAccount(currentUser)) return;
    if (!allowedTabs.includes(activeTab)) {
      setActiveTab(homeTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser, needsOnboarding, currentUser.role, currentUser.isSuperAdmin, currentUser.verificationStatus, activeTab]);

  // Also land newly signed-in Super Admin or Verified Clinician directly on their home tab
  useEffect(() => {
    if (firebaseUser && !needsOnboarding && !isPendingOrRejectedAccount(currentUser)) {
      setActiveTab(homeTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid, currentUser.role, currentUser.isSuperAdmin, currentUser.verificationStatus]);

  // WCAG 2.4.2 Page Titled: Keep browser title synced with active view
  useEffect(() => {
    if (!firebaseUser) {
      document.title = 'Hospi-Chain | Online Hospital';
    } else if (needsOnboarding) {
      document.title = 'Account Setup | Hospi-Chain';
    } else if (isPendingOrRejectedAccount(currentUser)) {
      document.title = 'Account Verification | Hospi-Chain';
    } else {
      const label = TAB_PAGE_TITLES[activeTab] || 'Workspace';
      document.title = `${label} | Hospi-Chain`;
    }
  }, [firebaseUser, needsOnboarding, currentUser, activeTab]);

  const handleNavigateTab = (tab: WorkspaceTab) => {
    const next = allowedTabs.includes(tab) ? tab : homeTab;
    setActiveTab(next);
    stopReading();
    announce(`Opened ${TAB_PAGE_TITLES[next] || next}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openDispatchModal = () => {
    if (!currentUser.isSuperAdmin && !isApprovedClinician(currentUser)) return;
    setDispatchDraft(null);
    setIsDispatchOpen(true);
  };

  const openDispatchWithDraft = (draft: DispatchDraft) => {
    if (!currentUser.isSuperAdmin && !isApprovedClinician(currentUser)) return;
    setDispatchDraft(draft);
    setIsDispatchOpen(true);
  };

  const closeDispatchModal = () => {
    setIsDispatchOpen(false);
    setDispatchDraft(null);
  };

  useEffect(() => {
    const handleQuotaExceeded = () => {
      setMapsQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const handleLaunchCall = (_consultId: string) => {
    setIsCallModalOpen(true);
  };

  const handleConsultSpecialty = (specialty: AssistantSpecialty) => {
    setConsultSpecialty(specialty);
    setConsultInitialMode('assistants');
    handleNavigateTab('consult');
  };

  const handleProceedToDiagnosis = () => {
    setIsCallModalOpen(false);
    if (allowedTabs.includes('doctor')) {
      setActiveTab('doctor');
    }
  };

  // 1. Clean Loading Screen while Firebase restores session
  if (!isAuthReady) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 gap-4"
      >
        <HospiChainLogo size="md" showWordmark />
        <div className="inline-flex items-center gap-2 text-base font-medium text-slate-700 dark:text-slate-300">
          <RefreshCw className="h-5 w-5 animate-spin text-teal-600" aria-hidden="true" />
          <span>Loading Hospi-Chain…</span>
        </div>
      </div>
    );
  }

  // 2. Mandatory Welcome to Hospi-Chain Landing & Sign-In Gate
  if (!firebaseUser) {
    return (
      <>
        <LandingPage />
        <AccessibilityDrawer />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 3. First-Time Real User Profile Setup
  if (needsOnboarding) {
    return (
      <>
        <OnboardingModal />
        <AccessibilityDrawer />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 4. Hard Verification Gate
  if (isPendingOrRejectedAccount(currentUser)) {
    return (
      <>
        <PendingVerificationGate />
        <AccessibilityDrawer />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const effectiveTab = allowedTabs.includes(activeTab) ? activeTab : homeTab;

  // 5. Role-Scoped Authenticated Hospital Workspace
  return (
    <div className="min-h-screen bg-[#FBFBF8] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-150">
      {/* WCAG 2.4.1 Skip Link */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Collapsible Role-Scoped Services Drawer */}
      <ClinicalSidebar
        activeTab={effectiveTab}
        setActiveTab={handleNavigateTab}
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        onOpenDispatch={openDispatchModal}
        onOpenProfile={() => setIsProfileOpen(true)}
      />

      {/* Focused Single-Row Header */}
      <ClinicalHeader
        activeTab={effectiveTab}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((prev) => !prev)}
        onNavigateTab={handleNavigateTab}
        onOpenDispatch={openDispatchModal}
        onOpenProfile={() => setIsProfileOpen(true)}
      />

      {/* Role-Guarded Workspace Content */}
      <main
        id="main-content"
        tabIndex={-1}
        aria-label={TAB_PAGE_TITLES[effectiveTab] || 'Main Workspace'}
        className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-8 focus:outline-none"
      >
        {effectiveTab === 'admin' && currentUser.isSuperAdmin && <AdminConsole />}
        {effectiveTab === 'lounge' && allowedTabs.includes('lounge') && (
          <PatientWaitingLounge onNavigateTab={handleNavigateTab} />
        )}
        {effectiveTab === 'consult' && allowedTabs.includes('consult') && (
          <PatientConsultHub
            onLaunchCall={handleLaunchCall}
            initialMode={consultInitialMode}
            initialSpecialty={consultSpecialty}
          />
        )}
        {effectiveTab === 'directory' && allowedTabs.includes('directory') && (
          <DirectoryHub
            onLaunchCall={handleLaunchCall}
            onConsultSpecialty={handleConsultSpecialty}
          />
        )}
        {effectiveTab === 'patient' && allowedTabs.includes('patient') && (
          <PatientPortal onLaunchCall={handleLaunchCall} />
        )}
        {effectiveTab === 'doctor' && allowedTabs.includes('doctor') && (
          <DoctorPortal onLaunchCall={handleLaunchCall} onNavigateTab={handleNavigateTab} />
        )}
        {effectiveTab === 'wards' && allowedTabs.includes('wards') && <WardBedManager />}
        {effectiveTab === 'labs' && allowedTabs.includes('labs') && (
          <DiagnosticLabQueue onOpenDispatchWithDraft={openDispatchWithDraft} />
        )}
        {effectiveTab === 'pharmacy' && allowedTabs.includes('pharmacy') && (
          <PharmacyDispensingDesk />
        )}
        {effectiveTab === 'referrals' && allowedTabs.includes('referrals') && (
          <HospitalReferralBoard onOpenDispatchWithDraft={openDispatchWithDraft} />
        )}
        {effectiveTab === 'epidemiology' && allowedTabs.includes('epidemiology') && (
          <EpidemiologyDashboard />
        )}
        {effectiveTab === 'ledger' && allowedTabs.includes('ledger') && <LedgerExplorer />}
      </main>

      {/* Mobile Thumb-Zone Bottom Navigation Bar */}
      <MobileBottomNav activeTab={effectiveTab} onNavigateTab={handleNavigateTab} />

      {/* Accessibility & Read Aloud Drawer */}
      <AccessibilityDrawer />

      {/* Compact Floating Corner Error Notice Box */}
      {authError && (
        <div
          role="alert"
          className="fixed bottom-5 left-5 z-50 w-[320px] max-w-[calc(100vw-2.5rem)] rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 shadow-lg p-3.5 text-xs space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                  {authError.title}
                </p>
                <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                  {authError.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Dismiss error"
              className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pl-6">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => signInWithGoogle().catch(() => {})}
              className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-medium cursor-pointer disabled:opacity-60"
            >
              Retry
            </button>
            {authError.canRetryWithRedirect && (
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => signInWithGoogleRedirect().catch(() => {})}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Redirect Sign-In
              </button>
            )}
            {authError.domainToAdd && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(authError.domainToAdd!);
                  setCopiedDomain(true);
                  setTimeout(() => setCopiedDomain(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 font-mono text-[10px] text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {copiedDomain ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedDomain ? 'Copied' : 'Copy Host'}</span>
              </button>
            )}
            {authError.actionUrl && (
              <a
                href={authError.actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium underline text-teal-700 dark:text-teal-400"
              >
                <span>Console</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Compact Floating Maps Demo Quota Notice */}
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="fixed bottom-5 right-5 z-50 w-[320px] max-w-[calc(100vw-2.5rem)] rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 shadow-lg p-3.5 text-xs space-y-1.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-white">Maps Demo Quota Reached</p>
                <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                  Switch to a Google Cloud API key to restore live worldwide hospital search.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMapsQuotaExceeded(false)}
              aria-label="Dismiss quota notice"
              className="p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="pl-6 inline-flex items-center gap-1 font-semibold underline text-amber-700 dark:text-amber-400"
          >
            <span>Upgrade Maps API key</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {/* Active Telehealth Video Consultation Modal */}
      {isCallModalOpen && (
        <WebRtcConsultationModal
          onClose={() => {
            setIsCallModalOpen(false);
            closeVideoCall();
          }}
          onProceedToDiagnosis={handleProceedToDiagnosis}
        />
      )}

      {/* Clinical Dispatch (Gmail) Modal */}
      <GmailAssistantModal
        isOpen={isDispatchOpen}
        onClose={closeDispatchModal}
        initialDraft={dispatchDraft}
      />

      {/* User Profile Modal */}
      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        onNavigateTab={handleNavigateTab}
      />

      {/* Clinical Confirmation Notifications */}
      <ToastContainer
        toasts={toasts}
        onDismiss={dismissToast}
        onViewTx={allowedTabs.includes('ledger') ? () => handleNavigateTab('ledger') : undefined}
      />
    </div>
  );
};

export default function App() {
  return (
    <ClinicalErrorBoundary>
      <ThemeProvider>
        <AccessibilityProvider>
          <HospitalProvider>
            <AppContent />
          </HospitalProvider>
        </AccessibilityProvider>
      </ThemeProvider>
    </ClinicalErrorBoundary>
  );
}
