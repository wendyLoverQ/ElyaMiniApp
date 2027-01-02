"""Rebuild complete published piano performances from archived EOP sources.

TRAE / GPT-6; model ID unavailable. Milliseconds, velocities and authored hands
are preserved. Pitch offsets and group switches are checked against all pages
of the accompanying printed editions. No pedal or performance data is invented.
"""
from collections import defaultdict, deque
from pathlib import Path
import hashlib
import json
import math
import struct

from prepare_eop import MASK
from prepare_midi import write_midi

ROOT = Path(__file__).resolve().parents[1]
PROFILES = {
    'arrietty_song': dict(number=1888, pages=5, notes=1172, sha256='424dd2d076f5719bf0a509fb8111629230ce5d0156b50c8e8356593147e0e6ec',
        title='阿莉埃蒂之歌 · 借东西的小人阿莉埃蒂', english='Arrietty’s Song · Arrietty',
        composer='Cécile Corbel / Simon Caby', arranger='Everyone Piano · uncredited piano arrangement',
        groups=[2,9], shifts=[-2,3], keys=['Bb','Eb'], controls=[(35582.089552238845,29,0x1290),(100059.70149253754,29,0x1390)],
        evidence='Opening G3/D4/F4 chord and G4 melody; bar 26 changes to E-flat (C3 plus E-flat4/G4/C5), bar 74 returns to B-flat (G2 plus G4/C5). Source group events fall exactly at beats 75 and 219.'),
    'memory_of_life': dict(number=16501, pages=6, notes=1433, sha256='abdfbb0a2762a3b55a0985ec1a75051ef568c90ecd147522b8251350cb72ae91',
        title='生命的记忆 · 辉夜姬物语', english='Memory of Life · The Tale of the Princess Kaguya',
        composer='Kazumi Nikaido · 二阶堂和美', arranger='Rain · Everyone Piano',
        groups=[2], shifts=[-2], keys=['Bb'], controls=[],
        evidence='Six-page Rain piano edition in B-flat; opening left B-flat4, right F5/B-flat5; source C-normalized pitches require -2 semitones.'),
    'spinning_globe': dict(number=15581, pages=6, notes=1079, sha256='1fb8370b991f40633da0f730c7076eb3a48b938e8241a9e05d9b10e6777d5879',
        title='地球仪 · 你想活出怎样的人生', english='Spinning Globe · The Boy and the Heron',
        composer='Kenshi Yonezu · 米津玄师', arranger='Chor D · Everyone Piano',
        groups=[2], shifts=[-2], keys=['Bb'], controls=[],
        evidence='Six-page Chor D edition in B-flat; opening left F2 and right D5, with final G-minor harmony. Source C-normalized pitches require -2 semitones.'),
    'ponyo_theme': dict(number=399, pages=3, notes=653, sha256='dd9d33bef3631e0db7667ab36867bbe079d996c8216117ac9671631dc5911fa1',
        shortEdition=True,
        title='崖上的波妞 · 主题歌', english='Ponyo on the Cliff · Theme Song',
        composer='Joe Hisaishi · 久石让', arranger='Everyone Piano · uncredited piano arrangement',
        groups=[11], shifts=[5], keys=['F'], controls=[],
        repair=dict(scan=0,startMs=44000.00000000013,endMs=44180.769230769365,rawPitch=56,hand=0,
            evidence='Page 2, bar 23, beat 4: left-hand D-flat4 (MIDI 61), an eighth note between B-flat3 and F3. The EOP stores one scan-0 attack/release with velocity 88 and intact timing; only its absent pitch/hand mapping is supplied from this printed note.'),
        evidence='Three-page F-major theme-song edition; opening bass C2/C3 and right C4/C5 requires +5 semitones. One unmapped source note is restored from the printed D-flat4 at bar 23 beat 4.'),
}


