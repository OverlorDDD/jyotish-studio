"""Editorial 2.0 paired-release checks; no DB writes or credentials in output."""
import ast, contextlib, io, json, os, re, runpy, sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError

class PairError(ValueError): pass

def require(ok, msg):
    if not ok:
        raise PairError(msg)

API_LAUNCHERS = {".news4-service-launch.py", ".news5r-semantic-active-launch.py"}
NODE = "/usr/bin/node"

def launcher(prop, root):
    rows = prop.get("data")
    require(re.fullmatch(r"/opt/galaxiora/releases/[A-Za-z0-9_-]+", root)
            and prop.get("type") == "a(sasasttttuii)" and isinstance(rows, list)
            and len(rows) == 1 and isinstance(rows[0], list) and len(rows[0]) >= 3,
            "Unsupported API launcher structure; active services untouched")
    executable, argv, flags = rows[0][:3]
    for name in API_LAUNCHERS:
        if executable == "/usr/bin/python3" and argv == [executable, root + "/" + name, "api", root, NODE] and not flags:
            return name
    raise PairError("Unsupported API launcher command; expected NEWS4 or GNR6 semantic API; active services untouched")

def api_argv(root):
    return [NODE, str(root / "node_modules/tsx/dist/cli.mjs"), "--tsconfig",
            str(root / "apps/api/tsconfig.json"), str(root / "apps/api/src/main.ts")]

class Captured(BaseException):
    pass

def capture_launcher(root, name, live):
    path = root / name
    require(name in API_LAUNCHERS and path.is_file() and not path.is_symlink(),
            "Recognized API launcher file missing or unsafe")
    source = path.read_text()
    tree = ast.parse(source)
    require(bool(tree.body) and isinstance(tree.body[-1], ast.Expr)
            and ast.unparse(tree.body[-1].value) == "os.execve(node, args, env)",
            "Unknown API launch reconstruction")
    result = []
    def capture(executable, argv, env):
        result[:] = [os.fsdecode(executable), [os.fsdecode(arg) for arg in argv],
                     {os.fsdecode(k): os.fsdecode(v) for k,v in env.items()}]
        raise Captured()
    previous_env, previous_argv, previous_dir = dict(os.environ), sys.argv[:], os.getcwd()
    try:
        os.environ.clear(); os.environ.update(live); os.chdir(root)
        sys.argv = [str(path), "api", str(root), NODE]
        # The accepted GNR6 contract dry-runs the real wrapper, including its
        # post-merge semantic flags and Node dotenv parsing, without launching API.
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            original_execve = os.execve
            os.execve = capture
            try:
                runpy.run_path(str(path), run_name="__main__")
            except Captured:
                pass
            finally:
                os.execve = original_execve
        require(bool(result) and result[0] == NODE and result[1] == api_argv(root),
                "API wrapper did not reach the exact candidate TSX command")
        return result[2]
    finally:
        os.environ.clear(); os.environ.update(previous_env); sys.argv = previous_argv; os.chdir(previous_dir)

def runtime_probe(old, candidate, name, raw):
    old, candidate = Path(old).resolve(strict=True), Path(candidate).resolve(strict=True)
    require(name in API_LAUNCHERS, "Unsupported API launcher filename")
    a,b = old/name, candidate/name
    require(a.is_file() and b.is_file() and not a.is_symlink() and not b.is_symlink()
            and a.read_bytes() == b.read_bytes(), "Candidate API launcher differs from active launcher")
    parsed = {os.fsdecode(k):os.fsdecode(v) for row in raw.split(b"\0") if b"=" in row for k,v in [row.split(b"=",1)]}
    require(parsed.get("DATABASE_URL","").startswith(("postgresql://","postgres://")) and parsed.get("AUTH_SECRET"), "Effective API configuration missing")
    original = capture_launcher(old, name, parsed)
    proposed = capture_launcher(candidate, name, parsed)
    require(original == proposed, "Candidate API wrapper changes effective environment")
    require(proposed.get("DATABASE_URL")==parsed["DATABASE_URL"] and proposed.get("AUTH_SECRET")==parsed["AUTH_SECRET"],
            "Candidate API runtime configuration changed")
    # The GNR6 semantic wrapper applies its own flags after the NEWS4 config
    # merge. Preserve the running API's NEWS and provider switches exactly.
    for key,value in parsed.items():
        if key.startswith("NEWS_") or key in {"FREE_AI_ORDER", "GALAXIORA_NATAL_OPENROUTER_DISABLED"}:
            require(proposed.get(key) == value, "Candidate API changes a running NEWS/provider setting")
    raw_path = Path(proposed.get("EDITORIAL_MEDIA_DIR") or str(Path(proposed.get("HOME") or str(Path.home()),".galaxiora-editorial-media")))
    require(raw_path.is_absolute(), "Cover storage must be absolute")
    path = raw_path.resolve()
    require(not path.is_relative_to(Path("/opt/galaxiora/releases")), "Cover storage must persist outside release directories")
    parent=path
    while not parent.exists(): parent=parent.parent
    require(parent.is_dir() and os.access(parent,os.W_OK), "Cover storage parent is not writable by deployment user")
    print("PASS API launcher configuration and durable cover storage preflight ("+name+")")

class Tags(HTMLParser):
    def __init__(self, content):
        super().__init__()
        self.links=set();self.canonical=None;self.langs={};self.jsonld=False
        self.feed(content.decode("utf-8"))
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=="a": self.links.add(a.get("href",""))
        if tag=="link" and a.get("rel")=="canonical":self.canonical=a.get("href")
        if tag=="link" and a.get("rel")=="alternate" and a.get("hreflang"):self.langs[a["hreflang"]]=a.get("href")
        if tag=="script" and a.get("type")=="application/ld+json":self.jsonld=True

