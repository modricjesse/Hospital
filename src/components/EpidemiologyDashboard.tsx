import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { RegionalMapWidget } from './RegionalMapWidget';
import { PathogenHeatmapD3 } from './PathogenHeatmapD3';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import {
  Download,
  AlertTriangle,
  Users,
  ShieldAlert,
  TrendingUp,
  Bell,
} from 'lucide-react';

export const EpidemiologyDashboard: React.FC = () => {
  const { jurisdictions, onChainRecords, blockchainEvents } = useHospital();
  const [selectedJurisdiction, setSelectedJurisdiction] = useState<string>(
    jurisdictions[0]?.jurisdictionId || ''
  );

  const totalActiveCases =
    jurisdictions.reduce((acc, j) => acc + j.activeCases, 0) +
    onChainRecords.filter((r) => r.isCommunicable).length;
  const totalQuarantined =
    jurisdictions.reduce((acc, j) => acc + j.quarantinedCount, 0) +
    onChainRecords.filter((r) => r.quarantineEnforced).length;
  const criticalZones = jurisdictions.filter((j) => j.alertLevel === 'Critical').length;

  const alertEvents = blockchainEvents.filter(
    (e) => e.eventName === 'PublicHealthAlert' || e.eventName === 'QuarantineEnforced'
  );

  const selectedZone =
    jurisdictions.find((j) => j.jurisdictionId === selectedJurisdiction) || jurisdictions[0];

  const handleExportReport = () => {
    const reportData = {
      generatedAt: new Date().toISOString(),
      source: 'Hospi-Chain Epidemiological Surveillance Center',
      summary: {
        totalActiveCases,
        totalQuarantined,
        criticalDistricts: criticalZones,
      },
      districts: jurisdictions,
      recentAlerts: alertEvents.slice(0, 15),
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hospichain-surveillance-bulletin-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Global Health Surveillance &amp; Hospital Locator
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Find nearby hospitals anywhere on Earth, check local public health status across continents, and calculate live care routes.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={handleExportReport} className="self-start sm:self-auto">
          <Download className="h-4 w-4" />
          <span>Export Global Bulletin</span>
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Monitored Global Cases</span>
              <Users className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {totalActiveCases}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                across {jurisdictions.length} global hubs
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Under Monitored Care</span>
              <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {totalQuarantined}
              </span>
              <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                {Math.round((totalQuarantined / Math.max(1, totalActiveCases)) * 100)}% follow-up
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Hubs Above Threshold</span>
              <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                {criticalZones}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {selectedZone ? `${selectedZone.name.split(' ')[0]} selected` : 'No alerts reported'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>
                24h Velocity ({selectedZone ? selectedZone.name.split(' ')[0] : 'Global'})
              </span>
              <TrendingUp className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {selectedZone ? selectedZone.twentyFourHourTrend : '0%'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {selectedZone ? selectedZone.focalPathogen.split(' ')[0] : 'Live baseline'}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Worldwide Google Maps Platform Surveillance & Hospital Routing */}
      <Card>
        <CardHeader className="pb-4 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle>Worldwide Hospital Locator &amp; Health Map</CardTitle>
              <CardDescription className="mt-1">
                Search any city or hospital on Earth, center on your live location, and calculate driving routes for urgent care.
              </CardDescription>
            </div>
            {selectedZone ? (
              <Badge
                variant={
                  selectedZone.alertLevel === 'Critical'
                    ? 'destructive'
                    : selectedZone.alertLevel === 'Elevated'
                    ? 'warning'
                    : 'verified'
                }
              >
                {selectedZone.name} · {selectedZone.alertLevel}
              </Badge>
            ) : (
              <Badge variant="verified">Live Global Map · Nominal</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          <RegionalMapWidget
            jurisdictions={jurisdictions}
            selectedId={selectedJurisdiction}
            onSelect={setSelectedJurisdiction}
          />
        </CardContent>
      </Card>

      {/* D3.js Interactive Global Pathogen Prevalence Heatmap */}
      <PathogenHeatmapD3
        jurisdictions={jurisdictions}
        selectedJurisdiction={selectedJurisdiction}
        onSelectJurisdiction={setSelectedJurisdiction}
      />

      {/* Global Hub Summary Table & Recent Surveillance Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 overflow-hidden">
          <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <CardTitle>Global Health Network Hubs</CardTitle>
            <CardDescription>Active case burden across partner cities worldwide</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">District</th>
                    <th className="py-3 px-4">Focal Pathogen</th>
                    <th className="py-3 px-4 text-right">Cases / Limit</th>
                    <th className="py-3 px-4 text-right">24h Trend</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {jurisdictions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        No communicable disease clusters have been reported yet. Real clinician-confirmed cases appear here automatically.
                      </td>
                    </tr>
                  ) : (
                    jurisdictions.map((j) => {
                      const isSelected = j.jurisdictionId === selectedJurisdiction;
                      return (
                        <tr
                          key={j.jurisdictionId}
                          onClick={() => setSelectedJurisdiction(j.jurisdictionId)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-teal-50/60 dark:bg-teal-950/30'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {j.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{j.state}</div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 dark:text-slate-300">
                            {j.focalPathogen}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                            {j.activeCases} / {j.thresholdMax}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                            {j.twentyFourHourTrend}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Badge
                              variant={
                                j.alertLevel === 'Critical'
                                  ? 'destructive'
                                  : j.alertLevel === 'Elevated'
                                  ? 'warning'
                                  : 'verified'
                              }
                            >
                              {j.alertLevel}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <span>Public Health Bulletins</span>
            </CardTitle>
            <CardDescription>Verified communicable disease notifications and isolation logs</CardDescription>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-slate-100 dark:divide-slate-800 max-h-[320px] overflow-y-auto">
            {alertEvents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No active bulletins logged.
              </div>
            ) : (
              alertEvents.map((evt) => (
                <div key={evt.id} className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {evt.eventName === 'PublicHealthAlert'
                        ? 'Notifiable Pathogen Reported'
                        : 'Isolation Protocol Issued'}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {new Date(evt.timestamp * 1000).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {evt.payload.pathogenRef || evt.payload.pathogen || 'Communicable case'}{' '}
                    {evt.payload.jurisdiction ? `· ${evt.payload.jurisdiction}` : ''}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
