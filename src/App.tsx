import React, { useState, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import { HospitalProvider, useHospital } from './context/HospitalContext';
import { ThemeProvider } from './context/ThemeContext';
import {
  ClinicalSidebar,
  ClinicalHeader,
  GmailAssistantModal,
  WorkspaceTab,
} from './components/Navbar';
import { PatientPortal } from './components/PatientPortal';
import { DoctorPortal } from './components/DoctorPortal';
import { EpidemiologyDashboard } from './components/EpidemiologyDashboard';
import { LedgerExplorer } from './components/LedgerExplorer';
import { GeminiChatbot } from './components/GeminiChatbot';
import { LiveVoiceConversation } from './components/LiveVoiceConversation';
import { WebRtcConsultationModal } from './components/WebRtcConsultationModal';
import { ToastContainer } from './components/Toast';
import { AlertTriangle, X, ExternalLink } from 'lucide-react';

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
  const { toasts, dismissToast, closeVideoCall } = useHospital();

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('patient');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [isDispatchOpen, setIsDispatchOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // Listen for Google Maps Platform demo key quota events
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

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex font-sans transition-colors duration-150">
      {/* Left Clinical Sidebar */}
      <ClinicalSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        mobileOpen={mobileMenuOpen}
        setMobileOpen={setMobileMenuOpen}
        onOpenDispatch={() => setIsDispatchOpen(true)}
      />

      {/* Right Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Sticky Google Maps Platform Demo Quota Notice */}
        {mapsQuotaExceeded && (
          <div
            role="alert"
            className="sticky top-0 z-40 bg-amber-50 dark:bg-amber-950/90 border-b border-amber-200 dark:border-amber-800 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-100"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <p className="leading-snug">
                The Google Maps Platform free demo key quota has been reached (100 daily requests). Switch to a Google Cloud project API key to restore live maps, hospital search, and routing.{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline inline-flex items-center gap-0.5 text-amber-900 dark:text-amber-200"
                >
                  <span>Upgrade Maps API key</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </p>
            </div>
            <button
              onClick={() => setMapsQuotaExceeded(false)}
              aria-label="Dismiss quota notice"
              className="p-1 rounded-md hover:bg-amber-200/60 dark:hover:bg-amber-900 cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Focused Single-Row Header */}
        <ClinicalHeader
          activeTab={activeTab}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenDispatch={() => setIsDispatchOpen(true)}
        />

        {/* Primary Clinical Content */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === 'patient' && <PatientPortal onLaunchCall={handleLaunchCall} />}
          {activeTab === 'doctor' && <DoctorPortal onLaunchCall={handleLaunchCall} />}
          {activeTab === 'epidemiology' && <EpidemiologyDashboard />}
          {activeTab === 'chatbot' && <GeminiChatbot />}
          {activeTab === 'voice' && <LiveVoiceConversation />}
          {activeTab === 'ledger' && <LedgerExplorer />}
        </main>
      </div>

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
        onClose={() => setIsDispatchOpen(false)}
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