def decode(raw, config):
    data = bytes(value ^ MASK[i % len(MASK)] for i, value in enumerate(raw))
    u32 = lambda p: struct.unpack_from('<I', data, p)[0]
    assert data[:13] == b'EveryonePiano'
    version = u32(16)
    assert version in (201,301)
    stride = {201:42,301:52}[version]
    end = len(data)-u32(44)
    assert (len(data)-end)%16 == 0
    sections=[]
    if u32(440):
        assert end==440+u32(40)
        ranges=[];p=440
        while p<end:
            size=u32(p);p+=4;ranges.append((p,size));p+=size
        assert p==end
    else:
        assert version==201
        ranges=[(end-(u32(40)-4),u32(40)-4)]
    for p,size in ranges:
        assert size>=28 and (size-28)%stride==0 and p+size<=end
        header=list(struct.unpack_from('<7i',data,p))
        mapping={}
        for q in range(p+28,p+size,stride):
            scan=data[q+4]
            action,pitch=struct.unpack_from('<HH',data,q+32)
            left=u32(q+8)
            assert scan not in mapping and left in (0,1)
            mapping[scan]=dict(action=action,pitch=pitch,hand=0 if left else 1)
        sections.append(dict(header=header,mapping=mapping))
    assert [s['header'][0] for s in sections]==config['groups']
    events=[]
    previous=-1
    for p in range(end,len(data),16):
        ms,status,scan,velocity,reserved=struct.unpack_from('<dBBB5s',data,p)
        if p==len(data)-16 and not any(data[p+8:]):continue
        assert math.isfinite(ms) and ms>=previous and status in (0x90,0x80)
        assert velocity<=127 and not any(reserved)
        previous=ms
        events.append(dict(timeMs=ms,status=status,scan=scan,velocity=velocity))
    if repair:=config.get('repair'):
        targets=[event for event in events if event['scan']==repair['scan']]
        assert len(targets)==2 and [e['status'] for e in targets]==[0x90,0x80]
        assert abs(targets[0]['timeMs']-repair['startMs'])<.000001
        assert abs(targets[1]['timeMs']-repair['endMs'])<.000001
        assert [e['velocity'] for e in targets]==[88,88]
        for section in sections:
            assert repair['scan'] not in section['mapping']
            section['mapping'][repair['scan']]=dict(action=0x90,pitch=repair['rawPitch'],hand=repair['hand'])
    # Controls apply to every attack at their timestamp, including simultaneous
    # notes serialized before the keyboard-group key in the source event pool.
    changes, controls, group = [(0,0)], [], 0
    for index,event in enumerate(events):
        mapped=sections[group]['mapping'].get(event['scan'])
        assert mapped is not None, ('unmapped event',index,event)
        if mapped['action']==0x90:continue
        assert event['velocity']==0
        if event['status']==0x90:
            control=(event['timeMs'],event['scan'],mapped['action'])
            controls.append(control)
            assert mapped['action'] in (0x1290,0x1390)
            group += 1 if mapped['action']==0x1290 else -1
            assert 0<=group<len(sections)
            changes.append((event['timeMs'],group))
    assert len(controls)==len(config['controls'])
    for actual,expected in zip(controls,config['controls']):
        assert abs(actual[0]-expected[0])<.000001 and actual[1:]==expected[1:]
    pending,notes,silent=defaultdict(deque),[],[]
    for index,event in enumerate(events):
        group=next(g for t,g in reversed(changes) if t<=event['timeMs'])
        mapped=sections[group]['mapping'][event['scan']]
        if mapped['action']!=0x90:continue
        if event['status']==0x90:
            pitch=mapped['pitch']+config['shifts'][group]
            assert 21<=pitch<=108
            pending[event['scan']].append(dict(startMs=event['timeMs'],pitch=pitch,
                rawPitch=mapped['pitch'],hand=mapped['hand'],velocity=event['velocity'],
                scan=event['scan'],group=group,attackEvent=index))
        else:
            assert pending[event['scan']],('unmatched release',index)
            note=pending[event['scan']].popleft()
            assert event['timeMs']>note['startMs']
            note.update(endMs=event['timeMs'],releaseEvent=index)
            (notes if note['velocity'] else silent).append(note)
    assert not any(pending.values()) and not silent
    notes.sort(key=lambda n:(n['startMs'],n['pitch'],n['hand']))
    assert len(notes)==config['notes']
    return dict(version=version,bpm=u32(28),meter=[u32(20),u32(24)],
        groups=sections,events=events,changes=changes,controls=controls,notes=notes)


