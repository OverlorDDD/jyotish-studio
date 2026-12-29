"""Runs the database step against a disposable PostgreSQL. Usage: TEST_PG=postgresql://ci:ci@127.0.0.1:5433 python3 test_db_migrate.py"""
import hashlib, os, shutil, subprocess as sp, sys, tempfile
from pathlib import Path

here = Path(__file__).resolve().parent
base = os.environ["TEST_PG"]
assert base.split("@")[-1].split(":")[0] in ("127.0.0.1", "localhost")
name = "galaxiora_release_test"
url = base + "/" + name
source = here.parents[1] / "apps/api/prisma/migrations"
new = ["20261228170000_billing_core", "20261228190000_expert_profiles", "20261229120000_consultations_referrals"]


def sql(text, db=url, ok=True):
    r = sp.run(["psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-f", "-", db], input=text, text=True, capture_output=True)
    assert not ok or r.returncode == 0, r.stderr
    return r.stdout.strip()


def step(mode, folder, record, live=None):
    r = sp.run([sys.executable, "-I", here / "db_migrate.py", mode, folder, record], input=(live or "A=1\0DATABASE_URL=" + url + "\0B=2").encode(), capture_output=True)
    text = (r.stdout + r.stderr).decode()
    assert "ci:ci" not in text and "@127" not in text, "credentials in output"
    return r.returncode, text


sql(f"DROP DATABASE IF EXISTS {name}", base + "/postgres")
sql(f"CREATE DATABASE {name}", base + "/postgres")
box = Path(tempfile.mkdtemp())
try:
    sql('CREATE TABLE "_prisma_migrations" (id varchar(36) PRIMARY KEY, checksum varchar(64) NOT NULL, finished_at timestamptz, migration_name varchar(255) NOT NULL, logs text, rolled_back_at timestamptz, started_at timestamptz NOT NULL DEFAULT now(), applied_steps_count integer NOT NULL DEFAULT 0)')
    for i, path in enumerate(sorted(source.glob("2*/migration.sql"))):
        if path.parent.name in new:
            continue
        sql(path.read_text())
        sql(f"INSERT INTO \"_prisma_migrations\"(id,checksum,migration_name,finished_at) VALUES ('{i}','{hashlib.sha256(path.read_bytes()).hexdigest()}','{path.parent.name}',now())")
    sql("INSERT INTO \"User\"(id,email) VALUES ('u1','fixture@example.invalid')")
    files = box / "migrations"
    files.mkdir()
    for n in new:
        shutil.copyfile(source / n / "migration.sql", files / (n + ".sql"))
    rec = box / "record"
    rec.mkdir()

    assert step("verify", files, rec)[0] == 1
    code, text = step("plan", files, rec)
    assert code == 0 and all(n in text for n in new), text
    assert sql("SELECT count(*) FROM pg_tables WHERE tablename='BillingOrder'") == "0", "plan must not write"

    # A failure in the last file must leave no trace of the first two.
    broken = box / "broken"
    shutil.copytree(files, broken)
    with open(broken / (new[2] + ".sql"), "a") as f:
        f.write('\nALTER TABLE "NoSuchTable" ADD COLUMN "x" TEXT;\n')
    bad = box / "bad"
    bad.mkdir()
    assert step("plan", broken, bad)[0] == 0
    code, text = step("apply", broken, bad)
    assert code == 1 and "NoSuchTable" in text, text
    assert sql("SELECT count(*) FROM pg_tables WHERE tablename IN ('BillingOrder','ExpertProfile')") == "0"
    assert sql("SELECT count(*) FROM \"_prisma_migrations\" WHERE migration_name='" + new[0] + "'") == "0"

    # Anything destructive is refused before the database is asked.
    unsafe = box / "unsafe"
    unsafe.mkdir()
    for bad_sql in ('DROP TABLE "User";', 'DELETE FROM "User";', 'UPDATE "User" SET email=null;', "TRUNCATE x;"):
        (unsafe / "20270101000000_x.sql").write_text(bad_sql)
        code, text = step("plan", unsafe, bad)
        assert code == 1 and "NOT_ADDITIVE" in text, bad_sql + text

    code, text = step("apply", files, rec)
    assert code == 0 and "backup written" in text and "users 1" in text, text
    assert (rec / "database.dump").stat().st_mode & 0o777 == 0o600
    assert sql("SELECT string_agg(migration_name||finished_at::text,'') IS NOT NULL FROM \"_prisma_migrations\" WHERE migration_name LIKE '2026122%'") == "t"
    assert step("verify", files, rec)[0] == 0
    code, text = step("apply", files, rec)
    assert code == 0 and "already up to date" in text, text

    with open(files / (new[0] + ".sql"), "a") as f:
        f.write("-- changed\n")
    code, text = step("plan", files, rec)
    assert code == 1 and "OTHER_TEXT" in text, text
    for other in ("postgresql://ci:ci@db.example.com/x", "postgresql://ci:ci@127.0.0.1:5433/postgres"):
        assert step("plan", files, rec, "DATABASE_URL=" + other)[0] == 1
    sql("INSERT INTO \"_prisma_migrations\"(id,checksum,migration_name) VALUES ('zz','x','unfinished')")
    assert "UNFINISHED" in step("verify", files, rec)[1]
    print("PASS database step: read-only plan, atomic apply, backup, repeat, refusals")
finally:
    shutil.rmtree(box)
    sql(f"DROP DATABASE IF EXISTS {name}", base + "/postgres", ok=False)
