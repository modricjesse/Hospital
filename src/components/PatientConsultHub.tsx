import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { GeminiChatbot } from './GeminiChatbot';
import { LiveVoiceConversation } from './LiveVoiceConversation';
import { EpidemiologyDashboard } from './EpidemiologyDashboard';
import {
  MessageSquareText,
  AudioLines,
  Globe,
  Stethoscope,
  ShieldCheck,
  MapPin,
} from 'lucide-react';

type ConsultMode = 'chat' | 'voice' | 'map';

export const PatientConsultHub: React.FC = () => {
  const { verifiedClinicians } = useHospital();
  const [mode, setMode] = useState<ConsultMode>('chat');

  return (
    <div className="space-y-5">
      {/* Compact Header & Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Doctors &amp; Consult
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Speak with an attending clinician by chat or voice, or find verified hospitals anywhere in the world.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 self-start">
          {(
            [
              { id: 'chat', label: 'Doctor Chat', icon: MessageSquareText },
              { id: 'voice', label: 'Voice Consult', icon: AudioLines },
              { id: 'map', label: 'Find Hospitals', icon: Globe },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Verified Clinicians Roster Strip (Real Admin-Approved Clinicians) */}
      {verifiedClinicians.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Admin-Verified Clinicians Available ({verifiedClinicians.length})</span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {verifiedClinicians.map((doc) => (
              <div
                key={doc.clinicianUid}
                className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 flex items-start gap-2.5"
              >
                <div className="h-8 w-8 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <Stethoscope className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {doc.displayName}
                  </div>
                  <div className="text-[11px] text-teal-700 dark:text-teal-400 font-medium">
                    Verified {doc.role}
                    {doc.specialty ? ` · ${doc.specialty}` : ''}
                  </div>
                  {(doc.city || doc.country) && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        {[doc.city, doc.country].filter(Boolean).join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Consultation Tool */}
      {mode === 'chat' && <GeminiChatbot />}
      {mode === 'voice' && <LiveVoiceConversation />}
      {mode === 'map' && <EpidemiologyDashboard />}
    </div>
  );
};
