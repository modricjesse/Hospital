import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { TriageSeverity } from '../types/hospital';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { AudioTranscriber } from './AudioTranscriber';
import type { WorkspaceTab } from './Navbar';
import {
  Video,
  Search,
  Thermometer,
  Clock,
  FileCheck2,
  ShieldAlert,
  Loader2,
  FlaskConical,
  BedDouble,
  Ambulance,
} from 'lucide-react';

interface DoctorPortalProps {
  onLaunchCall: (consultId: string) => void;
  onNavigateTab?: (tab: WorkspaceTab) => void;
}

const CLINICAL_PRESETS = [
  {
    label: 'Lassa Fever',
    pathogenRef: 'Viral Hemorrhagic (Lassa Stage 1)',
    icd11Code: '1D42.0',
    isCommunicable: true,
    quarantineEnforced: true,
    durationDays: 14,
    medicationName: 'Ribavirin 400mg + Oral Rehydration Protocol',
    dosageSchedule: '2 tablets every 8 hours with meals for 10 days; daily CBC monitoring',
  },
  {
    label: 'Mpox Clade II',
    pathogenRef: 'Mpox (Monkeypox Clade II)',
    icd11Code: '1E71',
    isCommunicable: true,
    quarantineEnforced: true,
    durationDays: 21,
    medicationName: 'Tecovirimat 600mg + Topical Barrier Dressing',
    dosageSchedule: '1 capsule orally every 12 hours for 14 days with high-fat meal',
  },
  {
    label: 'SARS-CoV Respiratory',
    pathogenRef: 'Respiratory SARS-CoV Variant',
    icd11Code: 'RA01.0',
    isCommunicable: true,
    quarantineEnforced: true,
    durationDays: 10,
    medicationName: 'Nirmatrelvir 300mg / Ritonavir 100mg',
    dosageSchedule: 'Twice daily orally for 5 days; pulse oximetry every 6 hours',
  },
  {
    label: 'Acute Cholera',
    pathogenRef: 'Acute Cholera (V. cholerae O1)',
    icd11Code: '1A00',
    isCommunicable: true,
    quarantineEnforced: true,
    durationDays: 7,
    medicationName: 'Azithromycin 1g Single Dose + ORS IV/Oral',
    dosageSchedule: 'Single 1g oral dose with aggressive isotonic fluid replacement',
  },
];

