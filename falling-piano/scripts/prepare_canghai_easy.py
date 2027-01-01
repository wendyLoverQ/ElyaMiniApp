"""Create a beginner arrangement from the bundled Canghai reference score.

This is an editorial easy arrangement, not an unchanged source performance.
Run with Python containing mido; the original canghai score is never rewritten.
"""
from pathlib import Path
import hashlib
import json
import xml.etree.ElementTree as ET
import mido

ROOT = Path(__file__).resolve().parents[1]
SOURCE_SHA = '581ce002e460b268cd318f582e437b19a3e2fef0b357bfdca04132796fcdf249'
BPM = 64
# Each token is pitch:duration in quarter-note beats. No grace notes or sixteenths.
PHRASES = {
    'a': 'A4:.5 G4:.5 E4:.5 D4:.5 C4:2',
    'b': 'E4:.5 D4:.5 C4:.5 A3:.5 G3:2',
    'c': 'G3:.5 A3:.5 G3:.5 A3:.5 C4:.5 D4:.5 E4:.5 G4:.5',
    'd': 'A4:.5 G4:.5 E4:.5 D4:.5 C4:1 D4:1',
    'a2': 'A4:.5 A4:.5 G4:.5 E4:.5 D4:1 C4:1',
    'end': 'A4:.5 G4:.5 E4:.5 D4:.5 C4:2',
}
# Printed melody bars 5–24: theme, variations and closing reprise, without the
# repeated four-bar prelude, the printed repeat or the virtuosic ending runs.
ORDER = ['a', 'b', 'c', 'd', 'a2', 'b', 'c', 'd',
         'a2', 'b', 'c', 'd', 'a2', 'b', 'c', 'end', 'a2', 'b', 'c', 'end']
BASS = [('A2', 'C3'), ('A2', 'G2'), ('C3', 'C3'), ('A2', 'G2')] * 5
BASS[15] = ('F2', 'C3')
BASS[19] = ('C3', 'C3')


