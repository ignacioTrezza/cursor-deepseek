#!/usr/bin/env bash
# Inyecta BYOK OpenAI key en Cursor desde cursor-deepseek/.env
# (el input Models no toma foco en esta build Linux).
#
# REQUISITO: Cursor completamente cerrado (File -> Exit).
#
# Cursor con password-store=basic usa OSCrypt estilo Chrome (password "peanuts")
# y guarda secret://cursorAuth/openAIKey como {"type":"Buffer","data":[...]} .
# El plaintext se BORRA al reabrir — hay que escribir cifrado.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
ENV_FILE="${REPO_ROOT}/.env"
BASE_URL="${CURSOR_OPENAI_BASE_URL:-https://deepseek.marascg.com.ar/v1}"
USER_DIR="${HOME}/.config/Cursor/User"
DB="${USER_DIR}/globalStorage/state.vscdb"
ARGV="${HOME}/.config/Cursor/argv.json"
REACT_KEY='src.vs.platform.reactivestorage.browser.reactiveStorageServiceImpl.persistentStorage.applicationUser'
SECRET_KEY='secret://cursorAuth/openAIKey'

echo "== cursor-inject-openai-key-from-env =="

if ! command -v python3 >/dev/null 2>&1; then
  echo "ERROR: python3 no instalado." >&2
  exit 1
fi

python3 -c "import cryptography" 2>/dev/null || {
  echo "ERROR: cryptography no instalado. pip install cryptography" >&2
  exit 1
}

if pgrep -x cursor >/dev/null 2>&1; then
  echo "ERROR: Cursor sigue corriendo. File -> Exit y reintenta." >&2
  pgrep -a -x cursor | head -8 >&2 || true
  exit 1
fi

[[ -f "${ENV_FILE}" ]] || { echo "ERROR: falta ${ENV_FILE}" >&2; exit 1; }
[[ -f "${DB}" ]] || { echo "ERROR: falta ${DB} (¿abriste Cursor al menos una vez?)" >&2; exit 1; }

API_KEY="$(python3 - "${ENV_FILE}" <<'PY'
from pathlib import Path
import sys
raw = Path(sys.argv[1]).read_text(encoding="utf-8", errors="replace")
key = None
for line in raw.splitlines():
    s = line.strip()
    if not s or s.startswith("#") or "=" not in s:
        continue
    k, v = s.split("=", 1)
    if k.strip() != "DEEPSEEK_API_KEY":
        continue
    key = v.strip().strip('"').strip("'")
    break
if not key or not key.startswith("sk-"):
    raise SystemExit("DEEPSEEK_API_KEY ausente o sin prefijo sk-")
print(key)
PY
)"

echo "DEEPSEEK_API_KEY: sk-…(${#API_KEY} chars) OK"
echo "openAIBaseUrl -> ${BASE_URL}"

mkdir -p "$(dirname "${ARGV}")"
[[ -f "${ARGV}" ]] && cp -a "${ARGV}" "${ARGV}.bak-$(date +%Y%m%d%H%M%S)" || true
python3 - "${ARGV}" <<'PY'
import json, sys
from pathlib import Path
path = Path(sys.argv[1])
data = {}
if path.exists():
    try:
        data = json.loads(path.read_text(encoding="utf-8") or "{}")
    except json.JSONDecodeError:
        data = {}
if not isinstance(data, dict):
    data = {}
data["password-store"] = "basic"
path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
print(f"argv.json -> password-store=basic ({path})")
PY

STAMP="$(date +%Y%m%d%H%M%S)"
BACKUP="${DB}.bak-keyinject-${STAMP}"
cp -a "${DB}" "${BACKUP}"
[[ -f "${DB}-wal" ]] && cp -a "${DB}-wal" "${BACKUP}-wal" || true
echo "backup DB: ${BACKUP}"

python3 - "${DB}" "${REACT_KEY}" "${SECRET_KEY}" "${BASE_URL}" "${API_KEY}" <<'PY'
import hashlib, json, sqlite3, sys
from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

db, react_key, secret_key, base_url, api_key = sys.argv[1:6]

def chrome_encrypt(plaintext: str) -> bytes:
    key = hashlib.pbkdf2_hmac("sha1", b"peanuts", b"saltysalt", 1, dklen=16)
    iv = b" " * 16
    data = plaintext.encode("utf-8")
    pad = 16 - (len(data) % 16)
    data = data + bytes([pad] * pad)
    enc = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend()).encryptor()
    return b"v10" + enc.update(data) + enc.finalize()

def chrome_decrypt(blob: bytes) -> str:
    key = hashlib.pbkdf2_hmac("sha1", b"peanuts", b"saltysalt", 1, dklen=16)
    iv = b" " * 16
    dec = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend()).decryptor()
    data = dec.update(blob[3:]) + dec.finalize()
    pad = data[-1]
    return data[:-pad].decode("utf-8")

