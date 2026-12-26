"""Cover pictures for Galaxiora articles: rendered planets and night landscapes.
Planet maps: Solar System Scope (CC BY 4.0); Moon map: NASA SVS / LRO (public domain).
Run: python3 tools/news-art/covers.py <maps dir> <out dir> [name ...]
Needs numpy and opencv-python-headless. Every picture is deterministic."""
import sys,os
import numpy as np,cv2
W,H=1280,720
MAPS,OUT=sys.argv[1],sys.argv[2]
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def hexc(s):return np.array([int(s[i:i+2],16) for i in (5,3,1)],np.float32)/255
_c={}
def tex(n):
    if n not in _c:
        im=cv2.imread(os.path.join(MAPS,n),cv2.IMREAD_UNCHANGED).astype(np.float32)/255
        if im.shape[1]>4096:im=cv2.resize(im,(4096,int(im.shape[0]*4096/im.shape[1])),interpolation=cv2.INTER_AREA)
        _c[n]=im
    return _c[n]
def noise(seed,w=W,h=H,scale=200,octaves=5,aspect=1.0,gain=.5):
    r=np.random.default_rng(seed);out=np.zeros((h,w),np.float32);a=1;t=0
    for o in range(octaves):
        s=scale/2**o;gw,gh=max(2,int(w/s)+3),max(2,int(h/s*aspect)+3)
        out+=a*cv2.resize(r.random((gh,gw)).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC);t+=a;a*=gain
    return out/t
def grad(stops):
    ys=np.array([p for p,_ in stops])*H;cs=np.array([hexc(c) for _,c in stops]);v=np.arange(H)
    return np.repeat(np.stack([np.interp(v,ys,cs[:,k]) for k in range(3)],1)[:,None,:],W,1).astype(np.float32)
def glow(im,x,y,r,c,k=1,p=2):
    d=np.hypot(xx-x,yy-y)/r;im+=(k/(1+(d*3)**p)*np.clip(1.6-d,0,1))[...,None]*hexc(c)
def stars(im,seed=0,k=1.0,fade=None,x=None):
    t=tex('8k_stars.jpg');r=np.random.default_rng(seed);h,w=t.shape[:2]
    x=int(r.integers(0,w-W-700)) if x is None else x;y=int(r.integers(int(h*.18),h-H-200-int(h*.1)))
    crop=cv2.resize(t[y:y+int(H*1.25),x:x+int(W*1.25)],(W,H),interpolation=cv2.INTER_AREA)
    m=np.clip(crop*1.5,0,1)**1.15*k
    if fade is not None:m*=np.clip((fade-yy)/(fade*.6),0,1)[...,None]
    im+=m
    n=70;px=r.random(n)*W;py=r.random(n)*H;b=r.random(n)**4
    for a,c,v in zip(px,py,b):
        f=1 if fade is None else np.clip((fade-c)/(fade*.6),0,1)
        if v>.12:
            s=1+v*1.6;y0,y1,x0,x1=int(max(0,c-9)),int(min(H,c+9)),int(max(0,a-9)),int(min(W,a+9))
            d2=(xx[y0:y1,x0:x1]-a)**2+(yy[y0:y1,x0:x1]-c)**2;im[y0:y1,x0:x1]+=(np.exp(-d2/(2*s*s*.45))*k*f*(.35+v))[...,None]*np.array([1,.95,.88],np.float32)
