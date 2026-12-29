"""Private JSON on stdin, one PDF on stdout. The server chooses the fonts; nothing is read from the network."""
import sys, io, json
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib.colors import HexColor as H
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, CondPageBreak, Flowable, Frame, KeepTogether, NextPageTemplate,
                                PageBreak, PageTemplate, Paragraph, Spacer, Table, TableStyle)

root = Path(__file__).resolve().parent / 'academy-fonts'
for name, filename in [('Body', 'Inter_400Regular'), ('Bold', 'Inter_700Bold'), ('Title', 'PlayfairDisplay_400Regular')]:
    fm.registerFont(TTFont(name, str(root / (filename + '.ttf'))))
fm.registerFontFamily('Body', normal='Body', bold='Bold', italic='Body', boldItalic='Bold')
W, HT = A4
NAVY, GOLD, INK, SLATE, LINE, PALE = '#101c34', '#9a7234', '#1b2536', '#4a5a70', '#d9d0bd', '#f7f2e7'
M = 56


def style(name, font='Body', size=11, lead=17, color=INK, **k):
    return ParagraphStyle(name, fontName=font, fontSize=size, leading=lead, textColor=H(color), **k)


BODY = style('body', spaceAfter=8)
LEAD = style('lead', 'Bold', 12.5, 18.5, spaceAfter=9)
H1 = style('h1', 'Title', 25, 31, NAVY, spaceAfter=12)
H2 = style('h2', 'Bold', 13, 18, NAVY, spaceBefore=14, spaceAfter=7)
SMALL = style('small', size=9.5, lead=14, color=SLATE, spaceAfter=3)
CELL = style('cell', size=9.5, lead=13)
HEAD = style('head', 'Bold', 9.5, 13, NAVY)


def p(text, s=BODY):
    return Paragraph(escape(str(text)), s)


class Chart(Flowable):
    """South Indian square: signs keep their place, the first house is marked."""
    GRID = [(0, 0, 12), (1, 0, 1), (2, 0, 2), (3, 0, 3), (0, 1, 11), (3, 1, 4), (0, 2, 10), (3, 2, 5), (0, 3, 9), (1, 3, 8), (2, 3, 7), (3, 3, 6)]

    def __init__(self, data, size):
        super().__init__()
        self.data, self.width, self.height = data, size, size

    def draw(self):
        c, s = self.canv, self.width / 4
        big = s > 70
        cells = {x['sign']: x for x in self.data['cells']}
        for col, row, sign in self.GRID:
            cell, x, y = cells[sign], col * s, self.height - (row + 1) * s
            first = cell['house'] == 1
            c.setFillColor(H('#f3e6c8' if first else '#ffffff'))
            c.setStrokeColor(H(GOLD))
            c.setLineWidth(.7)
            c.rect(x, y, s, s, fill=1, stroke=1)
            c.setFillColor(H(SLATE))
            c.setFont('Body', 7.5 if big else 6)
            c.drawString(x + 4, y + s - (10 if big else 8), cell['name'])
            c.drawRightString(x + s - 4, y + 4, str(cell['house']))
            c.setFillColor(H(INK))
            size = 11 if big else 8.5
            c.setFont('Bold', size)
            per = 2
            rows = [cell['planets'][i:i + per] for i in range(0, len(cell['planets']), per)]
            for i, line in enumerate(rows):
                c.drawString(x + 5, y + s - (25 if big else 18) - i * (size + 2.5), '  '.join(line))
        c.setFillColor(H(NAVY))
        c.setFont('Title', 26 if big else 17)
        c.drawCentredString(self.width / 2, self.height / 2 - 7, self.data['id'])


def grid(rows, widths, head=True):
    t = Table(rows, colWidths=widths, repeatRows=1 if head else 0)
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LINEBELOW', (0, 0), (-1, -1), .5, H(LINE)), ('LEFTPADDING', (0, 0), (-1, -1), 5), ('RIGHTPADDING', (0, 0), (-1, -1), 5),
                           ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 6)] + ([('BACKGROUND', (0, 0), (-1, 0), H(PALE))] if head else [])))
    return t


