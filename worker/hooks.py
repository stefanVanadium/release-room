#!/usr/bin/env python3
"""Suggest audio windows using energy and onset strength."""

import argparse
import json
from pathlib import Path
import sys


WINDOW_SECONDS = 15.0


def rank_windows(duration, candidates, release_id):
    """Rank (start, end, energy, onset) candidates without overlapping windows."""
    ranked = sorted(candidates, key=lambda item: (-(item[2] + item[3]), item[0]))
    selected = []
    for start, end, energy, onset in ranked:
        if any(start < hook['endSec'] and end > hook['startSec'] for hook in selected):
            continue
        score = round((energy + onset) * 50, 2)
        selected.append({
            'id': f'{release_id}-hook-{round(start * 1000)}',
            'releaseId': release_id,
            'startSec': start,
            'endSec': min(end, duration),
            # The contract requires a label; this is a placeholder, not a classifier.
            'label': 'verse',
            'score': score,
            'scores': {'hook': score, 'energy': round(energy * 100, 2), 'lyric': 0, 'trend': 0},
            'lyricLine': '',
            'chosen': False,
        })
        if len(selected) == 4:
            break
    return selected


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
        return rank_windows(duration, [(s, e, r / max_energy, o / max_onset) for s, e, r, o in raw], release_id)
    except Exception as exc:
        raise RuntimeError(f'Could not decode or analyze {path}: {exc}') from exc


def main():
    parser = argparse.ArgumentParser(description='Suggest up to four audio hooks. The verse label is a placeholder; lyrics and trends are not detected.')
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
