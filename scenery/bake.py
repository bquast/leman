from get import *
import glob,mapbox_vector_tile as m,numpy as np, random as r
from PIL import Image, ImageDraw
r.seed(4)
N=8192
lat=46.250401
u=.5+6.12699/360;v=.5-math.asinh(math.tan(math.radians(lat)))/math.tau
span=40075017*math.cos(math.radians(lat))
dem=np.zeros((1536,1536))
for z,x,y in tiles(10,54):
 a=np.asarray(Image.open(f'data/{z}-{x}-{y}')).astype(float)
 i=(y-361)*256;j=(x-527)*256
 print(x,y) if i<0 or j<0 else None
 dem[i:i+256,j:j+256]=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
def elev(x,y):
 a=(u+x/span)*262144-527*256-.5;b=(v+y/span)*262144-361*256-.5
 i=np.floor(b).astype(int);j=np.floor(a).astype(int)
 return sum(dem[i+l,j+k]*(1-abs(a-j-k))*(1-abs(b-i-l)) for k in (0,1) for l in (0,1))
for d,s in [(16000,80),(48000,480)]:
 x=np.arange(-d,d+1,s)
 h=elev(x[None,:],x[:,None])
 print(h.min(),h.max(),h[len(x)//2,len(x)//2])
 np.rint(h).astype('<i2').tofile(f'../h{d}.bin')
im=Image.new('RGB',(N,N),'#97ad71');dr=ImageDraw.Draw(im)
for i in range(3400):
 x=r.randrange(N);y=r.randrange(N)
 dr.rectangle((x,y,x+r.randrange(16,230),y+r.randrange(22,150)),r.choice(['#a9b976','#97af73','#a2af68','#b5b975','#86a369']))
layers={};build=[]
for p in sorted(glob.glob('data/1[24]*')):
 z,x,y=map(int,p[5:].split('-'));n=2**z
 t=m.decode(open(p,'rb').read(),default_options={'y_coord_down':True})
 for name in (['landcover','landuse','waterway','water','transportation','aeroway'] if z==12 else ['building','transportation']):
  for f in t.get(name,{}).get('features',[]):
   g=f['geometry'];c=f['properties'].get('class','')
   if z==14 and name=='transportation' and c not in ['minor','service','residential']:continue
   for a in g['coordinates'] if g['type'].startswith('Multi') else [g['coordinates']]:
    if 'Polygon' in g['type']:a=a[0]
    elif 'Line' not in g['type']:continue
    pts=[((x/n-u)*span+i*span/n/4096,(y/n-v)*span+j*span/n/4096) for i,j in a]
    if name=='building':
     if len(pts)<4:continue
     X,Y=zip(*pts);cx=(min(X)+max(X))/2;cy=(min(Y)+max(Y))/2
     if not(x<=n*(u+cx/span)<x+1 and y<=n*(v+cy/span)<y+1):continue
     dx,dy=max(((a-b,i-j) for (a,i),(b,j) in zip(pts,pts[1:])),key=lambda d:d[0]**2+d[1]**2)
     ang=math.atan2(dy,dx);co=math.cos(ang);si=math.sin(ang)
     w=max(a*co+b*si for a,b in pts)-min(a*co+b*si for a,b in pts)
     l=max(b*co-a*si for a,b in pts)-min(b*co-a*si for a,b in pts)
     if w*l<65 or max(w,l)>260:continue
     h=f['properties'].get('render_height',5)
     if h<=5:h=r.uniform(8,22) if math.hypot(cx-1300,cy-5200)<2200 else r.uniform(4,10)
     build.append([cx,cy,w*.88,l*.88,h,ang*1000])
    else: layers.setdefault(name,[]).append((c,[(N/2+a*.256,N/2+b*.256) for a,b in pts],g['type']))
print(len(build))
for name in ['landuse','landcover','waterway','water','aeroway','transportation']:
 for c,pts,typ in layers.get(name,[]):
  if name=='transportation':
   if c in ['path','track','ferry']:continue
   dr.line(pts,'#737674' if c=='rail' else '#ded5bd',width={'motorway':6,'trunk':5,'primary':4,'secondary':3,'service':1}.get(c,2))
  elif name=='waterway':dr.line(pts,'#42929f',width=4)
  elif name=='aeroway':
   if 'Polygon' in typ:dr.polygon(pts,'#a09f95')
   else:dr.line(pts,'#818789',width=7)
  else:
   col='#318ba2' if name=='water' else {'residential':'#bbb69c','industrial':'#a8a69b','retail':'#beb0a0','wood':r.choice(['#406f53','#457857','#507e59']),'grass':'#85a561','farmland':r.choice(['#a7b770','#c3b877','#a3b16b','#94aa63']),'park':'#70a060'}.get(c)
   if col and len(pts)>2:dr.polygon(pts,col)
for x,y,w,l,h,a in build:
 co=math.cos(a/1000);si=math.sin(a/1000)
 dr.polygon([(N/2+(x+i*co-j*si)*.256,N/2+(y+i*si+j*co)*.256) for i,j in [(-w/2,-l/2),(w/2,-l/2),(w/2,l/2),(-w/2,l/2)]],'#998577')
im.crop((2048,2048,6144,6144)).save('../field.webp',quality=92)
im.resize((4096,4096),Image.Resampling.LANCZOS).save('../lac.webp',quality=89)
im.resize((700,700)).save('map.jpg')
a=np.array(im.resize((401,401))).astype(float)
h=np.fromfile('../h16000.bin','<i2').reshape(401,401)
water=(a[:,:,2]-a[:,:,0]>65)&(h<397)
h[water & (np.arange(401)[None,:]>210)]=372
h.tofile('../h16000.bin')
np.rint(build).astype('<i2').tofile('../town.bin')
