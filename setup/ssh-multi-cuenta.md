# SSH multi-cuenta GitHub

Patron estandar SDD para trabajar con multiples cuentas de GitHub desde una misma maquina.

## El problema

GitHub dejo de aceptar password para git push en agosto 2021. Las opciones son:

| Metodo | Estado |
|--------|--------|
| Password | **No funciona mas** |
| Personal Access Token (HTTPS) | Funciona, pero hay que configurarlo por repo |
| **SSH con Host alias** | **Recomendado** — una vez configurado, todos los repos funcionan |

## El patron: Host alias + IdentitiesOnly

La magia esta en `~/.ssh/config`. Cada cuenta de GitHub tiene su propia entrada con un `Host` alias
y `IdentitiesOnly yes`, que fuerza a SSH a usar **solo** la key designada para ese alias.

### 1. Generar keys (una por cuenta)

```bash
# Cuenta personal
ssh-keygen -t ed25519 -C "tu-email@github" -f ~/.ssh/id_ed25519_personal

# Cuenta secundaria (ej: Peritando)
ssh-keygen -t ed25519 -C "peritando@github" -f ~/.ssh/id_ed25519_peritando

# Cuenta cliente
ssh-keygen -t ed25519 -C "cliente@github" -f ~/.ssh/id_ed25519_cliente
```

Cada key genera dos archivos: `id_ed25519_<nombre>` (privada) y `id_ed25519_<nombre>.pub` (publica).

### 2. Subir las keys publicas a GitHub

Por cada cuenta, en GitHub: Settings -> SSH and GPG keys -> New SSH key.

Pegar el contenido de cada `.pub`:

```bash
cat ~/.ssh/id_ed25519_personal.pub
cat ~/.ssh/id_ed25519_peritando.pub
cat ~/.ssh/id_ed25519_cliente.pub
```

### 3. Configurar ~/.ssh/config

```ssh-config
# Cuenta principal (default — para remotes que usan github.com a secas)
Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_personal
  IdentitiesOnly yes

# Cuenta Peritando
Host github-peritando
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_peritando
  IdentitiesOnly yes

# Cuenta cliente (ej: tercero/consultora)
Host github-electron
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_cliente
  IdentitiesOnly yes
```

Puntos clave:

- `HostName` es **siempre** `github.com` para todos.
- `Host` es el **alias** que vas a usar en los remotes de git (ej: `git@github-peritando:...`).
- `IdentitiesOnly yes` evita que SSH ofrezca otras keys cargadas.
- `chmod 600 ~/.ssh/config` (SSH lo exige).

### 4. Cargar las keys en el agente

```bash
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519_personal
ssh-add ~/.ssh/id_ed25519_peritando
ssh-add ~/.ssh/id_ed25519_cliente
```

### 5. Verificar cada cuenta

```bash
ssh -T git@github.com              # "Hi personal-user!"
ssh -T git@github-peritando        # "Hi peritando-bot!"
ssh -T git@github-electron         # "Hi cliente-user!"
```

### 6. Configurar remotes por repo

```bash
# Repos personales -> el Host default (github.com)
cd ~/Proyectos/cursor-deepseek
git remote set-url origin git@github.com:ignacioTrezza/cursor-deepseek.git

# Repos de Peritando -> Host github-peritando
cd ~/Proyectos/peritando
git remote set-url origin git@github-peritando:peritando/peritando.git

# Repos de cliente -> Host github-electron
cd ~/Proyectos/cliente-ejemplo
git remote set-url origin git@github-electron:cliente-org/cliente-repo.git
```

El formato es: `git@` + **alias del Host** + `:` + **usuario/repo.git**.

## Migrar de HTTPS a SSH

Si un remote usa HTTPS (`https://github.com/...`), cambiarlo:

```bash
# Ver el remote actual
git remote -v

# Cambiar a SSH
git remote set-url origin git@github-ALIAS:USUARIO/REPO.git
```

## Troubleshooting

| Sintoma | Causa probable | Solucion |
|---------|----------------|----------|
| `Permission denied (publickey)` | Key no cargada en el agente | `ssh-add ~/.ssh/id_ed25519_*` |
| `Permission denied` pero key cargada | Key no subida a GitHub | Subir `.pub` en Settings -> SSH keys |
| "Hi usuario-equivocado!" | El `Host` no tiene `IdentitiesOnly yes` | Agregar la directiva en `~/.ssh/config` |
| `bad permissions` en config | `~/.ssh/config` muy abierto | `chmod 600 ~/.ssh/config` |
| `Invalid username or token` | Remote usa HTTPS | Cambiar a SSH (ver seccion Migrar) |
| Agente vacio al reiniciar | `ssh-agent` se pierde entre sesiones | Volver a cargar con `eval "$(ssh-agent -s)" && ssh-add ...` |

## Buenas practicas

- **Nunca** compartir keys privadas (archivos sin `.pub`).
- **Nunca** commitear keys a un repo.
- Usar nombres descriptivos: `id_ed25519_personal`, `id_ed25519_trabajo`, `id_ed25519_cliente_x`.
- Una key puede estar asociada a una sola cuenta de GitHub. No reusar keys entre cuentas.
- Hacer backup de `~/.ssh/` en un lugar seguro (encriptado, fuera del disco de SO).

## Referencia rapida: mi config actual

```bash
# Host alias para ignacioTrezza
Host github-ignacioTrezza
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_ignacioTrezza
  IdentitiesOnly yes

# Remote tipico:
# git@github-ignacioTrezza:ignacioTrezza/cursor-deepseek.git
```

## evolucion

- 2026-08-10: Documentado patron SSH multi-cuenta como parte del empaquetado BYOK.
  Rule `sdd-ssh-github.mdc` creada para diagnostico automatico. Agregado a `setup/README.md`.
- 2026-10-02: Saneado (ADR 010): removido el nombre real de la org cliente (`electron-group`) y el ejemplo del portal (`sdd-portal`) de los ejemplos de remotes; reemplazados por placeholders genericos.
