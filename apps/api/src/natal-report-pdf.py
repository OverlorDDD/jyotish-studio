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
from reportlab.platypus.tableofcontents import TableOfContents

root = Path(__file__).resolve().parent / 'academy-fonts'
for name, filename in [('Body', 'Inter_400Regular'), ('Bold', 'Inter_700Bold'), ('Title', 'PlayfairDisplay_400Regular'), ('TitleI', 'PlayfairDisplay_400Regular_Italic')]:
    fm.registerFont(TTFont(name, str(root / (filename + '.ttf'))))
fm.registerFontFamily('Body', normal='Body', bold='Bold', italic='Body', boldItalic='Bold')
W, HT = A4
M, INNER = 58, A4[0] - 116
NAVY, GOLD, INK, SLATE, LINE, PALE, PAPER = '#101c34', '#94692a', '#1b2536', '#4a5a70', '#dccfb2', '#f5eedd', '#fdfbf6'
TIER = {'strong': '#2f6b52', 'mixed': '#94692a', 'hard': '#9c3f38'}
SOFT = {'strong': '#e6f0ea', 'mixed': '#f8efdb', 'hard': '#f7e6e3'}
JOIN = {'agree': 'strong', 'grow': 'strong', 'fade': 'hard', 'even': 'mixed', 'hard': 'hard'}
STRIP = ['#c9837c', '#e6c1b4', '#ece4d2', '#a9cdb9', '#3f8465']


def style(name, font='Body', size=11, lead=17, color=INK, **k):
    return ParagraphStyle(name, fontName=font, fontSize=size, leading=lead, textColor=H(color), **k)


BODY = style('body', spaceAfter=8)
LEAD = style('lead', 'Title', 16, 23, NAVY, spaceAfter=11)
H1 = style('h1', 'Title', 26, 32, NAVY, spaceAfter=3)
H2 = style('h2', 'Title', 18, 24, NAVY, spaceBefore=16, spaceAfter=6)
SUB = style('sub', size=10.5, lead=15, color=SLATE, spaceAfter=12)
SMALL = style('small', size=9, lead=13, color=SLATE)
CELL = style('cell', size=9, lead=12.8)
KEY = style('key', 'Bold', 8.6, 12.8, GOLD)
STRONG = style('strong', 'Bold', 11, 16, NAVY, spaceAfter=2)


def p(text, s=BODY):
    return Paragraph(escape(str(text)), s)


def tint(name, color, base=BODY, **k):
    return ParagraphStyle(name, parent=base, textColor=H(color), **k)


class Heading(Paragraph):
    """A chapter title that also goes to the contents page and to the PDF outline."""
    count = 0

    def __init__(self, text, level=0, s=H1):
        super().__init__(escape(text), s)
        self.entry = (level, text)
        Heading.count += 1
        self.key = 'h%d' % Heading.count


class Chart(Flowable):
    """South Indian square: signs keep their place, the first house is marked."""
    GRID = [(0, 0, 12), (1, 0, 1), (2, 0, 2), (3, 0, 3), (0, 1, 11), (3, 1, 4), (0, 2, 10), (3, 2, 5), (0, 3, 9), (1, 3, 8), (2, 3, 7), (3, 3, 6)]

    def __init__(self, data, size):
        super().__init__()
        self.data, self.width, self.height = data, size, size

    def draw(self):
        c, s = self.canv, self.width / 4
        cells = {x['sign']: x for x in self.data['cells']}
        names = s >= 50
        for col, row, sign in self.GRID:
            cell, x, y = cells[sign], col * s, self.height - (row + 1) * s
            c.setFillColor(H('#f0dfb8' if cell['house'] == 1 else '#ffffff'))
            c.setStrokeColor(H('#b9954f'))
            c.setLineWidth(.6)
            c.rect(x, y, s, s, fill=1, stroke=1)
            c.setFillColor(H(SLATE))
            small = 7 if names else 5.6
            c.setFont('Body', small)
            if names:
                c.drawString(x + 3, y + s - 9, cell['name'])
            c.drawRightString(x + s - 2.5, y + 2.5, str(cell['house']))
            c.setFillColor(H(INK))
            size = min(10.5, s * .2)
            planets, per = cell['planets'], 2
            rows = [planets[i:i + per] for i in range(0, len(planets), per)]
            top = y + s - (20 if names else size + 1.5)
            while len(rows) * (size + 1) > top + size - y - small and size > 4:
                size -= .3
            c.setFont('Bold', size)
            for i, line in enumerate(rows):
                c.drawString(x + 3, top - i * (size + 1), ' '.join(line).replace('ᴿ', '*'))
        c.setFillColor(H(NAVY))
        c.setFont('Title', max(11, s * .42))
        c.drawCentredString(self.width / 2, self.height / 2 - s * .13, self.data['id'])


