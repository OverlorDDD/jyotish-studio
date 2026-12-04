"""Transactional systemd drop-in updates, no unbounded filename growth."""
import os, sys, stat, pathlib, tempfile, json, base64

def require(ok, msg):
    if not ok: raise RuntimeError(msg)
def snapshot(p):
    try: s=p.lstat()
    except FileNotFoundError: return None
    require(stat.S_ISREG(s.st_mode) and s.st_nlink==1,'Override is not a regular independent file: '+str(p))
    return {'data':base64.b64encode(p.read_bytes()).decode(),'mode':stat.S_IMODE(s.st_mode),'uid':s.st_uid,'gid':s.st_gid}
def atomic(p, value):
    fd,name=tempfile.mkstemp(prefix='.analytics-switch-',dir=p.parent)
    try:
        with os.fdopen(fd,'wb') as f:
            f.write(base64.b64decode(value['data']));f.flush();os.fsync(f.fileno());os.fchown(f.fileno(),value['uid'],value['gid']);os.fchmod(f.fileno(),value['mode'])
        os.replace(name,p)
    finally:
        if os.path.exists(name):os.unlink(name)
def plan(directory, effective, payload):
    directory=pathlib.Path(directory)
    require(directory.is_dir() and not directory.is_symlink(),'Unsafe drop-in directory')
    paths=[pathlib.Path(x) for x in effective]
    local=list(directory.glob('*.conf'))
    names={p.name for p in paths+local}
    standard=directory/'zzzz-galaxiora-analytics-managed.conf'
    if not names or all(os.fsencode(n)<os.fsencode(standard.name) for n in names):
        p=standard;old=None
    else:
        highest=max(names,key=os.fsencode);p=directory/highest
        require(p in paths and p in local,'Highest override is not an effective service-specific /etc file: '+highest)
        old=snapshot(p);require(old is not None and old['uid']==0 and not old['mode']&0o022,'Unsafe owner/mode of existing override')
    raw=base64.b64decode(old['data']) if old else b''
    require(b'\x00' not in raw,'Invalid override file')
    start=b'\n# BEGIN GALAXIORA ANALYTICS MANAGED\n';end=b'# END GALAXIORA ANALYTICS MANAGED\n'
    if start in raw:
        require(raw.count(start)==1 and raw.endswith(end),'Unexpected managed block; manual review needed')
        raw=raw.split(start,1)[0]
    require(not raw.rstrip(b'\r\n').endswith(b'\\'),'Existing override ends in a continuation')
    new=dict(old or {'mode':0o644,'uid':0,'gid':0})
    new['data']=base64.b64encode(raw+start+payload.rstrip(b'\n')+b'\n'+end).decode()
    return {'path':str(p),'old':old,'new':new}
def apply(record, undo=False):
    p=pathlib.Path(record['path']);actual=snapshot(p);old,new=record['old'],record['new']
    if undo:
        if actual==old:return
        require(actual==new,'Rollback refused: override changed by another release')
        if old is None:p.unlink()
        else:atomic(p,old)
    else:
        require(actual==old,'Override changed since planning')
        atomic(p,new)
if __name__=='__main__':
    try:
        op=sys.argv[1]
        if op=='plan': print(json.dumps(plan(sys.argv[2],sys.argv[3].split(),pathlib.Path(sys.argv[4]).read_bytes())))
        elif op in ('apply','undo'):apply(json.loads(pathlib.Path(sys.argv[2]).read_text()),op=='undo')
        else:raise RuntimeError('Unknown operation')
    except Exception as e:sys.exit('ANALYTICS_STOP: '+str(e))