export const DoctorPortal: React.FC<DoctorPortalProps> = ({
  onLaunchCall,
  onNavigateTab,
}) => {
  const { intakes, acceptTriageCase, commitDiagnosisOnChain, isMining } = useHospital();

  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | TriageSeverity>('ALL');
  const [selectedIntakeId, setSelectedIntakeId] = useState<string>(
    intakes.find((i) => i.status === 'Pending_Triage')?.id || intakes[0]?.id || ''
  );

  // Diagnosis form state
  const [pathogenRef, setPathogenRef] = useState('Respiratory SARS-CoV Variant');
  const [icd11Code, setIcd11Code] = useState('RA01.0');
  const [isCommunicable, setIsCommunicable] = useState(true);
  const [quarantineEnforced, setQuarantineEnforced] = useState(true);
  const [durationDays, setDurationDays] = useState(10);
  const [clinicalNotes, setClinicalNotes] = useState(
    'Clinical assessment confirms acute febrile infectious syndrome. Isolation precautions initiated and supportive therapy prescribed.'
  );
  const [includePrescription, setIncludePrescription] = useState(true);
  const [medicationName, setMedicationName] = useState('Nirmatrelvir 300mg / Ritonavir 100mg');
  const [dosageSchedule, setDosageSchedule] = useState('Twice daily orally for 5 days');
  const [rxDurationDays, setRxDurationDays] = useState(5);

  const filteredIntakes = intakes.filter((item) => {
    const matchesSearch =
      item.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSeverity = severityFilter === 'ALL' || item.severity === severityFilter;
    return matchesSearch && matchesSeverity;
  });

  const selectedIntake =
    intakes.find((i) => i.id === selectedIntakeId) || filteredIntakes[0] || intakes[0];

  const applyPreset = (preset: (typeof CLINICAL_PRESETS)[number]) => {
    setPathogenRef(preset.pathogenRef);
    setIcd11Code(preset.icd11Code);
    setIsCommunicable(preset.isCommunicable);
    setQuarantineEnforced(preset.quarantineEnforced);
    setDurationDays(preset.durationDays);
    setMedicationName(preset.medicationName);
    setDosageSchedule(preset.dosageSchedule);
    setIncludePrescription(true);
  };

  const handleStartConsult = (intakeId: string) => {
    setSelectedIntakeId(intakeId);
    const session = acceptTriageCase(intakeId);
    onLaunchCall(session.id);
  };

  const handleCommitDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIntake) return;

    await commitDiagnosisOnChain({
      consultationId: `consult-${selectedIntake.id}-${Date.now()}`,
      pathogenRef,
      icd11Code,
      isCommunicable,
      quarantineEnforced,
      durationDays,
      clinicalNotes,
      prescriptionData: includePrescription
        ? {
            medicationName,
            dosageSchedule,
            durationDays: rxDurationDays,
          }
        : undefined,
    });
  };

  const pendingCount = intakes.filter((i) => i.status === 'Pending_Triage').length;
  const criticalCount = intakes.filter((i) => i.severity === 'Critical').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Physician Triage & Diagnosis
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Review incoming patient assessments, launch encrypted video consults, and seal verified diagnoses and prescriptions.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <Badge variant="warning" className="font-mono">
            {pendingCount} awaiting triage
          </Badge>
          <Badge variant="destructive" className="font-mono">
            {criticalCount} critical
          </Badge>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Triage Queue */}
        <Card className="lg:col-span-5 flex flex-col overflow-hidden">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800/80 space-y-3">
            <div>
              <CardTitle>Triage Queue</CardTitle>
              <CardDescription>Select a patient intake to inspect or launch telehealth</CardDescription>
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter by patient or category…"
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/25"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'Critical', 'High', 'Moderate', 'Low'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setSeverityFilter(tier)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    severityFilter === tier
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tier === 'ALL' ? 'All' : tier}
                </button>
              ))}
            </div>
          </CardHeader>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto max-h-[600px]">
            {filteredIntakes.map((intake) => {
              const isSelected = selectedIntake?.id === intake.id;
              return (
                <div
                  key={intake.id}
                  onClick={() => setSelectedIntakeId(intake.id)}
                  className={`p-4 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-teal-50/70 dark:bg-teal-950/35'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {intake.patientName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {intake.category} · {intake.status.replace('_', ' ')}
                      </div>
                    </div>
                    <Badge
                      variant={
                        intake.severity === 'Critical'
                          ? 'destructive'
                          : intake.severity === 'High'
                          ? 'warning'
                          : 'secondary'
                      }
                    >
                      {intake.severity}
                    </Badge>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Thermometer className="h-3.5 w-3.5 text-red-500" />
                      {intake.temperature.toFixed(1)} °C
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="h-3 w-3" />
                      {intake.exposureDays}d exposure
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartConsult(intake.id);
                      }}
                      className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline font-medium cursor-pointer"
                    >
                      <Video className="h-3.5 w-3.5" />
                      <span>Video Call</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Right: Active Patient Inspection & Diagnosis Form */}
        <div className="lg:col-span-7 space-y-5">
          {selectedIntake && (
            <Card>
              <CardHeader className="border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>{selectedIntake.patientName}</CardTitle>
                    <CardDescription className="mt-0.5">
                      {selectedIntake.category} · Onset {selectedIntake.onsetDate} · {selectedIntake.temperature.toFixed(1)} °C
                    </CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleStartConsult(selectedIntake.id)}
                  >
                    <Video className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                    <span>Start Video Consult</span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {selectedIntake.visibleSigns.map((sign) => (
                    <Badge key={sign} variant="secondary">
                      {sign}
                    </Badge>
                  ))}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950 p-3.5 rounded-lg border border-slate-200/70 dark:border-slate-800">
                  {selectedIntake.clinicalNotes}
                </p>
                {onNavigateTab && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigateTab('labs')}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <FlaskConical className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                      <span>Order Lab Panel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('wards')}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <BedDouble className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                      <span>Assign Isolation Bed</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('referrals')}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <Ambulance className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                      <span>Initiate Tertiary Referral</span>
                    </button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Diagnostic Determination & Prescription Issuance */}
          <Card>
            <CardHeader className="border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle>Clinical Diagnosis & Prescription Order</CardTitle>
                  <CardDescription>
                    Finalize diagnostic classification, isolation order, and pharmacy script
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CLINICAL_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-600 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-5">
              <form onSubmit={handleCommitDiagnosis} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Confirmed Pathogen / Diagnosis
                    </label>
                    <input
                      type="text"
                      value={pathogenRef}
                      onChange={(e) => setPathogenRef(e.target.value)}
                      required
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      ICD-11 Code
                    </label>
                    <input
                      type="text"
                      value={icd11Code}
                      onChange={(e) => setIcd11Code(e.target.value)}
                      required
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25"
                    />
                  </div>
                </div>

                {/* Containment Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isCommunicable}
                      onChange={(e) => setIsCommunicable(e.target.checked)}
                      className="h-4 w-4 rounded accent-teal-700"
                    />
                    <span>Notifiable communicable disease</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={quarantineEnforced}
                      onChange={(e) => setQuarantineEnforced(e.target.checked)}
                      className="h-4 w-4 rounded accent-teal-700"
                    />
                    <span>Enforce isolation protocol</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      Isolation days:
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      disabled={!quarantineEnforced}
                      value={durationDays}
                      onChange={(e) => setDurationDays(Number(e.target.value))}
                      className="w-20 h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-slate-100 disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Physician Notes + Dictation */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Attending Physician Clinical Notes
                    </label>
                    <AudioTranscriber
                      buttonLabel="Dictate Assessment"
                      onTranscriptionComplete={(text) =>
                        setClinicalNotes((prev) => (prev ? `${prev} ${text}` : text))
                      }
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25 leading-relaxed"
                  />
                </div>

                {/* Prescription Section */}
                <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePrescription}
                      onChange={(e) => setIncludePrescription(e.target.checked)}
                      className="h-4 w-4 rounded accent-teal-700"
                    />
                    <span>Issue Verified Electronic Prescription</span>
                  </label>

                  {includePrescription && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-xs text-slate-500 dark:text-slate-400">
                          Medication & Strength
                        </label>
                        <input
                          type="text"
                          value={medicationName}
                          onChange={(e) => setMedicationName(e.target.value)}
                          required
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-500 dark:text-slate-400">
                          Course (days)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={90}
                          value={rxDurationDays}
                          onChange={(e) => setRxDurationDays(Number(e.target.value))}
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div className="sm:col-span-3 space-y-1">
                        <label className="text-xs text-slate-500 dark:text-slate-400">
                          Dosage & Administration Instructions
                        </label>
                        <input
                          type="text"
                          value={dosageSchedule}
                          onChange={(e) => setDosageSchedule(e.target.value)}
                          required
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <ShieldAlert className="h-4 w-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span>Seals clinical record hash and notifies regional surveillance</span>
                  </span>
                  <Button type="submit" variant="primary" disabled={isMining || !selectedIntake}>
                    {isMining ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Sealing Record…</span>
                      </>
                    ) : (
                      <>
                        <FileCheck2 className="h-4 w-4" />
                        <span>Finalize & Seal Diagnosis</span>
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
