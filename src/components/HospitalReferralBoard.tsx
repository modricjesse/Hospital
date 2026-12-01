import React, { useState, useMemo } from 'react';
import { useHospital } from '../context/HospitalContext';
import {
  ReferralAcuity,
  ReferralStatus,
  DispatchDraft,
} from '../types/hospital';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { Button } from './ui/button';
import {
  Ambulance,
  Plus,
  ArrowRight,
  Mail,
  Building2,
  Clock,
  CheckCircle2,
  X,
} from 'lucide-react';

const TERTIARY_CENTERS = [
  {
    name: 'St. Thomas International Biocontainment Center (London)',
    specialist: 'Dr. Clara Henderson (Infectious Disease Lead)',
    email: 'transfer.desk@hospichain-network.org',
  },
  {
    name: 'Singapore General Infectious Care Wing (Singapore)',
    specialist: 'Dr. Wei Chen (Emergency & Critical Care)',
    email: 'emergency.intake@hospichain-network.org',
  },
  {
    name: 'Johns Hopkins Global Referral Pavilion (Baltimore)',
    specialist: 'Dr. Samuel Alvarez (Critical Care Medicine)',
    email: 'referrals@hospichain-network.org',
  },
  {
    name: 'Charité University High-Isolation ICU (Berlin)',
    specialist: 'Dr. Hannah Weber (Virology & Containment)',
    email: 'icu.referrals@hospichain-network.org',
  },
];

const NEXT_STATUS: Record<ReferralStatus, ReferralStatus | null> = {
  Requested: 'Accepted',
  Accepted: 'En_Route',
  En_Route: 'Admitted',
  Admitted: null,
};

