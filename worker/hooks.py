"""Rank audio windows by energy and rhythmic activity."""

import argparse
import json
from hashlib import sha256
from pathlib import Path


def detect_hooks(path, release_id):
    import librosa

    audio, sample_rate = librosa.load(path, mono=True)
    duration = len(audio) / sample_rate
    if not duration:
        return []

    hop_length = 512
    rms = librosa.feature.rms(y=audio, hop_length=hop_length)[0]
    onsets = librosa.onset.onset_strength(
        y=audio, sr=sample_rate, hop_length=hop_length
    )
    peak_rms = float(rms.max())
    peak_onset = float(onsets.max())
    if not peak_rms:
        return []
    energy_by_frame = 100 * rms / peak_rms
    rhythm_by_frame = 100 * onsets / peak_onset if peak_onset else onsets
    window = min(15, duration)
    last_start = duration - window
    starts = list(range(0, int(last_start) + 1, 3))
    if starts[-1] < last_start:
        starts.append(last_start)

    candidates = []
    for start in starts:
        end = start + window
        first_frame = int(start * sample_rate / hop_length)
        last_frame = max(first_frame + 1, int(end * sample_rate / hop_length))
        energy = round(float(energy_by_frame[first_frame:last_frame].mean()))
        rhythm = round(float(rhythm_by_frame[first_frame:last_frame].mean()))
        score = round(0.7 * energy + 0.3 * rhythm)
        candidates.append((score, energy, start, end))

    track_id = sha256(path.read_bytes()).hexdigest()[:16]
    hooks = []
    for score, energy, start, end in sorted(candidates, key=lambda item: -item[0]):
        if any(
            min(end, hook["endSec"]) - max(start, hook["startSec"]) > window / 2
            for hook in hooks
        ):
            continue
        hooks.append({
            "id": f"audio-{release_id}-{track_id}-{round(start * 1000)}",
            "releaseId": release_id,
            "startSec": start,
            "endSec": end,
            "label": "drop" if energy >= 70 else "verse",
            "score": score,
            "scores": {"hook": score, "energy": energy, "lyric": 0, "trend": 0},
            "lyricLine": "",
            "chosen": False,
        })
        if len(hooks) == 5:
            break
    return hooks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mp3", type=Path)
    parser.add_argument("--release-id", default="release-1", help="defaults to the demo release")
    args = parser.parse_args()
    if not args.mp3.is_file():
        parser.error(f"audio file not found: {args.mp3}")
    try:
        hooks = detect_hooks(args.mp3, args.release_id)
    except ImportError as error:
        parser.exit(1, f"{error}. Install worker dependencies: python3 -m pip install -r worker/requirements.txt\n")
    except (OSError, ValueError) as error:
        parser.exit(1, f"Could not analyze {args.mp3}: {error}\n")
    print(json.dumps(hooks, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
