import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { formatTxHash, formatAddress } from '../utils/crypto';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import {
  ShieldCheck,
  AlertTriangle,
  FileCheck2,
  RotateCcw,
  Lock,
  Layers,
  CheckCircle2,
} from 'lucide-react';

export const LedgerExplorer: React.FC = () => {
  const {
    blocks,
    intakes,
    tamperedIntakeIds,
    simulateTampering,
    verifyIntegrity,
    restoreOriginalNotes,
  } = useHospital();

  const [view, setView] = useState<'ledger' | 'integrity'>('ledger');
  const [selectedIntakeId, setSelectedIntakeId] = useState<string>(intakes[0]?.id || '');
  const [tamperInput, setTamperInput] = useState<string>(
    'ALTERED RECORD: Patient cleared without isolation order; fever recorded as normal.'
  );
  const [auditResult, setAuditResult] = useState<{
    isValid: boolean;
    onChainHash: string;
    calculatedHash: string;
    tampered: boolean;
  } | null>(null);

  const selectedIntake = intakes.find((i) => i.id === selectedIntakeId) || intakes[0];

  const handleRunVerify = async () => {
    if (!selectedIntake) return;
    const result = await verifyIntegrity(selectedIntake.id);
    setAuditResult(result);
  };

  const totalTransactions = blocks.reduce((acc, b) => acc + b.transactions.length, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Clinical Audit Ledger
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Inspect tamper-evident clinical consultation records and run SHA-256 document integrity verification.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setView('ledger')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              view === 'ledger'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Sealed Entries ({blocks.length})
          </button>
          <button
            type="button"
            onClick={() => setView('integrity')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              view === 'integrity'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Integrity Verification
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Sealed Audit Blocks
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {blocks.length}
              </div>
            </div>
            <Layers className="h-5 w-5 text-teal-700 dark:text-teal-400" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Verified Clinical Events
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {totalTransactions}
              </div>
            </div>
            <FileCheck2 className="h-5 w-5 text-teal-700 dark:text-teal-400" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Integrity Status
              </div>
              <div className="text-base font-semibold text-emerald-700 dark:text-emerald-400 mt-1 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {tamperedIntakeIds.size === 0
                    ? 'All digests verified'
                    : `${tamperedIntakeIds.size} discrepancy flagged`}
                </span>
              </div>
            </div>
            <Lock className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </CardContent>
        </Card>
      </div>

      {/* View 1: Sealed Ledger Entries */}
      {view === 'ledger' && (
        <Card className="overflow-hidden">
          <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <CardTitle>Chronological Audit Log</CardTitle>
            <CardDescription>
              Each block binds patient diagnostic hashes and clinician signatures in a verifiable Merkle chain
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Block</th>
                    <th className="py-3 px-4">Clinical Action</th>
                    <th className="py-3 px-4">Authority</th>
                    <th className="py-3 px-4">Merkle Root</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {[...blocks].reverse().map((block) => (
                    <tr
                      key={block.blockNumber}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 dark:text-white">
                        #{block.blockNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        {block.transactions.length === 0 ? (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Genesis Registry Initialization
                          </span>
                        ) : (
                          <div className="space-y-1">
                            {block.transactions.map((tx) => (
                              <div key={tx.txHash} className="text-xs">
                                <span className="font-medium text-slate-900 dark:text-slate-100">
                                  {tx.functionName}
                                </span>
                                {tx.arguments?.pathogenRef && (
                                  <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                                    · {tx.arguments.pathogenRef}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {formatAddress(block.miner)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {formatTxHash(block.merkleRoot)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Badge variant="verified">Verified</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* View 2: Cryptographic Integrity & Tamper Audit */}
      {view === 'integrity' && selectedIntake && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-6">
            <CardHeader className="border-b border-slate-100 dark:border-slate-800/80">
              <CardTitle>Record Integrity Audit</CardTitle>
              <CardDescription>
                Select any patient clinical note to verify its SHA-256 digest against the sealed audit hash
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Select Patient Record
                </label>
                <select
                  value={selectedIntake.id}
                  onChange={(e) => {
                    setSelectedIntakeId(e.target.value);
                    setAuditResult(null);
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                >
                  {intakes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.patientName} — {item.category}
                      {tamperedIntakeIds.has(item.id) ? ' (Altered)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Current Off-Chain Clinical Notes
                </div>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {selectedIntake.clinicalNotes}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Simulate Unauthorized Alteration (Audit Drill)
                </label>
                <textarea
                  rows={2}
                  value={tamperInput}
                  onChange={(e) => setTamperInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs text-slate-800 dark:text-slate-200"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      simulateTampering(selectedIntake.id, tamperInput);
                      setAuditResult(null);
                    }}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Simulate Alteration</span>
                  </Button>
                  {tamperedIntakeIds.has(selectedIntake.id) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        restoreOriginalNotes(selectedIntake.id);
                        setAuditResult(null);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restore Original</span>
                    </Button>
                  )}
                  <Button type="button" variant="primary" size="sm" onClick={handleRunVerify}>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Verify Checksum</span>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader className="border-b border-slate-100 dark:border-slate-800/80">
              <CardTitle>Verification Output</CardTitle>
              <CardDescription>Cryptographic comparison between sealed hash and active record</CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              {!auditResult ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Click <strong className="text-slate-800 dark:text-slate-200">Verify Checksum</strong> to inspect digest integrity.
                </div>
              ) : (
                <div className="space-y-4">
                  <div
                    className={`p-4 rounded-xl border flex items-start gap-3 ${
                      auditResult.isValid
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                    }`}
                  >
                    {auditResult.isValid ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <div className="text-sm font-semibold">
                        {auditResult.isValid
                          ? 'Cryptographic Checksum Verified'
                          : 'Tampering Detected — Digest Mismatch'}
                      </div>
                      <p className="text-xs opacity-90">
                        {auditResult.isValid
                          ? 'The clinical note matches its immutable sealed digest with zero unauthorized modifications.'
                          : 'The current document text does not match the physician-signed hash recorded in the audit ledger.'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 font-mono text-xs">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Sealed Audit Hash
                      </div>
                      <div className="break-all text-slate-900 dark:text-slate-100">
                        {auditResult.onChainHash}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Recalculated Document Hash
                      </div>
                      <div
                        className={`break-all ${
                          auditResult.isValid
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {auditResult.calculatedHash}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
