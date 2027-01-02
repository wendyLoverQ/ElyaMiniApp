"""Turn an audited PDF-score transcription into MusicXML, MIDI and runtime score.

Run with -I from outside downloaded input directories. No PDF code is executed.
Only explicitly configured identifiers can write packaged output files.
"""
from pathlib import Path
from collections import defaultdict
import argparse
import hashlib
import json
import math
import re
import runpy
import tempfile
import xml.etree.ElementTree as ET
import mido

ROOT=Path(__file__).resolve().parents[1]
PPQ=960
PROFILES={
    'teru_song': {'pdf':'teru_song-ichigos-3660.pdf','sha':'41782d6bee304277f503997ec0018c69be0d79e67b0329f07d398fb5b4f61fb1'},
    'journey_flight': {'pdf':'journey_flight-ichigos-3147.pdf','sha':'42e4f078fe74822229f7c5b669182fc8ffee1d449147d216044dbdc6eaeafa68'},
    'fine_on_the_outside': {'pdf':'fine-on-the-outside-sonygor.pdf','sha':'7de08b8bf462b316644a22c27e22c34b8aa238908501aad880601b6eef29c13a'},
    'earwig_opening': {'pdf':'earwig-opening-domaeno.pdf','sha':'f7105aaec541cedb976dd50cf963f82cfc4efe15b8d1c3037abde8e58ce424e8'},
}


def child(parent,tag,text=None,**attrs):
    node=ET.SubElement(parent,tag,{k.replace('_','-'):str(v) for k,v in attrs.items()})
    if text is not None:node.text=str(text)
    return node


