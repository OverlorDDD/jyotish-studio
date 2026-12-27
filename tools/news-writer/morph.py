"""Ukrainian word check on pymorphy3 (VESUM dictionary). Reads {"text","facts"} from stdin,
prints [{"kind","quote"}]. Kinds: unknown, nonstandard, case, agreement, informal."""
import sys,json,re
import pymorphy3
M=pymorphy3.MorphAnalyzer(lang='uk')
WORD=re.compile(r"[а-яіїєґА-ЯІЇЄҐ]+(?:['’ʼ-][а-яіїєґА-ЯІЇЄҐ]+)*")
G,D,A,I,L='gent','datv','accs','ablt','loct'
PREP={**dict.fromkeys(['у','в'],{L,A,G}),'на':{L,A},'при':{L},**dict.fromkeys(['до','від','без','для','біля','після','проти','серед','навколо','протягом','замість','щодо','поза'],{G}|{I}),
 **dict.fromkeys(['над','під','перед'],{I,A}),'між':{I,G},**dict.fromkeys(['через','про','крізь'],{A}),**dict.fromkeys(['з','із','зі'],{G,I,A})}
OWN=re.compile(r"^(накшатр|тітх|панчанг|джйот|таро|аркан|асан|пранаям|мантр|джап|тратак|метт|шавасан|мугурт|пурнім|амавас|екадаш|рікт|нандик|галаксіор|сонц|зодіак|пентакл|жезл|екзоплан|секстил|астеро|асцендент)")
FINE={'теж','нема','немає','вже','розплющіть','розплющте','заплющіть','ось','авжеж'}
NUMBERS=re.compile(r'^(перш|друг|трет|четверт|п.ят|шост|сьом|восьм|дев.ят|десят|одинадцят|дванадцят)')
norm=lambda w:re.sub("[’ʼ]","'",w).lower()
def parses(w):return M.parse(norm(w))
def known(w):
    n=norm(w)
    return M.word_is_known(n) or ('-' in n and all(M.word_is_known(p) or len(p)<3 for p in n.split('-')))
def cases(p):return set(p.tag.grammemes)&{'nomn',G,D,A,I,L}
def check(text,facts):
    out=[];stems={norm(w)[:5] for w in WORD.findall(facts)};seen=set()
    def add(kind,q):
        if (kind,q.lower()) not in seen:seen.add((kind,q.lower()));out.append({'kind':kind,'quote':q})
    for sentence in re.split(r"(?<=[.!?:;»«])\s+|\n",text):
        found=list(WORD.finditer(sentence));own=[]
        for i,m in enumerate(found):
            w=m.group();n=norm(w);ours=bool(OWN.match(n)) or n[:5] in stems;own.append(ours)
            if len(n)<3 or ours or n in FINE:continue
            if not known(w):
                if w[0].islower():add('unknown',w)
                continue
            ps=parses(w)
            if ps and all({'impr','sing'}<=set(p.tag.grammemes) for p in ps):add('informal',w)
            if w[0].islower() and all('Dist' in str(p.tag) for p in ps):add('nonstandard',w)
        for i in range(len(found)-1):
            a,b=found[i],found[i+1]
            if sentence[a.end():b.start()]!=' ' or not known(b.group()) or own[i+1] and not M.word_is_known(norm(b.group())):continue
            need=PREP.get(norm(a.group()));pb=[p for p in parses(b.group()) if p.tag.POS in('NOUN','ADJF','NUMR','NPRO')]
            full=parses(b.group())
            if need and pb and len(pb)==len(full) and not any('Fixd' in str(p.tag) for p in pb) and all(cases(p) and not cases(p)&need for p in pb):add('case',a.group()+' '+b.group())
            pa=parses(a.group()) if known(a.group()) else []
            if pa and not NUMBERS.match(norm(a.group())) and all(p.tag.POS=='ADJF' and 'pssv' not in str(p.tag) for p in pa) and full and all(p.tag.POS=='NOUN' for p in full) and not any('Fixd' in str(p.tag) for p in full):
                ok=False
                for x in pa:
                    for y in full:
                        gx,gy=set(x.tag.grammemes),set(y.tag.grammemes);plural='plur' in gy or 'Pltm' in gy
                        if cases(x)&cases(y) and (('plur' in gx)==plural) and (plural or not gy&{'masc','femn','neut'} or gx&gy&{'masc','femn','neut'}):ok=True
                nxt=found[i+2] if i+2<len(found) else None
                if not ok:add('agreement',a.group()+' '+b.group())
    return out
if __name__=='__main__':
    d=json.load(sys.stdin);print(json.dumps([check(x['text'],x.get('facts','')) for x in d] if isinstance(d,list) else check(d['text'],d.get('facts','')),ensure_ascii=False))