class Dots(Flowable):
    def __init__(self, label, value, tier):
        super().__init__()
        self.label, self.value, self.color, self.width, self.height = label, value, TIER[tier], INNER / 2 - 10, 16

    def draw(self):
        c = self.canv
        c.setFillColor(H(SLATE))
        c.setFont('Body', 9.5)
        c.drawString(0, 4, self.label)
        x = fm.stringWidth(self.label, 'Body', 9.5) + 12
        for i in range(5):
            c.setFillColor(H(self.color if i < self.value else '#e2dac6'))
            c.circle(x + i * 13, 7.5, 4.2, fill=1, stroke=0)


class Strip(Flowable):
    """How a planet feels in each of the sixteen charts."""
    def __init__(self, values, columns, head=False):
        super().__init__()
        self.values, self.columns, self.head, self.width, self.height = values, columns, head, INNER - 24, 25

    def draw(self):
        c, w = self.canv, self.width / 16
        for i, v in enumerate(self.values):
            c.setFillColor(H('#ffffff' if v < 0 else STRIP[v]))
            c.setStrokeColor(H(LINE))
            c.setLineWidth(.5)
            c.roundRect(i * w + 1, 10, w - 2, 14, 2.5, fill=1, stroke=1)
            c.setFillColor(H(SLATE))
            c.setFont('Body', 7)
            c.drawCentredString(i * w + w / 2, 1, self.columns[i])


def box(rows, fill, edge=None, pad=13, width=None, widths=None, extra=()):
    t = Table(rows, colWidths=widths or [width or INNER], splitByRow=1)
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), H(fill)), ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), pad), ('RIGHTPADDING', (0, 0), (-1, -1), pad),
                           ('TOPPADDING', (0, 0), (-1, -1), 3), ('BOTTOMPADDING', (0, 0), (-1, -1), 3), ('TOPPADDING', (0, 0), (-1, 0), pad - 3), ('BOTTOMPADDING', (0, -1), (-1, -1), pad - 3)]
                          + ([('LINEBEFORE', (0, 0), (0, -1), 3, H(edge))] if edge else []) + list(extra)))
    return t


def tag(text, tier):
    return Paragraph('<font name="Bold" size="8.8" color="%s">%s</font>' % (TIER[tier], escape(text)), CELL)


