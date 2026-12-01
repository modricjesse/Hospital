import React, { useState, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import { HospitalProvider, useHospital } from './context/HospitalContext';
import { ThemeProvider } from './context/ThemeContext';
import {
  ClinicalSidebar,
  ClinicalHeader,
  GmailAssistantModal,
  WorkspaceTab,
} from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { OnboardingModal } from './components/OnboardingModal';
import { PatientWaitingLounge } from './components/PatientWaitingLounge';
import { HospitalGallery } from './components/HospitalGallery';
import { HealthMediaHub } from './components/HealthMediaHub';
import { PatientPortal } from './components/PatientPortal';
import { DoctorPortal } from './components/DoctorPortal';
import { EpidemiologyDashboard } from './components/EpidemiologyDashboard';
import { WardBedManager } from './components/WardBedManager';
import { DiagnosticLabQueue } from './components/DiagnosticLabQueue';
import { PharmacyDispensingDesk } from './components/PharmacyDispensingDesk';
import { HospitalReferralBoard } from './components/HospitalReferralBoard';
import { LedgerExplorer } from './components/LedgerExplorer';
import { GeminiChatbot } from './components/GeminiChatbot';
import { LiveVoiceConversation } from './components/LiveVoiceConversation';
import { WebRtcConsultationModal } from './components/WebRtcConsultationModal';
import { ToastContainer } from './components/Toast';
import { HospiChainLogo } from './components/HospiChainLogo';
import { DispatchDraft } from './types/hospital';
import { AlertTriangle, X, ExternalLink, Copy, Check, RefreshCw } from 'lucide-react';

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
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Workspace Recovery
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {this.state.message}
            </p>
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="h-9 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium cursor-pointer"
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

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('lounge');
  const [menuOpen, setMenuOpen] = useState(false);
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [isDispatchOpen, setIsDispatchOpen] = useState(false);
  const [dispatchDraft, setDispatchDraft] = useState<DispatchDraft | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  // When a Doctor completes onboarding or signs in, offer Physician Triage cleanly if desired
  useEffect(() => {
    if (firebaseUser && !needsOnboarding && currentUser.role === 'Doctor' && activeTab === 'lounge') {
      setActiveTab('doctor');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser, needsOnboarding, currentUser.role]);

  const openDispatchModal = () => {
    setDispatchDraft(null);
    setIsDispatchOpen(true);
  };

  const openDispatchWithDraft = (draft: DispatchDraft) => {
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

  const handleProceedToDiagnosis = () => {
    setIsCallModalOpen(false);
    setActiveTab('doctor');
  };

  // 1. Clean Loading Screen while Firebase restores session
  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 gap-4">
        <HospiChainLogo size="md" showWordmark showSubtitle />
        <div className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-teal-600" />
          <span>Verifying secure session…</span>
        </div>
      </div>
    );
  }

  // 2. Mandatory Welcome to Hospi-Chain Landing & Google Sign-In Gate
  if (!firebaseUser) {
    return (
      <>
        <LandingPage />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 3. First-Time Real User Profile Setup (anchored to Firestore + Blockchain)
  if (needsOnboarding) {
    return (
      <>
        <OnboardingModal />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 4. Authenticated Global Hospital Workspace
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-150">
      {/* Collapsible Pop-In / Pop-Out Services Drawer */}
      <ClinicalSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        onOpenDispatch={openDispatchModal}
      />

      {/* Focused Single-Row Header with Three-Stroke Menu Button + Live Block Ticker */}
      <ClinicalHeader
        activeTab={activeTab}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((prev) => !prev)}
        onNavigateTab={setActiveTab}
        onOpenDispatch={openDispatchModal}
      />

      {/* Primary Full-Width Workspace Content */}
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'lounge' && <PatientWaitingLounge onNavigateTab={setActiveTab} />}
        {activeTab === 'patient' && <PatientPortal onLaunchCall={handleLaunchCall} />}
        {activeTab === 'gallery' && <HospitalGallery />}
        {activeTab === 'media' && <HealthMediaHub />}
        {activeTab === 'doctor' && (
          <DoctorPortal onLaunchCall={handleLaunchCall} onNavigateTab={setActiveTab} />
        )}
        {activeTab === 'epidemiology' && <EpidemiologyDashboard />}
        {activeTab === 'wards' && <WardBedManager />}
        {activeTab === 'labs' && (
          <DiagnosticLabQueue onOpenDispatchWithDraft={openDispatchWithDraft} />
        )}
        {activeTab === 'pharmacy' && <PharmacyDispensingDesk />}
        {activeTab === 'referrals' && (
          <HospitalReferralBoard onOpenDispatchWithDraft={openDispatchWithDraft} />
        )}
        {activeTab === 'chatbot' && <GeminiChatbot />}
        {activeTab === 'voice' && <LiveVoiceConversation />}
        {activeTab === 'ledger' && <LedgerExplorer />}
      </main>

      {/* Compact Floating Corner Error Notice Box (small & clean — never takes over the screen) */}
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

      {/* Clinical Confirmation Notifications */}
      <ToastContainer
        toasts={toasts}
        onDismiss={dismissToast}
        onViewTx={() => setActiveTab('ledger')}
      />
    </div>
  );
};

export default function App() {
  return (
    <ClinicalErrorBoundary>
      <ThemeProvider>
        <HospitalProvider>
          <AppContent />
        </HospitalProvider>
      </ThemeProvider>
    </ClinicalErrorBoundary>
  );
}
