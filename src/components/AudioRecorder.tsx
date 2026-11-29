"use client";

import { useState, useRef, useCallback, useEffect } from 'react';
import { useLanguage } from '@/src/i18n/LanguageContext';
import { Button } from '@/src/components/ui/button';
import { Mic, Square, Trash2, Download } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { toast } from '@/src/components/ui/sonner';

interface AudioRecorderProps { onRecordingComplete?: (blob: Blob) => void; className?: string; }

export default function AudioRecorder({ onRecordingComplete, className }: AudioRecorderProps) {
  const { t } = useLanguage();
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [extension, setExtension] = useState('webm');
  const streamRef = useRef<MediaStream | null>(null);
  const urlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const startingRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  const startRecording = useCallback(async () => {
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) { toast.error(t.recorder.notSupported); return; }
    if (startingRef.current) return;
    startingRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // The permission prompt can be answered after the recorder was closed: release the microphone.
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];
      setDuration(0);
      mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mediaRecorder.onstop = () => {
        // Safari records MP4/AAC, Chrome and Firefox record WebM/Ogg. Label the blob with what was recorded.
        const type = mediaRecorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        setExtension(type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm');
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = URL.createObjectURL(blob);
        setAudioUrl(urlRef.current);
        onRecordingComplete?.(blob);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (timerRef.current) clearInterval(timerRef.current);
      };
      mediaRecorder.start();
      setRecording(true);
      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
    } catch { toast.error(t.recorder.micDenied); } finally { startingRef.current = false; }
  }, [onRecordingComplete, t]);

  const stopRecording = useCallback(() => { mediaRecorderRef.current?.stop(); setRecording(false); }, []);
  const deleteRecording = () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = null; setAudioUrl(null); setDuration(0); };
  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  return (
    <div className={cn('rounded-xl border border-border bg-card p-4 space-y-3', className)}>
      <div className="flex items-center gap-3">
        {!recording && !audioUrl && <Button onClick={startRecording} className="gap-2"><Mic className="h-4 w-4" /> {t.recorder.record}</Button>}
        {recording && (
          <>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-destructive animate-pulse" />
              <span className="text-sm font-medium text-destructive">{t.recorder.recording} {formatTime(duration)}</span>
            </div>
            <Button variant="destructive" size="sm" onClick={stopRecording}><Square className="mr-1 h-3.5 w-3.5" /> {t.recorder.stopRec}</Button>
          </>
        )}
        {audioUrl && (
          <div className="flex items-center gap-2 flex-1">
            <audio controls src={audioUrl} className="h-10 min-w-0 flex-1" />
            <Button asChild variant="ghost" size="icon" className="h-9 w-9" title={t.recorder.download}>
              <a href={audioUrl} download={`enregistrement.${extension}`} aria-label={t.recorder.download}><Download className="h-4 w-4" /></a>
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={deleteRecording} aria-label="Delete"><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>
        )}
      </div>
    </div>
  );
}
