"""Transcribe Musicman's public Teru score, with every note linked to its PDF outline.

Pitch positions are extracted from the original vector PDF. Rhythms, voices,
accidentals, ties and repeat order below are read from its 26 written bars.
Python environment: pymupdf. The downloaded PDF is input data, not code.
"""
from pathlib import Path
from collections import defaultdict
import argparse
import hashlib
import json
import re
import pymupdf

ROOT=Path(__file__).resolve().parents[1]
EXPECTED_SHA='41782d6bee304277f503997ec0018c69be0d79e67b0329f07d398fb5b4f61fb1'
NAMES=['C','D','E','F','G','A','B']
SEMITONES=[0,2,4,5,7,9,11]


def read_heads(pdf):
    bars=[]
    with pymupdf.open(pdf) as doc:
        for page_index,page in enumerate(doc):
            drawings=page.get_drawings(); systems=defaultdict(list)
            for drawing in drawings:
                rect=drawing['rect']
                if rect.width<.1 and rect.height>55:
                    systems[round(rect.y0,3),round(rect.y1,3)].append(rect.x0)
            for (top,bottom),positions in sorted(systems.items()):
                boundaries=[]
                for x in sorted(positions):
                    if boundaries and x-boundaries[-1]<5:boundaries[-1]=x
                    else:boundaries.append(x)
                local=[dict(number=len(bars)+i+1,page=page_index+1,left=boundaries[i],right=boundaries[i+1],heads=[])
                       for i in range(len(boundaries)-1)]
                for index,drawing in enumerate(drawings):
                    rect=drawing['rect']
                    shape=round(rect.width,2),round(rect.height,2),len(drawing['items'])
                    kind={(6.58,5.51,8):'black',(6.95,5.51,18):'half',(9.9,5.51,18):'whole'}.get(shape)
                    if not kind:continue
                    x,y=(rect.x0+rect.x1)/2,(rect.y0+rect.y1)/2
                    if not top-20<y<bottom+20:continue
                    bar=next((b for b in local if b['left']<=x<b['right']),None)
                    if bar is None:continue
                    hand=1 if y<(top+bottom)/2 else 0
                    baseline=top+20 if hand else bottom
                    steps=(baseline-y)/2.5
                    assert abs(steps-round(steps))<.03
                    diatonic=(30 if hand else 18)+round(steps)
                    octave,degree=divmod(diatonic,7)
                    bar['heads'].append(dict(x=round(x,3),y=round(y,3),natural=NAMES[degree]+str(octave),
                                            hand=hand,kind=kind,drawing=index))
                for b in local:b['heads'].sort(key=lambda h:(h['x'],h['y']))
                bars+=local
    assert len(bars)==26
    return bars


def pitch_value(name):
    m=re.fullmatch(r'([A-G])([#b]?)(\d)',name)
    assert m,name
    letter,accidental,octave=m.groups()
    pitch=12*(int(octave)+1)+SEMITONES[NAMES.index(letter)]+({'#':1,'b':-1}.get(accidental,0))
    return pitch,letter+octave


