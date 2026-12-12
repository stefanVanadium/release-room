import { AlertCircle, FileAudio, Upload, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { useT } from '../../lib/i18n';
import { uploadMockTrack, validateAudioFileCode, type AudioFileErrorKey, type TrackRelease } from '../../lib/tracks';
import { Button } from '../Button';
import { ErrorState } from '../ErrorState';
import { cx } from '../cx';

type Props = {
  open: boolean;
  onClose: () => void;
  onUploaded?: (track: TrackRelease) => void;
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function formatMb(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripExtension(name: string) {
  return name.replace(/\.(mp3|wav)$/i, '').trim();
}

export function UploadTrackModal({ open, onClose, onUploaded }: Props) {
  const t = useT();
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropzoneRef = useRef<HTMLDivElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [fileErrorKey, setFileErrorKey] = useState<AudioFileErrorKey | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('Mara Vane');
  const [releaseDate, setReleaseDate] = useState(todayIso);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      setFile(null);
      setFileErrorKey(null);
      setSubmitError(null);
      setDragging(false);
      setTitle('');
      setArtist('Mara Vane');
      setReleaseDate(todayIso());
      dropzoneRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  function applySelectedFile(candidate: File | undefined) {
    if (!candidate) return;
    const errorKey = validateAudioFileCode(candidate);
    if (errorKey) {
      setFile(null);
      setFileErrorKey(errorKey);
      setSubmitError(null);
      return;
    }
    setFile(candidate);
    setFileErrorKey(null);
    setSubmitError(null);
    setTitle((prev) => (prev.trim() ? prev : stripExtension(candidate.name)));
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    applySelectedFile(event.target.files?.[0]);
    event.target.value = '';
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    applySelectedFile(event.dataTransfer.files?.[0]);
  }

  function submitTrack() {
    if (!file || !title.trim()) return;
    setSubmitError(null);
    try {
      const created = uploadMockTrack({
        title,
        artist,
        releaseDate,
        file,
      });
      onUploaded?.(created);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t('tracks.uploadError'));
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    submitTrack();
  }

  const canSubmit = Boolean(file) && !fileErrorKey && title.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="glass w-full max-w-md rounded-[18px] bg-[var(--bg)]/85 p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line-glass)] pb-3">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-[var(--acc)]" aria-hidden="true" />
            <h2 id={titleId} className="text-sm font-semibold text-[var(--fg)]">
              {t('tracks.uploadTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('tracks.closeModal')}
            className="rounded-lg p-1 text-[var(--fg-2)] transition-colors hover:bg-[var(--glass-2)] hover:text-[var(--fg)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp3,.wav,audio/mpeg,audio/wav"
              onChange={handleFileChange}
              className="sr-only"
              aria-label={t('tracks.audioFile')}
            />
            <div
              ref={dropzoneRef}
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={cx(
                'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors',
                dragging
                  ? 'border-[var(--acc)] bg-[var(--glass-2)]'
                  : 'border-[var(--line-glass)] bg-[var(--glass-2)]/60 hover:border-[var(--acc)]',
              )}
            >
              {file ? (
                <>
                  <FileAudio className="h-6 w-6 text-[var(--acc)]" aria-hidden="true" />
                  <div className="max-w-full truncate text-[13px] font-medium text-[var(--fg)]">{file.name}</div>
                  <div className="text-xs text-[var(--fg-2)]">{t('tracks.fileSelected', { size: formatMb(file.size) })}</div>
                </>
              ) : (
                <>
                  <Upload className="h-6 w-6 text-[var(--fg-2)]" aria-hidden="true" />
                  <div className="text-[13px] font-medium text-[var(--fg)]">{t('tracks.dropzone')}</div>
                  <div className="text-xs text-[var(--fg-2)]">{t('tracks.maxSize')}</div>
                </>
              )}
            </div>

            {fileErrorKey && (
              <div
                role="alert"
                className="mt-2 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400 [[data-theme=light]_&]:text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t(fileErrorKey)}</span>
              </div>
            )}
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[var(--fg-2)]">{t('tracks.fieldTitle')}</span>
            <input
              type="text"
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('tracks.titlePlaceholder')}
              className="h-control rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-[13px] text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:border-[var(--acc)]"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--fg-2)]">{t('tracks.fieldArtist')}</span>
              <input
                type="text"
                value={artist}
                onChange={(event) => setArtist(event.target.value)}
                placeholder="Mara Vane"
                className="h-control rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-[13px] text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:border-[var(--acc)]"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--fg-2)]">{t('tracks.fieldReleaseDate')}</span>
              <input
                type="date"
                value={releaseDate}
                onChange={(event) => setReleaseDate(event.target.value)}
                className="h-control rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-[13px] text-[var(--fg)] focus:border-[var(--acc)]"
              />
            </label>
          </div>

          {submitError && <ErrorState message={submitError} onRetry={submitTrack} />}

          <div className="flex items-center justify-end gap-2 border-t border-[var(--line-glass)] pt-3">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('tracks.cancel')}
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {t('tracks.uploadAndAnalyze')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
