"""Import the two-hand Liang Zhu piano MIDI without orchestral reduction.

Keep the source unchanged. Remove only its two-beat empty lead-in, retain
all attacks and tempo changes, and resolve standard CC64 into sounding releases.
"""
from bisect import bisect_right
from collections import defaultdict, deque
from pathlib import Path
import hashlib
import json
import mido

from prepare_midi import write_midi

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'sources/liangzhu-piano.mid'
SOURCE_SHA = '9add83932a11a1dad7b7c8dcf379ec9a170599ed54017dadee689a7ca05b183e'
SOURCE_URL = ('https://github.com/luoshenshi/MidiEngine/blob/'
              'f2efba05c994d2a3d41a0984cdf50813af4657fe/'
              'app/src/main/assets/learning/Butterfly%20lovers.mid')


def main():
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SOURCE_SHA
    midi = mido.MidiFile(SOURCE)
    assert midi.ticks_per_beat == 480 and len(midi.tracks) == 3
    lead = 2 * midi.ticks_per_beat
    raw, tempos, meters, controls = [], {}, {}, defaultdict(list)
    for track_index, track in enumerate(midi.tracks):
        tick = 0
        pending = defaultdict(deque)
        for event_index, message in enumerate(track):
            tick += message.time
            if message.type == 'set_tempo':
                tempos[max(0, tick - lead)] = message.tempo
            elif message.type == 'time_signature':
                meters[max(0, tick - lead)] = [message.numerator, message.denominator]
            elif message.type == 'control_change' and message.control in (7, 64):
                controls[message.channel].append([tick, message.control, message.value])
            elif message.type == 'note_on' and message.velocity:
                assert track_index in (1, 2) and tick >= lead
                pending[message.channel, message.note].append((tick, message.velocity, event_index))
            elif message.type in ('note_off', 'note_on'):
                queue = pending[message.channel, message.note]
                assert queue, (track_index, event_index, message)
                start, velocity, source_event = queue.popleft()
                assert tick > start and 21 <= message.note <= 108
                raw.append(dict(track=track_index, event=source_event, channel=message.channel,
                                startTick=start, endTick=tick, pitch=message.note,
                                velocity=velocity, hand=2-track_index))
        assert not any(pending.values())
    assert len(raw) == 810
    raw.sort(key=lambda n: (n['startTick'], n['pitch'], n['hand']))
    by_pitch = defaultdict(list)
    for note in raw:
        by_pitch[note['channel'], note['pitch']].append(note['startTick'])
    notes, notation, note_gains, export_notes, extended, adjusted = [], [], [], [], 0, 0
    for note in raw:
        channel, start, end = note['channel'], note['startTick'], note['endTick']
        pedal = [(t, value) for t, cc, value in controls[channel] if cc == 64]
        pedal_index = bisect_right([t for t, _ in pedal], end) - 1
        sounding_end = end
        if pedal_index >= 0 and pedal[pedal_index][1] >= 64:
            release = next((t for t, value in pedal[pedal_index+1:] if value < 64), end)
            sounding_end = max(end, release)
        attacks = by_pitch[channel, note['pitch']]
        next_index = bisect_right(attacks, start)
        if next_index < len(attacks):
            sounding_end = max(end, min(sounding_end, attacks[next_index]))
        volume = 127
        for t, cc, value in controls[channel]:
            if t > start:
                break
            if cc == 7:
                volume = value
        # Keep physical touch velocity independent of channel volume for the
        # multilayer sampler. Preserve the older flattened downloadable MIDI.
        export_velocity = max(1, min(127, round(note['velocity'] * (volume/127)**(2/3))))
        velocity = note['velocity']
        note_gains.append(volume/127)
        extended += sounding_end > end
        adjusted += export_velocity != velocity
        note['soundingEndTick'] = sounding_end
        note['channelVolume'] = volume
        notes.append([round((start-lead)/480, 6), round((sounding_end-start)/480, 6),
                      note['pitch'], velocity, note['hand']])
        export_notes.append([*notes[-1][:3], export_velocity, note['hand']])
        notation.append([round((start-lead)/480, 6), round((end-start)/480, 6)])
    duration = max(n[0]+n[1] for n in notes)
    tempo_map = [[tick/480, round(60000000/tempo, 10)] for tick, tempo in sorted(tempos.items())]
    meter_map = [[tick/480, *meter] for tick, meter in sorted(meters.items())]
    # The MIDI has one incorrect Bb signature at zero. The reference sheet
    # and sounding pitches identify G, then Bb after the 2/4 link, at beat 132.
    keys = [[0, 'G'], [132, 'Bb']]
    bars, start = [[0, 2]], 2
    while start < duration:
        length = 2 if start == 130 else 4
        bars.append([start, length])
        start += length
    song = dict(id='liangzhu', title='梁祝 · 克莱德曼钢琴版',
                english='The Butterfly Lovers · Clayderman piano transcription',
                composer='何占豪 · 陈钢', arranger='Richard Clayderman · piano transcription',
                source=SOURCE_URL, scoreRevision='liangzhu-piano-1', bpm=tempo_map[0][1],
                meter=[4, 4], key='G', tempoMap=tempo_map, meterMap=meter_map, keyMap=keys,
                scoreOffsetBeats=0, notationReleaseBeats=0, durationBeats=round(duration, 6),
                notationDurationBeats=start, sourceLeadInBeats=2, barMap=bars,
                keyDurations=[n[1] for n in notation], notationNotes=notation, notes=notes, noteGains=note_gains,
                timingMethod='Unscaled source MIDI tempo and note events; two empty lead-in beats removed')
    (ROOT/'scores/liangzhu.json').write_text(json.dumps(song, ensure_ascii=False, separators=(',', ':'))+'\n')
    output = write_midi({**song, 'notes': export_notes}, ROOT/'scores/liangzhu.mid')
    audit = dict(source=SOURCE_URL, sourceSha256=SOURCE_SHA, edition='Clayderman-style piano transcription',
                 rawNoteCount=len(raw), hands={'right':423, 'left':387},
                 removedLeadInTicks=lead, tempoEvents=len(tempos), pedalExtendedNotes=extended,
                 channelVolumeAdjustedNotes=adjusted, controls=dict(controls), notes=raw,
                 keyCorrection=dict(original=[[0, 'Bb']], corrected=keys,
                                    evidence='sources/liangzhu-piano-reference.pdf pages 1 and 3'),
                 referenceScore='https://pianosnap.com/sheet/26015-liang-zhu-the-butterfly-lovers-piano',
                 referenceScoreSha256=hashlib.sha256((ROOT/'sources/liangzhu-piano-reference.pdf').read_bytes()).hexdigest(),
                 durationSeconds=output.length,
                 limitations=['Public MIDI transcription; its transcriber is not identified.',
                              'The reference PDF is a separately engraved edition, not the source of the MIDI.',
                              'Written engraving quantizes performed timing and tremolos.',
                              'Not the Wu Yili 9:51 rendition; no recording alignment or audition claimed.'])
    (ROOT/'sources/liangzhu-import.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2)+'\n')
    print(f'Liang Zhu piano: {len(notes)} attacks; {output.length:.3f}s; {extended} pedal-held releases; {len(bars)} engraved measures')


if __name__ == '__main__':
    main()