def main(pdf,output):
    raw=pdf.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==EXPECTED_SHA,'This transcription is pinned to Ichigo score 3660'
    outlines=read_heads(pdf)
    events=defaultdict(list)
    def add(bar,beat,duration,pitches,hand=1,voice=0,tie=False):
        for name in pitches.split():
            pitch,natural=pitch_value(name)
            events[bar].append(dict(beat=beat,duration=duration,pitch=pitch,spelling=name,natural=natural,
                                    hand=hand,voice=voice,tieToNext=tie))
    def melody(bar,pattern):
        beat=0
        for pitch,duration,*tie in pattern:
            add(bar,beat,duration,pitch,tie=bool(tie and tie[0]));beat+=duration
        assert beat==(6 if bar in (6,14) else 4),(bar,beat)
    def bass(bar,pitches):
        for i,pitch in enumerate(pitches.split()):add(bar,i*.5,.5,pitch,hand=0,voice=1)

    p1=[('G4',1),('G4',.5),('C5',.5),('D5',.5),('D5',.5),('D5',.5),('E5',.5)]
    p2=[('F5',.5),('E5',.5),('D5',.25),('C5',.5),('D5',.25),('E5',1.5),('E5',.5)]
    p3=[('G5',1),('G5',.5),('G5',.5),('E5',.5),('D5',.25),('C5',.25,True),('C5',1)]
    p4=[('D5',.75),('E5',.25),('C5',.5),('D5',.5),('E5',2)]
    p5=[('A4',.5),('A4',.5),('A4',.5),('E5',.5),('D5',.5),('C5',.25),('A4',.25,True),('A4',1)]
    p6=[('G4',.5),('A4',.5),('C5',.5),('B4',.5),('A4',4)]
    for number,pattern in enumerate([p1,p2,p3,p4,p5,p6],1):melody(number,pattern)
    for number in (7,8):bass(number,'C3 G3 C4 G3 D4 G3 C4 G3')
    melody(9,p1);bass(9,'C3 G3 C4 G3 G2 D3 G3 D3')
    melody(10,p2);bass(10,'F2 C3 F3 C3 C3 G3 C4 G3')
    melody(11,[('B4 E5 G5',1),*p3[1:]]);bass(11,'E2 B2 E3 B2 A2 E3 A3 E3')
    melody(12,[*p4[:4],('G#4 B4 E5',2)])
    bass(12,'D3 A3 D4 A3');add(12,2,1,'E3 B3 E4',hand=0,voice=1);add(12,3,1,'E3',hand=0,voice=1)
    melody(13,[*p5[:6],('F4 A4',.25,True),('F4 A4',1)]);bass(13,'A2 E3 A3 E3 D3 A3 D4 A3')
    melody(14,p6)
    for beat,pitch in [(4.5,'E4'),(5,'A4'),(5.5,'C5')]:add(14,beat,.5,pitch,voice=2)
    bass(14,'G2 D3 G3 D3 A2 E3 A3 B3 C4')

    for number in (15,19):
        add(number,0,1,'G4 C5 E5')
        add(number,1,.5,'E5');add(number,1.5,.5,'E5')
        add(number,2,1,'B4 E5',voice=2)
        for beat,pitch in [(2,'G5'),(2.5,'G5'),(3,'E5'),(3.5,'D5')]:add(number,beat,.5,pitch)
        bass(number,'C3 G3 C4 G3 E3 B3 E4 B3')
    for number in (16,20):
        for beat in (0,1):add(number,beat,1,'F4 A4',voice=2)
        for beat,pitch in [(0,'C5'),(.5,'C5'),(1,'C5'),(1.5,'D5')]:add(number,beat,.5,pitch)
        if number==16:add(number,2,2,'G4 C5 E5')
        else:add(number,2,1.5,'G4 C5 E5');add(number,3.5,.5,'C5')
        bass(number,'F2 C3 F3 C3 C3 G3 C4 G3')
    add(17,0,1,'G4 C5 E5');add(17,1,.5,'E5');add(17,1.5,.5,'E5')
    add(17,2,1.5,'B4 E5 G5');add(17,3.5,.5,'G5');bass(17,'C3 G3 C4 G3 E3 B3 E4 B3')
    add(18,0,2,'C5 F5',voice=2)
    for beat,pitch in [(0,'A5'),(.5,'A5'),(1,'G5'),(1.5,'E5')]:add(18,beat,.5,pitch)
    add(18,2,2,'G4 D5',voice=2);add(18,2,1,'C5');add(18,3,.5,'B4');add(18,3.5,.5,'G4')
    bass(18,'F2 C3 F3 C3 G2 D3 G3 D3')
    add(21,0,1,'C5 F5 A5');add(21,1,.5,'A5');add(21,1.5,.5,'B5');add(21,2,1,'C5 E5 G5')
    add(21,3,.25,'E5');add(21,3.25,.25,'D5');add(21,3.5,.5,'C5')
    bass(21,'F2 C3 F3 C3 C3 G3 C4 G3')
    melody(22,[*p4[:4],('G#4 B4 E5',2)])
    bass(22,'D3 A3 D4 A3');add(22,2,2,'E3 B3',hand=0,voice=1)
    melody(23,[('G4',.5),('C5',.5),('Bb4',1.5),('C5',.25),('Bb4',.25),('C5',.25),('Bb4',.25),('Ab4',.5)])
    add(23,0,1,'C3 G3 C4',hand=0,voice=1);add(23,1,3,'Bb2 F3 Bb3',hand=0,voice=1)
    melody(24,[('G4',.5),('C5',.5),('Eb5',1.5),('F5',.25),('Eb5',.25),('F5',.25),('Eb5',.25),('D5',.5)])
    add(24,0,1,'C3 G3 C4',hand=0,voice=1);add(24,1,2,'Ab2 Eb3 Ab3',hand=0,voice=1)
    add(24,3,1,'Bb2 F3 Bb3',hand=0,voice=1)
    melody(25,[('G4',1),('G4',.5),('C5',.5),('D5',.5),('D5',.5),('D5',.5),('D5',.5)])
    add(25,0,4,'C3 G3 C4',hand=0,voice=1);add(26,0,4,'G4 C5 E5')

    annotations={1:['mp; Gently = 75'],6:['fermata on final whole note'],7:['mf'],9:['start repeat; mf'],
                 14:['crescendo into bar 15; lower-voice pickup beneath the held whole note'],15:['f'],
                 22:['diminuendo to mp; fermata'],23:['mf'],24:['diminuendo; fermata; end repeat'],
                 25:['p; ritardando; left-hand fermata'],26:['fermata']}
    output_bars=[]
    for number in range(1,27):
        source_bar=outlines[number-1]
        remaining=source_bar['heads'][:]
        notes=sorted(events[number],key=lambda n:(n['beat'],n['voice'],n['pitch']))
        for note in notes:
            expected_kind='whole' if note['duration']==4 else 'half' if note['duration'] in (2,3) else 'black'
            candidate=next((h for h in remaining if h['hand']==note['hand'] and h['natural']==note['natural'] and h['kind']==expected_kind),None)
            assert candidate is not None,(number,note,remaining)
            remaining.remove(candidate)
            note['sourcePosition']={key:candidate[key] for key in ('x','y','drawing','kind')}
            note['sourcePosition']['page']=source_bar['page']
            note.pop('natural')
            if number<=6:velocity=60
            elif number<=14:velocity=76
            elif number<=21:velocity=96
            elif number==22:velocity=round(96-36*min(1,note['beat']/2))
            elif number==23:velocity=76
            elif number==24:velocity=round(76-28*note['beat']/4)
            else:velocity=48
            if number==14 and note['voice']==2:velocity=round(76+20*(note['beat']-4.5)/1.5)
            note['velocity']=velocity
            assert note['beat']>=0 and note['duration']>0 and note['beat']+note['duration']<=(6 if number in (6,14) else 4)
        assert not remaining,(number,'untranscribed noteheads',remaining)
        output_bars.append(dict(number=number,beats=6 if number in (6,14) else 4,notes=notes,annotations=annotations.get(number,[])))
    result=dict(id='teru_song',title='瑟鲁之歌 · 地海战记',english='Teru’s Song · Tales from Earthsea',
                composer='Hiroko Taniyama · 谷山浩子',arranger='Musicman',sourcePage='https://ichigos.com/sheets/859#s3660',
                sourcePdfSha256=EXPECTED_SHA,sourceId=3660,bpm=75,key='C',meter=[4,4],bars=output_bars,
                barOrder=list(range(1,9))+list(range(9,25))*2+[25,26],
                limitations=['Complete 26-bar published piano edition; bars 9–24 repeat once as printed.',
                             'PDF noteheads are matched one-for-one to their vector positions; rhythms, voices, accidentals and ties are transcribed from the page.',
                             'Dynamics map to explicit MIDI velocities (mp 60, mf 76, f 96, p 48), not a recorded performance.',
                             'Qualitative fermatas and ritardando remain recorded as annotations; no unsupported timing curve is invented.'])
    output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'bars':len(output_bars),'performedBars':len(result['barOrder']),
                      'writtenHeads':sum(len(b['notes']) for b in output_bars),
                      'performedBeats':sum(output_bars[n-1]['beats'] for n in result['barOrder']),
                      'output':str(output)},ensure_ascii=False))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('pdf',type=Path);parser.add_argument('output',type=Path)
    args=parser.parse_args();main(args.pdf,args.output)
