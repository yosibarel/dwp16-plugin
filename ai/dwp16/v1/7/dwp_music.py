"""Reference discovery, transcription and DWP pattern planning. Run with --help."""
import argparse
from collections import defaultdict, deque
import html
import io
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from urllib import error, parse, request


# Begin generated MCP tool names
class _Tool:
    get_pattern = "get_pattern"
    get_sequencer_arrangement = "get_sequencer_arrangement"
    set_sequencer_arrangement = "set_sequencer_arrangement"
    write_pattern_lane = "write_pattern_lane"
# End generated MCP tool names


def api_json(url, headers, payload=None):
    body = None if payload is None else json.dumps(payload).encode()
    req = request.Request(url, data=body, headers={**headers, "Content-Type": "application/json"})
    try:
        with request.urlopen(req, timeout=120) as response:
            return json.load(response)
    except error.HTTPError as exc:
        raise ValueError(f"{parse.urlsplit(url).hostname} returned HTTP {exc.code}. Check the API key, quota, model and video availability.") from None


def env_key(name):
    value = os.getenv(name)
    if not value:
        raise ValueError(f"Set {name} in the external agent's environment.")
    return value


def video_url(value):
    if "://" not in value:
        return None
    parts = parse.urlsplit(value)
    path = parts.path.strip("/").split("/")
    if parts.hostname == "youtu.be" and len(path) == 1:
        video = path[0]
    elif parts.hostname in ("www.youtube.com", "youtube.com", "m.youtube.com", "music.youtube.com"):
        video = parse.parse_qs(parts.query).get("v", [""])[0] if path == ["watch"] else (
            path[1] if len(path) == 2 and path[0] in ("shorts", "embed", "live") else "")
    else:
        video = ""
    if parts.scheme not in ("https", "http") or not re.fullmatch(r"[A-Za-z0-9_-]{11}", video):
        raise ValueError("Expected a YouTube video URL or a song title.")
    return "https://www.youtube.com/watch?v=" + video


def search_reference(query):
    url = video_url(query)
    if url:
        return [{"url": url}]
    params = parse.urlencode(dict(part="snippet", type="video", maxResults=5, q=query))
    result = api_json("https://www.googleapis.com/youtube/v3/search?" + params,
                      {"X-Goog-Api-Key": env_key("YOUTUBE_API_KEY")})
    return [{"title": html.unescape(row["snippet"]["title"]), "channel": row["snippet"]["channelTitle"],
             "url": video_url("https://youtu.be/" + row["id"]["videoId"])} for row in result["items"]]


def checked_notes(rows):
    if not isinstance(rows, list):
        raise ValueError("Expected a list of note estimates.")
    for n in rows:
        if not (type(n["pitch"]) is int and 0 <= n["pitch"] <= 127 and
                type(n["velocity"]) is int and 1 <= n["velocity"] <= 127 and
                0 <= n["start"] < n["end"] and math.isfinite(n["end"])):
            raise ValueError("Invalid note pitch, time or velocity.")
    return sorted(rows, key=lambda n: (n["start"], -n["velocity"], n["pitch"]))


def analyze_reference(url, start, seconds, model):
    canonical = video_url(url)
    if not canonical or not math.isfinite(start) or start < 0 or not 0 < seconds <= 120:
        raise ValueError("Select a public video URL, a nonnegative start and a 1–120 second excerpt.")
    if not re.fullmatch(r"[A-Za-z0-9._-]+", model):
        raise ValueError("Invalid Gemini model ID.")
    prompt = Path(__file__).with_name("MusicAnalysis.md").read_text(encoding="utf-8").rstrip("\r\n")
    payload = {"contents": [{"parts": [{"fileData": {"fileUri": canonical, "mimeType": "video/mp4"},
              "videoMetadata": {"startOffset": f"{start:.3f}s", "endOffset": f"{start + seconds:.3f}s"}},
              {"text": prompt}]}], "generationConfig": {"responseMimeType": "application/json"}}
    data = api_json(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                    {"x-goog-api-key": env_key("GEMINI_API_KEY")}, payload)
    candidates = data.get("candidates") or []
    if not candidates or candidates[0].get("finishReason") != "STOP":
        raise ValueError("Gemini did not return a complete analysis for this video.")
    result = json.loads("".join(p.get("text", "") for p in candidates[0]["content"]["parts"] if not p.get("thought")))
    result["notes"] = checked_notes(result["notes"])
    if any(n["end"] > seconds + 0.01 for n in result["notes"]):
        raise ValueError("Provider returned note times outside the requested excerpt.")
    result.update(source=canonical, startSeconds=start, durationSeconds=seconds, method="model estimates")
    return result


