---
name: setup-deepseek
description: >-
  Configura cursor-deepseek BYOK desde cero en Linux o Windows.
  Detecta plataforma, verifica prerequisitos, instala servicios systemd (Linux),
  guia la creacion del .env, inyecta la API key en Cursor, y hace smoke test.
  Usar al clonar el repo por primera vez o cuando el proxy no esta funcionando.
---

# Setup DeepSeek BYOK

## Cuando

- Se clona el repo `cursor-deepseek` por primera vez.
- El proxy no responde o no hay POST en docker logs.
- El usuario dice "configura DeepSeek", "prende el proxy", "setup cursor-deepseek".
- Despues de una actualizacion de Cursor que rompio BYOK.

## Paths

- Entry point: `setup/README.md`
- Linux: `setup/linux/README.md`, `setup/linux/install.sh`
- Windows: `setup/windows/README.md`
- Systemd: `setup/linux/systemd/`
- Inject: `setup/linux/cursor-inject-openai-key-from-env.sh`
- Control: `tools/cursor-deepseek-ctl.sh`
- Rule: `.cursor/rules/sdd-setup-onboarding.mdc`

## Pasos (Linux)

### 1. Detectar plataforma

```bash
uname -s
```

Si `Linux`, seguir aca. Si `MINGW*` o `MSYS*`, saltar a rama Windows.

### 2. Verificar prerequisitos

```bash
docker --version
cloudflared --version
python3 -c "import cryptography" 2>/dev/null && echo "cryptography OK"
id -nG | grep -q docker && echo "grupo docker OK"
```

Si falta algo, guiar al usuario a instalarlo (NO ejecutar `sudo` sin preguntar).

### 3. Verificar .env

```bash
grep -q '^DEEPSEEK_API_KEY=sk-' .env 2>/dev/null
```

Si no existe o tiene placeholder: pedir al usuario que copie `.env.example` y ponga su key.
**NUNCA** escribir la key el agente.

### 4. Ejecutar install.sh

```bash
chmod +x setup/linux/install.sh
./setup/linux/install.sh
```

Esto copia systemd units, habilita servicios, instala desktop launcher, crea symlink.

### 5. Arrancar servicios

```bash
systemctl --user start cursor-deepseek.target
# o:
./tools/cursor-deepseek-ctl.sh up
```

Verificar:

```bash
systemctl --user status cursor-deepseek-proxy.service cursor-deepseek-tunnel.service
```

### 6. Inyectar API key (solo si Cursor esta cerrado)

Preguntar al usuario: "¿Cursor completamente cerrado (File -> Exit)?"

Si SI:

```bash
./setup/linux/cursor-inject-openai-key-from-env.sh
```

Verificar salida: `DB_OK (encrypted)`. Si falla, diagnosticar (Cursor abierto, falta python, falta cryptography).

Si NO: pedir al usuario que cierre Cursor y vuelva.

### 7. Smoke test

Guia al usuario:

1. Reabrir Cursor
2. Chat NUEVO -> `ds-flash` -> mandar "hola"
3. Mientras, en terminal:

```bash
docker logs -f cursor-deepseek | grep --line-buffered POST
```

Si aparece `POST /v1/chat/completions`: **OK**. Si responde pero cero POST: **Cursor cloud, no BYOK**. Revisar inject.

## Pasos (Windows)

1. Guiar al usuario a copiar `.env.example` -> `.env` con su key
2. Doble terminal: `./start-proxy.sh` y `./start-tunnel-named.sh`
3. Configurar Cursor manualmente: toggle key ON, base URL, custom models `ds-flash`
4. Smoke test igual que Linux

## Errores comunes

| Error | Accion |
|-------|--------|
| `docker: permission denied` | `sudo usermod -aG docker $USER` + re-login |
| `systemctl --user` no funciona | `export XDG_RUNTIME_DIR=/run/user/$(id -u)` |
| `Failed to connect to bus` en systemctl | La sesion no tiene DBUS. Normal si es SSH — usar `docker run` manual |
| Secret vuelve a `None` al reabrir | El inject se hizo con Cursor abierto |
| `Failed to bind private socket` | Es warning de sandbox, ignorar |
| `Missing or invalid Authorization header` en curl | Esperado: falta la key en el header |

## Lo que NO hace esta skill

- NO escribe secrets en `.env`
- NO ejecuta `sudo` sin preguntar
- NO modifica `~/.ssh/` ni credenciales cloudflared
- NO inyecta la key si Cursor esta abierto
