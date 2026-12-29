import json, os, shutil, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import editorial_pair as p
import web_release as w

class ED2ReleaseTests(unittest.TestCase):
    def test_gnr6_api_contract_is_exact_and_rejects_unknown_commands(self):
        root="/opt/galaxiora/releases/gnr6-bb1bfa29-lw9yvClI"
        for name in (".news5r-semantic-active-launch.py", ".news4-service-launch.py"):
            argv=["/usr/bin/python3",root+"/"+name,"api",root,"/usr/bin/node"]
            prop={"type":"a(sasasttttuii)","data":[[argv[0],argv,[],0,0,0,0,0,0,0]]}
            self.assertEqual(p.launcher(prop,root),name)
            for i in (0,1,2,3,4):
                altered=argv[:];altered[i]+="-unknown"
                with self.assertRaises(p.PairError):p.launcher({"type":prop["type"],"data":[[altered[0],altered,[]]]},root)
            for flags in (["ignore-failure"],["no-env-expand"]):
                with self.assertRaises(p.PairError):p.launcher({"type":prop["type"],"data":[[argv[0],argv,flags]]},root)
            with self.assertRaises(p.PairError):p.launcher({"type":prop["type"],"data":prop["data"]*2},root)
    def test_api_drop_in_order_after_gnr6(self):
        prior="~~~~~~~~~gnr6-bb1bfa298591.conf"
        prop={"type":"as","data":["/etc/systemd/system/galaxiora-api.service.d/"+prior]}
        name=w.next_drop_name(prop,"a"*40,255,role="api")
        self.assertGreater(name.encode(),prior.encode());self.assertTrue(name.endswith("-api-aaaaaaaaaaaa.conf"))
    def fixture(self,temp,name):
        old,candidate=Path(temp,"old"),Path(temp,"candidate")
        old.mkdir()
        # Reproduce the role-specific R5 snapshot merge and the NEWS5R flags
        # inserted immediately before the accepted GNR6 final execve.
        code = """import json,os,sys,pathlib
role,root,node=sys.argv[1:]
root=pathlib.Path(root)
env=os.environ.copy()
config=json.loads((root/'.news4-runtime.json').read_text())
env.update({k:v for k,v in config.items() if k not in env})
args=[node,str(root/'node_modules/tsx/dist/cli.mjs'),'--tsconfig',str(root/'apps/api/tsconfig.json'),str(root/'apps/api/src/main.ts')]
"""
        if name==".news5r-semantic-active-launch.py":
            code+='if role=="api": env.update({"NEWS_SEMANTIC_ACTIVE":"1"})\n'
        code+='os.execve(node, args, env)\n'
        (old/name).write_text(code)
        (old/'.news4-runtime.json').write_text(json.dumps({"NEWS_INGESTION_ENABLED":"1", "EXAMPLE_PRIVATE":"do-not-print"}))
        shutil.copytree(old,candidate)
        raw=b"DATABASE_URL=postgresql://example/db\0AUTH_SECRET=test-only\0HOME="+os.fsencode(temp)+b"\0NEWS_INGESTION_ENABLED=1\0NEWS_SEMANTIC_ACTIVE=1\0"
        return old,candidate,raw
    def test_runtime_reconstructs_without_launch_or_root_dotenv(self):
        for name in p.API_LAUNCHERS:
            with tempfile.TemporaryDirectory() as temp:
                old,candidate,raw=self.fixture(temp,name)
                p.runtime_probe(old,candidate,name,raw)
                with self.assertRaises(p.PairError):p.runtime_probe(old,candidate,name,b"HOME=/tmp\0")
                (candidate/name).write_text((candidate/name).read_text()+"# changed\n")
                with self.assertRaisesRegex(p.PairError,"launcher differs"):p.runtime_probe(old,candidate,name,raw)
    def test_semantic_sidecar_and_live_flags_must_match(self):
        with tempfile.TemporaryDirectory() as temp:
            name=".news5r-semantic-active-launch.py"
            old,candidate,raw=self.fixture(temp,name)
            p.runtime_probe(old,candidate,name,raw)
            (candidate/'.news4-runtime.json').write_text(json.dumps({"NEWS_INGESTION_ENABLED":"1","EXAMPLE_PRIVATE":"different"}))
            with self.assertRaisesRegex(p.PairError,"changes effective environment"):p.runtime_probe(old,candidate,name,raw)
            shutil.copyfile(old/'.news4-runtime.json',candidate/'.news4-runtime.json')
            with self.assertRaisesRegex(p.PairError,"running NEWS/provider"):p.runtime_probe(old,candidate,name,raw.replace(b"NEWS_SEMANTIC_ACTIVE=1",b"NEWS_SEMANTIC_ACTIVE=0"))
            for folder in (old,candidate):
                source=(folder/name).read_text().replace("root/'apps/api/src/main.ts'","root/'apps/api/src/not-api.ts'")
                (folder/name).write_text(source)
            with self.assertRaisesRegex(p.PairError,"exact candidate TSX"):p.runtime_probe(old,candidate,name,raw)
    def test_gnr6_real_node_dotenv_replay(self):
        # Use installed Node, including actual util.parseEnv, not a fake shell.
        node=shutil.which("node")
        if not node:self.skipTest("Node not installed")
        with tempfile.TemporaryDirectory() as temp,patch.object(p,"NODE",node):
            name=".news5r-semantic-active-launch.py"
            old,candidate,raw=self.fixture(temp,name)
            for folder in (old,candidate):
                (folder/'.env').write_text('EXAMPLE_DOTENV="synthetic value"\n')
                source=(folder/name).read_text().replace('os.execve(node, args, env)',"""import subprocess
parser='import {parseEnv} from "node:util";import {readFileSync} from "node:fs";process.stdout.write(JSON.stringify(parseEnv(readFileSync(0,"utf8"))))'
env.update(json.loads(subprocess.check_output([node,'--input-type=module','-e',parser],input=(root/'.env').read_bytes())))
os.execve(node, args, env)""")
                (folder/name).write_text(source)
            p.runtime_probe(old,candidate,name,raw)
            (candidate/'.env').write_text('EXAMPLE_DOTENV="changed"\n')
            with self.assertRaisesRegex(p.PairError,"changes effective environment"):p.runtime_probe(old,candidate,name,raw)
    def test_actual_anchor_not_payload_string(self):
        href="https://oraclastra.com/blog/en/zodiac-signs-vs-constellations.html#zodiac-infographic"
        self.assertNotIn(href,p.Tags(('<script>'+href+'</script>').encode()).links)
        self.assertIn(href,p.Tags(('<a href="'+href+'">ORACLASTRA</a>').encode()).links)
    def test_book_check_stops_when_paid_text_reaches_a_guest(self):
        def reply(change=None,pdf=401):
            areas=[{"lead":"x","paragraphs":["y"]} for _ in range(12)];book={"access":"free","rest":None,"areas":areas}
            if change:change(book)
            return lambda origin,path,body:(pdf,b"{}") if path.endswith("natal-report") else (201,json.dumps({"minutesUncertain":False,"book":book}).encode())
        with patch.object(p,"post",reply()):p.book_check("http://127.0.0.1:4000")
        for bad in (reply(lambda b:b.update(rest={})),reply(lambda b:b["areas"][3].update(advice="z")),reply(lambda b:b.update(areas=[])),reply(pdf=200)):
            with patch.object(p,"post",bad),self.assertRaises(p.PairError):p.book_check("http://127.0.0.1:4000")
    def test_reading_check_requires_new_texts_in_both_languages(self):
        ids=["self","money","work","love","home","path","timing","summary"]
        def reply(mark):
            def post(origin,path,body):
                text=mark or p.READING_MARK[body["lang"]]
                return 201,json.dumps({"verification":{"status":"verified_internal"},"reader10":{"chapters":[{"id":i,"paragraphs":[text+" 2015"]} for i in ids]}}).encode()
            return post
        with patch.object(p,"post",reply(None)):p.reading_check("http://127.0.0.1:4000")
        with patch.object(p,"post",reply("Довгий життєвий цикл")),self.assertRaisesRegex(p.PairError,"Old reading texts"):p.reading_check("http://127.0.0.1:4000")
        with patch.object(p,"post",lambda *a:(429,b"{}")),self.assertRaisesRegex(p.PairError,"unavailable"):p.reading_check("http://127.0.0.1:4000")
    def test_web_check_requires_both_languages_and_sitemap(self):
        slug="zodiac-signs-and-constellations"
        href="https://oraclastra.com/blog/en/zodiac-signs-vs-constellations.html#zodiac-infographic"
        canon="https://galaxiora.com"
        def read(origin,path):
            if path.startswith("/api/"):return 200,json.dumps({"document":{"body":{"uk":href,"en":href}}}).encode()
            if path=="/sitemap.xml":return 200,(canon+"/uk/pedia/"+slug+" "+canon+"/en/pedia/"+slug).encode()
            return 200,('<link rel="canonical" href="'+canon+path+'">'+''.join('<link rel="alternate" hreflang="'+lang+'" href="'+canon+'/'+loc+'/pedia/'+slug+'">' for lang,loc in [('uk','uk'),('en','en'),('x-default','en')])+'<script type="application/ld+json">{}</script><a href="'+href+'">Link</a>').encode()
        with patch.object(p,"get",read):p.web_check("http://127.0.0.1:3114")
        def bad(origin,path):
            status,body=read(origin,path)
            return status,body.replace(b'<a href=',b'<span data-href=') if path.startswith("/uk/pedia") else body
        with patch.object(p,"get",bad),self.assertRaisesRegex(p.PairError,"not clickable"):p.web_check("http://127.0.0.1:3114")

if __name__=="__main__":unittest.main()
