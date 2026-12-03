import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { SymptomCategory } from '../types/hospital';
import { formatAddress, formatTxHash } from '../utils/crypto';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { AudioTranscriber } from './AudioTranscriber';
import { HospiChainLogo } from './HospiChainLogo';
import clinicalAtriumImg from '../assets/images/clinical_hospital_atrium_1796063778451.jpg';
import {
  Thermometer,
  Video,
  CheckCircle2,
  ShieldCheck,
  Clock,
  FileText,
  Pill,
  Send,
  AlertTriangle,
  Calendar,
  FileUp,
  Lock,
} from 'lucide-react';

interface PatientPortalProps {
  onLaunchCall: (consultId: string) => void;
}

const SYMPTOM_CATEGORIES: SymptomCategory[] = [
  'Respiratory',
  'Viral Hemorrhagic',
  'Gastrointestinal',
  'Dermatological / Pox',
  'General Communicable',
];

const VISIBLE_SIGNS_OPTIONS = [
  'High Fever',
  'Persistent Cough',
  'Acute Rash',
  'Dyspnea',
  'Facial Edema',
  'Lymphadenopathy',
  'Severe Malaise',
  'Severe Dehydration',
  'Hemoptysis',
  'Loss of Taste',
];

// Deterministic clean verification matrix SVG derived from record hash
const VerificationMatrixSvg: React.FC<{ seed: string }> = ({ seed }) => {
  const size = 9;
  const cells: boolean[] = [];
  for (let i = 0; i < size * size; i++) {
    const code = seed.charCodeAt(i % seed.length) + i * 17;
    cells.push(code % 3 !== 0);
  }
  return (
    <svg
      viewBox="0 0 90 90"
      className="h-24 w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-1.5"
      aria-label="Clinical verification code"
    >
      {cells.map((filled, idx) => {
        const x = (idx % size) * 10;
        const y = Math.floor(idx / size) * 10;
        const isCorner =
          (x < 20 && y < 20) || (x >= 70 && y < 20) || (x < 20 && y >= 70);
        return (
          <rect
            key={idx}
            x={x + 1}
            y={y + 1}
            width={8}
            height={8}
            rx={1.5}
            fill={isCorner ? '#0F766E' : filled ? '#0F172A' : '#F8FAFC'}
          />
        );
      })}
    </svg>
  );
};

