"""Extract Sonygor's complete public piano edition from its vector PDF.

Each pitch, duration, accidental and tie retains a page/glyph/drawing reference.
This extractor is specific to the SHA-pinned Sibelius PDF, not general OMR.
"""
from pathlib import Path
from collections import defaultdict
import argparse
import hashlib
import json
import pymupdf

SHA='7de08b8bf462b316644a22c27e22c34b8aa238908501aad880601b6eef29c13a'
NAMES='CDEFGAB'
SEMITONES=[0,2,4,5,7,9,11]


def transcribe(path):
    assert hashlib.sha256(path.read_bytes()).hexdigest()==SHA
    bars=[]
    all_heads=[]
    all_curves=[]
    issues=[]
    with pymupdf.open(path) as doc:
        for pi,page in enumerate(doc):
            drawings=page.get_drawings()
            glyphs=[]
            for trace in page.get_texttrace():
                for code,gid,origin,bbox in trace['chars']:
                    glyphs.append(dict(c=chr(code),x=origin[0],y=origin[1],font=trace['font'],gid=gid,index=len(glyphs)))
            systems=defaultdict(list)
            for di,d in enumerate(drawings):
                r=d['rect']
                if r.width<.1 and 60<r.height<75:
                    systems[round(r.y0,2),round(r.y1,2)].append(r.x0)
            stems=[(di,d['rect']) for di,d in enumerate(drawings)
                   if d['rect'].width<.1 and 8<d['rect'].height<45]
            beams=[(di,d) for di,d in enumerate(drawings) if d['type']=='f'
                   and d['rect'].width>4 and d['rect'].height<12 and all(it[0]=='l' for it in d['items'])]
            for si,((top,bottom),xs) in enumerate(sorted(systems.items())):
                boundaries=[]
                for x in sorted(xs):
                    if boundaries and x-boundaries[-1]<5:boundaries[-1]=x
                    else:boundaries.append(x)
                local=[dict(number=len(bars)+i+1,page=pi+1,system=si,left=boundaries[i],right=boundaries[i+1],beats=3,notes=[],rests=[])
                       for i in range(len(boundaries)-1)]
                # Neighbouring systems are over 100 points apart. Ledger notes
                # remain closest to the correct grand staff in this edition.
                system_glyphs=[g for g in glyphs if min(systems,key=lambda s:max(s[0]-g['y'],g['y']-s[1],0))==(top,bottom)]
                heads=[]
                for g in system_glyphs:
                    if g['font']!='OpusStd' or g['c'] not in ('œ','˙','w'):continue
                    hand=1 if g['y']<(top+bottom)/2 else 0
                    baseline=top+19.842 if hand else bottom
                    steps=(baseline-g['y'])/2.48025
                    assert abs(steps-round(steps))<.01,(pi,g,steps)
                    natural=(30 if hand else 18)+round(steps)
                    octave,degree=divmod(natural,7)
                    candidates=[]
                    for di,r in stems:
                        for direction,sx,sy in [('up',g['x']+6.665,g['y']-.775),('down',g['x']+.155,g['y']+.775)]:
                            distance=abs(r.x0-sx)+max(r.y0-sy,sy-r.y1,0)
                            # Seconds in a chord can put a head on the other side.
                            if distance<.35:candidates.append((distance,di,r,direction))
                    assert candidates,(pi,g,'missing stem')
                    _,di,stem,direction=min(candidates)
                    flags=[f for f in system_glyphs if f['font']=='OpusStd' and f['c'] in ('j','J')
                           and abs(f['x']-stem.x0)<.35 and min(abs(f['y']-stem.y0),abs(f['y']-stem.y1))<6]
                    attached_beams=[bi for bi,b in beams if b['rect'].x0-.3<=stem.x0<=b['rect'].x1+.3
                                    and (b['rect'].y0-.3<=stem.y0<=b['rect'].y1+.3 or b['rect'].y0-.3<=stem.y1<=b['rect'].y1+.3)]
                    duration=2 if g['c']=='˙' else .5 if flags or attached_beams else 1
                    dots=[f for f in system_glyphs if f['font']=='OpusSpecialStd' and f['c']=='™'
                          and 6<f['x']-g['x']<13 and abs(f['y']-g['y'])<2.5]
                    if dots:duration*=1.5
                    bar=next((b for b in local if b['left']<=g['x']<b['right']),None)
                    assert bar,(pi,g)
                    head=dict(x=g['x'],y=g['y'],natural=NAMES[degree]+str(octave),naturalMidi=12*(octave+1)+SEMITONES[degree],
                              duration=duration,hand=hand,voice=0 if hand else 1,stem=di,direction=direction,
                              onsetX=stem.x0-(6.665 if direction=='up' else .155),
                              sourcePosition=dict(page=pi+1,glyph=g['index'],x=round(g['x'],4),y=round(g['y'],4),stemDrawing=di,
                                                  flagGlyphs=[f['index'] for f in flags],beamDrawings=attached_beams,dotGlyphs=[f['index'] for f in dots]))
                    head['bar']=bar['number']
                    if bar['number']<=8 and not hand and natural==19:head['voice']=2
                    heads.append(head);bar['notes'].append(head);all_heads.append(head)
                for g in system_glyphs:
                    if g['font']!='OpusStd' or g['c'] not in ('Œ','‰','∑'):continue
                    bar=next((b for b in local if b['left']<=g['x']<b['right']),None)
                    assert bar
                    hand=1 if g['y']<(top+bottom)/2 else 0
                    duration={'Œ':1,'‰':.5,'∑':3}[g['c']]
                    if any(f['font']=='OpusSpecialStd' and f['c']=='™' and 3<f['x']-g['x']<13 and abs(f['y']-g['y'])<2.5 for f in system_glyphs):duration*=1.5
                    bar['rests'].append(dict(onsetX=g['x'],duration=duration,wholeBar=g['c']=='∑',hand=hand,
                                             sourcePosition=dict(page=pi+1,glyph=g['index'])))
                # Accidentals reset every bar; the key signature has F/C/G sharp.
                for bar in local:
                    stem_groups=defaultdict(list)
                    for head in bar['notes']:stem_groups[head['stem']].append(head)
                    for stem_id,chord in stem_groups.items():
                        stem=drawings[stem_id]['rect']
                        up=min(n['y'] for n in chord)-stem.y0>stem.y1-max(n['y'] for n in chord)
                        duration=max(n['duration'] for n in chord)
                        for head in chord:
                            head['onsetX']=stem.x0-(6.665 if up else .155)
                            head['duration']=duration
                    for rest in bar['rests']:
                        if rest['wholeBar']:rest['onsetX']=min(n['onsetX'] for n in bar['notes'])
                    accidentals={}
                    for head in sorted(bar['notes'],key=lambda n:(n['onsetX'],n['y'])):
                        printed=[g for g in system_glyphs if g['font']=='OpusStd' and g['c'] in '#bn'
                                 and bar['left']<g['x']<head['x'] and 2<head['x']-g['x']<14 and abs(g['y']-head['y'])<.2]
                        if printed:
                            acc=max(printed,key=lambda g:g['x'])
                            accidentals[head['natural']]={'#':1,'b':-1,'n':0}[acc['c']]
                            head['printedAccidental']={'#':'sharp','b':'flat','n':'natural'}[acc['c']]
                            head['sourcePosition']['accidentalGlyph']=acc['index']
                        alter=accidentals.get(head['natural'],1 if head['natural'][0] in 'FCG' else 0)
                        head['pitch']=head['naturalMidi']+alter
                        head['spelling']=head['natural'][0]+({1:'#',-1:'b',0:''}[alter])+head['natural'][1:]
                    events=sorted(bar['notes']+bar['rests'],key=lambda n:n['onsetX'])
                    clusters=[]
                    for e in events:
                        if clusters and abs(e['onsetX']-clusters[-1][0]['onsetX'])<.5:clusters[-1].append(e)
                        else:clusters.append([e])
                    endings=[];beat=0
                    for ci,cluster in enumerate(clusters):
                        if ci:
                            remaining=[t for t in endings if t>beat+.00001]
                            if not remaining:issues.append((bar['number'],'no ongoing event',ci));break
                            beat=min(remaining)
                        for e in cluster:e['beat']=beat;endings.append(beat+e['duration'])
                    if any('beat' not in e for e in events) or max(endings)!=3:
                        issues.append((bar['number'],'measure span',max(endings),[(round(c[0]['onsetX'],2),[(n.get('beat'),n['duration'],n.get('natural','rest')) for n in c]) for c in clusters]))
                for di,d in enumerate(drawings):
                    if d['type']!='fs' or not d['items'] or d['items'][0][0]!='c':continue
                    start,end=d['items'][0][1],d['items'][0][-1]
                    if top-30<start.y<bottom+30:
                        all_curves.append(dict(page=pi+1,system=si,drawing=di,start=[start.x,start.y],end=[end.x,end.y],left=boundaries[0],right=boundaries[-1]))
                bars+=local
    assert len(bars)==206,len(bars)
    assert not issues,issues
    for note in all_heads:note['absoluteBeat']=(note['bar']-1)*3+note['beat']
    tie_options=[];continuations=[]
    for curve in all_curves:
        options=[]
        for start in all_heads:
            if start['sourcePosition']['page']!=curve['page'] or not .3<curve['start'][0]-start['x']<25 or abs(curve['start'][1]-start['y'])>6:continue
            for end in all_heads:
                if end['hand']!=start['hand'] or end['natural']!=start['natural'] or abs(end['absoluteBeat']-start['absoluteBeat']-start['duration'])>1e-6:continue
                same=end['sourcePosition']['page']==curve['page'] and bars[end['bar']-1]['system']==curve['system']
                if (same and -10<curve['end'][0]-end['x']<10 and abs(curve['end'][1]-end['y'])<6) or (not same and curve['right']-curve['end'][0]<3):
                    cost=abs(curve['start'][1]-start['y'])+(abs(curve['end'][1]-end['y']) if same else 0)
                    options.append((cost,start,end))
        if options:tie_options.append((curve,sorted(options,key=lambda item:item[0])))
        else:
            assert abs(curve['start'][0]-86.4987259)<.01,('unmatched interior curve',curve)
            continuations.append(curve)
    used=set();tie_pairs=[]
    for curve,options in sorted(tie_options,key=lambda item:(len(item[1]),item[1][0][0])):
        valid=[(cost,start,end) for cost,start,end in options if (id(start),id(end)) not in used]
        assert valid,('duplicate tie',curve)
        _,start,end=valid[0];used.add((id(start),id(end)))
        start['tieToNext']=True;end['tieFromPrevious']=True
        start['sourcePosition']['tieDrawing']=curve['drawing']
        tie_pairs.append((start,end,curve))
    for start,end,curve in sorted(tie_pairs,key=lambda item:item[0]['absoluteBeat']):
        if start['pitch']!=end['pitch']:
            assert 'printedAccidental' not in end,('conflicting tied accidental',start,end)
            end['pitch']=start['pitch'];end['spelling']=start['spelling']
            end['sourcePosition']['accidentalCarriedByTie']=True
    for curve in continuations:
        options=[(abs(curve['end'][1]-end['y']),end) for start,end,previous in tie_pairs
                 if end['sourcePosition']['page']==curve['page'] and bars[end['bar']-1]['system']==curve['system']
                 and end['beat']==0 and -10<curve['end'][0]-end['x']<10 and abs(curve['end'][1]-end['y'])<6]
        assert options,('unmatched continuation',curve)
        _,end=min(options,key=lambda item:item[0]);end['sourcePosition']['incomingTieDrawing']=curve['drawing']
    # Keep separate inner voices only where overlapping written durations need
    # them. A voice never changes hands, including across tied barlines.
    for b in bars:
        for hand in (0,1):
            groups=defaultdict(list)
            for n in b['notes']:
                if n['hand']==hand:groups[n['beat'],n['duration'],n['stem']].append(n)
            ends={}
            for (beat,duration,stem),chord in sorted(groups.items(),key=lambda item:(item[0][0],item[0][1])):
                voice=next(v for v in ([0,2,4] if hand else [1,3,5]) if ends.get(v,0)<=beat)
                for n in chord:n['voice']=voice;n['velocity']=76
                ends[voice]=beat+duration
    # Tie merging is based on written identity and hand, independent of which
    # voice carries the continuation when a secondary voice becomes monophonic.
    assert len(tie_pairs)==215 and len(continuations)==19
    return dict(id='fine_on_the_outside',title='Fine On The Outside · 记忆中的玛妮',english='Fine On The Outside · When Marnie Was There',
                composer='Priscilla Ahn',arranger='Sonygor',sourcePage='https://sonygor.blogspot.com/2015/04/6-fine-on-outside-priscilla-ahn-piano.html',
                sourcePdfSha256=SHA,key='A',meter=[6,8],bpm=100,tempoOrigin='Declared rendering tempo; the published PDF has no numerical tempo.',
                bars=bars,curves=all_curves,tieByHand=True,tieCount=len(tie_pairs),incomingTieSegments=len(continuations),issues=issues,
                limitations=['Complete 206-bar Sonygor piano arrangement; no claim of an official composer edition.',
                             'The PDF specifies no numerical tempo or dynamics; playback uses declared quarter=100 and fixed velocity=76.',
                             'All 1,611 printed noteheads retain their PDF glyph coordinates; all 234 tie segments are accounted for.',
                             'No sustain-pedal or expressive timing was invented; no audition performed.'])


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('pdf',type=Path);parser.add_argument('output',type=Path)
    args=parser.parse_args();data=transcribe(args.pdf)
    args.output.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(dict(bars=len(data['bars']),heads=sum(len(b['notes']) for b in data['bars']),issues=data['issues']),ensure_ascii=False))