def pitch(name):
    return 12 * (int(name[-1]) + 1) + {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[name[0]]


def child(parent, tag, text=None, **attrs):
    node = ET.SubElement(parent, tag, {k: str(v) for k, v in attrs.items()})
    if text is not None:
        node.text = str(text)
    return node


def main():
    source = ROOT / 'scores/canghai.json'
    assert hashlib.sha256(source.read_bytes()).hexdigest() == SOURCE_SHA
    written, bars = [], []
    for bar, phrase in enumerate(ORDER):
        melody = []
        beat = 0
        for token in PHRASES[phrase].split():
            name, length = token.split(':')
            length = float(length)
            melody.append((beat, length, name))
            written.append([bar * 4 + beat, length, pitch(name), 84, 1])
            beat += length
        assert beat == 4
        low, high = BASS[bar]
        bass = [(0, 4, low)] if low == high else [(0, 2, low), (2, 2, high)]
        for beat, length, name in bass:
            written.append([bar * 4 + beat, length, pitch(name), 60, 0])
        bars.append({'number': bar + 1, 'sourcePrintedBar': bar + 5,
                     'melody': melody, 'bass': bass})
    written.sort(key=lambda n: (n[0], n[2], n[4]))
    # Small release gaps keep successive strikes distinct without requiring pedal.
    notes = [[start, length - .06, p, v, hand] for start, length, p, v, hand in written]
    notes[-1][1] = written[-1][1]  # Preserve the full ending and an exact 80-beat transport.
    song = {
        'id': 'canghai_easy', 'title': '沧海一声笑 · 简单版',
        'english': 'A Laugh in the Sea · Easy Piano', 'composer': 'James Wong · 黄霑',
        'arranger': '本应用 · 简易编配',
        'source': 'https://www.everyonepiano.com/Music-11020.html',
        'scoreRevision': 'canghai-easy-1', 'bpm': BPM, 'meter': [4, 4], 'key': 'C',
        'tempoMap': [[0, BPM]], 'meterMap': [[0, 4, 4]], 'keyMap': [[0, 'C']],
        'barMap': [[n * 4, 4] for n in range(20)],
        'scoreOffsetBeats': 0, 'notationReleaseBeats': 0, 'notationDurationBeats': 80,
        'durationBeats': 80, 'notes': notes,
        'keyDurations': [n[1] for n in notes],
        'notationNotes': [[n[0], n[1]] for n in written],
        'noteGains': [1] * len(notes), 'arrangementKind': 'easy-arrangement',
        'difficulty': 'beginner',
        'timingMethod': 'Editorial beginner arrangement: straight eighth-note grid, 64 BPM, no pedal',
        'practiceNotes': '右手单音旋律，左手每小节一至两个低音；移除前奏、装饰音、密集和弦和快速尾奏。',
    }
    score_path = ROOT / 'scores/canghai_easy.json'
    score_path.write_text(json.dumps(song, ensure_ascii=False, separators=(',', ':')) + '\n')
    ppq = 2400  # Represent both eighth notes and the .06-beat release gap exactly.
    midi = mido.MidiFile(type=1, ticks_per_beat=ppq)
    midi.tracks.append(mido.MidiTrack([
        mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(BPM)),
        mido.MetaMessage('time_signature', numerator=4, denominator=4),
        mido.MetaMessage('key_signature', key='C'),
        mido.MetaMessage('end_of_track', time=80 * ppq),
    ]))
    for hand in (0, 1):
        track = mido.MidiTrack([
            mido.MetaMessage('track_name', name='Left hand' if hand == 0 else 'Right hand'),
            mido.Message('program_change', channel=hand, program=0),
        ])
        events = []
        for start, length, p, velocity, owner in notes:
            if owner == hand:
                events.extend([(round(start * ppq), 1, p, velocity),
                               (round((start + length) * ppq), 0, p, 0)])
        previous = 0
        for tick, on, p, velocity in sorted(events):
            track.append(mido.Message('note_on' if on else 'note_off', channel=hand,
                                      note=p, velocity=velocity, time=tick - previous))
            previous = tick
        track.append(mido.MetaMessage('end_of_track', time=80 * ppq - previous))
        midi.tracks.append(track)
    midi.save(ROOT / 'scores/canghai_easy.mid')
    assert abs(midi.length - 75) < 1e-7
    # Editable two-staff score with the exact simple rhythm (not re-quantized MIDI).
    xml = ET.Element('score-partwise', version='4.0')
    child(child(xml, 'work'), 'work-title', song['title'])
    identity = child(xml, 'identification')
    child(identity, 'creator', song['composer'], type='composer')
    child(identity, 'creator', song['arranger'], type='arranger')
    child(identity, 'source', song['source'])
    listed = child(child(xml, 'part-list'), 'score-part', id='P1')
    child(listed, 'part-name', 'Piano')
    part = child(xml, 'part', id='P1')
    for bar in bars:
        measure = child(part, 'measure', number=bar['number'])
        if bar['number'] == 1:
            attr = child(measure, 'attributes')
            child(attr, 'divisions', 480)
            child(child(attr, 'key'), 'fifths', 0)
            meter = child(attr, 'time'); child(meter, 'beats', 4); child(meter, 'beat-type', 4)
            child(attr, 'staves', 2)
            for staff, sign, line in [(1, 'G', 2), (2, 'F', 4)]:
                clef = child(attr, 'clef', number=staff); child(clef, 'sign', sign); child(clef, 'line', line)
            direction = child(measure, 'direction')
            metronome = child(child(direction, 'direction-type'), 'metronome')
            child(metronome, 'beat-unit', 'quarter'); child(metronome, 'per-minute', BPM)
            child(direction, 'sound', tempo=BPM)
        for staff, events in [(1, bar['melody']), (2, bar['bass'])]:
            if staff == 2:
                child(child(measure, 'backup'), 'duration', 4 * 480)
            for _, length, name in events:
                note = child(measure, 'note'); p = child(note, 'pitch')
                child(p, 'step', name[0]); child(p, 'octave', name[-1])
                child(note, 'duration', round(length * 480)); child(note, 'voice', staff)
                child(note, 'type', {.5: 'eighth', 1: 'quarter', 2: 'half', 4: 'whole'}[length])
                child(note, 'staff', staff)
        if bar['number'] == 20:
            child(child(measure, 'barline', location='right'), 'bar-style', 'light-heavy')
    ET.indent(xml)
    ET.ElementTree(xml).write(ROOT / 'scores/canghai_easy.musicxml', encoding='utf-8', xml_declaration=True)
    audit = {
        'sourceFile': 'scores/canghai.json', 'sourceSha256': SOURCE_SHA,
        'sourcePage': song['source'], 'sourceCredits': '黄霑作曲；林文信版，mac6868 制谱',
        'arrangementCredit': song['arranger'], 'outputId': song['id'], 'bpm': BPM,
        'bars': bars, 'writtenNotes': written,
        'transformations': [
            'Use printed melody bars 5–24 once, with an editorial closing tonic; omit prelude, repeat and fast ending runs.',
            'Transpose melody down one octave; simplify dotted/sixteenth figures to even eighths and quarter notes.',
            'Remove grace notes, right-hand chords and ornamental runs; keep one right-hand note at a time.',
            'Replace accompaniment with one or two single bass tones per bar; no pedal is added.',
            'Editorial velocities: right 84, left 60. The original source score/MIDI is not changed.',
        ],
        'referenceSheets': [{'file': f'sources/canghai-11020-reference-{n}.png',
                             'sha256': hashlib.sha256((ROOT / f'sources/canghai-11020-reference-{n}.png').read_bytes()).hexdigest()}
                            for n in (1, 2)],
        'limitations': ['New simplified practice arrangement; not the original recording or unchanged published piano edition.'],
    }
    (ROOT / 'sources/canghai-easy-arrangement.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'notes': len(notes), 'rightHand': sum(n[4] == 1 for n in notes),
                      'leftHand': sum(n[4] == 0 for n in notes), 'bars': 20, 'bpm': BPM,
                      'seconds': midi.length, 'opening': [n[2] for n in notes[:8]]}, ensure_ascii=False))


if __name__ == '__main__':
    main()
