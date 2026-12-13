#!/usr/bin/env python3
"""Suggest audio windows using energy and onset strength."""

import argparse
import json
from pathlib import Path
import sys


WINDOW_SECONDS = 15.0
VALID_LABELS = frozenset({'drop', 'chorus', 'pre-chorus', 'verse'})


def classify_section(start, duration, energy, onset, repetition=0.0):
    """Deterministically classify a candidate window into a valid HookLabel."""
    pos = (start / duration) if duration > 0 else 0.0
    impact = (energy + onset) / 2.0

    # Early section (first ~15%) -> verse
    if pos < 0.15:
        return 'verse'
    # High-impact peak that is not primarily a repeated chorus -> drop
    if (impact >= 0.95 and repetition < 0.75) or (energy >= 0.90 and onset >= 0.90 and repetition < 0.65):
        return 'drop'
    # Repeated high-energy section -> chorus
    if repetition >= 0.60 and energy >= 0.75:
        return 'chorus'
    # Repeated lower-energy section -> verse
    if repetition >= 0.60:
        return 'verse'
    # Transition / build-up / remaining -> pre-chorus
    return 'pre-chorus'


def rank_windows(duration, candidates, release_id):
    """Rank (start, end, energy, onset[, repetition]) candidates without overlapping windows."""
    ranked = sorted(candidates, key=lambda item: (-(item[2] + item[3]), item[0]))
    selected = []
    for item in ranked:
        start, end, energy, onset = item[0], item[1], item[2], item[3]
        repetition = item[4] if len(item) > 4 else 0.0
        if any(start < hook['endSec'] and end > hook['startSec'] for hook in selected):
            continue
        score = round((energy + onset) * 50, 2)
        label = classify_section(start, duration, energy, onset, repetition)
        selected.append({
            'id': f'{release_id}-hook-{round(start * 1000)}',
            'releaseId': release_id,
            'startSec': start,
            'endSec': min(end, duration),
            'label': label,
            'score': score,
            'scores': {'hook': score, 'energy': round(energy * 100, 2), 'lyric': 0, 'trend': 0},
            'lyricLine': '',
            'chosen': False,
        })
        if len(selected) == 4:
            break
    return selected


def _compute_repetition_scores(audio, sr, starts, ends, librosa, np):
    """Compute per-window repetition scores in [0, 1] via chroma_cqt and recurrence_matrix."""
    n_windows = len(starts)
    if n_windows < 2:
        return [0.0] * n_windows

    # Downsample to ~11 kHz for chroma_cqt to keep total runtime fast (<2x baseline).
    stride = max(1, int(sr // 11025))
    chroma_audio = audio[::stride]
    chroma_sr = sr / stride
    chroma_hop = 1024
    chroma = librosa.feature.chroma_cqt(y=chroma_audio, sr=chroma_sr, hop_length=chroma_hop)
    chroma_times = librosa.frames_to_time(np.arange(chroma.shape[1]), sr=chroma_sr, hop_length=chroma_hop)

    window_chroma = np.zeros((chroma.shape[0], n_windows), dtype=np.float32)
    for idx, (start, end) in enumerate(zip(starts, ends)):
        mask = (chroma_times >= start) & (chroma_times < end)
        if np.any(mask):
            window_chroma[:, idx] = np.mean(chroma[:, mask], axis=1)

    rec = librosa.segment.recurrence_matrix(
        window_chroma,
        mode='affinity',
        sym=True,
        k=min(n_windows - 1, max(1, n_windows // 2)),
        width=1,
    )
    rec = np.asarray(rec, dtype=np.float32)

    starts_arr = np.asarray(starts, dtype=np.float32)
    non_overlap = np.abs(starts_arr[:, None] - starts_arr[None, :]) >= WINDOW_SECONDS

    raw_rep = np.zeros(n_windows, dtype=np.float32)
    for idx in range(n_windows):
        others = rec[idx, non_overlap[idx]]
        if len(others) == 0:
            continue
        top_k = min(3, len(others))
        raw_rep[idx] = float(np.mean(np.sort(others)[-top_k:]))

    min_rep = float(np.min(raw_rep))
    max_rep = float(np.max(raw_rep))
    span = max_rep - min_rep
    if span <= 1e-6:
        return [0.0] * n_windows
    return [float((val - min_rep) / span) for val in raw_rep]


def analyze(path, release_id):
    try:
        import librosa
        import numpy as np
    except ImportError as exc:
        raise RuntimeError(f'Audio dependencies missing. Install with: python3 -m pip install -r {Path(__file__).resolve().parent / "requirements.txt"}') from exc

    try:
        audio, sr = librosa.load(str(path), sr=None, mono=True)
        if len(audio) == 0 or not np.isfinite(audio).all():
            raise ValueError('audio is empty or contains invalid samples')
        duration = len(audio) / sr
        hop = 512
        rms = librosa.feature.rms(y=audio, hop_length=hop)[0]
        onset = librosa.onset.onset_strength(y=audio, sr=sr, hop_length=hop)
        times = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=hop)
        onset_times = librosa.frames_to_time(np.arange(len(onset)), sr=sr, hop_length=hop)
        last_start = max(0.0, duration - WINDOW_SECONDS)
        starts = [float(second) for second in range(int(last_start) + 1)]
        if starts[-1] < last_start:
            starts.append(last_start)
        raw = []
        for start in starts:
            end = min(start + WINDOW_SECONDS, duration)
            energy_values = rms[(times >= start) & (times < end)]
            onset_values = onset[(onset_times >= start) & (onset_times < end)]
            raw.append((start, end, float(np.mean(energy_values)) if len(energy_values) else 0,
                        float(np.mean(onset_values)) if len(onset_values) else 0))
        max_energy = max(item[2] for item in raw) or 1
        max_onset = max(item[3] for item in raw) or 1
        ends = [item[1] for item in raw]
        repetitions = _compute_repetition_scores(audio, sr, starts, ends, librosa, np)
        candidates = [
            (s, e, r / max_energy, o / max_onset, rep)
            for (s, e, r, o), rep in zip(raw, repetitions)
        ]
        return rank_windows(duration, candidates, release_id)
    except Exception as exc:
        raise RuntimeError(f'Could not decode or analyze {path}: {exc}') from exc


def main():
    parser = argparse.ArgumentParser(description='Suggest up to four audio hooks with section labels; lyrics and trends are not detected.')
    parser.add_argument('audio', type=Path, help='audio file path')
    parser.add_argument('--release-id', help='release ID (default: audio filename stem)')
    args = parser.parse_args()
    if not args.audio.is_file():
        parser.error(f'audio file not found: {args.audio}')
    release_id = args.release_id if args.release_id is not None else args.audio.stem
    if not release_id.strip():
        parser.error('release ID must not be empty')
    try:
        print(json.dumps(analyze(args.audio, release_id), allow_nan=False))
    except (RuntimeError, ValueError) as exc:
        print(f'error: {exc}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
