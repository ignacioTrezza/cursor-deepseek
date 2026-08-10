#!/usr/bin/env bash
# Aplica Override OpenAI Base URL real en Cursor (Linux).
# REQUISITO: Cursor completamente cerrado (File -> Exit).
set -euo pipefail

BASE_URL="${1:-https://deepseek.marascg.com.ar/v1}"
TRUST_HOST="https://deepseek.marascg.com.ar"
USER_DIR="${HOME}/.config/Cursor/User"
DB="${USER_DIR}/globalStorage/state.vscdb"
SETTINGS="${USER_DIR}/settings.json"
KEY='src.vs.platform.reactivestorage.browser.reactiveStorageServiceImpl.persistentStorage.applicationUser'

echo "== cursor-set-openai-baseurl =="
echo "target: ${BASE_URL}"

if pgrep -x cursor >/dev/null 2>&1; then
  echo "ERROR: Cursor sigue corriendo. Cerralo con File -> Exit y volve a ejecutar." >&2
  echo "Procesos:" >&2
  pgrep -a -x cursor | head -10 >&2 || true
  exit 1
fi

if [[ ! -f "${DB}" ]]; then
  echo "ERROR: no existe ${DB}" >&2
  exit 1
fi

STAMP="$(date +%Y%m%d%H%M%S)"
BACKUP="${DB}.bak-${STAMP}"
cp -a "${DB}" "${BACKUP}"
[[ -f "${DB}-wal" ]] && cp -a "${DB}-wal" "${BACKUP}-wal" || true
[[ -f "${DB}-shm" ]] && cp -a "${DB}-shm" "${BACKUP}-shm" || true
echo "backup: ${BACKUP}"

python3 - "${DB}" "${KEY}" "${BASE_URL}" "${TRUST_HOST}" <<'PY'
import json, sqlite3, sys
from pathlib import Path

db, key, base_url, trust_host = sys.argv[1:5]
con = sqlite3.connect(str(db))
con.execute("PRAGMA journal_mode=WAL")
con.execute("PRAGMA wal_checkpoint(TRUNCATE)")

row = con.execute("SELECT value FROM ItemTable WHERE key=?", (key,)).fetchone()
if not row:
    raise SystemExit(f"ERROR: falta key reactive storage: {key}")

data = json.loads(row[0])
old = data.get("openAIBaseUrl")
data["openAIBaseUrl"] = base_url
new_raw = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
con.execute("UPDATE ItemTable SET value=? WHERE key=?", (new_raw, key))

td_key = "http.linkProtectionTrustedDomains"
td_row = con.execute("SELECT value FROM ItemTable WHERE key=?", (td_key,)).fetchone()
domains = []
if td_row and td_row[0]:
    try:
        domains = json.loads(td_row[0])
    except json.JSONDecodeError:
        domains = []
if not isinstance(domains, list):
    domains = []
if trust_host not in domains:
    domains.append(trust_host)
    con.execute(
        "INSERT INTO ItemTable(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        (td_key, json.dumps(domains)),
    )

con.commit()
con.execute("PRAGMA wal_checkpoint(TRUNCATE)")

v = json.loads(con.execute("SELECT value FROM ItemTable WHERE key=?", (key,)).fetchone()[0])
td = con.execute("SELECT value FROM ItemTable WHERE key=?", (td_key,)).fetchone()
print(f"openAIBaseUrl: {old}  ->  {v.get('openAIBaseUrl')}")
print(f"useOpenAIKey: {v.get('useOpenAIKey')}")
print(f"trustedDomains: {td[0] if td else None}")
if v.get("openAIBaseUrl") != base_url:
    raise SystemExit("ERROR: verificacion fallo")
con.close()
print("DB_OK")
PY

python3 - "${SETTINGS}" "${BASE_URL}" "${TRUST_HOST}" <<'PY'
import json, sys
from pathlib import Path
path = Path(sys.argv[1])
base_url, trust_host = sys.argv[2:4]
data = {}
if path.exists():
    try:
        data = json.loads(path.read_text(encoding="utf-8") or "{}")
    except json.JSONDecodeError:
        data = {}
if not isinstance(data, dict):
    data = {}
data["chatgpt.baseUrl"] = base_url
tds = data.get("http.linkProtectionTrustedDomains")
if not isinstance(tds, list):
    tds = []
if trust_host not in tds:
    tds.append(trust_host)
data["http.linkProtectionTrustedDomains"] = tds
path.write_text(json.dumps(data, indent=4) + "\n", encoding="utf-8")
print(f"settings.json OK -> {path}")
PY

echo
echo "Listo. Reabri Cursor y anda a Settings -> Models."
echo "Deberias ver Override: ${BASE_URL}"
echo "Despues: activa OpenAI API Key y pega la misma sk- del .env (paso 2)."
