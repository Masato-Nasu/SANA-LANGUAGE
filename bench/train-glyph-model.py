"""Train a tiny optical glyph classifier on official alphabet geometry only.
No dictionary, sentence or page reference is used. All aliases share one mask.
"""
import argparse,json,math,random
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import accuracy_score
p=argparse.ArgumentParser()
p.add_argument('--alphabet',default='bench/alphabet.json');p.add_argument('--output',required=True)
p.add_argument('--evaluate-only',help='path to model JSON; evaluate a distinct seed instead of training')
p.add_argument('--seed',type=int,default=68111);p.add_argument('--per-mask',type=int,default=350)
a=p.parse_args();alpha=json.load(open(a.alphabet));classes=sorted(set(alpha['masks'].values()))
N=14
def feature(im):
 h,w=im.shape
 # Area sampling in x and y gives a stable representation at 7–60 px.
 out=np.zeros((N,N),np.float32)
 for j in range(N):
  y0=int(j*h/N);y1=max(y0+1,int((j+1)*h/N+.999))
  for i in range(N):
   x0=int(i*w/N);x1=max(x0+1,int((i+1)*w/N+.999))
   out[j,i]=im[y0:y1,x0:x1].mean()
 return np.r_[out.ravel(),min(2,w/h), min(1,im.mean()*2)]
def example(bits,rng):
 g=rng.randint(6,40);ss=3
 h=g+8;w=round(g*1.4)+10
 im=Image.new('L',(w*ss,h*ss),240);d=ImageDraw.Draw(im)
 aspect=rng.uniform(.85,1.17);stroke=rng.uniform(.045,.14)*g
 ox=(w-g*aspect)/2;oy=4
 shift=rng.uniform(-.045,.045)*g;tilt=rng.uniform(-.06,.06)
 for j,(x1,y1,x2,y2) in enumerate(alpha['paths']):
  if not bits&(1<<j):continue
  pts=[]
  for x,y in [(x1,y1),(x2,y2)]:
   xx=ox+g*x/100*aspect;yy=oy+g*y/100+shift+tilt*(xx-w/2)
   pts.append((round(xx*ss),round(yy*ss)))
  width=max(1,round(stroke*ss*rng.uniform(.9,1.1)));ink=rng.randint(10,70)
  d.line(pts,fill=ink,width=width)
  for x,y in pts:d.ellipse((x-width/2,y-width/2,x+width/2,y+width/2),fill=ink)
 im=im.resize((w,h),Image.Resampling.LANCZOS)
 if rng.random()<.6:im=im.filter(ImageFilter.GaussianBlur(rng.uniform(0,.075)*g))
 arr=np.asarray(im);mask=arr<rng.randint(95,215)
 # Known row baseline/height, not glyph bounding height. Match runtime definition.
 top=max(0,round(oy+g*.16-stroke*.5+rng.uniform(-.045,.045)*g))
 bottom=min(h,round(oy+g*.84+stroke*.5+rng.uniform(-.045,.045)*g)+1)
 crop=mask[top:bottom];xs=np.where(crop.any(axis=0))[0]
 if len(xs)==0:return None
 return feature(crop[:,xs[0]:xs[-1]+1])
def dataset(seed,count):
 rng=random.Random(seed);X=[];Y=[]
 for bits in classes:
  for _ in range(count):
   z=example(bits,rng)
   if z is not None:X.append(z);Y.append(bits)
 return np.array(X,dtype=np.float32),np.array(Y)
if a.evaluate_only:
 m=json.load(open(a.evaluate_only));X,Y=dataset(a.seed+91,100)
 W=[np.array(x,dtype=np.float32) for x in m["weights"]];B=[np.array(x,dtype=np.float32) for x in m["bias"]]
 S=np.maximum(0,X@W[0]+B[0])@W[1]+B[1];P=np.exp(S-S.max(axis=1)[:,None]);P/=P.sum(axis=1)[:,None]
 pred=np.array(m["classes"])[P.argmax(axis=1)];conf=P.max(axis=1);accepted=conf>=.975
 print(json.dumps({"test":len(Y),"mask_accuracy":float((pred==Y).mean()),"high_confidence_count":int(accepted.sum()),"high_confidence_accuracy":float((pred[accepted]==Y[accepted]).mean())}));raise SystemExit
X,Y=dataset(a.seed,a.per_mask);T,V=dataset(a.seed+1,100)
model=MLPClassifier(hidden_layer_sizes=(48,),activation='relu',solver='adam',random_state=a.seed,max_iter=90,batch_size=128,early_stopping=True,n_iter_no_change=9,learning_rate_init=.003)
model.fit(X,Y);pred=model.predict(T)
print(json.dumps({'train':len(X),'holdout':len(T),'mask_accuracy':accuracy_score(V,pred),'iterations':model.n_iter_}))
obj={'size':N,'classes':model.classes_.tolist(),'weights':[np.round(x,5).tolist() for x in model.coefs_],'bias':[np.round(x,5).tolist() for x in model.intercepts_]}
def compact(x):
 if isinstance(x,list):return [compact(y) for y in x]
 return round(x,5) if isinstance(x,float) else x
obj={k:compact(v) for k,v in obj.items()}
Path(a.output).write_text(json.dumps(obj,separators=(',',':')))
