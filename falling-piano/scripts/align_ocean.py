"""TRAE / GPT-6 / 模型 ID 无法确认: optional offline reference alignment.

Usage: python scripts/align_ocean.py /path/to/original-reference.mp3
Requires numpy, scipy, librosa. Reference audio is never copied into the app.
"""
from pathlib import Path
import json,argparse
import numpy as np
from scipy.ndimage import maximum_filter1d
import librosa

parser=argparse.ArgumentParser();parser.add_argument('reference',type=Path);args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
s=json.loads((root/'scores/ocean.json').read_text());old=json.loads((root/'sources/ocean-alignment-seed.json').read_text());anchors=np.array(old['anchors'])
import hashlib
assert hashlib.sha256(args.reference.read_bytes()).hexdigest()==old['referenceSha256']
y,sr=librosa.load(args.reference,sr=22050)
cqt=np.abs(librosa.cqt(y,sr=sr,hop_length=512,fmin=librosa.note_to_hz('A0'),n_bins=88));dt=512/22050
log=np.log1p(cqt*10); flux=np.maximum(0,np.diff(log,axis=1,prepend=log[:,:1])); flux=maximum_filter1d(flux,3,axis=1)
# Individual fundamental attacks, not only chroma or bar boundaries.
scale=np.maximum(np.quantile(flux,.985,axis=1),.10)
salience=np.minimum(flux/scale[:,None],3)
groups={}
for beat,length,pitch,velocity,hand in s['notes']:groups.setdefault(round(beat,6),[]).append(pitch-21)
beats=np.array(sorted(groups));expected=np.interp(beats,anchors[:,0],anchors[:,1])
states=[];costs=[];parents=[]
for i,(beat,pred) in enumerate(zip(beats,expected)):
    center=pred if i else .580499
    frames=np.arange(max(0,int((center-.85)/dt)),min(cqt.shape[1]-1,int((center+.85)/dt))+1)
    if i==0:frames=np.array([round(.580499/dt)])
    pitches=groups[beat]
    match=np.mean(salience[pitches][:,frames],axis=0)
    emission=-match+.13*((frames*dt-center)/.85)**2
    if i==0:dp=emission;parent=np.zeros(len(frames),dtype=int)
    else:
        elapsed=(frames[:,None]-states[-1][None,:])*dt
        wanted=expected[i]-expected[i-1]
        ratio=elapsed/max(wanted,.04)
        trans=.30*np.log(np.maximum(ratio,.001))**2
        trans[(elapsed<dt*.99)|(ratio>4.5)]=np.inf
        matrix=costs[-1][None,:]+trans
        parent=np.argmin(matrix,axis=1);dp=emission+matrix[np.arange(len(frames)),parent]
    assert np.isfinite(dp).any(),(i,beat,pred)
    states.append(frames);costs.append(dp);parents.append(parent)
index=int(np.argmin(costs[-1]));chosen=[]
for i in reversed(range(len(states))):
    chosen.append(states[i][index]);index=parents[i][index]
chosen=np.array(chosen[::-1]);times=chosen*dt
assert np.all(np.diff(times)>0)
# Keep every actual attack as an anchor. Terminal release uses the local
# measured beat duration; recording file length is never an alignment anchor.
last=int(np.searchsorted(beats,338))
endbeat=s['durationBeats'];last_rate=np.median(np.diff(times[last:])/np.diff(beats[last:]))
endtime=times[-1]+(endbeat-beats[-1])*last_rate
new=dict(old,method='Monotone dynamic programming over individual 88-pitch CQT attack flux (22050 Hz, hop 512). Pitch attacks and local spacing select each onset; no recording-duration terminal anchor.',frameSeconds=dt,
         anchors=[[round(float(b),6),round(float(t-times[0]),6)] for b,t in zip(beats,times)],recordingLeadInSeconds=float(times[0]),
         terminalMethod='Extrapolate note release from median final-phrase inter-onset tempo; no audio padding.')
new['anchors'].append([endbeat,round(float(endtime-times[0]),6)])
for k in ('medianCosineDistance','p90CosineDistance'):new.pop(k,None)
(root/'sources/ocean-timing.json').write_text(json.dumps(new,ensure_ascii=False,indent=2)+'\n')
changes=times-expected
print('events',len(beats),'duration',endtime-times[0],'leadIn',times[0],'median/p90 onset correction',np.quantile(abs(changes),[.5,.9]),'range',changes.min(),changes.max())
for i in list(range(20))+list(range(len(beats)-20,len(beats))):print(round(beats[i],3),round(times[i],3),'old',round(expected[i],3),groups[beats[i]])
print('sections',[(round(beats[i]),round(times[i],3),round(changes[i],3)) for i in range(0,len(beats),80)])
