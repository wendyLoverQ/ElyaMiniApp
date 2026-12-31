"""TRAE / GPT-6 / 模型 ID 无法确认: import the complete Ocean Waves piano score.

The unchanged source MIDI supplies every pitch, attack, release, hand and tempo.
No recording alignment or timing correction is applied.
"""
from pathlib import Path
from collections import defaultdict, deque
import hashlib
import json
import mido

ROOT = Path(__file__).resolve().parents[1]


def prepare_ocean(source):
    midi = mido.MidiFile(source)
    notes = []
    meters, keys, tempo_events = {}, {}, {}
    for index, track in enumerate(midi.tracks):
        assert index in (0, 1)
        hand = 1 - index
        tick = 0
        pending = defaultdict(deque)
        for message in track:
            tick += message.time
            if message.type == 'set_tempo':
                tempo_events[tick / midi.ticks_per_beat] = message.tempo
            elif message.type == 'time_signature':
                meters[tick / midi.ticks_per_beat] = [message.numerator, message.denominator]
            elif message.type == 'key_signature':
                keys[tick / midi.ticks_per_beat] = message.key
            elif message.type == 'note_on' and message.velocity:
                pending[(message.channel, message.note)].append((tick, message.velocity))
            elif message.type in ('note_on', 'note_off'):
                start, velocity = pending[(message.channel, message.note)].popleft()
                assert tick > start and 21 <= message.note <= 108
                notes.append([round(start / midi.ticks_per_beat, 6),
                              round((tick-start) / midi.ticks_per_beat, 6),
                              message.note, velocity, hand])
        assert not any(pending.values())
    notes.sort(key=lambda n: (n[0], n[2], n[4]))
    assert len(notes) == 1501
    assert tempo_events and 0 in tempo_events
    tempos = [[beat, 60000000 / tempo] for beat, tempo in sorted(tempo_events.items())]
    song = dict(id='ocean', title='海潮之声', english='海がきこえる · Ocean Waves',
                composer='Shigeru Nagata · 永田茂', arranger='Aquaral public piano transcription',
                source='https://aquaralss.blogspot.com/2014/10/download-ocean-waves-piano-solo-sheet.html',
                scoreRevision='ocean-source-midi-3', bpm=tempos[0][1], meter=[4,4], key='G',
                tempoMap=tempos, meterMap=[[beat,*meter] for beat,meter in sorted(meters.items())],
                keyMap=[[beat,key] for beat,key in sorted(keys.items())],
                scoreOffsetBeats=0, notationReleaseBeats=0, notationDurationBeats=342,
                durationBeats=round(max(n[0]+n[1] for n in notes),6),
                sourceLeadInBeats=0, timingMethod='Original Aquaral MIDI ticks and tempo events, unchanged',
                notes=notes)
    target = ROOT / 'scores'
    (target / 'ocean.json').write_text(json.dumps(song,ensure_ascii=False,separators=(',',':'))+'\n')
    # Keep the downloadable source byte-for-byte, including its end-of-track tail.
    (target / 'ocean.mid').write_bytes(source.read_bytes())
    audit = dict(source=song['source'], sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),
                 noteCount=len(notes), sourcePpq=midi.ticks_per_beat,
                 tempoEvents=[[beat, tempo] for beat, tempo in sorted(tempo_events.items())],
                 sourceFileDurationSeconds=midi.length,
                 transformations=[], notes=notes)
    (ROOT / 'sources/ocean-import.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2)+'\n')
    print(f'Ocean: {len(notes)} notes; {midi.length:.3f}s; original MIDI tempo retained')


def write_midi(song, path, ticks_per_beat=480):
    output = mido.MidiFile(type=1,ticks_per_beat=ticks_per_beat)
    events = []
    for beat,bpm in song['tempoMap']:
        events.append((round(beat*ticks_per_beat),mido.MetaMessage('set_tempo',tempo=round(60000000/bpm))))
    for beat,n,d in song['meterMap']:
        events.append((round(beat*ticks_per_beat),mido.MetaMessage('time_signature',numerator=n,denominator=d)))
    for beat,key in song['keyMap']:
        events.append((round(beat*ticks_per_beat),mido.MetaMessage('key_signature',key=key)))
    conductor = mido.MidiTrack(); previous = 0
    for tick,message in sorted(events,key=lambda e:e[0]):
        conductor.append(message.copy(time=tick-previous));previous=tick
    output.tracks.append(conductor)
    for hand in (0,1):
        track=mido.MidiTrack([mido.MetaMessage('track_name',name='Left hand' if hand==0 else 'Right hand')])
        events=[]
        for beat,length,pitch,velocity,owner in song['notes']:
            if owner!=hand:continue
            events.extend([(round(beat*ticks_per_beat),1,pitch,velocity),(round((beat+length)*ticks_per_beat),0,pitch,0)])
        previous=0
        for tick,on,pitch,velocity in sorted(events):
            track.append(mido.Message('note_on' if on else 'note_off',channel=hand,note=pitch,
                                      velocity=velocity,time=tick-previous));previous=tick
        output.tracks.append(track)
    output.save(path)
    return output


if __name__ == '__main__':
    prepare_ocean(ROOT / 'sources/ocean-aquaral.mid')
