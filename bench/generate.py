"""Seeded optical fixtures; no page content is used by OCR."""
import argparse, json, random, io, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
p=argparse.ArgumentParser()
p.add_argument('--corpus');p.add_argument('--alphabet',required=True);p.add_argument('--out',required=True);p.add_argument('--count',type=int,default=2000);p.add_argument('--seed',type=int,default=30121)
a=p.parse_args();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
alpha=json.load(open(a.alphabet));assert alpha['version']=='alphabet-v3'
profiles=['clean','small','faint','motion','defocus','rotation','perspective','lighting','moire','jpeg','decorated','two_columns']
words=['sana','language','nharo','no','kuj','iro','nte','jikahyaro','tango','kono','sono','ano','kore','sore','are','kara','made','te','mo','ga','ro']
rng=random.Random(a.seed);manifest=[]
corpus=json.load(open(a.corpus)) if a.corpus else None
if corpus:assert all(set(t)<=set(alpha['masks'])|{' '} for t in corpus)
for i in range(a.count):
 profile=profiles[i%len(profiles)];two=profile=='two_columns' or i%31==0
 nrows=4 if two else (3 if profile=='decorated' or i%19==0 else 1)
 g=rng.choice([13,16,19]) if profile=='small' else rng.choice([26,30,36])
 gap=g*(rng.choice([-.05,.10,.18]) if corpus else .10); space=g*.60; pitch=g+gap; lh=round(g*1.55);margin=g
 inactive=i%3==0; explicit=inactive and i%2==0
 rows=[]
 for c in range(2 if two else 1):
  for j in range(nrows):
   if (i+j)%5==0:
    txt=''.join(rng.choices(list(alpha['masks']),k=rng.randint(9,18)))
   elif corpus:txt=rng.choice(corpus)
   else:txt=' '.join(rng.choices(words,k=rng.randint(2,4)))
   width=sum(pitch if ch!=' ' or explicit else space for ch in txt)
   rows.append(dict(text=txt,column=c,y=margin+j*lh,width=width))
 cw=math.ceil(max(r['width'] for r in rows))+g;w=margin*2+cw*(2 if two else 1);h=margin*2+nrows*lh
 ss=3;im=Image.new('L',(w*ss,h*ss),242);d=ImageDraw.Draw(im)
 for r in rows:
  x=margin+r['column']*cw;r['x']=x
  for ch in r['text']:
   if ch==' ' and not explicit:x+=space;continue
   mask=1 if ch==' ' else alpha['masks'][ch]
   for k,path in enumerate(alpha['paths']):
    on=mask&(1<<k)
    if not on and not inactive:continue
    ink=(155 if profile=='faint' else 24) if on else 205
    x1,y1,x2,y2=path
    xy=[(round((x+g*x1/100)*ss),round((r['y']+g*y1/100)*ss)),(round((x+g*x2/100)*ss),round((r['y']+g*y2/100)*ss))]
    thick=max(1,round(g*(.08 if on else .025)*ss));d.line(xy,fill=ink,width=thick)
    for px,py in xy:d.ellipse((px-thick/2,py-thick/2,px+thick/2,py+thick/2),fill=ink)
   x+=pitch
 if profile=='decorated':
  d.rectangle((ss,ss,(w-2)*ss,(h-2)*ss),outline=60,width=ss)
  for j in range(5):d.line((ss*3,ss*(3+j*2),ss*(g-4),ss*(11+j*2)),fill=80,width=ss)
 im=im.resize((w,h),Image.Resampling.LANCZOS)
 if profile=='rotation':im=im.rotate(rng.choice([-5,-3,3,5]),resample=Image.Resampling.BICUBIC,fillcolor=242)
 if profile=='perspective':im=im.transform((w,h),Image.Transform.PERSPECTIVE,(1,.015,0,.005,1,0,rng.uniform(-.00008,.00008),.00006),Image.Resampling.BICUBIC,fillcolor=242)
 if profile=='defocus':im=im.filter(ImageFilter.GaussianBlur(g*.055))
 if profile=='motion':
  z=np.asarray(im,dtype=np.float32);im=Image.fromarray(np.mean([np.roll(z,k,axis=1) for k in range(-2,3)],axis=0).astype('uint8'))
 if profile in ['lighting','moire']:
  z=np.asarray(im,dtype=np.float32);yy,xx=np.indices(z.shape);z+= (45*np.sin(xx/w*math.pi)-35*yy/h if profile=='lighting' else 15*np.sin(xx*2.1+yy*.7));im=Image.fromarray(np.clip(z,0,255).astype('uint8'))
 if profile=='jpeg':
  buf=io.BytesIO();im.save(buf,format='JPEG',quality=28);buf.seek(0);im=Image.open(buf).convert('L')
 name=f'{i:05}.gray';(out/name).write_bytes(im.tobytes())
 manifest.append(dict(id=i,file=name,profile=profile,width=w,height=h,rows=rows,explicit=explicit,inactive=inactive,glyph=g,split='holdout' if i%7==0 else 'development'))
(out/'manifest.json').write_text(json.dumps(dict(seed=a.seed,alphabet=alpha['version'],samples=manifest),indent=2))
