import math,subprocess,json,os,concurrent.futures as cf
base='https://tiles.openfreemap.org/planet/20261122_124456_pt/{z}/{x}/{y}.pbf'
def fetch(a):
 z,x,y=a
 p=f'data/{z}-{x}-{y}'
 if os.path.exists(p):return
 url=f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png' if z<=11 else base.format(z=z,x=x,y=y)
 r=subprocess.call(['curl','-fLs','--compressed','--max-time','28','--retry','1',url,'-o',p])
 if r: print('fail',p,flush=True)
def tiles(z,d):
 n=2**z;k=d*n/27700
 u=(6.12699/360+.5)*n;v=(1-math.asinh(math.tan(math.radians(46.250401)))/math.pi)*n/2
 return [(z,x,y) for x in range(int(u-k),int(u+k)+1) for y in range(int(v-k),int(v+k)+1)]
if __name__=='__main__':
 os.makedirs('data',exist_ok=True)
 extra=[(14,x,y) for x in range(8467,8475) for y in range(5816,5818)]+[(14,x,y) for x in range(8472,8476) for y in range(5807,5812)]
 from urllib.request import urlopen
 base=json.load(urlopen('https://tiles.openfreemap.org/planet'))['tiles'][0]
 with cf.ThreadPoolExecutor(3) as pool:list(pool.map(fetch,sorted(set(tiles(10,54)+tiles(12,17)+tiles(14,5)+extra))))
