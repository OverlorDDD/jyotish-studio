import pathlib,tempfile,unittest,os
from override_guard import plan,apply,snapshot
@unittest.skipUnless(os.geteuid()==0,'Run with sudo on disposable fixture directory to reproduce root-owned unit files')
class Tests(unittest.TestCase):
 def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.d=pathlib.Path(self.tmp.name)
 def tearDown(self):self.tmp.cleanup()
 def existing(self,n):
  p=self.d/n;p.write_bytes(b'[Service]\nEnvironment=KEEP=1\nWorkingDirectory=/old\n');p.chmod(0o644);return p
 def test_long(self):
  p=self.existing('z'*232+'-old.conf');before=snapshot(p);r=plan(self.d,[str(p)],b'[Service]\nWorkingDirectory=/new\n');self.assertEqual(r['path'],str(p));apply(r);self.assertIn(b'Environment=KEEP=1',p.read_bytes());self.assertIn(b'WorkingDirectory=/new',p.read_bytes());apply(r,True);self.assertEqual(snapshot(p),before)
 def test_new(self):
  r=plan(self.d,[],b'[Service]\nWorkingDirectory=/new');apply(r);self.assertTrue(pathlib.Path(r['path']).exists());apply(r,True);self.assertFalse(pathlib.Path(r['path']).exists())
 def test_repeat(self):
  p=self.existing('z'*232+'-old.conf');r=plan(self.d,[str(p)],b'[Service]\nWorkingDirectory=/new');apply(r);r2=plan(self.d,[str(p)],b'[Service]\nWorkingDirectory=/newer');apply(r2);self.assertEqual(p.read_bytes().count(b'BEGIN GALAXIORA'),1);apply(r2,True);self.assertEqual(snapshot(p),r['new']);apply(r,True)
 def test_conflict(self):
  p=self.existing('z'*232+'-old.conf');r=plan(self.d,[str(p)],b'[Service]\nWorkingDirectory=/new');p.write_text('changed');self.assertRaises(RuntimeError,apply,r)
 def test_rollback_conflict(self):
  p=self.existing('z'*232+'-old.conf');r=plan(self.d,[str(p)],b'[Service]\nWorkingDirectory=/new');apply(r);p.write_text('changed');self.assertRaises(RuntimeError,apply,r,True);self.assertEqual(p.read_text(),'changed')
 def test_non_effective(self):
  p=self.existing('z'*232+'-old.conf');self.assertRaises(RuntimeError,plan,self.d,[],b'foo')
 def test_symlink(self):
  p=self.existing('base.conf');q=self.d/('z'*232+'.conf');q.symlink_to(p);self.assertRaises(RuntimeError,plan,self.d,[str(q)],b'foo')
 def test_noop_undo(self):
  p=self.existing('z'*232+'-old.conf');r=plan(self.d,[str(p)],b'[Service]\nWorkingDirectory=/new');apply(r,True);self.assertEqual(snapshot(p),r['old'])
if __name__=='__main__':unittest.main(verbosity=2)
