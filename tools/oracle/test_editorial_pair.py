import json, os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import editorial_pair as p
import web_release as w

class ED2ReleaseTests(unittest.TestCase):
    def test_gnr6_api_contract_is_exact_and_rejects_unknown_commands(self):
        root="/opt/galaxiora/releases/gnr6-api-example"
        argv=["/usr/bin/python3",root+"/.news4-service-launch.py","api",root,"/usr/bin/node"]
        prop={"type":"a(sasasttttuii)","data":[[argv[0],argv,[],0,0,0,0,0,0,0]]}
        self.assertEqual(p.launcher(prop,root),"news4:/usr/bin/node")
        for i in (1,2,3,4):
            altered=argv[:];altered[i]+="-unknown"
            with self.assertRaises(p.PairError):p.launcher({"type":prop["type"],"data":[[altered[0],altered,[]]]},root)
        with self.assertRaises(p.PairError):p.launcher({"type":prop["type"],"data":[[argv[0],argv,["ignore-failure"]]]},root)
    def test_api_drop_in_order_after_gnr6(self):
        prior="~~~~~~~~~gnr6-bb1bfa298591.conf"
        prop={"type":"as","data":["/etc/systemd/system/galaxiora-api.service.d/"+prior]}
        name=w.next_drop_name(prop,"a"*40,255,role="api")
        self.assertGreater(name.encode(),prior.encode());self.assertTrue(name.endswith("-api-aaaaaaaaaaaa.conf"))
    def test_runtime_reconstructs_without_launch_or_root_dotenv(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            (root/".news4-service-launch.py").write_text("import os,sys\nrole,root,node=sys.argv[1:]\nenv=os.environ.copy()\nargs=[]\nos.execve(node,args,env)\n")
            raw=b"DATABASE_URL=postgresql://example/db\0AUTH_SECRET=test-only\0HOME="+os.fsencode(temp)+b"\0"
            p.runtime_probe(root,raw)
            with self.assertRaises(p.PairError):p.runtime_probe(root,b"HOME=/tmp\0")
            (root/".news4-service-launch.py").write_text("import os,sys\nrole,root,node=sys.argv[1:]\nenv=os.environ.copy()\nenv['DATABASE_URL']='changed'\nargs=[]\nos.execve(node,args,env)\n")
            with self.assertRaises(p.PairError):p.runtime_probe(root,raw)
    def test_actual_anchor_not_payload_string(self):
        href="https://oraclastra.com/blog/en/zodiac-signs-vs-constellations.html#zodiac-infographic"
        self.assertNotIn(href,p.Tags(('<script>'+href+'</script>').encode()).links)
        self.assertIn(href,p.Tags(('<a href="'+href+'">ORACLASTRA</a>').encode()).links)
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