def sphere(im,name,cx,cy,R,lon=0,light=(-.6,-.35,.7),amb=.02,tilt=0,air=None,gain=1.15,sat=1.0,contrast=1.0,night=.35):
    back=cv2.GaussianBlur(im*np.minimum(1,.3/np.maximum(im.max(2,keepdims=True),.01)),(0,0),40)*night if R>40 else 0
    t=tex(name)[...,:3];L=np.array(light,np.float32);L/=np.linalg.norm(L)
    x=(xx-cx)/R;y=(yy-cy)/R;r2=x*x+y*y;z=np.sqrt(np.clip(1-r2,0,1));a=np.deg2rad(tilt)
    X=x*np.cos(a)+y*np.sin(a);Y=-x*np.sin(a)+y*np.cos(a)
    u=((np.arctan2(X,z)/(2*np.pi)+lon/360)%1)*(t.shape[1]-1);v=(np.arcsin(np.clip(Y,-1,1))/np.pi+.5)*(t.shape[0]-1)
    c=cv2.remap(t,u.astype(np.float32),v.astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
    if contrast!=1:c=np.clip((c-.5)*contrast+.5,0,1)
    if sat!=1:g=c.mean(2,keepdims=True);c=np.clip(g+(c-g)*sat,0,1)
    d=np.clip(x*L[0]+y*L[1]+z*L[2],0,1);sh=(amb+(1-amb)*d**.8)*gain
    m=np.clip((1-np.sqrt(r2))*R/1.4+.5,0,1)[...,None]
    # The night side is never darker than the sky behind it.
    im[:]=im*(1-m)+np.maximum(c*sh[...,None],back)*m
    if air is not None:
        rim=np.exp(-np.abs(np.sqrt(r2)-1)*R/(R*.055))*np.clip((x*L[0]+y*L[1])/np.maximum(np.sqrt(r2),.01)+.35,0,1)
        im+=rim[...,None]*hexc(air)*.55
def ridge(im,base,amp,seed,c,haze=None,rough=6,trees=0):
    n=noise(seed,W,8,scale=520,octaves=rough,gain=.52)[0];n=(n-n.min())/(n.max()-n.min());top=base*H-amp*H*n
    if trees:
        r=np.random.default_rng(seed+5);t=np.zeros(W)
        for q in range(int(trees)):
            x0=r.integers(0,W);h=r.uniform(14,46);w=h*.27;s=np.abs(np.arange(W)-x0);t=np.maximum(t,np.where(s<w,h*(1-s/w)+2.5*np.sin(np.arange(W)*1.9),0))
        top=top-t
    m=np.clip(yy-top[None,:]+.5,0,1)[...,None];col=np.ones((H,W,1),np.float32)*hexc(c)
    if haze is not None:col=col+(hexc(haze)-col)*np.clip((yy-top[None,:])/(H*.24),0,1)[...,None]**1.2
    im[:]=im*(1-m)+col*m
def fog(im,y,h,seed,c,k=.6):
    n=noise(seed,scale=420,octaves=5,aspect=3);m=np.exp(-((yy-y*H)/(h*H))**2)*np.clip(n*1.8-.35,0,1)*k
    im[:]=im*(1-m[...,None])+hexc(c)*m[...,None]
def water(im,hy,dark=.72,tint='#0B1A38',wave=1.0,seed=1):
    h=int(hy*H);d=(yy-h);per=np.clip(d,1,None)/(H-h)
    n=noise(seed,scale=70,octaves=4,aspect=9)-.5;n2=noise(seed+1,scale=22,octaves=3,aspect=7)-.5
    sx=xx+(n*60+n2*26)*per*wave;sy=h-d*(1+.15*per)-np.abs(n2)*30*per*wave
    ref=cv2.remap(im,sx.astype(np.float32),np.clip(sy,0,h-1).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
    ref=ref*dark+hexc(tint)*(1-dark);m=(d>=0)[...,None];im[:]=np.where(m,ref*(1+.35*n2*per)[...,None],im)
def soft(im,k=.35,s=22):
    b=np.clip(im-.62,0,None);im+=cv2.GaussianBlur(b,(0,0),s)*k*2.2
def finish(im,name,vig=.35):
    soft(im);d=np.hypot((xx-W/2)/(W/2),(yy-H/2)/(H/2));im*=(1-vig*np.clip(d-.55,0,1)**1.5)[...,None]
    im=im/(1+np.clip(im-.8,0,None)*.6);im+=np.random.default_rng(7).normal(0,.006,(H,W,1)).astype(np.float32)
    im=(np.clip(im,0,1)*255+.5).astype(np.uint8)
    cv2.imwrite(f'{OUT}/{name}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,80]);cv2.imwrite(f'{OUT}/{name}-sm.webp',cv2.resize(im,(640,360),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,76])
    cv2.imwrite(f'{OUT}/{name}.jpg',im,[cv2.IMWRITE_JPEG_QUALITY,82])
def space(c1='#050914',c2='#16265A',gx=.7,gy=.4,seed=1,k=.8):
    im=np.ones((H,W,3),np.float32)*hexc(c1);glow(im,gx*W,gy*H,W*.7,c2,.75,1.6)
    n=noise(seed+40,scale=520,octaves=5);im*=(.55+.9*n)[...,None];stars(im,seed,k);return im
S={}
def scene(f):S[f.__name__.replace('_','-')]=f;return f
# --- planets
@scene
def mercury():
    im=space('#05070F','#4A3A22',.12,.3,2);glow(im,-60,190,900,'#FFC36B',1.1,2.2);sphere(im,'8k_mercury.jpg',800,370,270,120,(-.85,-.25,.42),contrast=1.25);return im
@scene
def venus():
    im=space('#0A0A1C','#7A4420',.75,.35,3);sphere(im,'4k_venus_atmosphere.jpg',760,360,285,60,(-.62,-.4,.6),air='#FFDFA0',gain=1.35,sat=1.15);return im
@scene
def venus_dusk():
    im=grad([(0,'#0A1536'),(.35,'#2B3E7E'),(.6,'#B9738A'),(.76,'#F5B27A'),(1,'#F5B27A')]);stars(im,5,.5,330);glow(im,830,210,46,'#FFF6E0',1.7,2.6);glow(im,830,210,260,'#FFE3AE',.30,2)
    ridge(im,.80,.13,11,'#5D4A78','#C98C8F');ridge(im,.88,.13,12,'#2C2A54','#6A5078');ridge(im,1.0,.13,13,'#0D1230',None,6,120);return im
@scene
def mars():
    im=space('#0B0608','#7A2C16',.7,.4,4);sphere(im,'8k_mars.jpg',780,370,290,290,(-.65,-.35,.6),air='#FFB184',gain=1.35,sat=1.1);return im
@scene
def mars_close():
    im=space('#080507','#5A2214',.3,.2,14,.9);sphere(im,'8k_mars.jpg',520,980,720,60,(.5,-.75,.35),air='#FFA477',gain=1.5);sphere(im,'moon-1024.webp',1040,190,26,0,(.6,-.5,.5));return im
@scene
def jupiter():
    im=space('#070611','#5B3A26',.7,.4,6);sphere(im,'8k_jupiter.jpg',790,365,300,290,(-.6,-.25,.72),tilt=4,gain=1.02,contrast=1.1,sat=1.15)
    for x,y,r in((330,300,7),(215,352,5),(1190,420,6)):sphere(im,'moon-1024.webp',x,y,r,40,(-.6,-.25,.72),gain=1.6)
    return im
@scene
def saturn():
    im=space('#060812','#4B3B2A',.6,.45,7);ring=tex('8k_saturn_ring_alpha.png');cx,cy,R,a,b=670,370,185,np.deg2rad(-16),.30
    dx,dy=xx-cx,yy-cy;X=dx*np.cos(a)+dy*np.sin(a);Y=(-dx*np.sin(a)+dy*np.cos(a))/b;rr=np.hypot(X,Y)/R;u=(rr-1.236)/(2.27-1.236)
    c=cv2.remap(ring,(np.clip(u,0,1)*(ring.shape[1]-1)).astype(np.float32),np.full_like(u,ring.shape[0]//2).astype(np.float32),cv2.INTER_AREA if 0 else cv2.INTER_LINEAR)
    al=(c[...,3] if c.shape[2]==4 else c.mean(2))*((u>0)&(u<1));col=c[...,:3]*np.array([.80,.92,1.0],np.float32)*1.25
    shadow=np.where((np.abs(-X*.35+Y*1.0*b)<0)|((X>0)&(np.abs(dy*np.cos(a)-dx*np.sin(a)-0)<R*.96)&(Y<0)&(X<R*2.4)&(X>R*.1)&(rr<2.3)&(Y>-R*2.3)&(np.abs(Y+X*.55)<R*.98)),.18,1.0)
    shadow=cv2.GaussianBlur(shadow.astype(np.float32),(0,0),3)
    def put(mask):
        m=(al*mask)[...,None];im[:]=im*(1-m)+col*shadow[...,None]*m
    put((Y<0).astype(np.float32));sphere(im,'8k_saturn.jpg',cx,cy,R,30,(-.6,-.3,.72),tilt=-16,gain=1.3,contrast=1.1);
    s=shadow.copy();shadow[:]=1;put((Y>=0).astype(np.float32));return im
@scene
def sun():
    im=np.ones((H,W,3),np.float32)*hexc('#0A0503');glow(im,760,360,1000,'#FF8A2A',.9,1.7);n=noise(9,scale=60,octaves=5)
    sphere(im,'sun-1024.webp',760,360,250,40,(0,0,1),amb=.72,gain=1.55,sat=1.1);ang=np.arctan2(yy-360,xx-760);d=np.hypot(xx-760,yy-360)/250
    pol=noise(33,W,H,scale=70,octaves=4);ray=cv2.remap(pol,(640+330*np.cos(ang)).astype(np.float32),(360+330*np.sin(ang)).astype(np.float32),cv2.INTER_LINEAR)
    im+=(np.clip(d-1,0,None)>0)[...,None]*(np.exp(-(d-1)*2.1)*(.35+1.1*ray))[...,None]*hexc('#FFB257')*.95;return im
# --- the Moon
def moon(im,x,y,R,light,gain=1.35,amb=.012):sphere(im,'moon-1024.webp',x,y,R,LON,light,amb=amb,gain=gain,contrast=1.12,night=.95)
LON=180
@scene
def moon_full():
    im=space('#060A18','#24407E',.6,.45,10,.6);glow(im,740,360,760,'#C9D6F2',.30,2);moon(im,740,360,265,(-.05,-.05,1),1.35);return im
@scene
def moon_first():
    im=space('#050812','#1B2F66',.7,.4,11);moon(im,740,360,265,(1,-.08,.02),1.6);return im
@scene
def moon_last():
    im=space('#050812','#1B2F66',.4,.4,12);moon(im,740,360,265,(-1,-.08,.02),1.6);return im
@scene
def moon_new():
    im=space('#04060F','#1A2C60',.6,.5,13,1.1);glow(im,740,360,620,'#8FA9E8',.22,2.2);moon(im,740,360,250,(.93,.25,-.42),1.7,0);return im
@scene
def moon_hills():
    im=grad([(0,'#050A1E'),(.5,'#132A5E'),(.85,'#3B5B95'),(1,'#3B5B95')]);stars(im,15,.8,460);glow(im,860,230,560,'#BFD0F5',.4,2);moon(im,860,230,92,(-.1,-.1,1),1.3)
    ridge(im,.78,.17,21,'#24427C','#5B7BB5');fog(im,.72,.07,3,'#8FA9D8',.5);ridge(im,.88,.14,22,'#132A58','#3C5C98');fog(im,.84,.06,4,'#6F8CC4',.45);ridge(im,1.0,.14,23,'#070F26',None,6,170);return im
@scene
def eclipse_solar():
    im=space('#04050C','#1A2348',.6,.5,16,.6);x,y=720,360;d=np.hypot(xx-x,yy-y)/190;ang=np.arctan2(yy-y,xx-x);pol=noise(35,W,H,scale=90,octaves=5)
    ray=cv2.remap(pol,(640+330*np.cos(ang)).astype(np.float32),(360+330*np.sin(ang)).astype(np.float32),cv2.INTER_LINEAR)
    im+=((d>1)*np.exp(-(np.clip(d,1,9)-1)*(2.6-1.7*ray))*(.25+1.2*ray))[...,None]*hexc('#FFF3DF')*1.1;im*=(1-np.clip((1-d)*95+.5,0,1)*.985)[...,None];glow(im,x+176,y-72,60,'#FFFFFF',2.0,2.6);return im
@scene
def eclipse_lunar():
    im=space('#060509','#3A1712',.6,.45,17,1.0);sphere(im,'moon-1024.webp',740,360,255,LON,(-.25,-.4,.9),gain=1.2,contrast=1.1)
    m=np.clip((1-np.hypot(xx-740,yy-360)/255)*180+.5,0,1)[...,None];s=np.clip((xx-560)/420+(yy-250)/900,0,1)[...,None];im[:]=im*(1-m)+m*im*(hexc('#C2502C')*1.15*(1-s*.35)+(1-s)*.35*hexc('#FFE1C0'));return im
# --- night and dawn landscapes
def constellation(im,pts,lines,x0,y0,s):
    P=[(x0+a*s,y0+b*s) for a,b,*_ in pts];o=np.zeros((H,W),np.float32)
    for a,b in lines:cv2.line(o,tuple(int(v*8) for v in P[a]),tuple(int(v*8) for v in P[b]),1.0,1,cv2.LINE_AA,3)
    im+=o[...,None]*hexc('#F6DCA4')*.42
    for (x,y),p in zip(P,pts):glow(im,x,y,26*(p[2] if len(p)>2 else 1),'#FFF6E2',1.25,2.8)
@scene
def milky_way():
    im=grad([(0,'#050817'),(.55,'#101F4A'),(.9,'#33508A'),(1,'#33508A')]);u=(xx-760)*.80+(yy-300)*.60;v=-(xx-760)*.60+(yy-300)*.80;n=noise(51,scale=170,octaves=6,gain=.6);n2=noise(52,scale=90,octaves=5,gain=.6)
    band=np.exp(-(v/(120+60*n))**2)*np.clip(n*2.1-.45,0,1.4)*np.clip((560-yy)/330,0,1);dust=np.exp(-((v+12)/38)**2)*np.clip(n2*2.4-.8,0,1)
    im+=(band*(1-dust*.85))[...,None]*(hexc('#C9B8E8')*.75);stars(im,18,1.1,560);r=np.random.default_rng(3);sp=(r.random((H,W))>1-.02*np.clip(band,0,1))*r.random((H,W));im+=cv2.GaussianBlur(sp.astype(np.float32),(0,0),.7)[...,None]*1.3
    ridge(im,.93,.2,24,'#14264F','#33508A');ridge(im,1.02,.15,25,'#050A1A',None,6,140);return im
@scene
def meteors():
    im=grad([(0,'#060B20'),(.6,'#17305F'),(.9,'#4E6FA3'),(1,'#4E6FA3')]);stars(im,19,1.0,520)
    for x,y,l,k in((420,90,330,1),(760,60,240,.8),(1010,170,210,.7),(250,260,170,.55),(620,240,150,.45)):
        t=np.array([-.86,.50]);s=(xx-x)*t[0]+(yy-y)*t[1];p=(xx-x)*t[1]-(yy-y)*t[0];im+=(np.clip(s/l,0,1)**1.8*(s<l)*np.exp(-(p/(1.0+1.1*np.clip(s/l,0,1)))**2)*k*1.5)[...,None]*hexc('#EAF2FF')
        glow(im,x+t[0]*l,y+t[1]*l,34,'#FFFFFF',k,2.6)
    ridge(im,.86,.13,26,'#1D3A6B','#4E6FA3');water(im,.84,.7);return im
@scene
def lake_moon():
    im=grad([(0,'#071030'),(.5,'#1D3B78'),(.66,'#6F8FC0'),(1,'#6F8FC0')]);stars(im,20,.7,360);glow(im,470,210,520,'#D8E3FA',.45,2);moon(im,470,210,74,(-.1,-.1,1),1.35);ridge(im,.67,.2,27,'#1B356A','#54749F');ridge(im,.67,.09,28,'#0E1F44','#2E4B7E',6,90);water(im,.66,.8);fog(im,.67,.035,5,'#A9C0E4',.5);return im
@scene
def dawn_hills():
    im=grad([(0,'#27457E'),(.35,'#8A86B8'),(.55,'#F0A88A'),(.7,'#FFD9A0'),(1,'#FFD9A0')]);glow(im,830,430,520,'#FFD9A0',.35,2);glow(im,830,425,90,'#FFF6E0',.9,3)
    for i,(b,c,h) in enumerate((( .70,'#C08A9C','#F6C9A4'),(.77,'#8E6C93','#E0A79C'),(.85,'#5B4B7D','#AF8397'),(.94,'#2F2E5B','#6E5C86'))):ridge(im,b,.15,31+i,c,h);fog(im,b-.03,.05,8+i,'#FFE1C0',.45)
    ridge(im,1.04,.13,36,'#12163A',None,6,130);return im
@scene
def sea_sunrise():
    im=grad([(0,'#1D3A70'),(.3,'#6F80B4'),(.5,'#F2A982'),(.6,'#FFD79A'),(1,'#FFD79A')]);n=noise(61,scale=420,octaves=6,aspect=4.5);c=np.clip(n*3-1.55,0,1)*np.clip((H*.55-yy)/200,0,1);im[:]=im*(1-c[...,None]*.6)+hexc('#FFC4A0')*c[...,None]*.6
    glow(im,640,418,520,'#FFC98A',.28,2);d=np.hypot(xx-640,yy-405);m=np.clip((40-d)/1.5+.5,0,1)[...,None];im[:]=im*(1-m)+m*hexc('#FFF9E6')*1.25;water(im,.60,.82,'#1B2D5C',1.3);return im
@scene
def forest_mist():
    im=grad([(0,'#8FB4B4'),(.5,'#A5C6BF'),(1,'#5E8C88')]);glow(im,520,170,520,'#FFF6D8',.12,2)
    for i,(b,c) in enumerate(((.62,'#8DB3AE'),(.74,'#5F8E8C'),(.87,'#34635F'),(1.03,'#12332F'))):ridge(im,b,.16,41+i,c,'#A9C8C2' if i<3 else None,5,110+i*30);fog(im,b+.01,.06,20+i,'#DDEBE6',.7 if i<3 else .15)
    return im
@scene
def dunes():
    im=grad([(0,'#1E3566'),(.45,'#C98B8E'),(.62,'#FFC98C'),(1,'#FFC98C')]);glow(im,980,400,460,'#FFD08F',.32,2);glow(im,980,405,80,'#FFF6E0',.8,3)
    for i,(b,c,h) in enumerate(((.70,'#D08F70','#F0B582'),(.82,'#A4634F','#DB9570'),(1.0,'#5A2F3A','#A2604F'))):ridge(im,b,.16,61+i,c,h,2)
    return im
@scene
def candle():
    im=np.ones((H,W,3),np.float32)*hexc('#0C0708');n=noise(71,scale=300,octaves=4);x,y=820,330;glow(im,x,y,900,'#E07A22',.55,1.7);im*=(.6+.8*n)[...,None]
    d=yy-520;m=(np.abs(xx-x)<62)&(yy>452);w=np.clip((62-np.abs(xx-x))/1.5,0,1)*np.clip((yy-452)/1.5,0,1);col=hexc('#F3C58A')*(np.exp(-np.clip(yy-452,0,None)/95)*1.05+.10)[...,None]*(1-.35*((xx-x)/62)**2)[...,None];im[:]=im*(1-w[...,None])+col*w[...,None]
    e=np.clip(1.5-(((xx-x)/62)**2+((yy-452)/11)**2)*1.0,0,1);e=(((xx-x)/62)**2+((yy-452)/11)**2<1).astype(np.float32);e=cv2.GaussianBlur(e,(0,0),.8);im[:]=im*(1-e[...,None])+hexc('#FFDDA6')*1.0*e[...,None]
    cv2.line(im,(x,452),(x+1,418),(.03,.03,.05),4,cv2.LINE_AA)
    t=np.clip((yy-262)/(430-262),0,1);wd=30*np.clip(np.sin(np.pi*t**1.55),0,1)**.9*(t>0)*(t<1);f=np.clip((wd-np.abs(xx-x-5*np.sin(t*3)*(1-t)))/5,0,1)*(t>0)*(t<1);f=cv2.GaussianBlur(f.astype(np.float32),(0,0),2.2);inner=np.clip(1-np.abs(t-.62)*1.3,0,1)
    im[:]=im*(1-f[...,None])+f[...,None]*(hexc('#FFC55E')*(1.0+inner*.5)[...,None]+hexc('#FFFFFF')*(inner**2*.35)[...,None]);glow(im,x,355,210,'#FFB04A',.6,2.2)
    for i,(a,b,r) in enumerate(((180,560,60),(320,610,44),(470,520,30),(1130,590,52),(1010,540,26),(90,430,34))):
        q=np.clip((r-np.hypot(xx-a,yy-b))/3,0,1);im+=q[...,None]*hexc('#D9762A')*.16
    return im
@scene
def lamps_river():
    im=grad([(0,'#0B1238'),(.35,'#3A3672'),(.55,'#C7707C'),(.62,'#F7AE7C'),(1,'#F7AE7C')]);stars(im,22,.55,260);glow(im,420,430,420,'#FFB97F',.25,2)
    def temple(x,b,s,c):
        o=np.zeros((H,W),np.float32)
        for dx,h,w in((0,1,1),(-.85,.62,.7),(.85,.62,.7),(-1.5,.38,.5),(1.5,.38,.5)):
            t=np.clip((b-yy)/(s*h),0,1);half=s*.27*w*(1-t**1.9)*(1+.05*np.sign(np.sin(t*42)));o=np.maximum(o,np.clip(half-np.abs(xx-x-dx*s*.42)+.5,0,1)*(yy<b)*(yy>b-s*h));cv2.line(o,(int(x+dx*s*.42),int(b-s*h*.97)),(int(x+dx*s*.42),int(b-s*h*1.12)),1.0,2,cv2.LINE_AA)
        im[:]=im*(1-o[...,None])+hexc(c)*o[...,None]
    ridge(im,.63,.08,72,'#8A5674','#E0927F');temple(930,450,210,'#3A2A55');temple(1150,450,130,'#4A3560');temple(700,450,110,'#5A3E68');ridge(im,.635,.025,73,'#2B2148',None,6,60);water(im,.62,.78,'#141B46',1.0);r=np.random.default_rng(5)
    for i in range(34):
        q=r.random()**.7;x=r.random()*W;y=H*(.65+.34*q);s=2.2+9*q;m=np.clip(1-(((xx-x)/(s*2.1))**2+((yy-y)/(s*.7))**2),0,1);im[:]=im*(1-np.clip(m*3,0,1)[...,None]*.85)+hexc('#7A3B22')*np.clip(m*3,0,1)[...,None]*.85;glow(im,x,y-s*.9,s*6,'#FF9A3C',.34,2.3);glow(im,x,y-s*1.1,s*1.3,'#FFE9B0',1.0,3);glow(im,x,y+s*2.4,s*3,'#FF9A3C',.12,2)
    return im
@scene
def lotus():
    im=grad([(0,'#0B2036'),(.5,'#154A55'),(1,'#0A2A33')]);n=noise(81,scale=160,octaves=4,aspect=4);im*=(.7+.7*n)[...,None];glow(im,700,250,700,'#9FD8C8',.25,2);r=np.random.default_rng(8)
    for i in range(16):
        x,y=r.random()*W,H*(.45+.55*r.random());a=50+110*((y/H-.4));q=((xx-x)/a)**2+((yy-y)/(a*.36))**2;th=np.arctan2((yy-y)/.36,xx-x);cut=np.abs(((th-r.uniform(-3,3)+np.pi)%(2*np.pi))-np.pi)>.13;m=np.clip((1-q)*a*.35,0,1)*cut;c=hexc('#1E6B55')*(.65+.5*np.clip(1-q,0,1)+.08*np.cos(th*18))[...,None];im[:]=im*(1-m[...,None])+c*m[...,None]
    def petal(ang,L,w,c1,c2,cx=700,cy=470,sq=.62):
        dx,dy=xx-cx,(yy-cy)/sq;u=dx*np.cos(ang)+dy*np.sin(ang);v=-dx*np.sin(ang)+dy*np.cos(ang);t=np.clip(u/L,0,1);half=w*np.sin(np.pi*t**.72)**.85;m=np.clip((half-np.abs(v))/1.6,0,1)*(u>0)*(u<L);sh=(.72+.4*t-.22*(np.abs(v)/np.maximum(half,1))**2)[...,None];col=(hexc(c1)*(1-t[...,None])+hexc(c2)*t[...,None])*sh;m=m[...,None];im[:]=im*(1-m)+col*m
    glow(im,700,520,360,'#0A1E28',.0)
    for k,(L,w,n0,off,sq,c1,c2) in enumerate(((290,58,13,.1,.42,'#F7C6D4','#D9688F'),(250,56,11,.35,.62,'#FBD6DF','#E07C9F'),(205,50,9,.1,.85,'#FFE6EA','#EB96B2'),(150,42,7,.3,1.05,'#FFF2EE','#F6B7C8'))):
        for a in sorted([-np.pi/2+off+(i-(n0-1)/2)*(np.pi*1.12/n0) for i in range(n0)],key=lambda a:-abs(a+np.pi/2)):petal(a,L,w,c1,c2,700,500,sq)
    glow(im,700,450,120,'#FFE08A',.55,2.2);return im
@scene
def stones():
    im=grad([(0,'#A8A8A8'),(.55,'#C2B7A8'),(.62,'#8F9A9C'),(1,'#59686E')]);glow(im,360,170,560,'#FFF3DC',.10,2);fog(im,.55,.09,31,'#E7E2D8',.6);water(im,.62,.7,'#6C7A80',.6)
    def st(cx,cy,a,b,c,sd):
        x,y=(xx-cx)/a,(yy-cy)/b;r=(np.abs(x)**2.3+np.abs(y)**2.3);z=np.sqrt(np.clip(1-r,0,1));l=np.clip(-.55*x-.62*y+.55*z,0,1);n=noise(sd,scale=26,octaves=5,gain=.65);m=np.clip((1-r)*min(a,b)*.5+.5,0,1)[...,None];im[:]=im*(1-m)+hexc(c)*((.22+.95*l)*(.72+.55*n))[...,None]*m
    s=np.exp(-(((xx-800)/330)**2+((yy-640)/34)**2));im*=(1-s*.55)[...,None]
    for a in((800,585,215,62,'#6E6A68',91),(792,482,160,48,'#8C8078',92),(812,402,118,37,'#5F6468',93),(796,337,82,29,'#A09284',94),(806,288,50,22,'#716A6A',95)):st(*a)
    return im
# --- the twelve constellations over quiet hills
import re
CONST=eval(re.search(r'^CONST = (\{.*?^\})',open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'rubric_art.py')).read(),re.S|re.M).group(1))
SKY=[('#070C24','#1B2F6A','#5A6FA8'),('#0A0B26','#2C2A66','#8A6FA6'),('#061426','#123F5E','#4F8F9E')]
def sign_scene(i,name):
    def f():
        a,b,c=SKY[i%3];im=grad([(0,a),(.55,b),(.9,c),(1,c)]);stars(im,100+i,.75,520);glow(im,700,250,620,b,.35,2)
        pts,lines,bright=CONST[name];k=min(560/max(1e-6,max(p[0] for p in pts)-min(p[0] for p in pts)),390/max(1e-6,max(p[1] for p in pts)-min(p[1] for p in pts)));mx=(max(p[0] for p in pts)+min(p[0] for p in pts))/2;my=(max(p[1] for p in pts)+min(p[1] for p in pts))/2
        br=set(bright) if isinstance(bright,(list,tuple,set)) else {bright}
        constellation(im,[(p[0]-mx,p[1]-my,1.7 if j in br else 1) for j,p in enumerate(pts)],lines,640,265,k)
        ridge(im,.90,.15,200+i,b,c);fog(im,.86,.05,300+i,c,.45);ridge(im,1.02,.14,230+i,'#060C20',None,6,120);return im
    return f
for i,n in enumerate(CONST):S['sign-'+n]=sign_scene(i,n)
if __name__=='__main__':
    names=sys.argv[3:] or list(S)
    for n in names:finish(S[n](),n);print(n)
    if len(names)>1:
        c=[cv2.resize(cv2.imread(f'{OUT}/{n}.webp'),(426,240)) for n in names];c+=[np.zeros_like(c[0])]*(-len(c)%4);cv2.imwrite(f'{OUT}/_sheet.jpg',np.vstack([np.hstack(c[i:i+4]) for i in range(0,len(c),4)]))
