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
  ShieldCheck,
  MapPin,
  PhoneCall,
  Clock,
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
    <div className="space-y-5">
      {/* Colorful Header & 4-Way Consultation Switcher */}
      <div className="rounded-2xl border border-teal-200/70 dark:border-slate-800 bg-gradient-to-r from-teal-50/90 via-[#FFFDF9] to-amber-50/80 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-teal-700 dark:text-teal-400">
            Consultation Center
          </span>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            Direct Doctor Call or Specialist Desks
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Start a direct video call with an admin-verified doctor, consult one of our 5 specialist desks, or open the Voice Studio.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1.5 bg-white/90 dark:bg-slate-950 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs self-start">
          {(
            [
              { id: 'direct', label: 'Direct Doctor Call', icon: Video, activeClass: 'bg-teal-700 text-white' },
              { id: 'assistants', label: 'Health Assistants', icon: MessageSquareText, activeClass: 'bg-rose-600 text-white' },
              { id: 'voice', label: 'Voice Studio', icon: AudioLines, activeClass: 'bg-amber-600 text-white' },
              { id: 'map', label: 'Global Hospitals', icon: Globe, activeClass: 'bg-slate-900 dark:bg-teal-600 text-white' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? `${tab.activeClass} shadow-sm`
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode 1: Direct Video/Audio Call With Real Admin-Verified Doctors + Quick Jump to 5 Health Assistants */}
      {mode === 'direct' && (
        <div className="space-y-6">
          {/* Split Choice Hero: Direct Real Doctor Call vs. Instant 5 Specialist Desks */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-teal-200 dark:border-slate-800 bg-slate-950 text-white shadow-sm min-h-[260px] flex flex-col justify-between p-6">
              <img
                src={telehealthDoctorImg}
                alt="Verified attending physician on direct video consultation"
                className="absolute inset-0 h-full w-full object-cover opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-teal-950/92 via-slate-950/75 to-slate-950/35" />

              <div className="relative z-10 space-y-2 max-w-lg">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Direct Live Doctor Call</span>
                </span>
                <h3 className="text-2xl font-bold tracking-tight">
                  Speak Face-to-Face With a Verified Physician
                </h3>
                <p className="text-sm text-slate-200 leading-relaxed">
                  Open an encrypted video and audio consultation room directly with an admin-verified doctor, dentist, or surgeon on duty.
                </p>
              </div>

              <div className="relative z-10 flex flex-wrap items-center gap-3 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    handleCallDoctor(
                      verifiedClinicians[0] || {
                        displayName: 'On-Duty Attending Physician',
                        role: 'Doctor',
                        specialty: 'General & Family Medicine',
                      }
                    )
                  }
                  className="h-11 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs inline-flex items-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>
                    {verifiedClinicians.length > 0
                      ? `Call ${verifiedClinicians[0].displayName} Now`
                      : 'Start Direct On-Duty Doctor Call'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('voice')}
                  className="h-11 px-4 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-white font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <AudioLines className="h-4 w-4" />
                  <span>Open Voice Studio</span>
                </button>
              </div>
            </div>

            {/* Instant 5 Specialized Health Assistants Picker */}
            <div className="lg:col-span-5 rounded-2xl border border-amber-200/80 dark:border-slate-800 bg-gradient-to-br from-amber-50/70 via-white to-rose-50/50 dark:from-slate-900 dark:to-slate-900 p-5 flex flex-col justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                  Instant Guided Desks
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Or Consult a Specialist Assistant
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Get concise, direct answers right away from any of our 5 integrated specialty desks.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/90 dark:border-slate-800 hover:border-teal-400 hover:shadow-xs transition-all text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-7 w-7 rounded-lg text-white flex items-center justify-center shrink-0 ${desk.badgeBg}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {desk.label}
                        </span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Real Admin-Verified Clinicians Roster for Direct Calling */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  <span>Admin-Verified Doctors, Dentists &amp; Surgeons</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Every clinician below was personally authorized by a Hospi-Chain Super Admin. Select any clinician to initiate a direct call.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400">
                <Clock className="h-3.5 w-3.5" />
                <span>{verifiedClinicians.length} verified on roster</span>
              </span>
            </div>

            {verifiedClinicians.length === 0 ? (
              <div className="rounded-xl border border-amber-200/80 dark:border-slate-800 bg-amber-50/50 dark:bg-slate-950/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    On-Duty Attending Room Open 24/7
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                    Verified Doctors, Dentists, and Surgeons appear here as soon as the hospital Super Admin approves their accounts. You can still start a Direct On-Duty Call or speak with any of the 5 specialist desks immediately.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCallDoctor({
                      displayName: 'On-Duty Attending Physician',
                      role: 'Doctor',
                      specialty: 'General Medicine',
                    })
                  }
                  className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Video className="h-4 w-4" />
                  <span>Open Direct Call Room</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {verifiedClinicians.map((doc) => (
                  <div
                    key={doc.clinicianUid}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FCFBF8] dark:bg-slate-950/60 p-4 flex flex-col justify-between gap-3.5 hover:border-teal-400 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                        {doc.displayName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {doc.displayName}
                        </div>
                        <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                          Verified {doc.role}
                          {doc.specialty ? ` · ${doc.specialty}` : ''}
                        </div>
                        {(doc.facilityName || doc.city || doc.country) && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mt-1">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {[doc.facilityName, doc.city, doc.country].filter(Boolean).join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCallDoctor(doc)}
                      className="w-full h-9 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Video className="h-3.5 w-3.5" />
                      <span>Start Direct Video Call</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mode 2: 5 Specialized Health Assistants (Concise Clinical Desk) */}
      {mode === 'assistants' && <GeminiChatbot initialSpecialty={selectedSpecialty} />}

      {/* Mode 3: Active Redesigned Voice Consult Studio */}
      {mode === 'voice' && <LiveVoiceConversation />}

      {/* Mode 4: Worldwide Hospital Finder */}
      {mode === 'map' && <EpidemiologyDashboard />}
    </div>
  );
};