export const HospitalReferralBoard: React.FC<{
  onOpenDispatchWithDraft: (draft: DispatchDraft) => void;
}> = ({ onOpenDispatchWithDraft }) => {
  const {
    hospitalReferrals,
    intakes,
    createHospitalReferral,
    advanceReferralStatus,
  } = useHospital();

  const [statusFilter, setStatusFilter] = useState<'All' | ReferralStatus>('All');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Referral creation fields
  const [selectedIntakeId, setSelectedIntakeId] = useState('');
  const [patientName, setPatientName] = useState('');
  const [originWard, setOriginWard] = useState('Central Isolation Triage Unit');
  const [destinationHospital, setDestinationHospital] = useState(TERTIARY_CENTERS[0].name);
  const [receivingSpecialist, setReceivingSpecialist] = useState(
    TERTIARY_CENTERS[0].specialist
  );
  const [receivingEmail, setReceivingEmail] = useState(TERTIARY_CENTERS[0].email);
  const [acuity, setAcuity] = useState<ReferralAcuity>('Critical_ICU');
  const [ambulanceUnit, setAmbulanceUnit] = useState('EMS-BIO-04 (Negative-Pressure Pod)');
  const [etaMinutes, setEtaMinutes] = useState(25);
  const [pathogenSuspicion, setPathogenSuspicion] = useState('');
  const [handoverSummary, setHandoverSummary] = useState('');

  const filteredReferrals = useMemo(() => {
    if (statusFilter === 'All') return hospitalReferrals;
    return hospitalReferrals.filter((r) => r.status === statusFilter);
  }, [hospitalReferrals, statusFilter]);

  const metrics = useMemo(
    () => ({
      active: hospitalReferrals.filter((r) => r.status !== 'Admitted').length,
      critical: hospitalReferrals.filter(
        (r) => r.acuity === 'Critical_ICU' && r.status !== 'Admitted'
      ).length,
      enRoute: hospitalReferrals.filter((r) => r.status === 'En_Route').length,
      admitted: hospitalReferrals.filter((r) => r.status === 'Admitted').length,
    }),
    [hospitalReferrals]
  );

  const handleSubmitReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const matched = intakes.find((i) => i.id === selectedIntakeId);
    const resolvedName = (matched?.patientName || patientName).trim();
    if (!resolvedName || !handoverSummary.trim()) return;

    await createHospitalReferral({
      patientName: resolvedName,
      patientIntakeId: matched?.id,
      originWard,
      destinationHospital,
      receivingSpecialist,
      receivingEmail,
      acuity,
      ambulanceUnit,
      etaMinutes,
      pathogenSuspicion:
        pathogenSuspicion.trim() ||
        (matched ? `${matched.category} (${matched.severity})` : 'Communicable Disease Escalation'),
      handoverSummary: handoverSummary.trim(),
    });

    setPatientName('');
    setSelectedIntakeId('');
    setPathogenSuspicion('');
    setHandoverSummary('');
    setShowCreateForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Inter-Hospital Referrals & EMS Dispatch
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Coordinate tertiary containment transfers, negative-pressure ambulance pods, and structured clinical handovers.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Initiate Referral</span>
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Transfers
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.active}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Critical ICU Escalations
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
            {metrics.critical}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ambulances En Route
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {metrics.enRoute}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Completed Admissions
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {metrics.admitted}
          </div>
        </div>
      </div>

      {/* Create Referral Form */}
      {showCreateForm && (
        <Card>
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
            <div>
              <CardTitle>Create Inter-Hospital Transfer Order</CardTitle>
              <CardDescription>
                Assign an ambulance transport pod and prepare an SBAR handover packet for the receiving hospital.
              </CardDescription>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleSubmitReferral} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Patient
                  </label>
                  <select
                    value={selectedIntakeId}
                    onChange={(e) => {
                      setSelectedIntakeId(e.target.value);
                      const match = intakes.find((i) => i.id === e.target.value);
                      if (match) {
                        setPatientName(match.patientName);
                        setPathogenSuspicion(`${match.category} (${match.temperature}°C)`);
                        setHandoverSummary(
                          `Temp ${match.temperature}°C, visible signs: ${match.visibleSigns.join(', ')}. ${match.clinicalNotes}`
                        );
                      }
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Select triaged patient…</option>
                    {intakes.map((intake) => (
                      <option key={intake.id} value={intake.id}>
                        {intake.patientName} ({intake.category} · {intake.severity})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required={!selectedIntakeId}
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="Patient full name"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Destination Tertiary Center
                  </label>
                  <select
                    value={destinationHospital}
                    onChange={(e) => {
                      setDestinationHospital(e.target.value);
                      const found = TERTIARY_CENTERS.find((c) => c.name === e.target.value);
                      if (found) {
                        setReceivingSpecialist(found.specialist);
                        setReceivingEmail(found.email);
                      }
                    }}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {TERTIARY_CENTERS.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="email"
                    value={receivingEmail}
                    onChange={(e) => setReceivingEmail(e.target.value)}
                    placeholder="Receiving clinician email"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Acuity & Ambulance Unit
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={acuity}
                      onChange={(e) => setAcuity(e.target.value as ReferralAcuity)}
                      className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="Critical_ICU">Critical ICU</option>
                      <option value="Urgent">Urgent</option>
                      <option value="Standard">Standard</option>
                    </select>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      value={etaMinutes}
                      onChange={(e) => setEtaMinutes(Number(e.target.value))}
                      placeholder="ETA min"
                      className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <input
                    type="text"
                    value={ambulanceUnit}
                    onChange={(e) => setAmbulanceUnit(e.target.value)}
                    placeholder="Ambulance callsign"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Origin Ward / Pathogen Suspicion
                  </label>
                  <input
                    type="text"
                    value={originWard}
                    onChange={(e) => setOriginWard(e.target.value)}
                    placeholder="Origin ward"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 mb-2"
                  />
                  <input
                    type="text"
                    value={pathogenSuspicion}
                    onChange={(e) => setPathogenSuspicion(e.target.value)}
                    placeholder="Working diagnosis / pathogen precaution"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    SBAR Clinical Handover Summary
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={handoverSummary}
                    onChange={(e) => setHandoverSummary(e.target.value)}
                    placeholder="Vitals, current infusions, isolation needs, and urgent lab findings…"
                    className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Dispatch Transfer Request
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Status Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 w-fit">
        {(['All', 'Requested', 'Accepted', 'En_Route', 'Admitted'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === tab
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab === 'All' ? 'All Transfers' : tab.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Transfer List */}
      <div className="space-y-4">
        {filteredReferrals.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
            <Ambulance className="h-8 w-8 mx-auto text-slate-400" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              No inter-hospital referrals in this status
            </p>
            <Button variant="outline" size="sm" onClick={() => setShowCreateForm(true)}>
              Initiate Referral
            </Button>
          </div>
        ) : (
          filteredReferrals.map((ref) => {
            const nextStep = NEXT_STATUS[ref.status];
            return (
              <div
                key={ref.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {ref.referralCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          ref.acuity === 'Critical_ICU'
                            ? 'text-red-700 dark:text-red-400'
                            : ref.acuity === 'Urgent'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {ref.acuity.replace('_', ' ')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-teal-700 dark:text-teal-400">
                        {ref.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="text-base font-semibold text-slate-900 dark:text-white">
                      {ref.patientName} — {ref.pathogenSuspicion}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        <span>
                          {ref.originWard} → <strong className="text-slate-900 dark:text-white">{ref.destinationHospital}</strong>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Ambulance className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                        <span>{ref.ambulanceUnit}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span>ETA {ref.etaMinutes} min</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        onOpenDispatchWithDraft({
                          recipient: ref.receivingEmail,
                          subject: `[${ref.acuity.replace('_', ' ')} TRANSFER ${ref.referralCode}] ${ref.patientName} -> ${ref.destinationHospital}`,
                          body: `INTER-HOSPITAL CLINICAL HANDOVER (${ref.referralCode})\n\nReceiving Specialist: ${ref.receivingSpecialist}\nDestination Facility: ${ref.destinationHospital}\nOrigin Ward: ${ref.originWard}\nPatient: ${ref.patientName}\nWorking Diagnosis: ${ref.pathogenSuspicion}\nTransport Unit: ${ref.ambulanceUnit} (ETA ${ref.etaMinutes} min)\n\nSBAR Clinical Handover:\n${ref.handoverSummary}\n\nTransmitted via Hospi-Chain Clinical Transfer Desk.`,
                        })
                      }
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Email Handover</span>
                    </Button>

                    {nextStep ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => advanceReferralStatus(ref.id, nextStep)}
                      >
                        <span>Mark {nextStep.replace('_', ' ')}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 px-2">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Admitted</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Receiving Specialist:{' '}
                  </span>
                  {ref.receivingSpecialist} ·{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Handover:{' '}
                  </span>
                  {ref.handoverSummary}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