def render_musicxml(data,config,target):
    score=ET.Element('score-partwise',version='4.0')
    child(child(score,'work'),'work-title',config['english'])
    identity=child(score,'identification')
    child(identity,'creator',config['composer'],type='composer');child(identity,'creator',config['arranger'],type='arranger')
    child(identity,'source',config['page'])
    partlist=child(score,'part-list');p=child(partlist,'score-part',id='P1');child(p,'part-name','Piano')
    part=child(score,'part',id='P1')
    two_hands=any(n.get('hand',1)==0 for b in data['bars'] for n in b['notes'] if n.get('pitch') is not None)
    previous_meter=None
    for b in data['bars']:
        beats=b.get('beats',4);measure=child(part,'measure',number=b['number'])
        if b['number']==1 or beats!=previous_meter:
            attributes=child(measure,'attributes')
            if b['number']==1:
                child(attributes,'divisions',PPQ)
                key=child(attributes,'key');child(key,'fifths',{'C':0,'D':2,'A':3}[data['key']])
            denominator=data.get('meter',[4,4])[1]
            time=child(attributes,'time');child(time,'beats',round(beats*denominator/4));child(time,'beat-type',denominator)
            if b['number']==1:
                child(attributes,'staves',2 if two_hands else 1)
                clef=child(attributes,'clef',number=1);child(clef,'sign','G');child(clef,'line',2)
                if two_hands:
                    clef=child(attributes,'clef',number=2);child(clef,'sign','F');child(clef,'line',4)
            previous_meter=beats
        if b['number']==1:
            direction=child(measure,'direction');metronome=child(child(direction,'direction-type'),'metronome')
            child(metronome,'beat-unit','quarter');child(metronome,'per-minute',data['bpm'])
            child(direction,'sound',tempo=data['bpm'])
        for annotation in b.get('annotations',[]):
            text=annotation if isinstance(annotation,str) else annotation.get('text',annotation.get('type',''))
            if text:child(child(child(measure,'direction'),'direction-type'),'words',text)
        if any(section['start']==b['number'] for section in data.get('repeatSections',[])):
            child(child(measure,'barline',location='left'),'repeat',direction='forward')
        by_voice=defaultdict(list)
        for note in b['notes']:
            if note.get('pitch') is not None:by_voice[note.get('voice',0)].append(note)
        by_voice.setdefault(0,[])
        if two_hands:by_voice.setdefault(1,[])
        for vi,(voice,notes) in enumerate(sorted(by_voice.items())):
            if vi:child(child(measure,'backup'),'duration',round(beats*PPQ))
            hand=notes[0].get('hand',1) if notes else (0 if voice==1 else 1)
            staff=2 if two_hands and hand==0 else 1
            cursor=0
            groups=defaultdict(list)
            for note in notes:groups[note['beat'],note['duration']].append(note)
            def rest(length):
                n=child(measure,'note');child(n,'rest');child(n,'duration',round(length*PPQ));child(n,'voice',voice+1);child(n,'staff',staff)
            for (beat,duration),chord in sorted(groups.items()):
                assert beat>=cursor-1e-7,(b['number'],voice,beat,cursor)
                if beat>cursor+1e-7:rest(beat-cursor)
                for ni,note in enumerate(chord):
                    n=child(measure,'note')
                    if ni:child(n,'chord')
                    spelling=note.get('spelling')
                    if not spelling:
                        pitch=note['pitch'];spell=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'][pitch%12]+str(pitch//12-1)
                        spelling=spell
                    match=re.fullmatch(r'([A-G])([#b]?)(-?\d)',spelling)
                    assert match,spelling
                    step,accidental,octave=match.groups();p=child(n,'pitch');child(p,'step',step)
                    if accidental:child(p,'alter',1 if accidental=='#' else -1)
                    child(p,'octave',octave);child(n,'duration',round(duration*PPQ))
                    if note.get('tieFromPrevious'):child(n,'tie',type='stop')
                    if note.get('tieToNext'):child(n,'tie',type='start')
                    child(n,'voice',voice+1)
                    types={.0625:('64th',0),.125:('32nd',0),.25:('16th',0),.5:('eighth',0),.75:('eighth',1),1:('quarter',0),1.5:('quarter',1),2:('half',0),3:('half',1),4:('whole',0),6:('whole',1)}
                    tuplet='tupletGlyph' in note.get('sourcePosition',{})
                    written_duration=duration*1.5 if tuplet else duration
                    assert written_duration in types,('unsupported written duration',written_duration)
                    kind,dots=types[written_duration];child(n,'type',kind)
                    for _ in range(dots):child(n,'dot')
                    printed=note.get('printedAccidental')
                    if printed in ('sharp','flat','natural'):child(n,'accidental',printed)
                    if tuplet:
                        modification=child(n,'time-modification');child(modification,'actual-notes',3);child(modification,'normal-notes',2)
                    child(n,'staff',staff)
                    if note.get('tieFromPrevious') or note.get('tieToNext') or note.get('staccato'):
                        notation=child(n,'notations')
                        if note.get('tieFromPrevious'):child(notation,'tied',type='stop')
                        if note.get('tieToNext'):child(notation,'tied',type='start')
                        if note.get('staccato'):child(child(notation,'articulations'),'staccato')
                cursor=beat+duration
            if cursor<beats-1e-7:rest(beats-cursor)
        if any(section['end']==b['number'] for section in data.get('repeatSections',[])):
            child(child(measure,'barline',location='right'),'repeat',direction='backward')
    ET.indent(score)
    ET.ElementTree(score).write(target,encoding='utf-8',xml_declaration=True)


