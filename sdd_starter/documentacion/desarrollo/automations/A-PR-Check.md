# A-PR-Check — PR check run SDD

- **Trigger:** PR opened, PR synchronize (push)
- **Nivel:** L3 (puente a L4 — crea check run, no bloquea por defecto)
- **Cierra huecos:** H-OBL (olvidos DoD)

## Propósito

Crear un check run `sdd-dod` en el PR que refleje el resultado de los scripts `tools/validate-*.mjs`. Sirve como:

1. **Feedback temprano** (antes de que CI completo corra).
2. **Puente a L4**: si el repo configura el check como requerido en branch protection, se convierte en hard gate.

## Acción esperada

Ejecutar (o emular) los scripts de validación y reportar:

- `pending` → mientras corre
- `pass` → todos los checks OK
- `fail` → hueco detectado (con summary de qué falló)

```
Check: sdd-dod
Status: fail
Summary:
  - validate-matriz: SRS-RQF-001 en estado "Pendiente"
  - validate-ids: OK
  - validate-version-header: OK
```

## Alcance

Mismos paths que A-PR-DoD. Puede delegar en los scripts `tools/validate-*.mjs` o implementar lógica equivalente.

## Configuración sugerida en dashboard

- Repo: spec-hub o repo de código
- Event: `pull_request.opened`, `pull_request.synchronize`
- Action: manage check run (`sdd-dod`)
- Opcional: configurar branch protection para requerir este check → L4 efectivo
