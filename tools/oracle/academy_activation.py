"""Validate the NEWS5-R Shadow V3 baseline for the private GA7 activation.

Only the API gets an additional EnvironmentFile. Keep both launchers, their
working directories and the existing publication policy unchanged.
"""
import re
from pathlib import Path

SHADOW_COMMIT = "51f1f239bb55bb5b42821dcc0f46af1df64d9910"
LAUNCHERS = {
    "api": (".news5r-service-launch.py",
            "afda3826faf3cba36379fa535465af66be30d751d740cfe1cd29ef0cfc573b26"),
    "web": (".news4-service-launch.py",
            "7fc7fef64cbbe4f458008bdb07f53038ded80c9a97b8b0ea75dd3e393487c1a4"),
}
SHADOW_FLAGS = {
    "NEWS5R_SELECTION_MODE": "shadow",
    "NEWS5R_ACCEPTED_RULESET": "",
    "NEWS5R_APPROVED_TEXT_KEYS": "",
    "NEWS5R_ACCEPTED_VIDEO_RULESET": "",
    "NEWS5R_APPROVED_VIDEO_KEYS": "",
}
LEVEL_KEYS = ("ACADEMY_LEVEL_IV_ENABLED", "ACADEMY_LEVEL_IV_DIR")


def validate_launcher(role, root, contract, digest):
    """Check the full systemd ExecStartEx value against the receipt-bound root."""
    if role not in LAUNCHERS:
        raise ValueError("UNKNOWN_ROLE")
    filename, expected = LAUNCHERS[role]
    if not re.fullmatch(r"/opt/galaxiora/releases/news5r-shadow-" + role + r"-[A-Za-z0-9]{8}", str(root)):
        raise ValueError("SHADOW_ROOT_" + role)
    argv = ["/usr/bin/python3", str(Path(root) / filename), role, str(root), "/usr/bin/node"]
    data = contract.get("data")
    if (contract.get("type") != "a(sasasttttuii)" or not isinstance(data, list)
            or len(data) != 1 or not isinstance(data[0], list)
            or data[0][:3] != [argv[0], argv, []]):
        raise ValueError("SHADOW_EXECSTART_" + role)
    if digest != expected:
        raise ValueError("SHADOW_LAUNCHER_BYTES_" + role)
    return argv


def require_shadow(env):
    for key, value in SHADOW_FLAGS.items():
        if env.get(key) != value:
            raise ValueError("SHADOW_FLAGS_CHANGED")
    if env.get("NEWS_SCD30_ENABLED") != "1" or env.get("NEWS_INGESTION_ENABLED") != "1":
        raise ValueError("SHADOW_INGESTION_CHANGED")


def api_dropin(env_path):
    if not re.fullmatch(r"/home/ubuntu/\.galaxiora-release-backups/academy-iv-release-"
                        r"[A-Za-z0-9]{8}/level-iv\.env", str(env_path)):
        raise ValueError("INVALID_LEVEL_ENV_PATH")
    return "[Service]\nEnvironmentFile=" + str(env_path) + "\n"


def level_env(folder):
    if not re.fullmatch(r"/srv/galaxiora-academy/private/ga7-release-[A-Za-z0-9]{8}", str(folder)):
        raise ValueError("INVALID_LEVEL_ASSET_DIRECTORY")
    return {LEVEL_KEYS[0]: "1", LEVEL_KEYS[1]: str(folder)}


# Do not identify a deployment by a PID. A systemd dependency may give the
# same checked release a new invocation during the explicit API restart.
LINKS = ("Requires", "BindsTo", "PartOf")
PROPERTIES = LINKS + ("ActiveState", "SubState", "Result", "MainPID", "NRestarts",
                      "InvocationID", "ExecMainStartTimestampMonotonic")


def service_state(unit, listener, read):
    """Read only non-secret systemd properties from one service snapshot."""
    props = read("systemctl", "show", "--all", "--no-pager",
                 "--property=" + ",".join(PROPERTIES), unit)
    row = {}
    for line in props.splitlines():
        key, sep, value = line.partition("=")
        if not sep or key in row or key not in PROPERTIES:
            raise ValueError("UNIT_STATE_FORMAT")
        row[key] = value
    if (row.get("ActiveState"), row.get("SubState"), row.get("Result")) != (
            "active", "running", "success"):
        raise ValueError("UNIT_NOT_RUNNING")
    for key in ("MainPID", "ExecMainStartTimestampMonotonic", "NRestarts"):
        if not re.fullmatch(r"[0-9]+", row.get(key, "")):
            raise ValueError("UNIT_NUMBER_" + key)
    invocation = row.get("InvocationID", "").replace("-", "").lower()
    if (not re.fullmatch(r"[0-9a-f]{32}", invocation) or invocation == "0" * 32
            or not re.fullmatch(r"[1-9][0-9]*", str(listener))
            or int(row["MainPID"]) < 1 or int(row["ExecMainStartTimestampMonotonic"]) < 1
            or not all(key in row for key in LINKS)):
        raise ValueError("UNIT_SNAPSHOT_INCOMPLETE")
    links = tuple(key for key in LINKS if "galaxiora-api.service" in row[key].split())
    return dict(links=links, pid=int(listener), main=int(row["MainPID"]), invocation=invocation,
                started=int(row["ExecMainStartTimestampMonotonic"]), restarts=int(row["NRestarts"]))


def check_transition(before, after, start_us, end_us):
    """Apply only after proving unchanged code and effective service configuration."""
    old_api, api = before["api"], after["api"]
    old_web, web = before["web"], after["web"]
    if (start_us > end_us or api["invocation"] == old_api["invocation"]
            or not start_us <= api["started"] <= end_us or api["restarts"]):
        raise ValueError("API_RESTART_UNVERIFIED")
    if old_web["links"] != web["links"]:
        raise ValueError("WEB_DEPENDENCY_CHANGED")
    if old_web == web:
        return "WEB_PROCESS_PRESERVED"
    if not old_web["links"]:
        raise ValueError("WEB_RESTART_NO_DEPENDENCY")
    if (web["invocation"] == old_web["invocation"] or web["main"] == old_web["main"]
            or web["pid"] == old_web["pid"] or not start_us <= web["started"] <= end_us
            or web["restarts"]):
        raise ValueError("WEB_RESTART_UNVERIFIED")
    return "WEB_DEPENDENT_RESTART_VERIFIED"


def check_stable(first, last):
    """No listener or service invocation may change during the acceptance checks."""
    for role in ("api", "web"):
        if first[role] != last[role]:
            raise ValueError("UNSTABLE_" + role.upper() + "_SERVICE")