def prepare(identifier):
    config=PROFILES[identifier]
    source=ROOT/'sources/ghibli'/f'{identifier}-eop-{config["number"]}.eop'
    raw=source.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==config['sha256']
    decoded=decode(raw,config)
    bpm,meter=decoded['bpm'],decoded['meter']
    notes=[[round((n['startMs']-2000)*bpm/60000,9),round((n['endMs']-n['startMs'])*bpm/60000,9),
        n['pitch'],n['velocity'],n['hand']] for n in decoded['notes']]
    assert min(n[0] for n in notes)>=0
    key_map=[[round(max(0,ms-2000)*bpm/60000,9),config['keys'][group]] for ms,group in decoded['changes']]
    song=dict(id=identifier,title=config['title'],english=config['english'],composer=config['composer'],
        arranger=config['arranger'],source=f'https://www.everyonepiano.cn/Music-{config["number"]}.html',
        scoreRevision=f'{identifier}-published-eop-{config["number"]}-1',collection='ghibli',
        arrangementKind='published-piano',sourceFormat='eop-performance',bpm=bpm,meter=meter,
        key=config['keys'][0],tempoMap=[[0,bpm]],meterMap=[[0,*meter]],keyMap=key_map,
        scoreOffsetBeats=0,notationReleaseBeats=0,sourceLeadInBeats=2000*bpm/60000,
        durationBeats=max(n[0]+n[1] for n in notes),notes=notes,
        timingMethod='Original EOP milliseconds, velocities and authored hands; only empty two-second recorder lead-in removed')
    if config.get('shortEdition'):
        song['shortEdition']=True
    (ROOT/f'scores/{identifier}.json').write_text(json.dumps(song,ensure_ascii=False,separators=(',',':'))+'\n')
    midi=write_midi(song,ROOT/f'scores/{identifier}.mid',ticks_per_beat=30000)
    duration=(max(n['endMs'] for n in decoded['notes'])-2000)/1000
    assert abs(midi.length-duration)<.0002
    references=[]
    for page in range(1,config['pages']+1):
        filename=f'{config["number"]:07d}-w-b-{page}.png'
        path=ROOT/'sources/ghibli/published-piano'/filename
        references.append(dict(file=str(path.relative_to(ROOT)),sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
            source=f'https://www.everyonepiano.cn/pianomusic/{(config["number"]+999)//1000:03d}/{config["number"]:07d}/{filename}'))
    audit=dict(sourcePage=song['source'],sourceFile=str(source.relative_to(ROOT)),sourceSha256=config['sha256'],
        sourceFormat='eop-performance',eopVersion=decoded['version'],arranger=config['arranger'],bpm=bpm,meter=meter,
        sourceLeadInMs=2000,durationSeconds=duration,audibleNoteCount=len(notes),sourceEventCount=len(decoded['events']),
        hands={'left':sum(n[4]==0 for n in notes),'right':sum(n[4]==1 for n in notes)},referenceSheets=references,
        pitchEvidence=config['evidence'],groupPitchOffsets=config['shifts'],groupKeySignatures=config['keys'],
        groups=decoded['groups'],groupChanges=decoded['changes'],controls=decoded['controls'],
        events=decoded['events'],notes=decoded['notes'],silentKeyPresses=[],
        limitations=['Published piano arrangement; official/composer edition not established.',
            'Complete printed pages are archived. Runtime notation approximates timing; it is not a facsimile.',
            'Printed pedal marks are not EOP pedal events; no sustain was added.',
            'No audition or public publication performed.'])
    if config.get('repair'):
        audit['printedScoreRepairs']=[config['repair']]
    if config.get('shortEdition'):
        audit['limitations'].append('Complete 42-bar printed arrangement, but only 77 seconds: labeled short edition; not the complete original song.')
    (ROOT/f'sources/ghibli/{identifier}-import.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
    print(identifier,len(notes),round(duration,6),audit['hands'],key_map)


if __name__=='__main__':
    for identifier in PROFILES:prepare(identifier)