cipher = chrome_encrypt(api_key)
assert chrome_decrypt(cipher) == api_key, "encrypt roundtrip fail"
secret_json = json.dumps({"type": "Buffer", "data": list(cipher)}, separators=(",",":"))

con = sqlite3.connect(str(db))
con.execute("PRAGMA journal_mode=WAL")
con.execute("PRAGMA wal_checkpoint(TRUNCATE)")

row = con.execute("SELECT value FROM ItemTable WHERE key=?", (react_key,)).fetchone()
if not row:
    raise SystemExit("falta reactive storage")
data = json.loads(row[0])
old_flag = data.get("useOpenAIKey")
old_url = data.get("openAIBaseUrl")
data["useOpenAIKey"] = True
data["openAIBaseUrl"] = base_url
ai = data.get("aiSettings") if isinstance(data.get("aiSettings"), dict) else {}
uai = ai.get("userAddedModels") if isinstance(ai.get("userAddedModels"), list) else []
for m in ("ds-flash", "ds-pro"):
    if m not in uai:
        uai.append(m)
ai["userAddedModels"] = uai
moe = ai.get("modelOverrideEnabled") if isinstance(ai.get("modelOverrideEnabled"), list) else []
for m in ("ds-flash", "ds-pro"):
    if m not in moe:
        moe.append(m)
ai["modelOverrideEnabled"] = moe
data["aiSettings"] = ai

con.execute(
    "UPDATE ItemTable SET value=? WHERE key=?",
    (json.dumps(data, ensure_ascii=False, separators=(",", ":")), react_key),
)
con.execute(
    "INSERT INTO ItemTable(key, value) VALUES(?, ?) "
    "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    (secret_key, secret_json),
)
con.commit()
con.execute("PRAGMA wal_checkpoint(TRUNCATE)")

v = json.loads(con.execute("SELECT value FROM ItemTable WHERE key=?", (react_key,)).fetchone()[0])
sec = con.execute(
    "SELECT length(value), substr(value,1,8) FROM ItemTable WHERE key=?", (secret_key,)
).fetchone()
print(f"useOpenAIKey: {old_flag} -> {v.get('useOpenAIKey')}")
print(f"openAIBaseUrl: {old_url} -> {v.get('openAIBaseUrl')}")
print(f"secret://cursorAuth/openAIKey: len={sec[0]} prefix={sec[1]!r} (encrypted Buffer JSON)")
if v.get("useOpenAIKey") is not True or not str(sec[1]).startswith('{"type"'):
    raise SystemExit("DB verify fail")
stored = json.loads(con.execute("SELECT value FROM ItemTable WHERE key=?", (secret_key,)).fetchone()[0])
blob = bytes(stored["data"])
if chrome_decrypt(blob) != api_key:
    raise SystemExit("stored decrypt mismatch")
con.close()
print("DB_OK (encrypted)")
PY

# Keyring backup (Cursor BYOK lee el Buffer cifrado de la DB; esto es respaldo)
python3 - "${API_KEY}" <<'PY' || true
import sys
api_key = sys.argv[1]
try:
    import gi
    gi.require_version("Secret", "1")
    from gi.repository import Secret
except Exception as e:
    print(f"keyring: skip ({e})")
    raise SystemExit(0)

SCHEMA = Secret.Schema.new(
    "org.freedesktop.Secret.Generic",
    Secret.SchemaFlags.NONE,
    {
        "service": Secret.SchemaAttributeType.STRING,
        "account": Secret.SchemaAttributeType.STRING,
    },
)
pairs = [
    ("Cursor Safe Storage", "cursorAuth/openAIKey"),
    ("Cursor Safe Storage", "secret://cursorAuth/openAIKey"),
    ("Cursor", "cursorAuth/openAIKey"),
]
ok = 0
for service, account in pairs:
    try:
        Secret.password_store_sync(
            SCHEMA,
            {"service": service, "account": account},
            Secret.COLLECTION_DEFAULT,
            f"{service}/{account}",
            api_key,
            None,
        )
        print(f"keyring: stored {service}/{account}")
        ok += 1
    except Exception as e:
        print(f"keyring: fail {service}/{account}: {e}")
print(f"keyring: {ok}/{len(pairs)} OK")
PY

unset API_KEY

echo
echo "INJECT_OK (secret cifrado peanuts/basic + keyring)."
echo "1) Reabri Cursor"
echo "2) Chat NUEVO -> ds-flash"
echo "3) docker logs -f cursor-deepseek | grep --line-buffered POST"
echo "Si el secret sigue en DB tras abrir Cursor, ganamos."
