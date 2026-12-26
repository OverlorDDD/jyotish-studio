import json,urllib.request,urllib.parse,io,os,sys,concurrent.futures as cf
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=400_000_000
def get(u,t=40):
    return urllib.request.urlopen(urllib.request.Request(urllib.parse.quote(u,safe=':/?&=%+,()~'),headers={'User-Agent':'Galaxiora/1.0 (https://galaxiora.com)'}),timeout=t).read()
NASA=['full moon','crescent moon','first quarter moon','last quarter moon','moon phases','Venus global view','Mercury MESSENGER global color','Mars global view','Jupiter Juno great red spot','Saturn Cassini rings','Sun solar dynamics observatory flare','Milky Way galaxy center','Pleiades star cluster','Orion Nebula','Carina Nebula Webb','Pillars of Creation','Andromeda galaxy','aurora space station','orbital sunrise space station','total solar eclipse corona','total lunar eclipse','comet NEOWISE','Perseid meteor shower','Hubble Space Telescope in orbit','James Webb Space Telescope mirrors','rocket launch night','Curiosity rover Mars landscape','spiral galaxy Hubble','star trails night sky','earthrise','moon surface south pole','exoplanet illustration','asteroid','star forming region']
MET=['Ganesha','Krishna painting','Vishnu','Saraswati','Shiva','ragamala','zodiac','celestial globe','astronomy manuscript','astrology','constellation','lotus','seated Buddha','yogi','mandala','Hiroshige moon','moonlight','night landscape','reading letter window','garden path','candle','mirror','sunrise landscape','astrolabe','Surya','Lakshmi','peacock India','bodhisattva','temple India','still life books','mountain mist landscape','sea sunset']
def nasa(q):
    d=json.loads(get('https://images-api.nasa.gov/search?media_type=image&page_size=6&q='+urllib.parse.quote(q)))
    o=[]
    for it in d['collection']['items'][:6]:
        m=it['data'][0]; u=(it.get('links')or[{}])[0].get('href')
        if u: o.append(dict(src='nasa',q=q,id=m['nasa_id'],title=m.get('title','')[:90],credit=(m.get('secondary_creator')or m.get('photographer')or m.get('center')or 'NASA')[:80],page='https://images.nasa.gov/details/'+m['nasa_id'],thumb=u))
    return o
def met(q):
    ids=json.loads(get('https://collectionapi.metmuseum.org/public/collection/v1/search?hasImages=true&q='+urllib.parse.quote(q))).get('objectIDs')or[]
    o=[]
    for i in ids[:16]:
        try:m=json.loads(get('https://collectionapi.metmuseum.org/public/collection/v1/objects/%d'%i))
        except Exception: continue
        if m.get('isPublicDomain') and m.get('primaryImageSmall'): o.append(dict(src='met',q=q,id=str(i),title=m['title'][:90],credit=(m.get('artistDisplayName')or m.get('culture')or'')[:60]+' '+m.get('objectDate',''),page=m['objectURL'],thumb=m['primaryImageSmall'],full=m['primaryImage']))
        if len(o)==6:break
    return o
rows=[]
def safe(f,q):
    try:return f(q)
    except Exception as e: print('FAIL',q,e);return []
with cf.ThreadPoolExecutor(3) as ex:
    for r in list(ex.map(lambda q:safe(nasa,q),NASA))+list(ex.map(lambda q:safe(met,q),MET)): rows+=r
def th(r):
    try:
        im=Image.open(io.BytesIO(get(r['thumb']))).convert('RGB');r['size']=im.size;im.thumbnail((230,170));return im
    except Exception as e: return None
with cf.ThreadPoolExecutor(6) as ex: ims=list(ex.map(th,rows))
os.makedirs('out',exist_ok=True)
for s in ('nasa','met'):
    sel=[(i,r,m) for i,(r,m) in enumerate(zip(rows,ims)) if r['src']==s and m]
    for p in range(0,len(sel),42):
        S=Image.new('RGB',(6*240,7*205),'#222');d=ImageDraw.Draw(S)
        for k,(i,r,m) in enumerate(sel[p:p+42]):
            x,y=k%6*240+5,k//6*205+3;S.paste(m,(x,y));d.text((x,y+172),'%d %s'%(i,r['title'][:34]),fill='white');d.text((x,y+185),r['q'][:34],fill='#aaa')
        S.save('out/%s-%d.jpg'%(s,p//42),quality=80)
for i,r in enumerate(rows): r['n']=i
json.dump(rows,open('out/rows.json','w'),ensure_ascii=False,indent=0);print(len(rows))
