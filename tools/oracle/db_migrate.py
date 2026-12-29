"""Applies the reviewed, additive migrations of one release to the production database.
Reads the live API environment on stdin. Never prints credentials or row contents.
  plan   read-only: which migrations are missing, and is this the database we expect
  apply  full backup with read-back, then all missing migrations in one transaction
  verify read-only: every migration is recorded with the reviewed checksum
"""
import hashlib, json, os, re, shutil, subprocess as sp, sys, urllib.parse, uuid
from pathlib import Path


class Stop(Exception):
    pass


def need(ok, message):
    if not ok:
        raise Stop(message)


def live_url(raw):
    for row in raw.split(b"\0"):
        if row.startswith(b"DATABASE_URL="):
            return os.fsdecode(row.split(b"=", 1)[1])
    raise Stop("DATABASE_URL_MISSING")


def connection(url, write):
    u = urllib.parse.urlparse(url)
    q = urllib.parse.parse_qs(u.query)
    name = urllib.parse.unquote(u.path.lstrip("/"))
    need(u.scheme in ("postgres", "postgresql") and u.hostname in ("127.0.0.1", "localhost", "::1") and u.username
         and q.get("schema", ["public"]) == ["public"] and re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_-]*", name)
         and name not in ("postgres", "template0", "template1"), "UNEXPECTED_DATABASE_ADDRESS")
    options = "-c lock_timeout=8000 -c statement_timeout=600000" + ("" if write else " -c default_transaction_read_only=on")
    return {"PATH": os.environ["PATH"], "HOME": os.environ.get("HOME", "/"), "PGHOST": u.hostname, "PGPORT": str(u.port or 5432),
            "PGUSER": urllib.parse.unquote(u.username), "PGPASSWORD": urllib.parse.unquote(u.password or ""), "PGDATABASE": name,
            "PGOPTIONS": options, "PGCONNECT_TIMEOUT": "8", "PGSSLMODE": q.get("sslmode", ["prefer"])[0]}


def run(args, env, data=None, limit=120):
    done = sp.run([str(a) for a in args], input=data, env=env, timeout=limit, stdout=sp.PIPE, stderr=sp.PIPE)
    if done.returncode:
        # PostgreSQL's first line names the object, never a password or a row we inserted.
        first = done.stderr.decode(errors="replace").strip().splitlines()[:1]
        raise Stop(Path(str(args[0])).name + " failed: " + (first[0][:200] if first else "no message"))
    return done.stdout


def ask(env, sql):
    return json.loads(run(["psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-c", sql], env))


def reviewed(folder):
    items = []
    for path in sorted(Path(folder).glob("*.sql")):
        need(re.fullmatch(r"\d{14}_[a-z0-9_]+", path.stem) and not path.is_symlink(), "MIGRATION_NAME")
        body = path.read_bytes()
        text = re.sub(rb"--[^\n]*", b"", body)
        # Additive only. ON DELETE/ON UPDATE inside a foreign key is a rule, not a change of rows.
        need(not re.search(rb"\b(DROP|TRUNCATE|DELETE\s+FROM|UPDATE\s+\"|INSERT|GRANT|REVOKE|COPY|BEGIN|COMMIT|DO\s+\$|SET\s+NOT\s+NULL|CONCURRENTLY)\b", text, re.I),
             "NOT_ADDITIVE_" + path.stem)
        items.append((path.stem, hashlib.sha256(body).hexdigest(), body))
    need(items, "NO_MIGRATIONS_IN_RELEASE")
    return items


STATE = """SELECT json_build_object(
 'done',(SELECT coalesce(json_object_agg(migration_name,checksum),'{}') FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL),
 'broken',(SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NULL AND rolled_back_at IS NULL),
 'owner',(SELECT pg_get_userbyid(relowner)=current_user FROM pg_class WHERE oid='public."User"'::regclass),
 'create',has_schema_privilege(current_user,'public','CREATE'),
 'columns',(SELECT json_object_agg(t,n) FROM (SELECT table_name t,count(*) n FROM information_schema.columns WHERE table_schema='public' GROUP BY 1) x))"""
COUNTS = """SELECT json_build_object('users',(SELECT count(*) FROM "User"),'enrollments',(SELECT count(*) FROM "AcademyEnrollment"),
 'attempts',(SELECT count(*) FROM "AcademyExamAttempt"),'diplomas',(SELECT count(*) FROM "AcademyCertificate"))"""


