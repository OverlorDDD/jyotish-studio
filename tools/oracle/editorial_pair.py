"""Editorial 2.0 paired-release checks; no DB writes or credentials in output."""
import json, os, re, sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError

class PairError(ValueError): pass

def require(ok, msg):
    if not ok:
        raise PairError(msg)

def launcher(prop, root):
    expected = ["/usr/bin/python3", root + "/.news4-service-launch.py", "api", root, "/usr/bin/node"]
    rows = prop.get("data")
    require(prop.get("type") == "a(sasasttttuii)" and isinstance(rows, list) and len(rows) == 1
            and rows[0][0] == expected[0] and rows[0][1] == expected and not rows[0][2]
            and re.fullmatch(r"/opt/galaxiora/releases/[A-Za-z0-9_-]+", root), "Unsupported API launcher; active services untouched")
    return "news4:/usr/bin/node"

def runtime_probe(root, raw):
    launcher_path = Path(root, ".news4-service-launch.py")
    source = launcher_path.read_text()
    tail = "os.execve(node,args,env)"
    require(source.count(tail) == 1, "Unknown API launch reconstruction")
    parsed = {os.fsdecode(k):os.fsdecode(v) for row in raw.split(b"\0") if b"=" in row for k,v in [row.split(b"=",1)]}
    require(parsed.get("DATABASE_URL","").startswith(("postgresql://","postgres://")) and parsed.get("AUTH_SECRET"), "Effective API configuration missing")
    previous=dict(os.environ); previous_argv=sys.argv[:]
    previous_directory=os.getcwd()
    os.environ.clear(); os.environ.update(parsed)
    try:
        # Exercises actual reconstructed launcher logic without starting a second scheduler against production.
        namespace={"__name__":"__main__"}
        sys.argv=[str(launcher_path),"api",str(root),"/usr/bin/node"]
        exec(compile(source.replace(tail,"pass"),str(launcher_path),"exec"),namespace)
        env=namespace["env"]
        require(env.get("DATABASE_URL")==parsed["DATABASE_URL"] and env.get("AUTH_SECRET")==parsed["AUTH_SECRET"], "Candidate API runtime configuration changed")
        path=Path(env.get("EDITORIAL_MEDIA_DIR") or str(Path(env.get("HOME") or str(Path.home()),".galaxiora-editorial-media")))
        require(path.is_absolute() and not path.is_relative_to(Path("/opt/galaxiora/releases")), "Cover storage must persist outside release directories")
        parent=path
        while not parent.exists(): parent=parent.parent
        require(os.access(parent,os.W_OK), "Cover storage parent is not writable by deployment user")
    finally:
        os.environ.clear();os.environ.update(previous);sys.argv=previous_argv;os.chdir(previous_directory)
    print("PASS API launcher configuration and durable cover storage preflight")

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

if __name__=="__main__":
    try:
        mode=sys.argv[1]
        if mode=="launcher": print(launcher(json.load(sys.stdin),sys.argv[2]))
        elif mode=="runtime":runtime_probe(sys.argv[2],sys.stdin.buffer.read())
        elif mode=="web":web_check(sys.argv[2])
        elif mode=="api":api_check(sys.argv[2])
        else:raise ValueError("Unknown editorial pair operation")
    except Exception as exc:
        # Never display arbitrary exceptions from parsed configuration.
        print("FAIL Editorial pair: "+(str(exc) if isinstance(exc,PairError) else type(exc).__name__),file=sys.stderr)
        sys.exit(1)
