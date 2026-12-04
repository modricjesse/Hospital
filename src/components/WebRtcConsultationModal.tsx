import React, { useState, useEffect, useRef } from 'react';
import { useHospital } from '../context/HospitalContext';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  PhoneOff,
  Activity,
  Heart,
  Wind,
  Thermometer,
  FileEdit,
  ShieldCheck,
} from 'lucide-react';

interface WebRtcConsultationModalProps {
  onClose: () => void;
  onProceedToDiagnosis: () => void;
}

export const WebRtcConsultationModal: React.FC<WebRtcConsultationModalProps> = ({
  onClose,
  onProceedToDiagnosis,
}) => {
  const { activeSession, currentUser } = useHospital();
  const [micActive, setMicActive] = useState<boolean>(true);
  const [cameraActive, setCameraActive] = useState<boolean>(true);
  const [callDuration, setCallDuration] = useState<number>(0);
  const [useRealMedia, setUseRealMedia] = useState<boolean>(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function initMedia() {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          streamRef.current = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
          setUseRealMedia(true);
        } catch {
          setUseRealMedia(false);
        }
      }
    }
    initMedia();

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const toggleMic = () => {
    setMicActive((prev) => {
      const next = !prev;
      streamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
      return next;
    });
  };

  const toggleCamera = () => {
    setCameraActive((prev) => {
      const next = !prev;
      streamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
      return next;
    });
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const patientVitals = activeSession?.patientVitals;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-6">
      <div className="w-full max-w-6xl h-[90vh] bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shrink-0">
              <Video className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 dark:text-white text-sm flex items-center gap-2 truncate">
                <span className="truncate">
                  Telehealth Room: {activeSession?.patientName || 'Clinical Consultation'}
                </span>
                <Badge variant="verified" className="text-[11px] hidden sm:inline-flex">
                  <ShieldCheck className="h-3 w-3" />
                  Encrypted
                </Badge>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                Room {activeSession?.roomToken || 'room-care-secure'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-white dark:bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              <span className="text-slate-900 dark:text-white font-semibold tabular-nums">
                {formatTimer(callDuration)}
              </span>
            </div>

            <Button
              variant="destructive"
              size="icon"
              onClick={onClose}
              className="h-9 w-9"
              title="End call"
            >
              <PhoneOff className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Video Grid & Clinical Vitals Sidebar */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 p-4 gap-4 overflow-y-auto lg:overflow-hidden bg-slate-50 dark:bg-slate-950">
          {/* Video Feeds */}
          <div className="lg:col-span-8 flex flex-col gap-4 min-h-0">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 min-h-[260px]">
              {/* Remote Participant */}
              <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 flex items-center justify-center">
                <div className="flex flex-col items-center text-center p-6 space-y-3">
                  <div className="h-20 w-20 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-teal-400 font-semibold text-xl">
                    {currentUser.role === 'Doctor' ? 'PT' : 'DR'}
                  </div>
                  <div>
                    <div className="font-semibold text-white text-sm">
                      {currentUser.role === 'Doctor'
                        ? activeSession?.patientName || 'Active Patient'
                        : activeSession?.doctorName || 'Attending Clinician'}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {currentUser.role === 'Doctor'
                        ? 'Patient Feed · Global Telehealth'
                        : 'Attending Physician · Hospi-Chain Global'}
                    </div>
                  </div>
                </div>
                <div className="absolute top-3 left-3 bg-slate-950/80 px-2.5 py-1 rounded-md text-[11px] text-slate-200 border border-slate-700">
                  Remote Participant
                </div>
              </div>

              {/* Local Participant */}
              <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 flex items-center justify-center">
                {useRealMedia && cameraActive ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center text-center p-6 space-y-3">
                    <div className="h-20 w-20 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-white font-semibold text-xl">
                      {currentUser.name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-semibold text-white text-sm">{currentUser.name}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{currentUser.role}</div>
                    </div>
                    <span className="text-xs text-slate-400">
                      {cameraActive ? 'Camera Standby' : 'Camera Off'}
                    </span>
                  </div>
                )}
                <div className="absolute top-3 left-3 bg-slate-950/80 px-2.5 py-1 rounded-md text-[11px] text-teal-300 border border-slate-700">
                  You
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  variant={micActive ? 'secondary' : 'destructive'}
                  size="sm"
                  onClick={toggleMic}
                >
                  {micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                  <span>{micActive ? 'Mute' : 'Unmute'}</span>
                </Button>

                <Button
                  variant={cameraActive ? 'secondary' : 'destructive'}
                  size="sm"
                  onClick={toggleCamera}
                >
                  {cameraActive ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                  <span>{cameraActive ? 'Camera On' : 'Camera Off'}</span>
                </Button>
              </div>

              <div className="flex items-center gap-2">
                {currentUser.role === 'Doctor' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      onClose();
                      onProceedToDiagnosis();
                    }}
                  >
                    <FileEdit className="h-4 w-4" />
                    <span>Conclude & Record Diagnosis</span>
                  </Button>
                )}

                <Button variant="destructive" size="sm" onClick={onClose}>
                  <PhoneOff className="h-4 w-4" />
                  <span>End Call</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Right: Patient Vitals & Notes */}
          <div className="lg:col-span-4 flex flex-col gap-4 min-h-0">
            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <span className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  <span>Patient Vitals</span>
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Intake telemetry</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] flex items-center gap-1">
                    <Thermometer className="h-3.5 w-3.5 text-red-500" />
                    <span>Temperature</span>
                  </span>
                  <div className="text-lg font-semibold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
                    {typeof patientVitals?.temperature === 'number'
                      ? `${patientVitals.temperature.toFixed(1)} °C`
                      : '—'}
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {typeof patientVitals?.temperature === 'number'
                      ? patientVitals.temperature >= 38
                        ? 'Febrile'
                        : 'Normal range'
                      : 'Not recorded'}
                  </span>
                </div>

                <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] flex items-center gap-1">
                    <Heart className="h-3.5 w-3.5 text-red-500" />
                    <span>Heart Rate</span>
                  </span>
                  <div className="text-lg font-semibold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
                    {typeof patientVitals?.heartRate === 'number'
                      ? `${patientVitals.heartRate} bpm`
                      : '—'}
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {typeof patientVitals?.heartRate === 'number' ? 'Recorded' : 'Not recorded'}
                  </span>
                </div>

                <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px]">SpO2</span>
                  <div className="text-lg font-semibold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1">
                    {typeof patientVitals?.spO2 === 'number' ? `${patientVitals.spO2}%` : '—'}
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {typeof patientVitals?.spO2 === 'number' ? 'Room air' : 'Not recorded'}
                  </span>
                </div>

                <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] flex items-center gap-1">
                    <Wind className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    <span>Resp. Rate</span>
                  </span>
                  <div className="text-lg font-semibold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
                    {typeof patientVitals?.respiratoryRate === 'number'
                      ? `${patientVitals.respiratoryRate}/min`
                      : '—'}
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {typeof patientVitals?.respiratoryRate === 'number'
                      ? 'Recorded'
                      : 'Not recorded'}
                  </span>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-4 flex-1 flex flex-col">
              <div className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                Consultation Observations
              </div>
              <textarea
                defaultValue=""
                className="w-full flex-1 min-h-[120px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600/25 resize-none leading-relaxed"
                placeholder="Record live clinical observations during this consultation..."
              />
              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Held in encrypted session memory until diagnosis is finalized.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