export const PatientPortal: React.FC<PatientPortalProps> = ({ onLaunchCall }) => {
  const {
    currentUser,
    intakes,
    onChainRecords,
    prescriptions,
    blocks,
    submitSymptomIntake,
    dispensePrescription,
    acceptTriageCase,
  } = useHospital();

  const [subTab, setSubTab] = useState<'intake' | 'pass' | 'prescriptions' | 'history' | 'receipts'>('intake');

  // Intake form state
  const [category, setCategory] = useState<SymptomCategory>('Respiratory');
  const [temperature, setTemperature] = useState<number>(38.3);
  const [onsetDate, setOnsetDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [visibleSigns, setVisibleSigns] = useState<string[]>(['High Fever', 'Persistent Cough']);
  const [exposureDays, setExposureDays] = useState<number>(3);
  const [clinicalNotes, setClinicalNotes] = useState<string>('');
  const [attachmentName, setAttachmentName] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleSign = (sign: string) => {
    setVisibleSigns((prev) =>
      prev.includes(sign) ? prev.filter((s) => s !== sign) : [...prev, sign]
    );
  };

  // Live triage priority preview
  const estimatedPriority =
    temperature >= 39.0 ||
    (temperature >= 38.5 &&
      (category === 'Viral Hemorrhagic' ||
        visibleSigns.includes('Dyspnea') ||
        visibleSigns.includes('Hemoptysis')))
      ? 'Critical'
      : temperature >= 38.5 || visibleSigns.length >= 3 || exposureDays >= 5
      ? 'High'
      : temperature >= 37.8 || visibleSigns.length >= 2
      ? 'Moderate'
      : 'Low';

  const canSeeAll = currentUser.isSuperAdmin;
  const patientRecords = onChainRecords.filter(
    (r) => canSeeAll || r.patient === currentUser.walletAddress
  );
  const latestRecord = patientRecords[0];
  const patientPrescriptions = prescriptions.filter(
    (rx) => canSeeAll || rx.patientAddress === currentUser.walletAddress
  );
  const patientIntakes = intakes.filter(
    (i) => canSeeAll || i.patientId === currentUser.id || i.patientAddress === currentUser.walletAddress
  );
  const mySealedBlocks = blocks
    .filter((b) => canSeeAll || b.validatorUid === currentUser.id || b.miner === currentUser.walletAddress)
    .slice()
    .reverse();

  const handleSubmitIntake = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await submitSymptomIntake({
        category,
        temperature,
        onsetDate,
        visibleSigns,
        exposureDays,
        testAttachmentName: attachmentName || undefined,
        clinicalNotes:
          clinicalNotes.trim() ||
          `Reported ${category.toLowerCase()} symptoms starting ${onsetDate} with body temperature ${temperature.toFixed(1)}°C.`,
      });
      setClinicalNotes('');
      setAttachmentName('');
      setSubTab('history');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickTelehealth = () => {
    const active = patientIntakes[0];
    if (active) {
      const session = acceptTriageCase(active.id);
      onLaunchCall(session.id);
    } else {
      onLaunchCall('consult-seed-1');
    }
  };

  return (
    <div className="space-y-6">
      {/* Clinical Pavilion Hero Card */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[180px] flex items-end">
        <img
          src={clinicalAtriumImg}
          alt="Hospi-Chain Clinical Care Pavilion"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/75 to-teal-950/55" />

        <div className="relative z-10 w-full p-6 sm:p-7 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2.5">
              <HospiChainLogo size="sm" showWordmark={false} />
              <span className="text-xs font-medium text-teal-200">
                {currentUser.jurisdiction || 'Hospi-Chain Medical Network'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Welcome, {currentUser.name}
            </h2>
            <p className="text-sm text-slate-200/90 leading-relaxed">
              Submit communicable disease symptom assessments, join encrypted video consultations, and access verified clearance passes and prescriptions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button variant="primary" onClick={handleQuickTelehealth}>
              <Video className="h-4 w-4" />
              <span>Join Telehealth Room</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Clean Segmented Sub-Navigation */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3 overflow-x-auto">
        {(
          [
            { id: 'intake', label: 'Symptom Check-In', icon: Thermometer },
            { id: 'pass', label: 'Clearance Pass', icon: ShieldCheck },
            { id: 'prescriptions', label: `My Prescriptions (${patientPrescriptions.length})`, icon: Pill },
            { id: 'history', label: `My Check-Ins (${patientIntakes.length})`, icon: FileText },
            { id: 'receipts', label: `Sealed Receipts (${mySealedBlocks.length})`, icon: Lock },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-teal-700 dark:bg-teal-500 text-white dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Symptom Intake */}
      {subTab === 'intake' && (
        <form onSubmit={handleSubmitIntake} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-8">
            <CardHeader className="border-b border-slate-100 dark:border-slate-800/80">
              <CardTitle>Communicable Disease Intake Assessment</CardTitle>
              <CardDescription>
                Complete your current clinical presentation to enter the attending physician triage queue.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              {/* Category & Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Symptom Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SymptomCategory)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                  >
                    {SYMPTOM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Symptom Onset Date
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={onsetDate}
                      onChange={(e) => setOnsetDate(e.target.value)}
                      required
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Days Since Exposure
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={exposureDays}
                    onChange={(e) => setExposureDays(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                  />
                </div>
              </div>

              {/* Body Temperature */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Measured Body Temperature
                  </label>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      temperature >= 39
                        ? 'text-red-600 dark:text-red-400'
                        : temperature >= 38
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {temperature.toFixed(1)} °C
                  </span>
                </div>
                <input
                  type="range"
                  min={35.5}
                  max={41.5}
                  step={0.1}
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full accent-teal-700 dark:accent-teal-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>35.5 °C</span>
                  <span>37.0 °C (Normal)</span>
                  <span>38.5 °C (Febrile)</span>
                  <span>41.5 °C</span>
                </div>
              </div>

              {/* Clinical Signs Selection */}
              <div className="space-y-2.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
                  Observed Clinical Signs
                </label>
                <div className="flex flex-wrap gap-2">
                  {VISIBLE_SIGNS_OPTIONS.map((sign) => {
                    const selected = visibleSigns.includes(sign);
                    return (
                      <button
                        key={sign}
                        type="button"
                        onClick={() => toggleSign(sign)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-500 text-teal-800 dark:text-teal-200'
                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {sign}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Narrative Notes + Voice Dictation */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Symptom History & Travel Notes
                  </label>
                  <AudioTranscriber
                    buttonLabel="Dictate Symptoms"
                    onTranscriptionComplete={(text) =>
                      setClinicalNotes((prev) => (prev ? `${prev} ${text}` : text))
                    }
                  />
                </div>
                <textarea
                  rows={4}
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  placeholder="Describe symptom progression, recent travel, known contacts, or medications taken…"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600 leading-relaxed"
                />
              </div>

              {/* Optional Lab Report Filename */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <FileUp className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  <span>{attachmentName || 'Attach laboratory screening PDF (optional)'}</span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    className="hidden"
                    onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || '')}
                  />
                </label>

                <Button type="submit" variant="primary" disabled={isSubmitting}>
                  <Send className="h-4 w-4" />
                  <span>{isSubmitting ? 'Submitting…' : 'Submit to Physician Triage'}</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Right: Live Triage Assessment Sidebar */}
          <div className="lg:col-span-4 space-y-4">
            <Card>
              <CardHeader className="border-b border-slate-100 dark:border-slate-800/80 pb-3">
                <CardTitle className="text-base">Preliminary Triage Priority</CardTitle>
                <CardDescription>Calculated from vitals and reported signs</CardDescription>
              </CardHeader>
              <CardContent className="pt-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Assigned Tier</span>
                  <Badge
                    variant={
                      estimatedPriority === 'Critical'
                        ? 'destructive'
                        : estimatedPriority === 'High'
                        ? 'warning'
                        : estimatedPriority === 'Moderate'
                        ? 'cyan'
                        : 'verified'
                    }
                  >
                    {estimatedPriority} Priority
                  </Badge>
                </div>

                <div className="space-y-2 text-xs border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Temperature</span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {temperature.toFixed(1)} °C
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Clinical Signs</span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {visibleSigns.length} selected
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Exposure Window</span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {exposureDays} days
                    </span>
                  </div>
                </div>

                {estimatedPriority === 'Critical' && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-800 dark:text-red-200 flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                    <span>
                      High-priority febrile presentation detected. Remain isolated and initiate a physician video consultation immediately after submission.
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </form>
      )}

      {/* Tab 2: Verifiable Health & Quarantine Clearance Pass */}
      {subTab === 'pass' && (
        latestRecord ? (
          <Card className="max-w-3xl">
            <CardHeader className="border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Verified Clinical Clearance &amp; Isolation Pass</CardTitle>
                  <CardDescription>
                    Tamper-proof consultation credential issued by your verified physician
                  </CardDescription>
                </div>
                <Badge variant={latestRecord.quarantineEnforced ? 'warning' : 'verified'}>
                  {latestRecord.quarantineEnforced ? 'Active Isolation Order' : 'Cleared'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row gap-6 items-start">
                <VerificationMatrixSvg seed={latestRecord.txHash} />
                <div className="flex-1 space-y-4 min-w-0">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Patient</div>
                      <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                        {currentUser.name}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">ICD-11 Classification</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                        {latestRecord.icd11Code} · {latestRecord.pathogenRef}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Attending Physician</div>
                      <div className="font-mono text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                        {formatAddress(latestRecord.doctor)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Release Eligibility</div>
                      <div className="font-medium text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                        <span>
                          {latestRecord.quarantineExpiration > 0
                            ? new Date(latestRecord.quarantineExpiration * 1000).toLocaleDateString()
                            : 'No restriction'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
                    <span>Record Seal: {formatTxHash(latestRecord.ipfsClinicalHash)}</span>
                    <span>Ledger Entry #{latestRecord.blockNumber}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="max-w-2xl">
            <CardContent className="p-8 text-center space-y-2">
              <ShieldCheck className="h-8 w-8 text-teal-600 mx-auto" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                No Clearance Pass Issued Yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                Your clearance pass will appear here automatically after a verified Hospi-Chain doctor completes your consultation. Only your own personal records are shown here.
              </p>
            </CardContent>
          </Card>
        )
      )}

      {/* Tab 3: Prescriptions */}
      {subTab === 'prescriptions' && (
        patientPrescriptions.length === 0 ? (
          <Card className="max-w-2xl">
            <CardContent className="p-8 text-center space-y-2">
              <Pill className="h-8 w-8 text-teal-600 mx-auto" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                No Prescriptions on File Yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                When a verified doctor issues you a prescription, it is sealed on Hospi-Chain and appears right here for pharmacy pickup.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {patientPrescriptions.map((rx) => (
              <Card key={rx.id}>
                <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{rx.medicationName}</CardTitle>
                      <CardDescription className="mt-0.5">
                        Prescribed by {rx.doctorName} · {rx.durationDays} days
                      </CardDescription>
                    </div>
                    <Badge variant={rx.dispensed ? 'verified' : 'warning'}>
                      {rx.dispensed ? 'Dispensed' : 'Ready for Pharmacy'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {rx.dosageSchedule}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      Rx {formatTxHash(rx.verificationHash)}
                    </span>
                    {!rx.dispensed ? (
                      <Button
                        variant="primary"
                        size="compact"
                        onClick={() => dispensePrescription(rx.id)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Confirm Dispense</span>
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Fulfilled
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      {/* Tab 4: Submission History */}
      {subTab === 'history' && (
        <Card className="overflow-hidden">
          <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <CardTitle>My Submitted Symptom Check-Ins</CardTitle>
            <CardDescription>Private log of your symptom assessments and triage status</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {patientIntakes.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                You have not submitted any symptom check-ins yet. Use the Symptom Check-In tab above to start one.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">Patient</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Temp</th>
                      <th className="py-3 px-4">Priority</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {patientIntakes.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                          {item.patientName}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {item.category}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {item.temperature.toFixed(1)} °C
                        </td>
                        <td className="py-3 px-4">
                          <Badge
                            variant={
                              item.severity === 'Critical'
                                ? 'destructive'
                                : item.severity === 'High'
                                ? 'warning'
                                : 'secondary'
                            }
                          >
                            {item.severity}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                          {item.status.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(item.submittedAt).toLocaleDateString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 5: Personal Tamper-Proof Blockchain Receipts */}
      {subTab === 'receipts' && (
        <Card className="overflow-hidden">
          <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <CardTitle>My Tamper-Proof Blockchain Receipts</CardTitle>
            <CardDescription>
              Every record you submit is permanently sealed so nobody can secretly alter your medical history
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {mySealedBlocks.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Your personal blockchain receipts will appear here as soon as you submit a symptom check-in or receive a prescription.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {mySealedBlocks.map((blk) => {
                  const tx = blk.transactions[0];
                  return (
                    <div
                      key={`${blk.blockNumber}-${tx?.txHash || blk.timestamp}`}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                          <span className="font-mono text-teal-700 dark:text-teal-400">
                            Record #{blk.blockNumber}
                          </span>
                          <span>·</span>
                          <span>{tx?.functionName || 'Verified Record'}</span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 font-mono truncate">
                          Seal: {formatTxHash(blk.blockHash || tx?.txHash || '')}
                        </div>
                      </div>
                      <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        {new Date(blk.timestamp * 1000).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
