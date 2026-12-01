import React, { useState, useMemo } from 'react';
import { useHospital } from '../context/HospitalContext';
import { WardWing, BedStatus } from '../types/hospital';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { Button } from './ui/button';
import {
  BedDouble,
  Wind,
  Plus,
  CheckCircle2,
  Sparkles,
  UserPlus,
  ShieldAlert,
  X,
} from 'lucide-react';

const WINGS: ('All' | WardWing)[] = [
  'All',
  'Negative-Pressure ICU',
  'High-Containment Isolation',
  'Step-Down Respiratory',
];

const STATUS_FILTERS: ('All' | BedStatus)[] = [
  'All',
  'Available',
  'Occupied',
  'Decontamination',
  'Reserved',
];

export const WardBedManager: React.FC = () => {
  const { wardBeds, intakes, assignPatientToBed, updateBedStatus, addIsolationBed } =
    useHospital();

  const [wingFilter, setWingFilter] = useState<'All' | WardWing>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | BedStatus>('All');
  const [assigningBedId, setAssigningBedId] = useState<string | null>(null);
  const [selectedIntakeId, setSelectedIntakeId] = useState<string>('');
  const [customPatientName, setCustomPatientName] = useState<string>('');
  const [precautionInput, setPrecautionInput] = useState<string>(
    'Airborne & Contact Isolation (HEPA Negative Pressure)'
  );

  // Add new bed form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newBedCode, setNewBedCode] = useState('');
  const [newBedWing, setNewBedWing] = useState<WardWing>('High-Containment Isolation');
  const [newBedAch, setNewBedAch] = useState(12);

  const filteredBeds = useMemo(() => {
    return wardBeds.filter((bed) => {
      if (wingFilter !== 'All' && bed.wing !== wingFilter) return false;
      if (statusFilter !== 'All' && bed.status !== statusFilter) return false;
      return true;
    });
  }, [wardBeds, wingFilter, statusFilter]);

  const metrics = useMemo(() => {
    const total = wardBeds.length;
    const available = wardBeds.filter((b) => b.status === 'Available').length;
    const occupied = wardBeds.filter((b) => b.status === 'Occupied').length;
    const decontam = wardBeds.filter((b) => b.status === 'Decontamination').length;
    const occupancyPct = total > 0 ? Math.round((occupied / total) * 100) : 0;
    return { total, available, occupied, decontam, occupancyPct };
  }, [wardBeds]);

  const handleConfirmAssign = async (bedId: string) => {
    const matchedIntake = intakes.find((i) => i.id === selectedIntakeId);
    const patientName = (matchedIntake?.patientName || customPatientName).trim();
    if (!patientName) return;

    await assignPatientToBed({
      bedId,
      patientName,
      patientIntakeId: matchedIntake?.id,
      pathogenPrecaution:
        precautionInput.trim() ||
        (matchedIntake ? `${matchedIntake.category} — Isolation Protocol` : 'Contact & Droplet'),
    });

    setAssigningBedId(null);
    setSelectedIntakeId('');
    setCustomPatientName('');
  };

  const handleCreateBed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBedCode.trim()) return;
    await addIsolationBed({
      bedCode: newBedCode.trim(),
      wing: newBedWing,
      airChangesPerHour: Number(newBedAch) || 12,
    });
    setNewBedCode('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Isolation Wards & Bed Capacity
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Monitor negative-pressure rooms, assign triaged admissions, and track terminal UV-C decontamination cycles.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Provision Surge Bed</span>
        </Button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Isolation Capacity
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {metrics.total}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {metrics.occupancyPct}% utilized
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ready for Admission
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {metrics.available}
            </span>
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
              Sanitized
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Isolation Patients
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {metrics.occupied}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">Under precaution</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Decontamination Queue
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              {metrics.decontam}
            </span>
            <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">
              Turnaround
            </span>
          </div>
        </div>
      </div>

      {/* Provision Surge Bed Drawer */}
      {showAddForm && (
        <Card>
          <CardHeader className="border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
            <div>
              <CardTitle>Provision New Isolation Bed</CardTitle>
              <CardDescription>
                Register an auxiliary HEPA negative-pressure bay into live hospital inventory.
              </CardDescription>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleCreateBed} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Bed Code
                </label>
                <input
                  type="text"
                  required
                  value={newBedCode}
                  onChange={(e) => setNewBedCode(e.target.value)}
                  placeholder="e.g. ISO-HC-09"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Isolation Wing
                </label>
                <select
                  value={newBedWing}
                  onChange={(e) => setNewBedWing(e.target.value as WardWing)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/25"
                >
                  <option value="Negative-Pressure ICU">Negative-Pressure ICU</option>
                  <option value="High-Containment Isolation">High-Containment Isolation</option>
                  <option value="Step-Down Respiratory">Step-Down Respiratory</option>
                </select>
              </div>

              <div className="flex items-end gap-2">
                <div className="space-y-1.5 w-24">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Air Changes/h
                  </label>
                  <input
                    type="number"
                    min={6}
                    max={24}
                    value={newBedAch}
                    onChange={(e) => setNewBedAch(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                </div>
                <Button type="submit" variant="primary" size="sm" className="h-9 flex-1">
                  Add Bed
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          {WINGS.map((wing) => (
            <button
              key={wing}
              type="button"
              onClick={() => setWingFilter(wing)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                wingFilter === wing
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {wing === 'All' ? 'All Wings' : wing}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Bed Matrix */}
      {filteredBeds.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <BedDouble className="h-8 w-8 mx-auto text-slate-400" />
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            No isolation beds match the current filters
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setWingFilter('All');
              setStatusFilter('All');
            }}
          >
            Reset Filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredBeds.map((bed) => {
            const statusTextClass =
              bed.status === 'Available'
                ? 'text-emerald-700 dark:text-emerald-400'
                : bed.status === 'Occupied'
                ? 'text-red-700 dark:text-red-400'
                : bed.status === 'Decontamination'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-teal-700 dark:text-teal-400';

            const isAssigning = assigningBedId === bed.id;

            return (
              <div
                key={bed.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        {bed.bedCode}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>{bed.wing}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{bed.airChangesPerHour} ACH</span>
                      </div>
                    </div>
                    <span className={`text-xs font-semibold ${statusTextClass}`}>
                      {bed.status}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <Wind className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span>
                      Negative pressure verified · Sanitized{' '}
                      {new Date(bed.lastSanitizedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  {bed.patientName ? (
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {bed.patientName}
                      </div>
                      {bed.pathogenPrecaution && (
                        <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                          <ShieldAlert className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>{bed.pathogenPrecaution}</span>
                        </div>
                      )}
                      {bed.attendingDoctor && (
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Attending: {bed.attendingDoctor}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      {bed.status === 'Decontamination'
                        ? bed.pathogenPrecaution || 'Terminal sanitization cycle in progress.'
                        : 'No patient currently assigned.'}
                    </div>
                  )}

                  {isAssigning && (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                      <select
                        value={selectedIntakeId}
                        onChange={(e) => {
                          setSelectedIntakeId(e.target.value);
                          const intake = intakes.find((i) => i.id === e.target.value);
                          if (intake) {
                            setCustomPatientName(intake.patientName);
                            setPrecautionInput(`${intake.category} — Isolation Protocol`);
                          }
                        }}
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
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
                        value={customPatientName}
                        onChange={(e) => setCustomPatientName(e.target.value)}
                        placeholder="Or enter patient full name"
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                      />

                      <input
                        type="text"
                        value={precautionInput}
                        onChange={(e) => setPrecautionInput(e.target.value)}
                        placeholder="Isolation precaution protocol"
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                      />

                      <div className="flex items-center gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleConfirmAssign(bed.id)}
                          disabled={!customPatientName.trim() && !selectedIntakeId}
                          className="flex-1"
                        >
                          Confirm Admission
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setAssigningBedId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bed Actions */}
                {!isAssigning && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                    {(bed.status === 'Available' || bed.status === 'Reserved') && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setAssigningBedId(bed.id);
                          setCustomPatientName(bed.patientName || '');
                          setSelectedIntakeId('');
                        }}
                        className="flex-1"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Admit Patient</span>
                      </Button>
                    )}

                    {bed.status === 'Occupied' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => updateBedStatus(bed.id, 'Decontamination')}
                        className="flex-1"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Discharge & Decontaminate</span>
                      </Button>
                    )}

                    {bed.status === 'Decontamination' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => updateBedStatus(bed.id, 'Available')}
                        className="flex-1"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Certify Bed Ready</span>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
