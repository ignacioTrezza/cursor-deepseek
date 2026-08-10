# Cursor DeepSeek BYOK — Setup

Proxy local que adapta las peticiones de Cursor al formato DeepSeek,
expuesto via Cloudflare named tunnel.

## Elegi tu plataforma

| Plataforma | Guia |
|------------|------|
| **Linux** (Ubuntu 24.04) | [setup/linux/README.md](linux/README.md) |
| **Windows** | [setup/windows/README.md](windows/README.md) |

## Que hay en comun (ambas plataformas)

1. **`.env`**: copia desde `.env.example` y pone tu `DEEPSEEK_API_KEY=sk-...`
2. **Proxy Docker**: `docker build -t cursor-deepseek . && docker run --rm -p 9000:9000 --env-file .env cursor-deepseek`
3. **Cloudflare named tunnel**: URL fija `https://deepseek.marascg.com.ar/v1`
4. **Cursor config**: toggle OpenAI API Key ON + Override Base URL + custom models `ds-flash` / `ds-pro`
5. **Prueba de verdad**: `docker logs -f cursor-deepseek | grep POST`

## SSH y GitHub (push)

Si `git push` falla con `Password authentication is not supported`,
el repo incluye la regla `sdd-ssh-github` y la guia **[ssh-multi-cuenta.md](ssh-multi-cuenta.md)**.

Resumen express:

```bash
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519_*
git remote set-url origin git@github-ALIAS:USUARIO/REPO.git
git push origin main
```

## Estructura del directorio

```
setup/
  README.md                  <- estas aca
  linux/
    README.md                <- guia paso a paso Linux
    install.sh               <- one-command setup
    cursor-inject-openai-key-from-env.sh   <- inject BYOK (Linux, campo sin foco)
    cursor-set-openai-baseurl.sh           <- override base URL en state.vscdb
    systemd/                 <- cursor-deepseek-proxy, tunnel, target, ollama
    Cursor-DeepSeek.desktop  <- launcher unificado (menu derecho)
    cloudflared-config.yml.template
  ssh-multi-cuenta.md         <- patron multi-cuenta GitHub
  windows/
    README.md                <- guia paso a paso Windows
```

## Si no sabes por donde arrancar

Desde Cursor (Agent mode), el repo incluye una regla y una skill que detectan la plataforma
y te guian automaticamente. Simplemente abri el repo en Cursor y pedi:

- "Configura cursor-deepseek en esta maquina" (la rule `sdd-setup-onboarding` se activa)
- O usa el comando `/setup-deepseek` (la skill)

La skill verifica prerequisitos, guia en la creacion del `.env`, instala servicios y hace el smoke test.

## Documentacion extendida

- `SETUP-CURSOR-LINUX.md` — bitacora completa Linux (saga del secret, systemd, reorganizacion)
- `SETUP-CURSOR-ES.md` — bitacora Windows + problemas historicos + vision + Anthropic

## evolucion

- 2026-08-10: Empaquetado BYOK con setup/linux/ y setup/windows/. Rule sdd-setup-onboarding y skill setup-deepseek para onboarding automatico desde Cursor.
