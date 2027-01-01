"""TRAE / GPT-6 / 模型 ID 无法确认: import published EOP 2.01 performances.

Preserve source milliseconds, velocities and authored hands. EOP key presses
with zero velocity have their own matching releases and produce no sound.
"""
from collections import defaultdict, deque
from pathlib import Path
import hashlib
import json
import math
import struct

from prepare_midi import write_midi

ROOT = Path(__file__).resolve().parents[1]
MASK = bytes.fromhex('7172737472737475737475767475767775767778767778797778797a78797a7b')


def decode_source(raw, transpose):
    data = bytes(value ^ MASK[i % len(MASK)] for i, value in enumerate(raw))
    u32 = lambda offset: struct.unpack_from('<I', data, offset)[0]
    assert data[:13] == b'EveryonePiano' and u32(0x10) == 201
    bpm, meter = u32(0x1c), [u32(0x14), u32(0x18)]
    assert bpm > 0 and meter[0] > 0 and meter[1] in (2, 4, 8, 16)
    event_start = len(data) - u32(0x2c)
    mapping_start = event_start - (u32(0x28) - 4)
    assert mapping_start >= 0x1bc and (event_start - mapping_start - 28) % 42 == 0
    assert (len(data) - event_start) % 16 == 0
    mappings = {}
    for offset in range(mapping_start + 28, event_start, 42):
        scan = data[offset + 4]
        assert scan not in mappings
        action, pitch = struct.unpack_from('<HH', data, offset + 32)
        if action != 0x90:
            mappings[scan] = None
            continue
        left = u32(offset + 8)
        assert left in (0, 1) and 21 <= pitch + transpose <= 108
        mappings[scan] = (pitch, 0 if left else 1)
    events, notes, silent, pending = [], [], [], defaultdict(deque)
    previous = -1
    for offset in range(event_start, len(data), 16):
        if offset == len(data) - 16 and not any(data[offset + 8:]):
            continue
        milliseconds, status, scan, velocity, reserved = struct.unpack_from('<dBBB5s', data, offset)
        assert math.isfinite(milliseconds) and milliseconds >= previous
        previous = milliseconds
        assert status in (0x80, 0x90) and 0 <= velocity <= 127 and not any(reserved)
        assert scan in mappings and mappings[scan] is not None
        raw_pitch, hand = mappings[scan]
        event_index = len(events)
        events.append(dict(timeMs=milliseconds, status=status, scan=scan, velocity=velocity,
                           rawPitch=raw_pitch, pitch=raw_pitch + transpose, hand=hand))
        if status == 0x90:
            pending[scan].append((milliseconds, velocity, event_index))
        else:
            assert pending[scan], (event_index, scan)
            start, attack_velocity, attack_event = pending[scan].popleft()
            assert milliseconds > start
            note = dict(startMs=start, endMs=milliseconds, rawPitch=raw_pitch,
                        pitch=raw_pitch + transpose, velocity=attack_velocity, hand=hand,
                        scan=scan, attackEvent=attack_event, releaseEvent=event_index)
            (notes if attack_velocity else silent).append(note)
    assert not any(pending.values())
    notes.sort(key=lambda note: (note['startMs'], note['pitch'], note['hand']))
    return bpm, meter, events, notes, silent


def prepare(*, identifier, filename, sha256, page, title, english, composer,
            arranger, key, transpose, pitch_evidence, expected_notes, sheets):
    source = ROOT / 'sources' / filename
    assert hashlib.sha256(source.read_bytes()).hexdigest() == sha256
    bpm, meter, events, raw_notes, silent = decode_source(source.read_bytes(), transpose)
    assert len(raw_notes) == expected_notes
    lead_in_ms = 2000
    assert abs(raw_notes[0]['startMs'] - lead_in_ms) < .001
    notes = [[max(0, round((n['startMs'] - lead_in_ms) * bpm / 60000, 6)),
              round((n['endMs'] - n['startMs']) * bpm / 60000, 6),
              n['pitch'], n['velocity'], n['hand']] for n in raw_notes]
    duration_ms = max(n['endMs'] for n in raw_notes) - lead_in_ms
    song = dict(id=identifier, title=title, english=english, composer=composer,
                arranger=arranger, source=page, scoreRevision=f'{identifier}-published-eop201-1',
                bpm=bpm, meter=meter, key=key, tempoMap=[[0, bpm]],
                meterMap=[[0, *meter]], keyMap=[[0, key]], scoreOffsetBeats=0,
                notationReleaseBeats=0, sourceTransposeSemitones=transpose,
                sourceLeadInBeats=lead_in_ms*bpm/60000,
                durationBeats=max(n[0]+n[1] for n in notes),
                timingMethod='Original EOP 2.01 millisecond events; only empty two-second lead-in removed',
                notes=notes)
    (ROOT / f'scores/{identifier}.json').write_text(json.dumps(song, ensure_ascii=False, separators=(',', ':'))+'\n')
    output = write_midi(song, ROOT / f'scores/{identifier}.mid', ticks_per_beat=30000)
    assert abs(output.length - duration_ms / 1000) < .0002
    references = []
    for filename, url in sheets:
        path = ROOT / 'sources' / filename
        references.append(dict(file=str(path.relative_to(ROOT)), source=url,
                               sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
    audit = dict(sourcePage=page, sourceFile=f'sources/{source.name}', sourceSha256=sha256,
                 eopVersion=201, bpm=bpm, meter=meter, sourceEventCount=len(events),
                 rawNoteCount=len(raw_notes)+len(silent), audibleNoteCount=len(raw_notes),
                 hands={'left': sum(n['hand']==0 for n in raw_notes),
                        'right': sum(n['hand']==1 for n in raw_notes)},
                 sourceLeadInMs=lead_in_ms, durationSeconds=duration_ms/1000,
                 transposeSemitones=transpose, pitchEvidence=pitch_evidence,
                 referenceSheets=references, events=events, notes=raw_notes,
                 silentKeyPresses=silent,
                 limitations=['Published piano arrangement, not original soundtrack audio.',
                              'Synchronized notation approximates the source performance; printed pages are archived.',
                              'EOP has no pedal events; no sustain is invented.',
                              'No repeated sections, recording alignment or speed scaling added.',
                              'No desktop audition claimed.'])
    (ROOT / f'sources/{identifier}-import.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2)+'\n')
    print(f'{identifier}: {len(notes)} notes; {duration_ms/1000:.6f}s; hands={audit["hands"]}; '
          f'opening={[n[2] for n in notes[:8]]}; {len(silent)} silent key presses omitted')
