import { Check, ChevronDown, Disc3, Plus } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useReleases } from '../../api';
import { useT } from '../../lib/i18n';
import { selectTrack, useActiveTrackId } from '../../lib/tracks';
import { UploadTrackModal } from './UploadTrackModal';

interface ListboxRelease {
  id: string;
  title: string;
  artist: { name: string };
}

function TrackListbox({
  label,
  releases,
  value,
  disabled,
  placeholder,
  onChange,
}: {
  label: string;
  releases: ListboxRelease[];
  value: string;
  disabled: boolean;
  placeholder: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const selectedIndex = Math.max(0, releases.findIndex((r) => r.id === value));
  const selected = releases.find((r) => r.id === value);

  const openList = () => {
    setCursor(selectedIndex);
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const choose = (index: number) => {
    const release = releases[index];
    if (release) onChange(release.id);
    close(true);
  };

  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.children[cursor]?.scrollIntoView({ block: 'nearest' });
  }, [open, cursor]);

  const onButtonKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      openList();
    }
  };

  const onListKey = (e: KeyboardEvent) => {
    const last = releases.length - 1;
    if (e.key === 'ArrowDown') setCursor((c) => Math.min(c + 1, last));
    else if (e.key === 'ArrowUp') setCursor((c) => Math.max(c - 1, 0));
    else if (e.key === 'Home') setCursor(0);
    else if (e.key === 'End') setCursor(last);
    else if (e.key === 'Enter' || e.key === ' ') choose(cursor);
    else if (e.key === 'Escape') close(true);
    else if (e.key === 'Tab') close(false);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={rootRef} className="relative z-20">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={onButtonKey}
        className="flex w-full items-center gap-2 rounded-lg border border-[var(--line-glass)] bg-[var(--glass)] py-1.5 pl-2.5 pr-2 text-left text-xs font-medium text-[var(--fg)] transition-colors hover:border-[var(--acc)] focus-visible:border-[var(--acc)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="min-w-0 flex-1 truncate">
          {selected ? (
            <>
              {selected.title} <span className="font-normal text-[var(--fg-2)]">· {selected.artist.name}</span>
            </>
          ) : (
            placeholder
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--fg-2)] transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          tabIndex={-1}
          aria-activedescendant={`${listId}-${cursor}`}
          onKeyDown={onListKey}
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-lg border border-[var(--line-glass)] p-1 shadow-xl outline-none backdrop-blur-xl"
          style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 92%, var(--fg) 8%)' }}
        >
          {releases.map((release, i) => (
            <li
              key={release.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={release.id === value}
              onMouseEnter={() => setCursor(i)}
              onClick={() => choose(i)}
              className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors ${
                i === cursor ? 'bg-[var(--acc)]/15 text-[var(--fg)]' : 'text-[var(--fg-2)]'
              }`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-[var(--fg)]">{release.title}</span>
                <span className="block truncate text-[11px] text-[var(--fg-2)]">{release.artist.name}</span>
              </span>
              {release.id === value && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--acc)]" aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TrackSelector() {
  const t = useT();
  const releasesQuery = useReleases();
  const activeId = useActiveTrackId();
  const [modalOpen, setModalOpen] = useState(false);

  const releases = releasesQuery.data ?? [];
  const activeRelease = releases.find((r) => r.id === activeId) ?? releases[0];

  const countLabel =
    releases.length === 1
      ? t('tracks.countOne', { count: 1 })
      : t('tracks.countMany', { count: releases.length });

  return (
    <>
      <div className="flex flex-col gap-2 rounded-xl border border-[var(--line-glass)] bg-[var(--glass-2)] p-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--acc)]/15 text-[var(--acc)]">
            <Disc3 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-[var(--fg)]">
              {activeRelease
                ? activeRelease.title
                : releasesQuery.isLoading
                  ? '…'
                  : t('tracks.emptyTitle')}
            </div>
            <div className="truncate text-[11px] text-[var(--fg-2)]">
              {releasesQuery.isError
                ? t('tracks.loadError')
                : activeRelease
                  ? `${activeRelease.artist.name} · ${activeRelease.releaseDate}`
                  : releasesQuery.isLoading
                    ? t('tracks.analyzing')
                    : countLabel}
            </div>
          </div>
        </div>

        <TrackListbox
          label={t('tracks.selectActive')}
          releases={releases}
          value={activeRelease?.id ?? ''}
          disabled={releasesQuery.isLoading || releases.length === 0}
          placeholder={releasesQuery.isError ? t('tracks.loadError') : t('tracks.emptyTitle')}
          onChange={selectTrack}
        />

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--line-glass)] bg-transparent px-2.5 py-1.5 text-xs font-medium text-[var(--fg-2)] transition-colors hover:border-[var(--acc)] hover:bg-[var(--glass)] hover:text-[var(--fg)]"
        >
          <Plus className="h-3.5 w-3.5 text-[var(--acc)]" aria-hidden="true" />
          <span>{t('tracks.upload')}</span>
        </button>
      </div>

      <UploadTrackModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
