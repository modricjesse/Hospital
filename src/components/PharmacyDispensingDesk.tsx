import React, { useState, useMemo } from 'react';
import { useHospital } from '../context/HospitalContext';
import { Button } from './ui/button';
import {
  Pill,
  CheckCircle2,
  PackagePlus,
  AlertTriangle,
  ShieldCheck,
  Search,
} from 'lucide-react';

export const PharmacyDispensingDesk: React.FC = () => {
  const {
    prescriptions,
    medicationStock,
    dispensePrescription,
    restockMedication,
    addMedicationStock,
  } = useHospital();

  const [rxFilter, setRxFilter] = useState<'pending' | 'dispensed' | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [checkedSafetyIds, setCheckedSafetyIds] = useState<Record<string, boolean>>({});
  const [showAddLot, setShowAddLot] = useState(false);
  const [medName, setMedName] = useState('');
  const [medCategory, setMedCategory] = useState<'Antiviral' | 'Antibiotic' | 'Supportive Care' | 'Prophylaxis'>('Antiviral');
  const [lotNumber, setLotNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [unitsAvailable, setUnitsAvailable] = useState(10);
  const [reorderThreshold, setReorderThreshold] = useState(5);
  const [dosageUnit, setDosageUnit] = useState('packs');
  const [stewardshipNote, setStewardshipNote] = useState('');

  const handleAddLot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || !lotNumber.trim() || !expiryDate) return;
    addMedicationStock({
      medicationName: medName,
      category: medCategory,
      lotNumber,
      expiryDate,
      unitsAvailable,
      reorderThreshold,
      dosageUnit,
      stewardshipNote,
    });
    setMedName('');
    setLotNumber('');
    setExpiryDate('');
    setStewardshipNote('');
    setShowAddLot(false);
  };

  const filteredRx = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return prescriptions.filter((rx) => {
      if (rxFilter === 'pending' && rx.dispensed) return false;
      if (rxFilter === 'dispensed' && !rx.dispensed) return false;
      if (
        q &&
        !rx.patientName.toLowerCase().includes(q) &&
        !rx.medicationName.toLowerCase().includes(q) &&
        !rx.doctorName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [prescriptions, rxFilter, searchQuery]);

  const metrics = useMemo(() => {
    const pendingRx = prescriptions.filter((p) => !p.dispensed).length;
    const dispensedRx = prescriptions.filter((p) => p.dispensed).length;
    const lowStockCount = medicationStock.filter(
      (m) => m.unitsAvailable <= m.reorderThreshold
    ).length;
    const totalUnits = medicationStock.reduce((sum, m) => sum + m.unitsAvailable, 0);
    return { pendingRx, dispensedRx, lowStockCount, totalUnits };
  }, [prescriptions, medicationStock]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          E-Pharmacy & Medication Dispensing Desk
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Verify physician-signed antiviral prescriptions, complete safety checks, and monitor controlled formulary stock.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Fulfillment
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {metrics.pendingRx}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Dispensed & Verified
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {metrics.dispensedRx}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Formulary Units On Hand
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.totalUnits}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Low-Stock Alerts
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
            {metrics.lowStockCount}
          </div>
        </div>
      </div>

      {/* Prescription Fulfillment Queue */}
      <section className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Active Prescription Queue
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Synchronized directly with Physician Triage orders and patient medication passes
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              {(['all', 'pending', 'dispensed'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRxFilter(tab)}
                  className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                    rxFilter === tab
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="relative w-56">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter patient or drug…"
                className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          {filteredRx.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Pill className="h-7 w-7 mx-auto text-slate-400" />
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No prescriptions in this filter queue.
              </p>
            </div>
          ) : (
            filteredRx.map((rx) => {
              const safetyConfirmed = Boolean(checkedSafetyIds[rx.id]);
              return (
                <div
                  key={rx.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {rx.id.toUpperCase()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Patient: {rx.patientName}</span>
                      <span aria-hidden="true">·</span>
                      <span>Prescriber: {rx.doctorName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{rx.durationDays} days</span>
                    </div>

                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {rx.medicationName}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Dosage: {rx.dosageSchedule}
                    </p>
                    <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate">
                      Verification Hash: {rx.verificationHash}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                    {rx.dispensed ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          Dispensed{' '}
                          {rx.dispensedAt
                            ? new Date(rx.dispensedAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : ''}
                        </span>
                      </div>
                    ) : (
                      <>
                        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={safetyConfirmed}
                            onChange={(e) =>
                              setCheckedSafetyIds((prev) => ({
                                ...prev,
                                [rx.id]: e.target.checked,
                              }))
                            }
                            className="rounded border-slate-300"
                          />
                          <span>Dose & interaction verified</span>
                        </label>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={!safetyConfirmed}
                          onClick={() => dispensePrescription(rx.id)}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Verify & Dispense</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Antimicrobial Formulary Inventory Table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Antimicrobial &amp; Isolation Formulary Inventory
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Controlled lot tracking, expiry dates, and stewardship guidance
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShowAddLot((prev) => !prev)}
          >
            <PackagePlus className="h-3.5 w-3.5" />
            <span>{showAddLot ? 'Close Form' : 'Log Medication Lot'}</span>
          </Button>
        </div>

        {showAddLot && (
          <form
            onSubmit={handleAddLot}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <input
              type="text"
              required
              value={medName}
              onChange={(e) => setMedName(e.target.value)}
              placeholder="Medication name & strength"
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            />
            <select
              value={medCategory}
              onChange={(e) =>
                setMedCategory(
                  e.target.value as 'Antiviral' | 'Antibiotic' | 'Supportive Care' | 'Prophylaxis'
                )
              }
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            >
              <option value="Antiviral">Antiviral</option>
              <option value="Antibiotic">Antibiotic</option>
              <option value="Supportive Care">Supportive Care</option>
              <option value="Prophylaxis">Prophylaxis</option>
            </select>
            <input
              type="text"
              required
              value={lotNumber}
              onChange={(e) => setLotNumber(e.target.value)}
              placeholder="Batch / Lot number"
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="date"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min={0}
              value={unitsAvailable}
              onChange={(e) => setUnitsAvailable(Number(e.target.value))}
              placeholder="Units on hand"
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={dosageUnit}
              onChange={(e) => setDosageUnit(e.target.value)}
              placeholder="Unit (packs, vials, boxes)"
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={stewardshipNote}
              onChange={(e) => setStewardshipNote(e.target.value)}
              placeholder="Clinical stewardship note"
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            />
            <Button type="submit" variant="primary" size="sm">
              Save Real Lot
            </Button>
          </form>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Medication &amp; Stewardship Note</th>
                <th className="py-3 px-4">Lot / Expiry</th>
                <th className="py-3 px-4 text-right">Stock</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {medicationStock.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-slate-500 dark:text-slate-400">
                    No pharmacy inventory lots logged yet. Click &ldquo;Log Medication Lot&rdquo; to record real hospital stock.
                  </td>
                </tr>
              ) : (
                medicationStock.map((item) => {
                const isLow = item.unitsAvailable <= item.reorderThreshold;
                return (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {item.medicationName}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.category} · {item.stewardshipNote}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      <div>{item.lotNumber}</div>
                      <div className="text-[11px] text-slate-400">Exp {item.expiryDate}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {item.unitsAvailable} {item.dosageUnit}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>Low Stock (Min {item.reorderThreshold})</span>
                        </span>
                      ) : (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          Nominal
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => restockMedication(item.id, 25)}
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        <span>+25 Restock</span>
                      </Button>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