def build(d):
    w = d['words']

    def paper(c):
        c.setFillColor(H(PAPER))
        c.rect(0, 0, W, HT, fill=1, stroke=0)

    def cover(c, _doc):
        c.setFillColor(H(NAVY))
        c.rect(0, 0, W, HT, fill=1, stroke=0)
        c.setStrokeColor(H('#2b3b5c'))
        c.setLineWidth(.7)
        for r in (120, 165, 212, 262):
            c.circle(W / 2, HT - 330, r, fill=0, stroke=1)
        import math
        for i in range(12):
            a = math.radians(i * 30)
            c.line(W / 2 + 120 * math.cos(a), HT - 330 + 120 * math.sin(a), W / 2 + 262 * math.cos(a), HT - 330 + 262 * math.sin(a))
        c.setStrokeColor(H('#c9a562'))
        c.rect(26, 26, W - 52, HT - 52, fill=0, stroke=1)
        c.setFillColor(H('#efd099'))
        c.setFont('Bold', 11.5)
        c.drawCentredString(W / 2, HT - 76, d['brand'])
        c.setFillColor(H(NAVY))
        c.circle(W / 2, HT - 330, 119, fill=1, stroke=0)
        lines, size = d['title'].rsplit(' ', 1), 35
        c.setFillColor(H('#efd099'))
        c.setFont('Title', size)
        while max(fm.stringWidth(x, 'Title', size) for x in lines) > 205:
            size -= 1
        c.setFont('Title', size)
        c.drawCentredString(W / 2, HT - 325, lines[0])
        c.drawCentredString(W / 2, HT - 325 - size * 1.2, lines[1])
        c.setFillColor(H('#d5dfec'))
        c.setFont('Body', 12.5)
        c.drawCentredString(W / 2, 208, d['subtitle'])
        y = 168
        for label, value in d['birth']:
            c.setFillColor(H('#b6c5db'))
            c.setFont('Body', 10.5)
            c.drawRightString(W / 2 - 12, y, label)
            c.setFillColor(H('#ffffff'))
            size = 11.5
            while fm.stringWidth(value, 'Bold', size) > W / 2 - 60 and size > 7:
                size -= .5
            c.setFont('Bold', size)
            c.drawString(W / 2 + 4, y, value)
            y -= 21
        c.setFillColor(H('#b6c5db'))
        c.setFont('Body', 9.5)
        c.drawCentredString(W / 2, 46, 'galaxiora.com   ·   ' + d['createdAt'])

    def page(c, doc):
        paper(c)
        c.setStrokeColor(H(LINE))
        c.setLineWidth(.6)
        c.line(M, 46, W - M, 46)
        c.setFillColor(H(SLATE))
        c.setFont('Body', 8.5)
        c.drawString(M, 32, 'Galaxiora  ·  ' + d['title'])
        c.drawRightString(W - M, 32, str(doc.page))

    class Doc(BaseDocTemplate):
        def afterFlowable(self, x):
            if isinstance(x, Heading):
                level, text = x.entry
                key = x.key
                self.canv.bookmarkPage(key)
                self.canv.addOutlineEntry(text, key, level, closed=level == 0)
                self.notify('TOCEntry', (level, escape(text), self.page, key))

    out = io.BytesIO()
    doc = Doc(out, pagesize=A4, title=d['title'], author='Galaxiora', lang=d['language'])
    frame = lambda n: Frame(M, 58, INNER, HT - 58 - 46, id=n, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
    doc.addPageTemplates([PageTemplate('cover', [frame('a')], onPage=cover), PageTemplate('page', [frame('b')], onPage=page)])
    s = [NextPageTemplate('page'), PageBreak()]

    # The main thing in a minute, then how to read and the contents.
    b = d['brief']
    s += [Heading(b['title']), Spacer(1, 6), p(b['theme'], LEAD)]
    half = (INNER - 12) / 2
    bullets = lambda title, items, tier: box([[tag(title, tier)]] + [[p(x, style('b', size=10.5, lead=15.5, spaceAfter=3))] for x in items], SOFT[tier], TIER[tier], width=half)
    s += [Table([[bullets(b['plusTitle'], b['plus'], 'strong'), bullets(b['minusTitle'], b['minus'], 'hard')]], colWidths=[half + 12, half], style=[('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 0), ('VALIGN', (0, 0), (-1, -1), 'TOP')])]
    if b['clash']:
        s += [Spacer(1, 12), box([[tag(b['clashTitle'], 'mixed')], [p(b['clash']['title'], STRONG)], [p(b['clash']['text'])]], SOFT['mixed'], TIER['mixed'])]
    s += [Spacer(1, 18), p(d['guide']['title'], H2)] + [p(x) for x in d['guide']['items']] + [PageBreak()]
    toc = TableOfContents(dotsMinLevel=0)
    toc.levelStyles = [style('t0', 'Title', 13.5, 21, NAVY, spaceBefore=6), style('t1', size=10, lead=15.5, color=SLATE, leftIndent=14)]
    s += [toc, PageBreak()]

    # Twelve areas.
    small = 104
    for i, a in enumerate(d['areas']):
        if i == 0:
            s += [Heading(d['areasTitle']), p(d['areasLead'], SUB)]
        else:
            s += [PageBreak()]
        s += [Heading(a['title'], 1, H1 if i else H2), p(a['about'], SUB), p(a['lead'], LEAD),
              Table([[Dots(w['given'], a['given'], 'strong' if a['given'] > 3 else 'hard' if a['given'] < 3 else 'mixed'), Dots(w['unfold'], a['unfold'], 'strong' if a['unfold'] > 3 else 'hard' if a['unfold'] < 3 else 'mixed')]], colWidths=[INNER / 2] * 2, style=[('LEFTPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 8)])]
        s += [p(x) for x in a['paragraphs'] + [a['drive']]]
        tier = JOIN[a['join']['kind']]
        s += [Spacer(1, 4), box([[tag(a['join']['label'], tier)], [p(a['join']['text'])]], SOFT[tier], TIER[tier]), Spacer(1, 10),
              KeepTogether([p(w['advice'], STRONG), p(a['advice'])])]
        for label, value in ((w['timing'], a['timing']), (w['links'], ' · '.join(a['links']))):
            if value:
                s.append(Paragraph('<font name="Bold" color="%s">%s:</font> %s' % (GOLD, escape(label), escape(value)), style('links', size=10, lead=15, color=INK, spaceAfter=4)))
        s.append(Spacer(1, 8))
        right = INNER - small - 26 - 20
        rows = Table([[p(k, KEY), p(v, CELL)] for k, v in a['evidence']], colWidths=[92, right - 92], style=[('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 6), ('TOPPADDING', (0, 0), (-1, -1), 2), ('BOTTOMPADDING', (0, 0), (-1, -1), 2)])
        pics = [Chart(a['charts'][0], small), Spacer(1, 8), Chart(a['charts'][1], small)]
        s.append(KeepTogether([box([[tag(w['why'], 'mixed'), ''], [pics, rows]], PALE, widths=[small + 26, INNER - small - 26], pad=11, extra=[('SPAN', (0, 0), (1, 0))])]))

    # The D60 chapter; absent when the owner does not know the birth time.
    if d['deep']:
        g = d['deep']
        s += [PageBreak(), Heading(g['title']), p(g['about'], SUB), p(g['lead'], LEAD), p(g['root']), p(g['thread']), Spacer(1, 6)]
        for title, items, tier in ((g['giftTitle'], g['gifts'], 'strong'), (g['debtTitle'], g['debts'], 'hard')):
            if items:
                s.append(p(title, tint('dt', TIER[tier], H2)))
            for x in items:
                s += [KeepTogether([box([[p(x['name'], STRONG)], [p(x['text'])], [p(x['evidence'], SMALL)]], SOFT[tier], TIER[tier], pad=10)]), Spacer(1, 7)]
        s.append(Spacer(1, 8))
        for title, items in ((g['holdTitle'], g['hold']), (g['askTitle'], g['ask'])):
            if items:
                s += [KeepTogether([p(title, STRONG), p(' · '.join(items))])]
        size = 150
        rows = Table([[p(k, KEY), p(v, CELL)] for k, v in g['evidence']], colWidths=[92, INNER - size - 46 - 92], style=[('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('TOPPADDING', (0, 0), (-1, -1), 2), ('BOTTOMPADDING', (0, 0), (-1, -1), 2)])
        s += [Spacer(1, 8), KeepTogether([box([[tag(w['why'], 'mixed'), ''], [Chart(g['picture'], size), rows]], PALE, widths=[size + 26, INNER - size - 26], pad=11, extra=[('SPAN', (0, 0), (1, 0))])])]

    # Nine forces.
    s += [CondPageBreak(380) if d['deep'] else PageBreak(), Spacer(1, 22 if d['deep'] else 0), Heading(d['forcesTitle']), p(d['forcesLead'], SUB)]
    for f in d['forces']:
        head = Paragraph('<font name="Title" size="15" color="%s">%s</font>   <font name="Bold" size="8.8" color="%s">%s</font>' % (NAVY, escape(f['name']), TIER[f['tier']], escape(w['tier'][f['tier']])), style('fh', size=15, lead=20, spaceAfter=2))
        block = [[head], [p(f['text'] + ' ' + f['where'], style('ft', size=10.5, lead=15.5))]]
        if f['strip']:
            block.append([Strip(f['strip'], d['columns'])])
        block.append([p(f['planet'] + '. ' + f['evidence'], SMALL)])
        s += [KeepTogether([box(block, '#ffffff', TIER[f['tier']], pad=12)]), Spacer(1, 9)]

    # Pairs and links.
    s += [PageBreak(), Heading(d['pairsTitle']), p(d['pairsLead'], SUB)]
    for x in d['pairs']:
        s.append(KeepTogether([p(x['title'], STRONG), Table([[tag(w['gift'], 'strong'), p(x['gift'])], [tag(w['price'], 'hard'), p(x['price'])]], colWidths=[64, INNER - 64], style=[('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('TOPPADDING', (0, 0), (-1, -1), 1), ('BOTTOMPADDING', (0, 0), (-1, -1), 0)]), p(x['evidence'], SMALL), Spacer(1, 11)]))
    s += [CondPageBreak(300), Spacer(1, 8), Heading(d['linksTitle']), p(d['linksLead'], SUB)]
    if d['hub']:
        s += [box([[tag(d['hubLabel'], 'mixed')], [p(d['hub']['title'], style('hub', 'Title', 17, 23, NAVY))], [p(d['hub']['text'])], [p(d['hubFrom'] + ': ' + ' · '.join(d['hub']['from']), SMALL)]], SOFT['mixed'], TIER['mixed']), Spacer(1, 12)]
    for x in d['twins']:
        s.append(KeepTogether([p('  +  '.join(x['areas']), STRONG), p(x['text']), p(x['evidence'], SMALL), Spacer(1, 11)]))

    # Sixteen charts, two to a page.
    s += [PageBreak(), Heading(d['chartsTitle']), p(d['chartsLead'], SUB), p(d['legend'].replace('ᴿ', '*'), SMALL), Spacer(1, 8)]
    size = 212
    for i, x in enumerate(d['charts']):
        text = [p(x['title'], style('ct', 'Title', 17, 22, NAVY)), p(x['name'], KEY), Spacer(1, 4), p(x['about'], style('ca', size=10, lead=14.5, color=SLATE, spaceAfter=6))]
        if x['tier']:
            text.append(tag(w['tier'][x['tier']], x['tier']))
        text += [p(x['text'], style('cx', size=11, lead=16.5, spaceAfter=6))] + ([p(x['helps'], style('ch', size=10, lead=14.5, spaceAfter=6))] if x['helps'] else []) + [p(x['evidence'], SMALL)]
        s.append(KeepTogether([Table([[Chart(x['picture'], size), text]], colWidths=[size + 20, INNER - size - 20], style=[('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (-1, -1), 0), ('BOTTOMPADDING', (0, 0), (-1, -1), 20)])]))

    # Special combinations.
    if d['yogas']:
        s += [PageBreak(), Heading(d['yogasTitle']), p(d['yogasLead'], SUB)]
        for y in d['yogas']:
            tier = {'plus': 'strong', 'minus': 'hard', 'both': 'mixed'}[y['kind']]
            s += [KeepTogether([box([[p(y['title'], STRONG)], [p(y['text'])], [p(y['evidence'], SMALL)]], SOFT[tier], TIER[tier])]), Spacer(1, 9)]

    # Time.
    s += [PageBreak(), Heading(d['periodsTitle']), p(d['periodsLead'], SUB)]

    def moment(x, fill, status=''):
        left = [p(x['dates'], style('pd', 'Bold', 9.5, 14, NAVY))] + ([p(w['age'] + ' ' + x['age'], SMALL)] if 'age' in x else []) + ([p(status, KEY)] if status else [])
        right = [p(x['title'], STRONG)] + ([p(x['text'], style('px', size=10.5, lead=15.5))] if x['text'] else []) + [p(x['evidence'], SMALL)]
        return KeepTogether([box([[left, right]], fill, TIER[x['tier']], widths=[124, INNER - 124], pad=10), Spacer(1, 6)])
    for x in d['periods']:
        s.append(moment(x, SOFT['mixed'] if x['current'] else '#f3f1ea' if x['past'] else '#ffffff', w['now'] if x['current'] else w['past'] if x['past'] else ''))
    s += [CondPageBreak(220), Spacer(1, 10), Heading(d['minorTitle'])]
    s += [Spacer(1, 6)] + [moment(x, '#ffffff') for x in d['minor']]

    # The honest balance.
    s += [PageBreak(), Heading(d['balanceTitle']), p(d['balanceLead'], SUB)]
    for title, items, tier in ((d['plusTitle'], d['pluses'], 'strong'), (d['minusTitle'], d['minuses'], 'hard')):
        s.append(p(title, tint('bt', TIER[tier], H2)))
        for x in items:
            s.append(KeepTogether([Table([[p(x['title'], style('bi', 'Bold', 10, 14.5, NAVY)), [p(x['text'], style('bx', size=10.5, lead=15)), p(x['evidence'], SMALL)]]], colWidths=[150, INNER - 150],
                                         style=[('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('LINEBELOW', (0, 0), (-1, -1), .5, H(LINE)), ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 6)])]))
    if d['contradictions']:
        s += [CondPageBreak(180), p(d['clashesTitle'], H2)]
        for x in d['contradictions']:
            tier = JOIN[x['kind']]
            s.append(KeepTogether([box([[p(x['title'], STRONG), tag(w[x['kind']], tier)], [p(x['text'], style('kx', size=10.5, lead=15.5)), ''], [p(x['evidence'], SMALL), '']], SOFT[tier], TIER[tier], widths=[INNER - 130, 130], pad=11, extra=[('SPAN', (0, 1), (1, 1)), ('SPAN', (0, 2), (1, 2))]), Spacer(1, 8)]))
    s.append(KeepTogether([Spacer(1, 14), p(d['noteTitle'], H2)] + [p(x, style('n', size=9.5, lead=14.5, color=SLATE, spaceAfter=6)) for x in d['note']]))
    doc.multiBuild(s)
    return out.getvalue()


if __name__ == '__main__':
    sys.stdout.buffer.write(build(json.loads(sys.stdin.buffer.read())))
