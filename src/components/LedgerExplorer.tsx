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
  Blocks,
  CheckCircle2,
  Link2,
  RefreshCw,
  Copy,
  Check,
} from 'lucide-react';

export const LedgerExplorer: React.FC = () => {
  const {
    blocks,
    intakes,
    tamperedIntakeIds,
    simulateTampering,
    verifyIntegrity,
    restoreOriginalNotes,
    verifyEntireChain,
    chainVerified,
    lastChainCheck,
  } = useHospital();

  const [view, setView] = useState<'chain' | 'integrity'>('chain');
  const [isVerifyingChain, setIsVerifyingChain] = useState(false);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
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
  const totalTransactions = blocks.reduce((acc, b) => acc + b.transactions.length, 0);
  const latestBlock = blocks[blocks.length - 1];

  const handleVerifyEntireChain = async () => {
    setIsVerifyingChain(true);
    try {
      await verifyEntireChain();
    } finally {
      setIsVerifyingChain(false);
    }
  };

  const handleCopyHash = (hash: string) => {
    navigator.clipboard?.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 1800);
  };

  const handleRunVerify = async () => {
    if (!selectedIntake) return;
    const result = await verifyIntegrity(selectedIntake.id);
    setAuditResult(result);
  };

  return (
    <div className="space-y-6">
      {/* Header + One-Click Cryptographic Chain Verification */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-700 dark:text-teal-400">
            SHA-256 Proof-of-Authority Medical Ledger
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            Hospi-Chain Blockchain Explorer &amp; Vault
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Every patient identity, symptom intake, diagnosis, lab report, prescription, ward transfer, and referral is sealed into an immutable hash-linked block.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleVerifyEntireChain}
            disabled={isVerifyingChain}
          >
            {isVerifyingChain ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" />
            )}
            <span>{isVerifyingChain ? 'Verifying SHA-256 Links…' : 'Verify Entire Chain'}</span>
          </Button>

          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setView('chain')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                view === 'chain'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Block Explorer ({blocks.length})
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
              Tamper Auditor
            </button>
          </div>
        </div>
      </div>

      {/* Live Chain Verification Result Banner */}
      {lastChainCheck && (
        <div
          className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
            lastChainCheck.valid
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200'
              : 'border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/40 text-red-950 dark:text-red-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {lastChainCheck.valid ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
            )}
            <span>
              {lastChainCheck.valid
                ? `Cryptographic audit passed: All ${lastChainCheck.checkedBlocks} blocks re-hashed with Web Crypto SHA-256 and every previous-hash link is intact.`
                : `Hash chain break detected at Block #${lastChainCheck.brokenAt}.`}
            </span>
          </div>
          <span className="font-mono text-[11px] opacity-85">
            Tip: {formatTxHash(lastChainCheck.latestHash)}
          </span>
        </div>
      )}

      {/* Blockchain Architecture Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Chain Height
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                #{latestBlock?.blockNumber ?? 0}
              </div>
            </div>
            <Blocks className="h-5 w-5 text-teal-700 dark:text-teal-400" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Sealed Clinical Transactions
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
                Consensus &amp; Digest
              </div>
              <div className="text-sm font-semibold font-mono text-slate-900 dark:text-white mt-1.5">
                SHA-256 · Merkle PoA
              </div>
            </div>
            <Link2 className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Ledger Integrity
              </div>
              <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mt-1.5 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {chainVerified && tamperedIntakeIds.size === 0
                    ? '100% Verified'
                    : `${tamperedIntakeIds.size} alert(s)`}
                </span>
              </div>
            </div>
            <Lock className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </CardContent>
        </Card>
      </div>

      {/* View 1: Live Hash-Linked Block Explorer */}
      {view === 'chain' && (
        <div className="space-y-4">
          {[...blocks].reverse().map((block) => {
            const hashStr = block.blockHash || block.merkleRoot;
            return (
              <Card key={block.blockNumber} className="overflow-hidden">
                <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="h-8 px-2.5 rounded-lg bg-teal-700 text-white font-mono text-xs font-bold inline-flex items-center">
                      Block #{block.blockNumber}
                    </span>
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {block.validatorName || formatAddress(block.miner)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(block.timestamp * 1000).toLocaleString()} · Nonce{' '}
                        <span className="font-mono">{block.nonce}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="verified">SHA-256 Sealed</Badge>
                  </div>
                </div>

                <CardContent className="p-5 space-y-4">
                  {/* Cryptographic Header Hash Links */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 font-sans font-semibold">
                        <span>Block Hash</span>
                        <button
                          type="button"
                          onClick={() => handleCopyHash(hashStr)}
                          className="text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          {copiedHash === hashStr ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                      <div className="text-teal-800 dark:text-teal-300 truncate" title={hashStr}>
                        {formatTxHash(hashStr)}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-sans font-semibold">
                        Previous Block Hash
                      </div>
                      <div
                        className="text-slate-700 dark:text-slate-300 truncate"
                        title={block.previousHash}
                      >
                        {formatTxHash(block.previousHash)}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-sans font-semibold">
                        Merkle Root
                      </div>
                      <div
                        className="text-slate-700 dark:text-slate-300 truncate"
                        title={block.merkleRoot}
                      >
                        {formatTxHash(block.merkleRoot)}
                      </div>
                    </div>
                  </div>

                  {/* Sealed Transactions inside Block */}
                  {block.transactions.length === 0 ? (
                    <div className="text-xs text-slate-500 dark:text-slate-400 italic">
                      Genesis Block — Network root anchor initialized.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      {block.transactions.map((tx) => (
                        <div
                          key={tx.txHash}
                          className="px-4 py-3 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                              <span className="font-mono text-teal-700 dark:text-teal-400">
                                {tx.functionName}()
                              </span>
                              <span className="text-slate-400 font-normal">·</span>
                              <span className="font-mono text-[11px] text-slate-500">
                                {formatTxHash(tx.txHash)}
                              </span>
                            </div>
                            <div className="text-slate-600 dark:text-slate-400 truncate">
                              {tx.arguments?.summary ||
                                tx.arguments?.pathogenRef ||
                                tx.arguments?.medication ||
                                tx.arguments?.destination ||
                                tx.arguments?.network ||
                                `Signer ${formatAddress(tx.from)}`}
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
                            {tx.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* View 2: Cryptographic Integrity & Tamper Audit */}
      {view === 'integrity' && !selectedIntake && (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <ShieldCheck className="h-8 w-8 text-teal-600 dark:text-teal-400 mx-auto" />
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              No patient intake records sealed yet
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Once a patient submits a real symptom intake, its SHA-256 clinical note digest will appear here for live cryptographic verification.
            </p>
          </CardContent>
        </Card>
      )}
      {view === 'integrity' && selectedIntake && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-6">
            <CardHeader className="border-b border-slate-100 dark:border-slate-800/80">
              <CardTitle>Record Integrity Audit</CardTitle>
              <CardDescription>
                Select any patient clinical record to verify its SHA-256 digest against the sealed blockchain hash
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
                  Simulate Unauthorized Alteration (Tamper Proof Drill)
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
              <CardDescription>Cryptographic comparison between sealed blockchain hash and active record</CardDescription>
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
                          ? 'The clinical note matches its immutable sealed blockchain digest with zero unauthorized modifications.'
                          : 'The current document text does not match the hash recorded on the blockchain ledger.'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 font-mono text-xs">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Sealed On-Chain SHA-256 Hash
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
