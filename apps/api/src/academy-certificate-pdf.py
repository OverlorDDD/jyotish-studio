"""Private JSON on stdin, PDF on stdout. No file paths supplied by learners."""
import io,json,os,re,sys,datetime
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4,landscape
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF

def timing_frame(c,w,h,navy,gold):
    # Quarter circles and a 27-tick dial are specific to the timing course.
    c.saveState()
    c.setFillColor(navy)
    for x,y,dx,dy in [(0,0,w,23),(0,h-23,w,23),(0,23,23,h-46),(w-23,23,23,h-46)]:
        c.rect(x,y,dx,dy,fill=1,stroke=0)
    c.setStrokeColor(gold)
    c.setLineWidth(.6)
    for x,y,a in [(36,36,0),(w-36,36,90),(w-36,h-36,180),(36,h-36,270)]:
        for r in (20,25,34):
            c.arc(x-r,y-r,x+r,y+r,startAng=a,extent=90)
    c.translate(w/2,h-87)
    c.setFillColor(navy)
    c.circle(0,0,33,fill=1)
    c.setStrokeColor(HexColor('#e9c67f'))
    for i in range(27):
        c.line(0,24 if i%3 else 21,0,29)
        c.rotate(360/27)
    c.setLineWidth(1)
    for i in range(4):
        c.ellipse(-5,-17,5,17)
        c.rotate(45)
    c.restoreState()

def render(data):
    number,name,date=data['id'],data['displayName'],data['issuedAt']
    if not re.fullmatch(r'GA-JY-(?:I|II|III|IV)-[0-9A-F]{32}',number) or not 2<=len(name)<=100 or any(ord(c)<32 for c in name):raise ValueError('invalid certificate fields')
    datetime.date.fromisoformat(date)
    level,title={
        'I': ('Beginner I','Foundations of Vedic Astrology'),
        'II': ('Beginner II','Planetary Strength & Chart Interpretation'),
        'III': ('Practitioner III','Planetary Yogas & Divisional Chart Practice'),
        'IV': ('Practitioner IV','Timing & Predictive Techniques'),
    }[number.split('-')[2]]
    diploma=number.startswith('GA-JY-IV-')
    font=TTFont('Academy',os.environ.get('ACADEMY_PDF_FONT','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
    if any(ord(c) not in font.face.charToGlyph for c in name):raise ValueError('name glyph not supported')
    pdfmetrics.registerFont(font)
    b=io.BytesIO();w,h=landscape(A4);c=canvas.Canvas(b,pagesize=(w,h),invariant=1)
    navy=HexColor('#101a30');gold=HexColor('#a77c35');muted=HexColor('#52627a')
    c.setTitle('Galaxiora Academy '+level);c.setAuthor('Galaxiora Academy');c.setFillColor(HexColor('#faf7ee'));c.rect(0,0,w,h,fill=1,stroke=0);c.setStrokeColor(gold);c.setLineWidth(2);c.rect(29,29,w-58,h-58,fill=0,stroke=1);c.setLineWidth(.6);c.rect(36,36,w-72,h-72,fill=0,stroke=1)
    def center(t,y,size,color):
        c.setFont('Academy',size);c.setFillColor(color);c.drawCentredString(w/2,y,t)
    if diploma:
        timing_frame(c,w,h,navy,gold)
    else:
        for a in (0,60,120):
            c.saveState();c.translate(w/2,h-90);c.rotate(a);c.setStrokeColor(gold);c.ellipse(-22,-8,22,8,stroke=1,fill=0);c.restoreState()
    center('GALAXIORA ACADEMY',h-(143 if diploma else 135),13,gold)
    center('Diploma of Completion' if diploma else 'Certificate of Achievement',h-188,30,navy)
    if diploma:
        center('Vedic Astrology (Jyotish)',h-210,15,gold)
    center('This certifies that',h-230,13,muted)
    size=36
    while size>11 and pdfmetrics.stringWidth(name,'Academy',size)>w-140:size-=1
    if pdfmetrics.stringWidth(name,'Academy',size)>w-140:
        split=min(range(1,len(name)),key=lambda i:abs(i-len(name)/2)+(0 if name[i-1]==' ' else len(name)))
        lines=[name[:split].strip(),name[split:].strip()];size=24
        while size>10 and any(pdfmetrics.stringWidth(line,'Academy',size)>w-140 for line in lines):size-=1
        if any(pdfmetrics.stringWidth(line,'Academy',size)>w-140 for line in lines):raise ValueError('name too wide')
        for i,line in enumerate(lines):center(line,h-260-i*28,size,navy)
    else:center(name,h-280,size,navy)
    c.setStrokeColor(gold);c.line(150,h-297,w-150,h-297)
    center('has successfully completed the course',h-331,12,muted);center(title,h-361,21,navy);center(level.upper(),h-391,15,gold);center('Vimshottari periods  •  Gochar  •  Integrated timing practice  •  Final assessment passed' if diploma else 'Internal course completion certificate • Final assessment passed',h-418,10,muted)
    url='https://galaxiora.com/en/academy/verify?number='+number
    c.setFont('Academy',9);c.setFillColor(navy);c.drawString(62,107,('Diploma number: ' if diploma else 'Certificate number: ')+number);c.drawString(62,89,'Issued: '+date);c.drawString(62,71,'Verify at galaxiora.com/en/academy/verify');c.linkURL(url,(60,63,440,80),relative=0,thickness=0)
    q=QrCodeWidget(url);x0,y0,x1,y1=q.getBounds();scale=65/(x1-x0);d=Drawing(65,65,transform=[scale,0,0,scale,0,0]);d.add(q);renderPDF.draw(d,c,w-131,60)
    c.showPage();c.save();return b.getvalue()

if __name__=='__main__':
    try:sys.stdout.buffer.write(render(json.loads(sys.stdin.read(8192))))
    except Exception:sys.stderr.write('ACADEMY_PDF_RENDER_FAILED\n');sys.exit(1)
