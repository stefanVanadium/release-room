import type { ReleaseResponse } from '@rr/shared/types';
import { AlertCircle, FileAudio, Loader2, Upload, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useUploadRelease } from '../../api';
import { useT } from '../../lib/i18n';
import { validateAudioFileCode, type AudioFileErrorKey } from '../../lib/tracks';
import { Button } from '../Button';
import { ErrorState } from '../ErrorState';
import { cx } from '../cx';

type Props = {
  open: boolean;
  onClose: () => void;
  onUploaded?: (track: ReleaseResponse) => void;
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
  const uploadMutation = useUploadRelease();
  const resetMutation = uploadMutation.reset;
  const isSubmitting = uploadMutation.isPending;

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
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, isSubmitting]);

  useEffect(() => {
    if (open) {
      resetMutation();
      setFile(null);
      setFileErrorKey(null);
      setSubmitError(null);
      setDragging(false);
      setTitle('');
      setArtist('Mara Vane');
      setReleaseDate(todayIso());
      dropzoneRef.current?.focus();
    }
  }, [open, resetMutation]);

  if (!open) return null;

  function applySelectedFile(candidate: File | undefined) {
    if (!candidate || isSubmitting) return;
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
    if (!isSubmitting) setDragging(true);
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

  async function submitTrack() {
    if (!file || !title.trim() || !releaseDate.trim() || isSubmitting) return;
    setSubmitError(null);
    try {
      const created = await uploadMutation.mutateAsync({
        title: title.trim(),
        artist: artist.trim() || 'Mara Vane',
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
    void submitTrack();
  }

  const canSubmit =
    Boolean(file) && !fileErrorKey && title.trim().length > 0 && releaseDate.trim().length > 0 && !isSubmitting;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={isSubmitting}
        className="glass relative w-full max-w-md overflow-hidden rounded-[18px] bg-[var(--bg)]/85 p-5 shadow-2xl"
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
            disabled={isSubmitting}
            aria-label={t('tracks.closeModal')}
            className="rounded-lg p-1 text-[var(--fg-2)] transition-colors hover:bg-[var(--glass-2)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-50"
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
              disabled={isSubmitting}
              className="sr-only"
              aria-label={t('tracks.audioFile')}
            />
            <div
              ref={dropzoneRef}
              role="button"
              tabIndex={isSubmitting ? -1 : 0}
              aria-disabled={isSubmitting}
              onClick={() => {
                if (!isSubmitting) fileInputRef.current?.click();
              }}
              onKeyDown={(event) => {
                if (!isSubmitting && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={cx(
                'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors',
                isSubmitting ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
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
              disabled={isSubmitting}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('tracks.titlePlaceholder')}
              className="h-control rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-[13px] text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:border-[var(--acc)] disabled:opacity-60"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--fg-2)]">{t('tracks.fieldArtist')}</span>
              <input
                type="text"
                required
                disabled={isSubmitting}
                value={artist}
                onChange={(event) => setArtist(event.target.value)}
                placeholder="Mara Vane"
                className="h-control rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-[13px] text-[var(--fg)] placeholder:text-[var(--fg-3)] focus:border-[var(--acc)] disabled:opacity-60"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[var(--fg-2)]">{t('tracks.fieldReleaseDate')}</span>
              <input
                type="date"
                required
                disabled={isSubmitting}
                value={releaseDate}
                onChange={(event) => setReleaseDate(event.target.value)}
                className="h-control rounded-lg border border-[var(--line-glass)] bg-[var(--glass-2)] px-3 text-[13px] text-[var(--fg)] focus:border-[var(--acc)] disabled:opacity-60"
              />
            </label>
          </div>

          {submitError && <ErrorState message={submitError} onRetry={() => void submitTrack()} />}

          <div className="flex items-center justify-end gap-2 border-t border-[var(--line-glass)] pt-3">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
              {t('tracks.cancel')}
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>{t('tracks.analyzing')}</span>
                </>
              ) : (
                <span>{t('tracks.uploadAndAnalyze')}</span>
              )}
            </Button>
          </div>
        </form>

        {isSubmitting && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-[18px] bg-[var(--bg)]/80 px-6 text-center backdrop-blur-sm"
          >
            <Loader2 className="h-7 w-7 animate-spin text-[var(--acc)]" aria-hidden="true" />
            <p className="text-sm font-medium text-[var(--fg)]">{t('tracks.analyzingOverlay')}</p>
          </div>
        )}
      </div>
    </div>
  , document.body);
}