def build(d):
    def cover(c, _doc):
        c.setFillColor(H(NAVY))
        c.rect(0, 0, W, HT, fill=1, stroke=0)
        c.setStrokeColor(H('#c9a562'))
        c.setLineWidth(.8)
        c.rect(26, 26, W - 52, HT - 52, fill=0, stroke=1)
        c.setFillColor(H('#efd099'))
        c.setFont('Bold', 12)
        c.drawCentredString(W / 2, HT - 92, d['brand'])
        size = 40
        while fm.stringWidth(d['title'], 'Title', size) > W - 120:
            size -= 1
        c.setFont('Title', size)
        c.drawCentredString(W / 2, HT - 215, d['title'])
        c.setFillColor(H('#d5dfec'))
        c.setFont('Body', 13)
        c.drawCentredString(W / 2, HT - 245, d['subtitle'])
        y = HT - 330
        for block in (d['birth'], d['key']):
            for label, value in block:
                c.setFillColor(H('#b6c5db'))
                c.setFont('Body', 11.5)
                c.drawRightString(W / 2 - 14, y, label)
                c.setFillColor(H('#ffffff'))
                size = 13
                while fm.stringWidth(value, 'Bold', size) > W / 2 - 60 and size > 7:
                    size -= .5
                c.setFont('Bold', size)
                c.drawString(W / 2 + 2, y, value)
                y -= 27
            y -= 20
        c.setFillColor(H('#b6c5db'))
        c.setFont('Body', 10)
        c.drawCentredString(W / 2, 52, 'galaxiora.com   ·   ' + d['createdAt'])

    def page(c, doc):
        c.setStrokeColor(H(LINE))
        c.setLineWidth(.6)
        c.line(M, 46, W - M, 46)
        c.setFillColor(H(SLATE))
        c.setFont('Body', 9)
        c.drawString(M, 32, 'Galaxiora')
        c.drawRightString(W - M, 32, str(doc.page))

    out, inner = io.BytesIO(), W - 2 * M
    doc = BaseDocTemplate(out, pagesize=A4, title=d['title'], author='Galaxiora', lang=d['language'])
    frame = lambda n: Frame(M, 58, inner, HT - 58 - 50, id=n, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
    doc.addPageTemplates([PageTemplate('cover', [frame('a')], onPage=cover), PageTemplate('page', [frame('b')], onPage=page)])
    s = [NextPageTemplate('page'), PageBreak()]
    main, d9, d10 = d['charts']
    s += [p(d['chartsTitle'], H1), p(main['id'] + '. ' + main['title'], H2), Chart(main, 312), Spacer(1, 6)]
    half = (inner - 24) / 2
    pair = Table([[p(x['id'] + '. ' + x['title'], style('pair', 'Bold', 10.5, 14, NAVY)) for x in (d9, d10)], [Chart(x, half - 6) for x in (d9, d10)]], colWidths=[half + 12, half + 12])
    pair.setStyle(TableStyle([('LEFTPADDING', (0, 0), (-1, -1), 0), ('VALIGN', (0, 0), (-1, -1), 'BOTTOM')]))
    s += [pair, Spacer(1, 8), p(d['legend'], SMALL), PageBreak(), p(d['tableTitle'], H1),
          grid([[p(x, HEAD) for x in d['tableHead']]] + [[p(x, CELL) for x in row] for row in d['table']], [inner * k for k in (.15, .15, .12, .08, .27, .23)]), Spacer(1, 30)]
    for ch in d['chapters']:
        s += [CondPageBreak(230), p(ch['title'], H1), p(ch['lead'], LEAD)] + [p(x) for x in ch['paragraphs']]
        if ch['why']:
            why = [p(x, SMALL) for x in ch['why']]
            s += [KeepTogether([p(d['whyTitle'], style('why', 'Bold', 10.5, 15, GOLD, spaceBefore=6, spaceAfter=4)), why[0]])] + why[1:]
        s.append(Spacer(1, 26))
    s += [PageBreak(), p(d['periodsTitle'], H1), p(d['periodsLead'])]
    for x in d['periods']:
        head = '<b>' + escape(x['planet']) + '</b>  ' + escape(x['dates'] + ', ' + x['age']) + (' <font name="Bold" color="' + GOLD + '">' + escape(d['currentLabel']) + '</font>' if x['current'] else '')
        s.append(KeepTogether([Paragraph(head, style('period', size=11.5, lead=16, color=NAVY, spaceBefore=10, spaceAfter=3)), p(x['fact'], SMALL)] + ([p(x['text'])] if x['text'] else [])))
    s += [CondPageBreak(200), p(d['minorTitle'], H2), grid([[p(x, HEAD) for x in d['minorHead']]] + [[p(x, CELL) for x in row] for row in d['minor']], [inner * k for k in (.24, .28, .48)]),
          KeepTogether([p(d['noteTitle'], H2)] + [p(x) for x in d['note']])]
    doc.build(s)
    return out.getvalue()


if __name__ == '__main__':
    sys.stdout.buffer.write(build(json.loads(sys.stdin.buffer.read())))