def get(origin, path):
    req=Request(origin+path,headers={"User-Agent":"Galaxiora-Oracle-Release","Cache-Control":"no-cache"})
    try:
        with urlopen(req,timeout=30) as res: return res.status,res.read()
    except HTTPError as err:return err.code,err.read()

def web_check(origin):
    slug="zodiac-signs-and-constellations"
    partner="https://oraclastra.com/blog/en/zodiac-signs-vs-constellations.html#zodiac-infographic"
    status, raw=get(origin,"/api/v1/content/ACADEMY/"+slug)
    require(status==200,"Existing ORACLASTRA CMS entry not available")
    doc=json.loads(raw)["document"]
    for lang in ("uk","en"):
        path="/"+lang+"/pedia/"+slug
        status,html=get(origin,path)
        require(status==200,"Partner article unavailable "+path)
        parsed=Tags(html)
        require(parsed.canonical=="https://galaxiora.com"+path,"Wrong canonical "+path)
        require(all(parsed.langs.get(key)=="https://galaxiora.com/"+expected+"/pedia/"+slug for key,expected in (("uk","uk"),("en","en"),("x-default","en"))),"Wrong language alternates "+path)
        require(parsed.jsonld,"Article structured data missing "+path)
        # Check actual anchor tags, not a URL string in React's serialized payload.
        if partner in doc["body"][lang]:require(partner in parsed.links,"Partner URL is not clickable "+path)
        else:require(any(url.startswith("https://oraclastra.com/") for url in parsed.links),"No clickable ORACLASTRA URL "+path)
    status, xml=get(origin,"/sitemap.xml")
    require(status==200 and all(("https://galaxiora.com/"+lang+"/pedia/"+slug).encode() in xml for lang in ("uk","en")),"Partner sitemap entries missing")
    print("PASS actual bilingual partner anchor, canonical, hreflang, Article JSON-LD and sitemap",origin)

def api_check(origin):
    status,raw=get(origin,"/api/v1/content?kind=ACADEMY&summary=1&page=0")
    require(status==200,"Public CMS summary failed")
    rows=json.loads(raw)
    require(isinstance(rows,list) and len(rows)>0 and all("body" not in row["document"] for row in rows),"Old API or invalid summary response")
    require(get(origin,"/api/v1/editorial/entries?page=0")[0] in (401,403),"Staff CMS authorization failed")
    require(get(origin,"/api/v1/content/media/"+"0"*64)[0]==404,"Missing cover should return 404")
    print("PASS Editorial 2.0 API summary and authorization",origin)

INVENTED_BIRTH={"date":"1995-09-04","time":"17:53","timeZone":"Europe/Kyiv","latitude":50.45,"longitude":30.523}
READING_MARK={"uk":"Цей довгий період почався","en":"This long period began in"}

def post(origin, path, body):
    req=Request(origin+path,data=json.dumps(body).encode(),method="POST",
                headers={"User-Agent":"Galaxiora-Oracle-Release","Content-Type":"application/json"})
    try:
        with urlopen(req,timeout=60) as res:return res.status,res.read()
    except HTTPError as err:return err.code,err.read()

def reading_check(origin):
    for lang,mark in READING_MARK.items():
        status,raw=post(origin,"/api/v1/reports",{**INVENTED_BIRTH,"lang":lang,"preferred":"local","minutesUncertain":False,"asOf":"2026-12-27"})
        require(status in (200,201),"Reading unavailable "+lang)
        report=json.loads(raw)
        chapters=(report.get("reader10") or {}).get("chapters") or []
        require([c.get("id") for c in chapters]==["self","money","work","love","home","path","timing","summary"],"Reading chapters missing "+lang)
        require(mark in chapters[6]["paragraphs"][0],"Old reading texts are active "+lang)
        require((report.get("verification") or {}).get("status")=="verified_internal","Reading is not bound to a verified chart "+lang)
    print("PASS new reading texts in both languages",origin)

def book_check(origin):
    """A guest gets the short book in both languages and none of the paid parts or the PDF."""
    for lang in ("uk","en"):
        status,raw=post(origin,"/api/v1/reports",{**INVENTED_BIRTH,"lang":lang,"preferred":"local","asOf":"2026-12-27"})
        require(status in (200,201),"Book unavailable "+lang)
        report=json.loads(raw);book=report.get("book") or {};areas=book.get("areas") or []
        require(report.get("minutesUncertain") is False,"A stated birth time is treated as unknown")
        require(len(areas)==12 and all(a.get("lead") and a.get("paragraphs") for a in areas),"Book areas missing "+lang)
        require(book.get("access")=="free" and book.get("rest") is None and not any("advice" in a or "join" in a for a in areas[1:]),"Paid text reached a guest")
    status,_=post(origin,"/api/v1/natal-report",{**INVENTED_BIRTH,"lang":"uk"})
    require(status in (401,403),"A guest received the PDF")
    print("PASS short book for guests in both languages",origin)

if __name__=="__main__":
    try:
        mode=sys.argv[1]
        if mode=="launcher": print(launcher(json.load(sys.stdin),sys.argv[2]))
        elif mode=="runtime":runtime_probe(sys.argv[2],sys.argv[3],sys.argv[4],sys.stdin.buffer.read())
        elif mode=="web":web_check(sys.argv[2])
        elif mode=="api":api_check(sys.argv[2])
        elif mode=="reading":reading_check(sys.argv[2])
        elif mode=="book":book_check(sys.argv[2])
        else:raise ValueError("Unknown editorial pair operation")
    except Exception as exc:
        # Never display arbitrary exceptions from parsed configuration.
        print("FAIL Editorial pair: "+(str(exc) if isinstance(exc,PairError) else type(exc).__name__),file=sys.stderr)
        sys.exit(1)
