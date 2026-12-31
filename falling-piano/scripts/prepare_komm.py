"""TRAE / GPT-6 / 模型 ID 无法确认: import AuraDj's complete ensemble score.

Every pitched staff is retained except the linked guitar TAB duplicate.
Percussion is not repitched as piano. Ties and tuplets use exact fractions.
"""
from pathlib import Path
from fractions import Fraction as F
from collections import Counter, defaultdict
import xml.etree.ElementTree as ET
import json, math, zipfile, hashlib
import mido

ROOT=Path(__file__).resolve().parents[1]
path=ROOT/'sources/komm-aura-complete.mscz'
with zipfile.ZipFile(path) as package:
    files=[n for n in package.namelist() if n.endswith('.mscx')]
    assert len(files)==1
    score=ET.fromstring(package.read(files[0])).find('Score')
assert not score.findall('.//Jump') and not score.findall('.//startRepeat') and not score.findall('.//endRepeat')
durations={'long':16,'breve':8,'whole':4,'half':2,'quarter':1,'eighth':F(1,2),'16th':F(1,4),'32nd':F(1,8),'64th':F(1,16),'128th':F(1,32)}
bars=[];beat=F(0)
for m in score.find('Staff').findall('Measure'):
    length=F(m.get('len','4/4'))*4
    bars.append([beat,length]);beat+=length
tempos={};keys={};raw=[];stats=Counter();lyrics=[];grace=[];dynamics=[];ottavas=[]
selected={1,2,3,4,5,6,7,8,10,11,16,17,18,19,20,21}
for staff in score.findall('Staff'):
    sid=int(staff.get('id'))
    if sid not in selected:continue
    velocity=80
    for mi,measure in enumerate(staff.findall('Measure')):
        base,barlen=bars[mi]
        for vi,voice in enumerate(measure.findall('voice')):
            pos=F(0);stack=[];graces=[]
            for el in voice:
                tag=el.tag
                if tag=='location':
                    assert el.find('measures') is None
                    pos+=F(el.findtext('fractions','0'))*4
                elif tag=='Tuplet':
                    stack.append(F(int(el.findtext('normalNotes')),int(el.findtext('actualNotes'))));stats['tuplets']+=1
                elif tag=='endTuplet':stack.pop()
                elif tag=='Tempo':tempos[base+pos]=round(float(el.findtext('tempo'))*60,3)
                elif tag=='KeySig' and sid==1:keys[base+pos]=int(el.findtext('concertKey'))
                elif tag=='Dynamic':
                    velocity=int(el.findtext('velocity','80'));velocity=80 if velocity<1 else velocity
                    dynamics.append([sid,float(base+pos),velocity])
                elif tag=='Spanner' and el.get('type')=='Ottava' and el.find('next') is not None:
                    loc=el.find('next/location');endmi=mi+int(loc.findtext('measures','0'))
                    end=bars[endmi][0]+pos+F(loc.findtext('fractions','0'))*4
                    typ=el.findtext('Ottava/subtype');ottavas.append([sid,vi,float(base+pos),float(end),typ])
                elif tag in ('Chord','Rest'):
                    typ=el.findtext('durationType');dots=int(el.findtext('dots','0'))
                    length=F(el.findtext('duration'))*4 if typ=='measure' else F(durations[typ])*(2-F(1,2)**dots)*math.prod(stack)
                    assert 0<=pos and pos+length<=barlen,(sid,mi,vi,float(pos),float(length),float(barlen))
                    if tag=='Chord':
                        isgrace=any(el.find(t) is not None for t in ('appoggiatura','acciaccatura'))
                        chord=[]
                        for note in el.findall('Note'):
                            pitch=int(note.findtext('pitch'))
                            stat={'beat':float(base+pos),'length':float(length),'pitch':pitch,'velocity':velocity,'staff':sid,'voice':vi,'measure':mi,'grace':isgrace,
                                  'tiePrev':note.find("Spanner[@type='Tie']/prev") is not None,'tieNext':note.find("Spanner[@type='Tie']/next") is not None}
                            stat['nextVoice']=vi+int(note.findtext("Spanner[@type='Tie']/next/location/voices",'0'))
                            stat['tuplet']=bool(stack)
                            stat['dead']=note.find('dead') is not None
                            adjustment=int(note.findtext('velocity','0'))
                            stat['velocity']=max(1,min(127,velocity+adjustment))
                            chord.append(stat);stats['rawNotes']+=1
                        if isgrace:
                            graces.extend(chord);continue
                        if graces:
                            size=min(.125,float(length)/4)
                            for i,g in enumerate(graces):g.update(beat=float(base+pos)-size*(len(graces)-i),length=size);raw.append(g)
                            stats['graceNotes']+=len(graces);graces=[]
                        arp=el.find('Arpeggio')
                        if arp is not None:
                            stats['arpeggios']+=1
                            direction=-1 if arp.findtext('subtype')=='2' else 1
                            for i,n in enumerate(sorted(chord,key=lambda n:direction*n['pitch'])):
                                delay=min(.1,float(length)/max(2,len(chord)*3))*i
                                n['beat']+=delay;n['length']-=delay
                        trem=el.find('TremoloSingleChord')
                        if trem is not None:
                            stats['tremolos']+=1;rate={'r8':.5,'r16':.25,'r32':.125}[trem.findtext('subtype')]
                            for n in chord:n['tremoloRate']=rate
                            raw.extend(chord)
                        else:raw.extend(chord)
                        for lyric in el.findall('Lyrics'):
                            lyrics.append([float(base+pos),sid,''.join(lyric.find('text').itertext()) if lyric.find('text') is not None else ''])
                    pos+=length
            assert not stack and not graces
