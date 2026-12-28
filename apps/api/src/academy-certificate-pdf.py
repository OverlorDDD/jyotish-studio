"""Private JSON on stdin, one PDF on stdout. Only the server selects files and fonts."""
import sys,os,io,json
from pathlib import Path
from math import cos,sin,pi
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4,landscape
from reportlab.lib.colors import HexColor as H
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF
import re,datetime
root=Path(__file__).resolve().parent/'academy-fonts'
for name,filename in [('Body','Inter_400Regular'),('Bold','Inter_700Bold'),('Title','PlayfairDisplay_400Regular'),('Quote','PlayfairDisplay_400Regular_Italic')]:
 fm.registerFont(TTFont(name,str(root/(filename+'.ttf'))))
width,height=landscape(A4)
navy='#101c34';gold='#b68a49';paper='#fbf7ec';ink='#122039';mint='#85d6c3';pale='#efd099';slate='#455b70'
levels=['I','II','III','IV','V']
courses=['Foundations of Vedic Astrology','Planetary Strength & Chart Interpretation','Planetary Yogas & Divisional Chart Practice','Timing & Predictive Techniques','Integrated Jyotish Practice']
def shape(c,x,y,rx,ry,co,n=8):
 p=c.beginPath()
 for j in range(n):
  t=2*j*pi/n; rad=rx if j%2==0 else ry
  (p.moveTo if j==0 else p.lineTo)(x+rad*cos(t),y+rad*sin(t))
 p.close();c.setFillColor(H(co));c.drawPath(p,fill=1,stroke=0)
def ring(c,x,y,r,co,w=.55):
 c.setStrokeColor(H(co));c.setLineWidth(w);c.circle(x,y,r,stroke=1,fill=0)
def label(c,x,y,text,font,sz,col,space=0,align='center',cap=640):
 while fm.stringWidth(text,font,sz)+space*(len(text)-1)>cap and sz>8:sz-=.25
 ln=fm.stringWidth(text,font,sz)+space*(len(text)-1)
 if ln>cap:raise ValueError('text overflow')
 t=c.beginText(x-ln/2 if align=='center' else x,y)
 t.setFont(font,sz);t.setCharSpace(space);t.setFillColor(H(col));t.textOut(text);t.setCharSpace(0);c.drawText(t)
