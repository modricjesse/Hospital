import React, { useState, useMemo } from 'react';
import { useHospital } from '../context/HospitalContext';
import {
  LabOrderPriority,
  LabOrderStatus,
  DispatchDraft,
} from '../types/hospital';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { Button } from './ui/button';
import {
  FlaskConical,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Mail,
  X,
} from 'lucide-react';

const LAB_PANELS = [
  {
    name: 'Lassa Virus Quantitative RT-PCR',
    specimen: 'EDTA Whole Blood',
  },
  {
    name: 'Mpox Clade II Orthopox PCR Swab',
    specimen: 'Vesicular Lesion Swab',
  },
  {
    name: 'Cholera Rapid Antigen & Stool Culture',
    specimen: 'Rectal Swab / Cary-Blair',
  },
  {
    name: 'SARS-CoV-2 / Influenza Multiplex PCR',
    specimen: 'Nasopharyngeal Swab',
  },
  {
    name: 'CBC, Platelets & Hepatic Transaminases (AST/ALT)',
    specimen: 'Venous Serum + EDTA',
  },
  {
    name: 'Portable Isolation Chest Radiograph',
    specimen: 'Bedside Digital Imaging',
  },
];

const STATUS_TABS: ('All' | LabOrderStatus)[] = [
  'All',
  'Ordered',
  'Collected',
  'In_Analysis',
  'Result_Verified',
];