raw.sort(key=lambda n:(n['beat'],n['staff'],n['voice'],n['pitch']))
joined=[];pending={}
for n in raw:
    key=(n['staff'],n['voice'],n['pitch'])
    if n['tiePrev']:
        assert key in pending,('missing tie',n)
        p=pending.pop(key)
        assert abs(p['beat']+p['length']-n['beat'])<1e-5,('nonadjacent tie',p,n)
        p['length']+=n['length'];stats['joinedTies']+=1
    else:
        assert key not in pending,('unclosed tie',n)
        p=n.copy();joined.append(p)
    if n['tieNext']:pending[n['staff'],n['nextVoice'],n['pitch']]=p
assert not pending
result=dict(bars=[[float(b),float(l)] for b,l in bars],notes=joined,tempos=[[float(b),t] for b,t in sorted(tempos.items())],keys=[[float(b),k] for b,k in sorted(keys.items())],stats=dict(stats),ottavas=ottavas,lyrics=lyrics,dynamics=dynamics)
assert stats['rawNotes']==18783 and stats['joinedTies']==358
assert len(joined)==18425 and len(bars)==147
(ROOT/'sources/komm-voices.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')

def swung(b):
    if b>=574:return b
    base=math.floor((b+1e-8)*2)/2;x=b-base
    return base+x*1.32 if x<=.25 else base+.33+(x-.25)*.68

def source_seconds(b):
    total=0
    for i,(start,bpm) in enumerate(result['tempos']):
        end=result['tempos'][i+1][0] if i+1<len(result['tempos']) else b
        if b>start:total+=(min(end,b)-start)*60/bpm
    return total

timing=json.loads((ROOT/'sources/komm-timing.json').read_text())
assert timing['scoreSha256']==hashlib.sha256(path.read_bytes()).hexdigest()
scale,offset=timing['affineSeconds']
def seconds(b):
    # Opening rest is measured separately; all later tempo changes come from
    # the score. No terminal anchor is forced to the recording file length.
    return (source_seconds(2)*scale+offset)*b/2 if b<=2 else source_seconds(b)*scale+offset

combined={}
for n in joined:
    rate=n.get('tremoloRate',n['length'])
    for j in range(math.ceil(n['length']/rate-1e-8)):
        a=n['beat']+j*rate;b=min(n['beat']+n['length'],a+rate)
        played_a,played_b=(a,b) if n['tuplet'] or n['grace'] else (swung(a),swung(b))
        # One piano cannot stack separate unison strings at the same pitch.
        # Keep every distinct onset/pitch; merge exact orchestral doublings.
        key=(round(played_a,6),n['pitch'])
        factor=1 if n['staff'] in (1,2,3,4,5,6,16) else .72
        velocity=max(1,round(n['velocity']*(.30 if n['dead'] else factor)))
        item=combined.get(key)
        if item is None:
            combined[key]=dict(a=played_a,b=played_b,pitch=n['pitch'],velocity=velocity,na=a,nb=b,staves={n['staff']})
        else:
            item['b']=max(item['b'],played_b);item['nb']=max(item['nb'],b)
            item['velocity']=max(item['velocity'],velocity);item['staves'].add(n['staff'])
events=sorted(combined.values(),key=lambda n:(n['a'],n['pitch']))
notes=[];written=[]
for n in events:
    hand=1 if (n['pitch']>=60 or n['staves'] & {1,2,3,5,7,16}) and not n['staves']<={6,11,20,21} else 0
    notes.append([round(n['a'],6),round(n['b']-n['a'],6),n['pitch'],n['velocity'],hand])
    written.append([round(n['na'],6),round(n['nb']-n['na'],6)])
assert all(21<=n[2]<=108 and n[1]>0 for n in notes)
tonics={-2:'Bb',-3:'Eb'}
tempo_map=[]
for i,(a,bpm) in enumerate(result['tempos']):
    if a==0:tempo_map.append([0,120/seconds(2)])
    else:tempo_map.append([a,bpm/scale])
song=dict(id='komm',title='来吧，甜蜜的死亡',english='Komm, süsser Tod',composer='Shiro Sagisu · 鷺巣詩郎',
          arranger='AuraDj · complete ensemble transcription, piano reduction',source=timing['sourceUrl'],
          scoreRevision='komm-complete-1',bpm=tempo_map[0][1],meter=[4,4],key='Bb',tempoMap=tempo_map,
          meterMap=[[0,4,4]],keyMap=[[b,tonics[k]] for b,k in result['keys']],barMap=result['bars'][:-1],
          scoreOffsetBeats=0,notationReleaseBeats=0,notationDurationBeats=579,durationBeats=max(n[0]+n[1] for n in notes),
          sourceLeadInBeats=0,notes=notes,notationNotes=written,
          timingMethod='Complete source tempo/16th swing plus measured affine recording drift; no end padding',
          sourceStatistics=dict(stats,playedNotes=len(notes),pitchedStaves=sorted(selected)))
(ROOT/'scores/komm.json').write_text(json.dumps(song,ensure_ascii=False,separators=(',',':'))+'\n')
from prepare_midi import write_midi
write_midi(song,ROOT/'scores/komm.mid')
print(f'Komm: {len(notes)} piano attacks, 146 measures, {seconds(song["durationBeats"]):.3f}s; source {stats["rawNotes"]} pitched notes')