def midi_notes(path, channel=None):
    import mido
    mid = mido.MidiFile(path)
    if mid.type == 2 or mid.ticks_per_beat <= 0:
        raise ValueError("Use a type 0/1 PPQ MIDI file.")
    held = defaultdict(deque)
    pedal = set()
    sustained = defaultdict(list)
    notes, tempos = [], []
    seconds = 0.0
    tempo = 500000
    for msg in mido.merge_tracks(mid.tracks):
        seconds += mido.tick2second(msg.time, mid.ticks_per_beat, tempo)
        if msg.type == "set_tempo":
            tempo = msg.tempo
            tempos.append({"time": seconds, "bpm": mido.tempo2bpm(tempo)})
        ch = getattr(msg, "channel", None)
        if ch is None or (channel is not None and ch + 1 != channel):
            continue
        if msg.type == "note_on" and msg.velocity:
            n = dict(start=seconds, pitch=msg.note, velocity=msg.velocity, midiChannel=ch+1)
            notes.append(n)
            held[ch, msg.note].append(n)
        elif msg.type in ("note_on", "note_off") and held[ch, msg.note]:
            n = held[ch, msg.note].popleft()
            if ch in pedal:
                sustained[ch].append(n)
            else:
                n["end"] = seconds
        elif msg.type == "control_change" and msg.control == 64:
            if msg.value >= 64:
                pedal.add(ch)
            else:
                pedal.discard(ch)
                for n in sustained.pop(ch, []):
                    n["end"] = seconds
    for n in notes:
        n.setdefault("end", seconds)
    return {"notes": checked_notes([n for n in notes if n["end"] > n["start"]]), "tempos": tempos,
            "durationSeconds": seconds, "channels": sorted({n["midiChannel"] for n in notes})}


def write_midi(path, rows, bpm):
    import mido
    if not 1 <= bpm <= 999:
        raise ValueError("BPM must be between 1 and 999.")
    mid = mido.MidiFile(ticks_per_beat=960)
    track = mid.add_track()
    tempo = mido.bpm2tempo(bpm)
    track.append(mido.MetaMessage("set_tempo", tempo=tempo))
    events = []
    for n in checked_notes(rows):
        first = round(mido.second2tick(n["start"], 960, tempo))
        last = max(first+1, round(mido.second2tick(n["end"], 960, tempo)))
        events.extend([(first, True, n["pitch"], n["velocity"]), (last, False, n["pitch"], 0)])
    prev = 0
    for tick, on, pitch, velocity in sorted(events):
        track.append(mido.Message("note_on" if on else "note_off", note=pitch, velocity=velocity, time=tick-prev))
        prev = tick
    buffer = io.BytesIO()
    mid.save(file=buffer)
    with path.open("xb") as out:
        out.write(buffer.getvalue())