def pending(env, items):
    state = ask(env, STATE)
    need(state["broken"] == 0, "UNFINISHED_MIGRATION_IN_HISTORY")
    need(state["owner"] and state["create"], "DATABASE_USER_CANNOT_CHANGE_SCHEMA")
    todo = []
    for name, checksum, body in items:
        if name in state["done"]:
            need(state["done"][name] == checksum, "ALREADY_APPLIED_WITH_OTHER_TEXT_" + name)
            need(not todo, "MIGRATIONS_OUT_OF_ORDER")
        else:
            todo.append((name, checksum, body))
    created = {t.decode() for _, _, body in todo for t in re.findall(rb'CREATE TABLE "(\w+)"', body)}
    clash = sorted(created & set(state["columns"]))
    need(not clash, "TABLE_ALREADY_EXISTS_" + ",".join(clash))
    return todo, state["columns"]


def backup(env, dump):
    size = ask(env, "SELECT pg_database_size(current_database())")
    need(shutil.disk_usage(dump.parent).free > size + 300 * 1024 * 1024, "DISK_FOR_DATABASE_BACKUP")
    need(not dump.exists(), "BACKUP_ALREADY_EXISTS")
    os.umask(0o077)
    run(["pg_dump", "-Fc", "--no-owner", "--no-acl", "--file", dump], env, limit=1200)
    toc = run(["pg_restore", "-l", dump], env)
    for table in ("User", "AcademyEnrollment", "AcademyCertificate", "_prisma_migrations"):
        need(("TABLE DATA public " + table + " ").encode() in toc, "MISSING_IN_BACKUP_" + table)
    run(["pg_restore", "--exit-on-error", "--file=/dev/null", dump], env, limit=1200)
    dump.chmod(0o600)
    print("PASS full database backup written and read back", flush=True)


def handle(mode, folder, record, raw):
    url, items = live_url(raw), reviewed(folder)
    env = connection(url, False)
    if mode == "verify":
        todo, _ = pending(env, items)
        need(not todo, "MIGRATIONS_MISSING")
        print("PASS database has all " + str(len(items)) + " reviewed migrations")
        return
    identity = hashlib.sha256(json.dumps([env[k] for k in ("PGHOST", "PGPORT", "PGUSER", "PGDATABASE")]).encode()).hexdigest()
    seal = Path(record) / "database.id"
    todo, before = pending(env, items)
    if mode == "plan":
        seal.write_text(identity)
        print("PASS database plan: " + (", ".join(n for n, _, _ in todo) or "nothing to apply"))
        return
    need(mode == "apply", "MODE")
    need(seal.read_text() == identity, "DATABASE_MOVED")
    if not todo:
        print("PASS database already up to date")
        return
    counts = ask(env, COUNTS)
    backup(env, Path(record) / "database.dump")
    script = b"SET LOCAL lock_timeout='8s';\n"
    for name, checksum, body in todo:
        script += body + (b"\nINSERT INTO \"_prisma_migrations\" (id,checksum,migration_name,started_at,finished_at,applied_steps_count) VALUES ('%s','%s','%s',now(),now(),1);\n"
                          % (str(uuid.uuid4()).encode(), checksum.encode(), name.encode()))
    run(["psql", "-Xq", "-v", "ON_ERROR_STOP=1", "--single-transaction", "-f", "-"], connection(url, True), data=script, limit=600)
    left, after = pending(env, items)
    need(not left and all(after.get(t, 0) >= n for t, n in before.items()), "SCHEMA_CHECK_AFTER_MIGRATION")
    now = ask(env, COUNTS)
    need(all(now[k] >= v for k, v in counts.items()), "ROWS_LOST")
    print("PASS database migrated: " + ", ".join(n for n, _, _ in todo) + "; " + ", ".join(k + " " + str(v) for k, v in now.items()))


if __name__ == "__main__":
    try:
        handle(sys.argv[1], sys.argv[2], sys.argv[3], sys.stdin.buffer.read())
    except Exception as exc:
        print("FAIL database: " + (str(exc) if isinstance(exc, Stop) else type(exc).__name__), file=sys.stderr)
        sys.exit(1)
