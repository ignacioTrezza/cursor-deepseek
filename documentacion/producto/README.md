# Producto (documentación FINAL)

Fuente de verdad para auditoría, desarrollo y QA.

| Documento | Rol |
|-----------|-----|
| [`GLOSARIO-DOMINIO.md`](./GLOSARIO-DOMINIO.md) | Vocabulario y entidades compartidas |
| [`PRD.md`](./PRD.md) | Capa de negocio (`PRD-FLOW-*`, `PRD-ITEM-*`, `RN-P-*`); opcional según proyecto |
| [`SRS.md`](./SRS.md) | Requisitos verificables (`SRS-RQF-*`, `SRS-RQNF-*`, `SRS-RN-*`) |
| [`ARQUITECTURA-DISENO.md`](./ARQUITECTURA-DISENO.md) | Decisiones de diseño / contexto técnico estable |
| [`CONTRATO-API.md`](./CONTRATO-API.md) | Contrato publicado (`API-*`); índice de boundaries |
| [`CONTRATO-BFF.md`](./CONTRATO-BFF.md) | Boundary BFF (Backend For Frontend): orquestación, agregación |
| [`CONTRATO-DB.md`](./CONTRATO-DB.md) | Boundary DB (Base de datos / PLSQL): esquemas, paquetes, procedimientos |

**Contratos:** partir por boundary para bajar contención de merge (ver ADR 001). `CONTRATO-API.md` es el índice; cada boundary tiene su propio archivo con owner y ciclo de versión.

Orden de llenado sugerido: glosario → PRD → SRS → arquitectura → contrato.  
Arranque desde fuentes crudas: cantera [`../insumos/`](../insumos/) + skill `destilar-fuentes`.

> **Agentes / IA:** no inventar endpoints aquí. Necesidades abiertas → `desarrollo/comunicacion-<servicio>/`.