export const DiagnosticLabQueue: React.FC<{
  onOpenDispatchWithDraft: (draft: DispatchDraft) => void;
}> = ({ onOpenDispatchWithDraft }) => {
  const {
    labOrders,
    intakes,
    createLabOrder,
    advanceLabOrderStatus,
    verifyLabOrderResult,
  } = useHospital();

  const [statusFilter, setStatusFilter] = useState<'All' | LabOrderStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showOrderForm, setShowOrderForm] = useState(false);

  // Order placement form
  const [selectedIntakeId, setSelectedIntakeId] = useState('');
  const [patientName, setPatientName] = useState('');
  const [selectedPanel, setSelectedPanel] = useState(LAB_PANELS[0].name);
  const [specimenType, setSpecimenType] = useState(LAB_PANELS[0].specimen);
  const [priority, setPriority] = useState<LabOrderPriority>('STAT');

  // Result verification form state
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [resultText, setResultText] = useState('');
  const [isPanic, setIsPanic] = useState(false);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return labOrders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) return false;
      if (
        q &&
        !order.patientName.toLowerCase().includes(q) &&
        !order.accessionNumber.toLowerCase().includes(q) &&
        !order.panelName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [labOrders, statusFilter, searchQuery]);

  const counts = useMemo(
    () => ({
      total: labOrders.length,
      pending: labOrders.filter((o) => o.status !== 'Result_Verified').length,
      stat: labOrders.filter((o) => o.priority === 'STAT' && o.status !== 'Result_Verified')
        .length,
      panic: labOrders.filter((o) => o.isPanicValue).length,
    }),
    [labOrders]
  );

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const matchedIntake = intakes.find((i) => i.id === selectedIntakeId);
    const resolvedName = (matchedIntake?.patientName || patientName).trim();
    if (!resolvedName) return;

    await createLabOrder({
      patientName: resolvedName,
      patientIntakeId: matchedIntake?.id,
      panelName: selectedPanel,
      specimenType,
      priority,
    });

    setPatientName('');
    setSelectedIntakeId('');
    setShowOrderForm(false);
  };

  const handleVerifySubmit = async (orderId: string) => {
    if (!resultText.trim()) return;
    await verifyLabOrderResult(orderId, resultText.trim(), isPanic);
    setVerifyingId(null);
    setResultText('');
    setIsPanic(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Diagnostic Laboratory Queue
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Order infectious disease panels, track specimen chain-of-custody, and verify critical panic results.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowOrderForm((prev) => !prev)}
          className="self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>New Lab Order</span>
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Specimens
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {counts.total}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            In-Progress Queue
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
            {counts.pending}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active STAT Orders
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {counts.stat}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Critical Panic Values
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
            {counts.panic}
          </div>
        </div>
      </div>

      {/* New Lab Order Form */}
      {showOrderForm && (
        <Card>
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
            <div>
              <CardTitle>Place Diagnostic Order</CardTitle>
              <CardDescription>
                Generate a tracked specimen accession ID for the BSL-2/BSL-3 laboratory bench.
              </CardDescription>
            </div>
            <button
              type="button"
              onClick={() => setShowOrderForm(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Patient Intake
                </label>
                <select
                  value={selectedIntakeId}
                  onChange={(e) => {
                    setSelectedIntakeId(e.target.value);
                    const match = intakes.find((i) => i.id === e.target.value);
                    if (match) setPatientName(match.patientName);
                  }}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="">Select active patient…</option>
                  {intakes.map((intake) => (
                    <option key={intake.id} value={intake.id}>
                      {intake.patientName} ({intake.category})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required={!selectedIntakeId}
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Or type patient name"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Diagnostic Panel
                </label>
                <select
                  value={selectedPanel}
                  onChange={(e) => {
                    setSelectedPanel(e.target.value);
                    const found = LAB_PANELS.find((p) => p.name === e.target.value);
                    if (found) setSpecimenType(found.specimen);
                  }}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                >
                  {LAB_PANELS.map((panel) => (
                    <option key={panel.name} value={panel.name}>
                      {panel.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={specimenType}
                  onChange={(e) => setSpecimenType(e.target.value)}
                  placeholder="Specimen source"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1.5 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Order Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as LabOrderPriority)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="STAT">STAT (Immediate)</option>
                    <option value="Urgent">Urgent (&lt; 2 hrs)</option>
                    <option value="Routine">Routine</option>
                  </select>
                </div>
                <Button type="submit" variant="primary" size="sm" className="h-9 w-full">
                  Submit Lab Order
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          {STATUS_TABS.map((tab) => (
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
              {tab === 'All' ? 'All Orders' : tab.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search accession, patient, panel…"
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/25"
          />
        </div>
      </div>

      {/* Specimen Queue */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <FlaskConical className="h-8 w-8 mx-auto text-slate-400" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              No laboratory orders match this view
            </p>
            <Button variant="outline" size="sm" onClick={() => setShowOrderForm(true)}>
              Place Diagnostic Order
            </Button>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const elapsedMins = Math.max(
              1,
              Math.round((Date.now() - order.orderedAt) / 60000)
            );
            const isVerifying = verifyingId === order.id;

            return (
              <div key={order.id} className="p-5 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {order.accessionNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          order.priority === 'STAT'
                            ? 'text-red-700 dark:text-red-400'
                            : order.priority === 'Urgent'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {order.priority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{order.specimenType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{elapsedMins} min elapsed</span>
                    </div>

                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {order.panelName} — {order.patientName}
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Ordered by {order.orderingDoctor} · Stage:{' '}
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {order.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  {/* Lifecycle Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {order.status === 'Ordered' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => advanceLabOrderStatus(order.id, 'Collected')}
                      >
                        <span>Mark Specimen Collected</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}

                    {order.status === 'Collected' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => advanceLabOrderStatus(order.id, 'In_Analysis')}
                      >
                        <span>Start Bench Analysis</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    )}

                    {order.status === 'In_Analysis' && !isVerifying && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setVerifyingId(order.id);
                          setResultText('');
                          setIsPanic(false);
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Enter & Verify Result</span>
                      </Button>
                    )}

                    {order.status === 'Result_Verified' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          onOpenDispatchWithDraft({
                            subject: `${
                              order.isPanicValue ? '[CRITICAL LAB ALERT] ' : 'Lab Result: '
                            }${order.panelName} (${order.accessionNumber})`,
                            body: `Clinical Diagnostic Verification\n\nAccession: ${order.accessionNumber}\nPatient: ${order.patientName}\nPanel: ${order.panelName}\nSpecimen: ${order.specimenType}\nPanic Flag: ${
                              order.isPanicValue ? 'YES — IMMEDIATE CLINICAL REVIEW' : 'No'
                            }\n\nVerified Result:\n${order.resultSummary || 'Verified'}\n\nReleased by Hospi-Chain Diagnostic Laboratory.`,
                          })
                        }
                      >
                        <Mail className="h-3.5 w-3.5" />
                        <span>Dispatch Result</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Verified Result Display */}
                {order.resultSummary && (
                  <div
                    className={`rounded-lg px-3.5 py-2.5 text-xs flex items-start gap-2 border ${
                      order.isPanicValue
                        ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-900 dark:text-red-200'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {order.isPanicValue ? (
                      <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span className="font-semibold">
                        {order.isPanicValue ? 'Critical Panic Value: ' : 'Verified Finding: '}
                      </span>
                      <span>{order.resultSummary}</span>
                    </div>
                  </div>
                )}

                {/* Inline Result Verification Drawer */}
                {isVerifying && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-3">
                    <textarea
                      rows={2}
                      value={resultText}
                      onChange={(e) => setResultText(e.target.value)}
                      placeholder="Enter quantitative/qualitative assay finding (e.g., NOT DETECTED or DETECTED Ct 24.1)…"
                      className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isPanic}
                          onChange={(e) => setIsPanic(e.target.checked)}
                          className="rounded border-slate-300"
                        />
                        <span className="font-medium text-red-700 dark:text-red-400">
                          Flag as Critical Panic Value (Notify Attending)
                        </span>
                      </label>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setVerifyingId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={!resultText.trim()}
                          onClick={() => handleVerifySubmit(order.id)}
                        >
                          Verify & Release
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
