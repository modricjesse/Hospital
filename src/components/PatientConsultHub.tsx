import React, { useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { GeminiChatbot, SPECIALIST_DESKS } from './GeminiChatbot';
import { LiveVoiceConversation } from './LiveVoiceConversation';
import { EpidemiologyDashboard } from './EpidemiologyDashboard';
import type { AssistantSpecialty } from '../types/hospital';
import {
  MessageSquareText,
  AudioLines,
  Globe,
  Video,
  Stethoscope,
  MapPin,
  PhoneCall,
  ArrowRight,
} from 'lucide-react';

import telehealthDoctorImg from '../assets/images/telehealth_doctor_studio_1796335383002.jpg';

type ConsultMode = 'direct' | 'assistants' | 'voice' | 'map';

interface PatientConsultHubProps {
  onLaunchCall?: (consultId: string) => void;
  initialMode?: ConsultMode;
  initialSpecialty?: AssistantSpecialty;
}

export const PatientConsultHub: React.FC<PatientConsultHubProps> = ({
  onLaunchCall,
  initialMode = 'direct',
  initialSpecialty = 'general',
}) => {
  const { verifiedClinicians, startDirectDoctorCall } = useHospital();
  const [mode, setMode] = useState<ConsultMode>(initialMode);
  const [selectedSpecialty, setSelectedSpecialty] = useState<AssistantSpecialty>(initialSpecialty);

  const handleCallDoctor = (doctor: {
    clinicianUid?: string;
    displayName: string;
    role?: string;
    specialty?: string;
  }) => {
    const session = startDirectDoctorCall(doctor);
    onLaunchCall?.(session.id);
  };

  return (
    <div className="space-y-6">
      {/* Clean Header & Accessible 4-Tab Switcher */}
      <div className="rounded-2xl border border-teal-200/70 dark:border-slate-800 bg-gradient-to-r from-teal-50 via-[#FFFDF9] to-amber-50/70 dark:from-slate-900 dark:to-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Doctors &amp; Consult
        </h1>

        <div
          role="tablist"
          aria-label="Consultation options"
          className="inline-flex flex-wrap items-center gap-1.5 bg-white/90 dark:bg-slate-950 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 self-start"
        >
          {(
            [
              { id: 'direct', label: 'Doctor Call', icon: Video, activeClass: 'bg-teal-700 text-white' },
              { id: 'assistants', label: 'Care Desks', icon: MessageSquareText, activeClass: 'bg-rose-600 text-white' },
              { id: 'voice', label: 'Voice', icon: AudioLines, activeClass: 'bg-amber-600 text-white' },
              { id: 'map', label: 'Hospitals', icon: Globe, activeClass: 'bg-slate-900 dark:bg-teal-600 text-white' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg text-sm sm:text-base font-bold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? `${tab.activeClass} shadow-sm`
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode 1: Direct Doctor Call + 5 Specialist Desks */}
      {mode === 'direct' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section
              aria-labelledby="direct-call-heading"
              className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-teal-200 dark:border-slate-800 bg-slate-950 text-white shadow-sm min-h-[240px] flex flex-col justify-between p-6"
            >
              <img
                src={telehealthDoctorImg}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-40"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-teal-950/92 via-slate-950/80 to-slate-950/45" />

              <div className="relative z-10 space-y-2 max-w-lg">
                <h2 id="direct-call-heading" className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Call a Doctor Live
                </h2>
                <p className="text-base text-slate-100">
                  Video or voice visit with an approved doctor.
                </p>
              </div>

              <div className="relative z-10 flex flex-wrap items-center gap-3 pt-5">
                <button
                  type="button"
                  onClick={() =>
                    handleCallDoctor(
                      verifiedClinicians[0] || {
                        displayName: 'On-Duty Attending Physician',
                        role: 'Doctor',
                        specialty: 'General Medicine',
                      }
                    )
                  }
                  className="min-h-[52px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-base inline-flex items-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  <PhoneCall className="h-5 w-5" aria-hidden="true" />
                  <span>
                    {verifiedClinicians.length > 0
                      ? `Call ${verifiedClinicians[0].displayName}`
                      : 'Start Doctor Call'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('voice')}
                  className="min-h-[52px] px-5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold text-base inline-flex items-center gap-2 cursor-pointer"
                >
                  <AudioLines className="h-5 w-5" aria-hidden="true" />
                  <span>Voice Studio</span>
                </button>
              </div>
            </section>

            {/* 5 Specialist Desks */}
            <section
              aria-labelledby="specialist-desks-heading"
              className="lg:col-span-5 rounded-2xl border border-amber-200 dark:border-slate-800 bg-gradient-to-br from-amber-50/70 via-white to-rose-50/50 dark:from-slate-900 dark:to-slate-900 p-5 flex flex-col justify-between gap-4"
            >
              <h2 id="specialist-desks-heading" className="text-xl font-extrabold text-slate-900 dark:text-white">
                Health Care Desks
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SPECIALIST_DESKS.map((desk) => {
                  const Icon = desk.icon;
                  return (
                    <button
                      key={desk.id}
                      type="button"
                      onClick={() => {
                        setSelectedSpecialty(desk.id);
                        setMode('assistants');
                      }}
                      className="min-h-[52px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-teal-500 transition-all text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`h-8 w-8 rounded-lg text-white flex items-center justify-center shrink-0 ${desk.badgeBg}`}
                          aria-hidden="true"
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                          {desk.label}
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Real Admin-Verified Clinicians Roster */}
          <section
            aria-labelledby="clinician-roster-heading"
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="clinician-roster-heading"
                className="text-xl font-bold text-slate-900 dark:text-white inline-flex items-center gap-2"
              >
                <Stethoscope className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                <span>Verified Doctors ({verifiedClinicians.length})</span>
              </h2>
            </div>

            {verifiedClinicians.length === 0 ? (
              <div className="rounded-xl border border-amber-200 dark:border-slate-800 bg-amber-50/50 dark:bg-slate-950/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-base font-medium text-slate-800 dark:text-slate-200">
                  On-Duty Doctor Room is open now.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    handleCallDoctor({
                      displayName: 'On-Duty Attending Physician',
                      role: 'Doctor',
                      specialty: 'General Medicine',
                    })
                  }
                  className="min-h-[48px] px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  <Video className="h-5 w-5" aria-hidden="true" />
                  <span>Open Call Room</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {verifiedClinicians.map((doc) => (
                  <div
                    key={doc.clinicianUid}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FCFBF8] dark:bg-slate-950/60 p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="h-12 w-12 rounded-xl bg-teal-700 text-white font-bold text-lg flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        {doc.displayName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-lg font-bold text-slate-900 dark:text-white truncate">
                          {doc.displayName}
                        </div>
                        <div className="text-sm font-semibold text-teal-700 dark:text-teal-400">
                          {doc.role}
                          {doc.specialty ? ` · ${doc.specialty}` : ''}
                        </div>
                        {(doc.facilityName || doc.city) && (
                          <div className="text-sm text-slate-600 dark:text-slate-400 inline-flex items-center gap-1 mt-1">
                            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {[doc.facilityName, doc.city].filter(Boolean).join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCallDoctor(doc)}
                      className="w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Video className="h-5 w-5" aria-hidden="true" />
                      <span>Call Doctor</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {mode === 'assistants' && <GeminiChatbot initialSpecialty={selectedSpecialty} />}
      {mode === 'voice' && <LiveVoiceConversation />}
      {mode === 'map' && <EpidemiologyDashboard />}
    </div>
  );
};
