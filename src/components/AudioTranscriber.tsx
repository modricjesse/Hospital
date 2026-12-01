import React, { useState, useRef } from 'react';
import { Mic, Square, Loader2, AlertCircle } from 'lucide-react';
import { safeParseJson } from '../lib/http';

interface AudioTranscriberProps {
  onTranscriptionComplete: (text: string) => void;
  buttonLabel?: string;
}

export const AudioTranscriber: React.FC<AudioTranscriberProps> = ({
  onTranscriptionComplete,
  buttonLabel = 'Dictate Notes',
}) => {
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        stream.getTracks().forEach((track) => track.stop());

        setIsProcessing(true);
        try {
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = async () => {
            try {
              const resultStr = String(reader.result || '');
              const base64Data = resultStr.split(',')[1];
              const response = await fetch('/api/clinical/transcribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  audioBase64: base64Data,
                  mimeType,
                }),
              });

              const parsed = await safeParseJson<{ transcription?: string; error?: string }>(
                response,
                'Unable to transcribe clinical dictation.'
              );
              if (!parsed.ok || parsed.error) {
                throw new Error(parsed.error || 'Unable to transcribe clinical dictation.');
              }

              if (parsed.data?.transcription) {
                onTranscriptionComplete(parsed.data.transcription);
              }
            } catch (innerErr: any) {
              setError(innerErr?.message || 'Unable to transcribe audio');
            } finally {
              setIsProcessing(false);
            }
          };
        } catch (err: any) {
          setError(err?.message || 'Unable to process audio');
          setIsProcessing(false);
        }
      };

      mediaRecorder.start(250);
      setIsRecording(true);
    } catch {
      setError('Microphone permission is required for clinical dictation.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      {!isRecording ? (
        <button
          type="button"
          onClick={startRecording}
          disabled={isProcessing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
          title="Dictate clinical notes using your microphone"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600 dark:text-teal-400" />
              <span>Transcribing audio…</span>
            </>
          ) : (
            <>
              <Mic className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              <span>{buttonLabel}</span>
            </>
          )}
        </button>
      ) : (
        <button
          type="button"
          onClick={stopRecording}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 text-xs font-medium transition-colors cursor-pointer"
        >
          <Square className="h-3 w-3 fill-current" />
          <span>Stop Dictation</span>
        </button>
      )}

      {error && (
        <span className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </span>
      )}
    </div>
  );
};
