import { Pause, Play, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AudioSample } from '../types';

interface AudioPlayerRowProps {
  sample: AudioSample;
  index: number;
  onDelete: (id: string) => void;
}

export function AudioPlayerRow({ sample, index, onDelete }: AudioPlayerRowProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const audio = new Audio(sample.audioDataUrl);
    audioRef.current = audio;

    const handleEnded = () => setIsPlaying(false);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.pause();
      audio.removeEventListener('ended', handleEnded);
      audioRef.current = null;
    };
  }, [sample.audioDataUrl]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      audio.currentTime = 0;
      setIsPlaying(false);
    } else {
      void audio.play();
      setIsPlaying(true);
    }
  };

  const durationSec = (sample.durationMs / 1000).toFixed(1);
  const timeLabel = new Date(sample.createdAt).toLocaleTimeString('mk-MK', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition-transform active:scale-95"
          style={{ backgroundColor: 'var(--brand-red)' }}
          aria-label={isPlaying ? `Стопирај примерок ${index + 1}` : `Слушни примерок ${index + 1}`}
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
        </button>

        <div className="min-w-0">
          <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            Примерок #{index + 1}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Траење: {durationSec} сек · Снимено во {timeLabel}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onDelete(sample.id)}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors hover:bg-red-50"
        style={{
          borderColor: 'var(--border-subtle)',
          color: 'var(--brand-red)',
        }}
        aria-label={`Избриши примерок ${index + 1}`}
        title="Избриши снимка"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