def prepare(identifier,pdf,transcription):
    profile=PROFILES[identifier]
    pdfbytes=pdf.read_bytes();assert hashlib.sha256(pdfbytes).hexdigest()==profile['sha']
    data=json.loads(transcription.read_text())
    module=runpy.run_path(str(ROOT/'scripts/prepare_ghibli.py'),run_name='score_importer')
    config=module['CATALOG'][identifier]
    source_dir=ROOT/'sources/ghibli';source_dir.mkdir(parents=True,exist_ok=True)
    pdf_dest=source_dir/profile['pdf']
    trans_dest=source_dir/f'{identifier}-transcription.json'
    assert not pdf_dest.exists() and not trans_dest.exists(),'Refuse to overwrite an existing source archive'
    pdf_dest.write_bytes(pdfbytes)
    if isinstance(data.get('source'),dict):data['source']['pdfPath']=str(pdf_dest.relative_to(ROOT))
    data['sourcePdfSha256']=profile['sha']
    data['id']=identifier
    if identifier=='teru_song':data['repeatSections']=[{'start':9,'end':24,'times':2}]
    bars={b['number']:b for b in data['bars']}
    order=data.get('barOrder',list(bars));events=[];pending={};offset=0;meter_events=[];previous_meter=None
    for performance_bar,written_bar in enumerate(order,1):
        bar=bars[written_bar];beats=bar.get('beats',4)
        if previous_meter!=beats:meter_events.append((offset,int(beats)));previous_meter=beats
        for note in sorted(bar['notes'],key=lambda n:(n['beat'],n.get('voice',0),n.get('pitch') or 0)):
            if note.get('pitch') is None:continue
            assert 21<=note['pitch']<=108 and note['duration']>0
            assert note['beat']>=0 and note['beat']+note['duration']<=beats+1e-7
            voice=note.get('voice',0)
            key=(note.get('hand',1),note['pitch']) if data.get('tieByHand') else (note.get('hand',1),voice,note['pitch'])
            start=offset+note['beat'];end=start+note['duration']
            reference={'writtenBar':written_bar,'performanceBar':performance_bar,'beatInBar':note['beat'],
                       'sourcePosition':note.get('sourcePosition',note.get('source')),'writtenDuration':note['duration']}
            if key in pending:
                event=pending.pop(key)
                if data.get('tieByHand'):assert note.get('tieFromPrevious'),('Unexpected tie continuation',note)
                assert abs(event['end']-start)<1e-7,(identifier,key,event,start)
                event['end']=end;event['sources'].append(reference);note['tieFromPrevious']=True
            else:
                event={'start':start,'end':end,'pitch':note['pitch'],'velocity':note.get('velocity',76),
                       'hand':note.get('hand',1),'voice':voice,'sources':[reference]}
                events.append(event)
            if note.get('tieToNext'):pending[key]=event
        offset+=beats
    assert not pending,'Unresolved tie at end of score'
    events.sort(key=lambda n:(n['start'],n['pitch'],n['hand'],n['voice']))
    data['performedNotes']=events;data['performedBeats']=offset;data['barOrder']=order
    trans_dest.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    midi=mido.MidiFile(type=1,ticks_per_beat=PPQ)
    conductor=mido.MidiTrack();midi.tracks.append(conductor)
    meta=[(0,mido.MetaMessage('set_tempo',tempo=mido.bpm2tempo(data['bpm']))),
          (0,mido.MetaMessage('key_signature',key=data['key']))]
    denominator=data.get('meter',[4,4])[1]
    meta.extend((round(beat*PPQ),mido.MetaMessage('time_signature',numerator=round(meter*denominator/4),denominator=denominator)) for beat,meter in meter_events)
    tick=0
    for when,message in sorted(meta,key=lambda item:item[0]):
        conductor.append(message.copy(time=when-tick));tick=when
    conductor.append(mido.MetaMessage('end_of_track',time=round(offset*PPQ)-tick))
    for voice in sorted({n['voice'] for n in events}):
        assert 0<=voice<9
        track=mido.MidiTrack();midi.tracks.append(track)
        hand=next(n['hand'] for n in events if n['voice']==voice)
        track.append(mido.MetaMessage('track_name',name=('Right' if hand else 'Left')+' hand, voice '+str(voice)))
        track.append(mido.Message('program_change',channel=voice,program=0,time=0))
        scheduled=[]
        for n in events:
            if n['voice']!=voice:continue
            scheduled.append((round(n['start']*PPQ),1,mido.Message('note_on',channel=voice,note=n['pitch'],velocity=n['velocity'])))
            scheduled.append((round(n['end']*PPQ),0,mido.Message('note_off',channel=voice,note=n['pitch'],velocity=0)))
        tick=0
        for when,_,message in sorted(scheduled,key=lambda item:(item[0],item[1],item[2].note)):
            track.append(message.copy(time=when-tick));tick=when
        track.append(mido.MetaMessage('end_of_track',time=round(offset*PPQ)-tick))
    work=Path(tempfile.mkdtemp(prefix='ghibli-generated-midi.'))
    midi_path=work/f'{identifier}.mid';midi.save(midi_path)
    module['import_song'](identifier,midi_path)
    xml_path=ROOT/'scores'/f'{identifier}.musicxml';assert not xml_path.exists()
    render_musicxml(data,config,xml_path)
    print(json.dumps({'id':identifier,'sourceHeads':sum(sum(n.get('pitch') is not None for n in b['notes']) for b in bars.values()),
                      'performedNotes':len(events),'performedBars':len(order),'beats':offset,'bpm':data['bpm'],
                      'musicxml':str(xml_path)},ensure_ascii=False))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('id',choices=PROFILES);parser.add_argument('pdf',type=Path);parser.add_argument('transcription',type=Path)
    args=parser.parse_args();prepare(args.id,args.pdf,args.transcription)