def draw(c,n,name='Олександра Коваль',number=None,iso=None):
 lev=levels[n-1]
 if number:
  if not re.fullmatch('GA-JY-'+lev+'-[0-9A-F]{32}',number):raise ValueError('Unexpected credential ID')
  datetime.date.fromisoformat(iso)
 face='Title'
 if any(ord(ch) not in fm.getFont(face).face.charToGlyph for ch in name):
  face='Fallback'
  fm.registerFont(TTFont(face,os.environ.get('ACADEMY_PDF_FONT','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')))
 if not (2<=len(name)<=100) or any(ord(ch)<32 or ord(ch) not in fm.getFont(face).face.charToGlyph for ch in name):raise ValueError('Unsupported name')
 w,h=width,height;x=504
 c.setFillColor(H(paper));c.rect(0,0,w,h,stroke=0,fill=1)
 c.setFillColor(H(navy));c.rect(0,0,173,h,stroke=0,fill=1)
 for pad,lw in [(16,1),(21,.32)]:
  c.setLineWidth(lw);c.setStrokeColor(H(gold));c.rect(pad,pad,w-2*pad,h-2*pad,stroke=1,fill=0)
 for yy in (40,h-40):
  for xx in (39,w-40):shape(c,xx,yy,7,1.7,gold)
 c.setStrokeColor(H(gold));c.setLineWidth(.55);c.line(167,21,167,h-21);c.line(178,21,178,h-21)
 xx=94;yy=350
 for y in (68,522):
  ring(c,xx,y,3,pale);ring(c,xx,y,7,gold,.45)
 c.setStrokeColor(H(gold));c.line(xx,75,xx,128);c.line(xx,425,xx,515)
 for R in (57,61,66):ring(c,xx,yy,R,gold)
 c.saveState();c.translate(xx,yy)
 for j in range(60):
  c.setStrokeColor(H(pale));c.setLineWidth(.75 if j%5==0 else .35);c.line(0,57,0,52 if j%5==0 else 55);c.rotate(6)
 for j in range(6):
  c.setStrokeColor(H(mint if j==n else gold));c.setLineWidth(.6)
  c.ellipse(-19,-49,19,49,stroke=1,fill=0);c.rotate(30)
 c.restoreState()
 shape(c,xx,yy,23,6,pale,16);ring(c,xx,yy,5,navy)
 label(c,xx,236,'LEVEL','Bold',10,pale,3)
 label(c,xx,177,lev,'Title',54,paper,1)
 for j in range(5):
  xp=56+19*j
  if j<n:shape(c,xp,151,6,2.1,mint)
  else:ring(c,xp,151,3,'#7894a4')
 label(c,x,524,'GALAXIORA   ACADEMY','Bold',12,slate,3.3)
 for side in [-1,1]:
  c.setLineWidth(.6);c.setStrokeColor(H(gold));c.line(x+side*17,501,x+side*116,501)
 shape(c,x,501,9,2.6,gold)
 label(c,x,453,'Diploma of Completion','Title',34,ink,.1)
 label(c,x,416,'Vedic Astrology  ·  Jyotish','Quote',23,'#886126')
 label(c,x,379,'This diploma certifies that','Body',12,slate)
 limit=541
 if fm.stringWidth(name,face,22)<limit:
  label(c,x,319,name,face,36,ink,cap=limit)
 else:
  mid=min(range(1,len(name)),key=lambda j: max(fm.stringWidth(s,face,16) for s in (name[:j],name[j:]))+(0 if name[j-1]==' ' else 28))
  for j,t in enumerate([name[:mid],name[mid:]]):label(c,x,344-30*j,t.strip(),face,22,ink,cap=limit)
 c.setStrokeColor(H(gold));c.setLineWidth(.65);c.line(x-222,299,x+222,299)
 label(c,x,270,'has attained Level '+lev+' in Vedic Astrology at Galaxiora Academy','Bold',14,ink,cap=550)
 label(c,x,247,'by completing the course and passing its final assessment.','Body',12,slate)
 label(c,x,207,courses[n-1],'Title',20,ink,cap=545)
 c.setStrokeColor(H(gold));c.line(222,165,785,165)
 if number:
  url='https://galaxiora.com/en/academy/verify?number='+number
  for y,v in [(137,'ISSUED   /   '+iso),(113,number),(89,'galaxiora.com/en/academy/verify')]:label(c,222,y,v,'Body',10,slate,0,'left',450)
  c.linkURL(url,(220,79,783,150),relative=0,thickness=0)
  qr=QrCodeWidget(url);a,b,xx,yy=qr.getBounds();sz=78;d=Drawing(sz,sz,transform=[sz/(xx-a),0,0,sz/(yy-b),0,0]);d.add(qr);renderPDF.draw(d,c,709,76)
 else:
  label(c,222,127,'SPECIMEN   /   NOT ISSUED','Bold',10,'#8a622d',1.5,'left')
  label(c,222,103,'Sample name   ·   Verification available only on issued diplomas','Body',10,slate,0,'left')
  for R in (28,32):ring(c,747,116,R,gold)
  shape(c,747,116,23,6,gold,16)
 label(c,x,54,'ACADEMY COURSE CREDENTIAL    /    GALAXIORA.COM','Bold',8,slate,1.5)
 c.showPage()

def render(data):
 number=data['id']
 if not re.fullmatch(r'GA-JY-(?:I|II|III|IV|V)-[0-9A-F]{32}',number):raise ValueError('Invalid number')
 num=levels.index(number.split('-')[2])+1
 date=datetime.date.fromisoformat(data['issuedAt']).isoformat()
 stream=io.BytesIO()
 doc=canvas.Canvas(stream,pagesize=(width,height))
 doc.setAuthor('Galaxiora Academy')
 doc.setTitle('Galaxiora Academy - Vedic Astrology - Level '+levels[num-1])
 doc.setSubject('Galaxiora-Academy-Diploma-v1')
 draw(doc,num,data['displayName'],number,date)
 doc.save()
 return stream.getvalue()

if __name__=='__main__':
 try:sys.stdout.buffer.write(render(json.loads(sys.stdin.read(8192))))
 except Exception:sys.stderr.write('ACADEMY_PDF_RENDER_FAILED\n');sys.exit(1)