def audio_midi(path, output, mode, bpm):
    if not path.is_file() or output.exists():
        raise ValueError("Provide an existing audio file and a new MIDI output path.")
    if mode == "poly":
        from basic_pitch.inference import predict
        _, midi, events = predict(str(path))
        if not events:
            raise ValueError("No pitched notes were detected.")
        buffer = io.BytesIO()
        midi.write(buffer)
        with output.open("xb") as dest:
            dest.write(buffer.getvalue())
        return len(events)
    import numpy as np
    from scipy.io import wavfile
    from scipy.signal import find_peaks, correlate
    rate, size, hop = 16000, 1024, 160
    with tempfile.TemporaryDirectory() as folder:
        wav = Path(folder) / "decoded.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(path.resolve()), "-vn", "-ac", "1",
                        "-ar", str(rate), "-c:a", "pcm_s16le", str(wav)], check=True)
        _, pcm = wavfile.read(wav)
    if not pcm.size:
        raise ValueError("Empty audio.")
    y = np.pad(pcm.astype(float) / 32768, (size//2, size//2))
    floor = max(0.0006, 0.012 * np.max(np.abs(y)))
    notes = []
    active = None
    for pos in range(0, len(pcm), hop):
        frame = y[pos:pos+size]
        frame = frame - frame.mean()
        rms = np.sqrt(np.mean(frame*frame))
        pitch = None
        if rms >= floor:
            ac = correlate(frame, frame, method="fft")[size-1:]
            energy = np.r_[0, np.cumsum(frame*frame)]
            lags = np.arange(12, 321)
            norm = np.sqrt(energy[size-lags] * (energy[size]-energy[lags]))
            similarity = ac[lags] / np.maximum(norm, 1e-12)
            peaks, _ = find_peaks(similarity, height=max(.80, .95*similarity.max()))
            if len(peaks):
                pitch = round(69 + 12*math.log2(rate / lags[peaks[0]] / 440))
        if active and active["pitch"] != pitch:
            active["end"] = pos/rate
            if active["end"] - active["start"] >= .04:
                notes.append(active)
            active = None
        if active is None and pitch is not None:
            active = dict(pitch=pitch, start=pos/rate, velocity=max(1,min(127,round(127*math.sqrt(rms)))))
    if active:
        active["end"] = len(pcm)/rate
        if active["end"] - active["start"] >= .04:
            notes.append(active)
    if not notes:
        raise ValueError("No stable monophonic notes detected. Try an isolated pitched stem.")
    write_midi(output, notes, bpm)
    return len(notes)



def _comparison_audio(path, start, seconds, rate):
    import numpy as np

    if not path.is_file():
        raise ValueError(f"Audio file not found: {path}")
    pcm = subprocess.run(
        ["ffmpeg", "-v", "error", "-nostdin", "-ss", str(start), "-i", str(path.resolve()),
         "-t", str(seconds), "-vn", "-ar", str(rate), "-ac", "2", "-f", "f32le", "pipe:1"],
        check=True, stdout=subprocess.PIPE).stdout
    audio = np.frombuffer(pcm, dtype="<f4").reshape(-1, 2)
    frames = round(seconds * rate)
    if len(audio) < frames - rate // 100:
        raise ValueError(f"Audio is shorter than the selected comparison window: {path}")
    if not np.isfinite(audio).all():
        raise ValueError(f"Audio contains non-finite samples: {path}")
    return audio[:frames]


def _aligned_notes(path, start, seconds, channel):
    return [dict(n, start=n["start"] - start, end=n["end"] - start)
            for n in midi_notes(path, channel)["notes"] if start <= n["start"] < start + seconds]


def _note_comparison(reference, take, tolerance, include_velocity):
    import numpy as np
    from scipy.optimize import linear_sum_assignment

    reference_pitches, take_pitches = defaultdict(list), defaultdict(list)
    for index, note in enumerate(reference):
        reference_pitches[note["pitch"]].append(index)
    for index, note in enumerate(take):
        take_pitches[note["pitch"]].append(index)
    pairs = {}
    for pitch, reference_indices in reference_pitches.items():
        take_indices = take_pitches[pitch]
        if not take_indices:
            continue
        reference_times = np.array([reference[i]["start"] for i in reference_indices])
        take_times = np.array([take[i]["start"] for i in take_indices])
        distances = np.abs(reference_times[:, None] - take_times)
        # Prefer the largest set of legal matches, then the smallest total onset error.
        forbidden = (min(distances.shape) + 1) * tolerance
        rows, columns = linear_sum_assignment(np.where(distances <= tolerance, distances, forbidden))
        for row, column in zip(rows, columns):
            if distances[row, column] <= tolerance:
                pairs[reference_indices[row]] = take_indices[column]

    matches = []
    for i, j in sorted(pairs.items()):
        source, played = reference[i], take[j]
        row = dict(pitch=source["pitch"], nominalFrequencyHz=round(440 * 2 ** ((source["pitch"] - 69) / 12), 3),
                   referenceStartSeconds=round(source["start"], 6), takeStartSeconds=round(played["start"], 6),
                   onsetErrorMs=round(1000 * (played["start"] - source["start"]), 3),
                   referenceDurationMs=round(1000 * (source["end"] - source["start"]), 3),
                   takeDurationMs=round(1000 * (played["end"] - played["start"]), 3),
                   durationErrorMs=round(1000 * ((played["end"] - played["start"])
                                               - (source["end"] - source["start"])), 3))
        if include_velocity:
            row.update(referenceVelocity=source["velocity"], takeVelocity=played["velocity"],
                       velocityError=played["velocity"] - source["velocity"])
        matches.append(row)
    used = set(pairs.values())

    def errors(field):
        values = [abs(m[field]) for m in matches]
        return dict(median=round(float(np.median(values)), 3), p95=round(float(np.percentile(values, 95)), 3),
                    max=max(values)) if values else None

    result = dict(referenceCount=len(reference), takeCount=len(take), matchedCount=len(matches),
                  pitchOnsetMatchPercent=round(200 * len(matches) / (len(reference) + len(take)), 2)
                  if reference or take else None,
                  missingNotes=[dict(pitch=n["pitch"], startSeconds=round(n["start"], 6))
                                for i, n in enumerate(reference) if i not in pairs],
                  extraNotes=[dict(pitch=n["pitch"], startSeconds=round(n["start"], 6))
                              for j, n in enumerate(take) if j not in used],
                  absoluteOnsetErrorMs=errors("onsetErrorMs"),
                  absoluteDurationErrorMs=errors("durationErrorMs"), matches=matches)
    if include_velocity:
        result["absoluteVelocityError"] = errors("velocityError")
    return result



def _spectrum_similarity(source, captured, rate):
    import numpy as np
    from scipy.fft import rfft

    size = 4096
    count = min(len(source), len(captured)) // size
    bins = np.searchsorted(np.fft.rfftfreq(size, 1 / rate),
                           [23, 46, 92, 184, 368, 736, 1472, 2944, 5888, 11776, 20000])
    window = np.hanning(size).astype(np.float32)[None, :, None]

    def band_power(audio):
        frames = audio[:count * size].reshape(count, size, 2)
        spectrum = (np.abs(rfft(frames * window, axis=1)) ** 2).sum(axis=2)
        bands = np.array([spectrum[:, a:b].sum(axis=1) for a, b in zip(bins, bins[1:])]).T
        return bands, bands.sum(axis=1)

    reference, ref_power = band_power(source)
    take, take_power = band_power(captured)
    # A missing take in an active frame scores zero. Ignore frames silent in both.
    floor = max(1e-8, max(ref_power.max(), take_power.max()) * 1e-5)
    active = (ref_power >= floor) | (take_power >= floor)
    if not active.any():
        return None
    joint = (ref_power >= floor) & (take_power >= floor)
    agreement = np.sqrt(reference[joint] * take[joint]).sum(axis=1) / np.sqrt(ref_power[joint] * take_power[joint])
    return round(100 * float(np.clip(agreement, 0, 1).sum()) / int(active.sum()), 2)

def compare_reference(reference, take, reference_start, take_start, seconds, *,
                      reference_midi=None, take_midi=None, reference_channel=None, take_channel=None,
                      tolerance_ms=70, midi_velocity=False, overlay=None):
    """Measure fixed aligned windows from the source and the recorded DWP output."""
    import csv
    import numpy as np

    if not (math.isfinite(reference_start) and reference_start >= 0
            and math.isfinite(take_start) and take_start >= 0 and 0.1 <= seconds <= 120
            and 0 < tolerance_ms <= 500):
        raise ValueError("Use nonnegative start times, a 0.1–120 second excerpt and a tolerance up to 500 ms.")
    if (reference_midi is None) != (take_midi is None) or (midi_velocity and reference_midi is None):
        raise ValueError("Supply both note files for note or velocity comparison.")

    rate, frame_ms = 48000, 10
    hop = rate * frame_ms // 1000
    source = _comparison_audio(reference, reference_start, seconds, rate)
    captured = _comparison_audio(take, take_start, seconds, rate)
    count = min(len(source), len(captured)) // hop

    def envelope(audio):
        frames = audio[:count * hop].reshape(count, hop, 2)
        return 20 * np.log10(np.maximum(np.sqrt(np.mean(frames ** 2, axis=(1, 2))), 1e-6))

    reference_db, take_db = envelope(source), envelope(captured)
    active = np.maximum(reference_db, take_db) >= max(-90, max(reference_db.max(), take_db.max()) - 55)
    overlap = np.minimum(reference_db, take_db) >= max(-90, max(reference_db.max(), take_db.max()) - 55)
    level_offset = float(np.median(take_db[overlap] - reference_db[overlap])) if overlap.any() else None
    absolute = np.abs(take_db[active] - reference_db[active])
    relative = np.abs(take_db[active] - level_offset - reference_db[active]) if level_offset is not None else []
    result = dict(referenceStartSeconds=reference_start, takeStartSeconds=take_start,
                  fixedTakeOffsetSeconds=round(take_start - reference_start, 6), measuredSeconds=count * hop / rate,
                  spectralBandSimilarityPercent=_spectrum_similarity(source, captured, rate),
                  envelope=dict(frameMs=frame_ms, activeFrames=int(active.sum()),
                                takeLevelOffsetDb=round(level_offset, 3) if level_offset is not None else None,
                                meanAbsoluteErrorDb=round(float(np.mean(absolute)), 3) if len(absolute) else None,
                                meanShapeErrorDb=round(float(np.mean(relative)), 3) if len(relative) else None,
                                takePeakDbfs=round(float(20 * np.log10(max(np.max(np.abs(captured)), 1e-6))), 3),
                                takeSamplesAtOrAboveFullScale=int(np.count_nonzero(np.abs(captured) >= 1.0))))
    if reference_midi is not None:
        result["notes"] = _note_comparison(_aligned_notes(reference_midi, reference_start, seconds, reference_channel),
                                           _aligned_notes(take_midi, take_start, seconds, take_channel),
                                           tolerance_ms / 1000, midi_velocity)
    if overlay is not None:
        with overlay.open("x", newline="", encoding="utf-8") as stream:
            writer = csv.writer(stream)
            writer.writerow(("seconds", "referenceDbfs", "takeDbfs"))
            writer.writerows((f"{i * hop / rate:.3f}", f"{a:.3f}", f"{b:.3f}")
                             for i, (a, b) in enumerate(zip(reference_db, take_db)))
        result["envelopeOverlay"] = str(overlay)
    return result

def plan_sequence(rows, bpm, channels, root, division, steps, start):
    """Return native calls and a timing/loss report without changing an instance."""
    if not 1 <= bpm <= 999 or not 0 <= root <= 127 or division not in (4, 8, 16, 32):
        raise ValueError("Invalid tempo, root note or musical division.")
    if not 1 <= steps <= 32 or start < 0 or not math.isfinite(start):
        raise ValueError("Use 1-32 steps per pattern and a nonnegative start time.")
    if not channels or len(set(channels)) != len(channels) or any(c not in range(1, 17) for c in channels):
        raise ValueError("Select unique DWP channels in the range 1-16.")
    cell = 240 / (division*bpm)
    voices = {c: {} for c in channels}
    losses = dict(beforeExcerpt=0, pastCapacity=0, outsidePitchRange=0, voiceCollisions=0, shortenedGates=0)
    busy_until = {c: -1.0 for c in channels}
    onset_errors = []
    for n in checked_notes(rows):
        if n["start"] < start:
            losses["beforeExcerpt"] += 1
            continue
        slot = math.floor((n["start"] - start) / cell + .5)
        if slot >= 8 * steps:
            losses["pastCapacity"] += 1
            continue
        if not -24 <= n["pitch"]-root <= 24:
            losses["outsidePitchRange"] += 1
            continue
        candidates = [ch for ch in channels if slot not in voices[ch]]
        if not candidates:
            losses["voiceCollisions"] += 1
            continue
        length = (n["end"] - n["start"]) / cell
        ch = next((ch for ch in candidates if busy_until[ch] <= slot),
                  min(candidates, key=busy_until.get))
        busy_until[ch] = slot + length
        voices[ch][slot] = (n["pitch"]-root, n["velocity"]/127, length)
        onset_errors.append(abs(start + slot*cell - n["start"])*1000)
    if not onset_errors:
        raise ValueError("No playable notes within this excerpt, pitch range and channel selection.")
    last = max(max(v) for v in voices.values() if v)
    banks = list(range(1, last//steps + 2))
    calls = []
    for ch, voice in voices.items():
        if not voice:
            continue
        for bank in banks:
            lanes = {k: [0]*steps for k in ("trigger", "pitch", "velocity", "length")}
            lanes["rate"] = [6]*steps  # MODFxListener::beats[6] is the unity multiplier.
            for i in range(steps):
                slot = (bank-1)*steps + i
                note = voice.get(slot)
                if note is not None:
                    lanes["trigger"][i] = 1
                    lanes["pitch"][i], lanes["velocity"][i], length = note
                    rests = 0
                    while i+rests+1 < steps and slot+rests+1 not in voice:
                        rests += 1
                    # Borrow time from the following rests inside this bank. Each option
                    # occupies exactly its original span, so the next onset stays aligned.
                    options = [(1, 6, []), (1.5, 4, [9]), (2, 3, [9, 9]),
                               (8/3, 2, [17, 17]), (3, 1, [11, 11, 11]), (4, 0, [12]*4)]
                    feasible = [opt for opt in options if len(opt[2]) <= rests]
                    duration, rate, rest_rates = next((opt for opt in feasible if opt[0] >= length), feasible[-1])
                    lanes["rate"][i] = rate
                    lanes["rate"][i+1:i+1+len(rest_rates)] = rest_rates
                    lanes["length"][i] = min(1, length/duration)
                    if length > duration + 0.000001:
                        losses["shortenedGates"] += 1
            for lane, values in lanes.items():
                calls.append({"tool": _Tool.write_pattern_lane, "args": dict(channel=ch, pattern=bank, step=1,
                                                                         lane=lane, values=values)})
        calls.append({"tool": _Tool.set_sequencer_arrangement, "args": dict(channel=ch, mode="playlist", patterns=banks)})
    return dict(bpm=bpm, baseMidi=root, baseQuarterNotes=4/division, firstStep=1, lastStep=steps,
                patternCount=len(banks), playlistDurationSeconds=len(banks)*steps*cell, noteCount=len(onset_errors),
                maxOnsetErrorMs=max(onset_errors), meanOnsetErrorMs=sum(onset_errors)/len(onset_errors),
                losses=losses, calls=calls)


def apply_midi(client, path, *, bpm, channels, root=60, division=16, steps=32, start=0, midi_channel=None):
    """Apply the generated plan to prepared strips using an already verified DWP Client."""
    plan = plan_sequence(midi_notes(path, midi_channel)["notes"], bpm, channels, root, division, steps, start)
    current = {}
    legacy = {}
    pending = []
    for item in plan["calls"]:
        args = item["args"]
        channel = args["channel"]
        if item["tool"] == _Tool.set_sequencer_arrangement:
            arrangement = client.call(_Tool.get_sequencer_arrangement, {"channel": channel})
            if arrangement["mode"] != args["mode"] or arrangement["patterns"] != args["patterns"]:
                pending.append(item)
            continue
        key = (channel, args["pattern"])
        if key not in current:
            bank = client.call(_Tool.get_pattern, dict(channel=channel, pattern=key[1]))
            timing = bank["timing"]
            if (bank["locked"] or not timing.get("forward") or not timing["synced"] or timing["firstStep"] != 1 or
                    timing["lastStep"] != steps or not math.isclose(timing["baseQuarterNotes"], 4/division)):
                raise ValueError(f"Prepare unlocked forward channel {channel} with sync, steps 1-{steps} and 1/{division} base.")
            current[key] = bank["lanes"]
            legacy[key] = timing["legacyRateTiming"]
        if legacy[key] and args["lane"] == "rate":
            # Old forward patterns read the preceding cell for a step's rate.
            values = args["values"]
            args["values"] = values[1:] + values[:1]
        if current[key][args["lane"]]["values"][:steps] != args["values"]:
            pending.append(item)
    # All banks are preflighted. On a partial failure a rerun reads current state again.
    for item in pending:
        client.call(item["tool"], item["args"])
    return {"changedCalls": len(pending), "noteCount": plan["noteCount"], "losses": plan["losses"]}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    subs = p.add_subparsers(dest="command", required=True)
    search = subs.add_parser("find", help="Find public video candidates by song/artist, or normalize a URL")
    search.add_argument("query")
    ref = subs.add_parser("analyze", help="Analyze a selected public YouTube excerpt with Gemini")
    ref.add_argument("url")
    ref.add_argument("--start", type=float, default=0)
    ref.add_argument("--seconds", type=float, default=20)
    ref.add_argument("--model", default=os.getenv("DWP_GEMINI_MODEL", "gemini-flash-latest"))
    ref.add_argument("--midi", type=Path, help="Also save estimated notes to a new MIDI file")
    audio = subs.add_parser("audio-midi", help="Transcribe a local pitched audio file")
    audio.add_argument("audio", type=Path)
    audio.add_argument("output", type=Path)
    audio.add_argument("--mode", choices=("mono","poly"), default="mono")
    audio.add_argument("--bpm", type=float, default=120, help="MIDI tempo for mono transcription; keeps note times in seconds")
    compare = subs.add_parser("compare-reference", help="Compare aligned source audio with a recorded DWP take")
    compare.add_argument("reference", type=Path)
    compare.add_argument("take", type=Path)
    compare.add_argument("--reference-start", type=float, default=0, help="Comparison window origin in source audio")
    compare.add_argument("--take-start", type=float, default=0, help="Same musical origin in the captured take")
    compare.add_argument("--seconds", type=float, required=True, help="Duration to compare, up to 120 seconds")
    compare.add_argument("--reference-midi", type=Path, help="Source notes on the source audio clock")
    compare.add_argument("--take-midi", type=Path, help="Notes transcribed from the take, on its audio clock")
    compare.add_argument("--reference-channel", type=int, choices=range(1, 17))
    compare.add_argument("--take-channel", type=int, choices=range(1, 17))
    compare.add_argument("--tolerance-ms", type=float, default=70, help="Maximum onset distance for matching pitch")
    compare.add_argument("--midi-velocity", action="store_true", help="Compare velocities only for trusted MIDI event data")
    compare.add_argument("--overlay", type=Path, help="Write both aligned RMS envelopes to a new CSV file")
    info = subs.add_parser("inspect-midi", help="Read notes, tempo changes, duration and MIDI channels")
    plan = subs.add_parser("plan", help="Convert MIDI into native DWP pattern writes, with a loss report")
    for sub in (info, plan):
        sub.add_argument("midi", type=Path)
        sub.add_argument("--midi-channel", type=int, choices=range(1,17), help="Filter source MIDI channel (1-16)")
    plan.add_argument("--bpm", type=float, required=True, help="DWP playback tempo; MIDI tempo changes are read before quantization")
    plan.add_argument("--base-midi", type=int, default=60, help="MIDI pitch sounded by the target at zero sequencer transpose")
    plan.add_argument("--channels", type=int, nargs="+", default=[1], help="Separate DWP voices for simultaneous onsets")
    plan.add_argument("--division", type=int, choices=(4,8,16,32), default=16)
    plan.add_argument("--steps", type=int, default=32, help="Steps per pattern (1-32)")
    plan.add_argument("--start", type=float, default=0, help="Excerpt origin in source seconds")
    a = p.parse_args()
    if a.command == "find":
        result = search_reference(a.query)
    elif a.command == "analyze":
        result = analyze_reference(a.url, a.start, a.seconds, a.model)
        if a.midi:
            if not result["notes"]:
                raise ValueError("No melody in the model estimate; no MIDI written.")
            write_midi(a.midi, result["notes"], result.get("bpm") or 120)
    elif a.command == "compare-reference":
        result = compare_reference(a.reference, a.take, a.reference_start, a.take_start, a.seconds,
                                   reference_midi=a.reference_midi, take_midi=a.take_midi,
                                   reference_channel=a.reference_channel, take_channel=a.take_channel,
                                   tolerance_ms=a.tolerance_ms, midi_velocity=a.midi_velocity, overlay=a.overlay)
    elif a.command == "audio-midi":
        result = {"noteCount": audio_midi(a.audio, a.output, a.mode, a.bpm), "path": str(a.output)}
    else:
        result = midi_notes(a.midi, a.midi_channel)
        if a.command == "plan":
            result = plan_sequence(result["notes"], a.bpm, a.channels, a.base_midi, a.division, a.steps, a.start)
    print(json.dumps(result, ensure_ascii=False, allow_nan=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, OSError, ImportError, KeyError, TypeError, subprocess.SubprocessError) as exc:
        sys.exit(f"Music tool: {exc}")
