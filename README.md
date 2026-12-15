# Teletexto · Tercera División RFEF (Grupo 10)

Aplicación web en **Next.js** que recrea la estética y navegación del **Teletexto clásico español** para el seguimiento de la **Tercera División RFEF — Grupo 10** (Andalucía Occidental y Ceuta), alimentada mediante **GOAL API** y desplegada con un flujo **DevSecOps** de exportación estática, contenedor Docker bastionado y pipeline CI/CD automatizada.

## Características principales

- **Interfaz fiel al Teletexto clásico:** paleta RGB pura de nivel 1, encabezados a doble altura, filas alternas, modo CRT opcional y navegación mediante teclas numéricas de 3 dígitos, flechas y accesos rápidos *Fastext* (Rojo, Verde, Amarillo y Cian).
- **Cobertura completa de la competición:** clasificación (General, Local y Visitante), resultados de las 34 jornadas, próxima jornada, marcador en directo, estadísticas/rachas, goleadores por minuto de la jornada actual y fichas de los 18 equipos.
- **Arquitectura estática y aislamiento de secretos:** configurada con `output: 'export'` para que todas las consultas a GOAL API ocurran únicamente durante la compilación (`npm run build`). El contenedor final sirve exclusivamente archivos estáticos, sin Node.js ni exposición de `GOALAPI_KEY` en producción.
- **Normalización de datos:** conversión automática de horarios UTC a `Europe/Madrid`, reconciliación de identificadores de equipos y detección de jornadas futuras con horario provisional (`PEND. / S/H`).
- **Instalable como PWA:** `manifest.webmanifest`, iconos dedicados para iOS/Android y diseño adaptable a dispositivos móviles.

## Arquitectura DevSecOps

- **Docker multietapa y bastionado (`Dockerfile`, `nginx.conf`):**
  - Etapa `builder` (`node:22-alpine`) recibiendo `GOALAPI_KEY` exclusivamente mediante **Docker BuildKit secrets** (`--mount=type=secret`), evitando dejar rastro en capas ni en `docker history`.
  - Etapa `runner` (`nginxinc/nginx-unprivileged:alpine`) con parches de seguridad Alpine (`apk upgrade`), ejecución como usuario sin privilegios (`UID 101`, puerto `8080`), `server_tokens off`, cabeceras HTTP de seguridad (`CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) y compatibilidad completa con `--read-only` + `--tmpfs /tmp`.
- **Pipeline CI/CD (`.github/workflows/devsecops-deploy.yml`):**
  - Disparadores automáticos en `push` a `main`, ejecución manual (`workflow_dispatch`) y `cron` programado en horarios de jornada (fines de semana cada 30 min + sincronización ligera entre semana para festivos y aplazados).
  - **Puerta de seguridad 1:** auditoría de dependencias con `npm audit --audit-level=high`.
  - **Puerta de seguridad 2:** escaneo del contenedor con **Trivy** (`aquasec/trivy:latest`) bloqueante ante vulnerabilidades `CRITICAL` con parche disponible.
  - Publicación de la imagen validada en **GitHub Container Registry (`ghcr.io`)** y webhook opcional para despliegue continuo en **Render**.

## Mapa de páginas

| Página | Descripción |
| :--- | :--- |
| `100` | Portada e índice general (acceso directo a secciones y equipos) |
| `201` | Resultados de la jornada (subpáginas `J.1`–`J.34`) |
| `202` | Clasificación del Grupo 10 (subpáginas: `1/3` General, `2/3` Local, `3/3` Visitante) |
| `203` | Próxima jornada y calendario |
| `204` | Marcador en directo |
| `205` | Estadísticas del grupo (mejores ataques, defensas y rachas de últimos 5 partidos) |
| `211`–`219` | Ficha de partido con resultado al descanso y goleadores |
| `251`–`268` | Ficha individual de equipo (balance total/local/visitante, racha y calendario) |

## Controles

- **`0`–`9`:** introducir número de página de 3 dígitos.
- **`←` / `→`:** página anterior / siguiente.
- **`↑` / `↓`:** subpágina anterior / siguiente (jornadas o tablas Local/Visitante).
- **`R`, `G`, `Y`, `B`:** accesos rápidos *Fastext*.

## Stack técnico

- **Framework:** Next.js 16 (App Router, Static Export) · React 19 · TypeScript
- **Contenedor y servidor web:** Docker (BuildKit) · Nginx Unprivileged (Alpine)
- **CI/CD y seguridad:** GitHub Actions · `npm audit` · Trivy · GHCR
- **Fuente de datos:** GOAL API (`v1`)

## Estructura del proyecto

```text
├── .github/workflows/
│   └── devsecops-deploy.yml     # Pipeline CI/CD (audit, BuildKit, Trivy, GHCR)
├── Dockerfile                   # Build multietapa + Nginx unprivileged
├── nginx.conf                   # Hardening HTTP y compatibilidad --read-only
├── DEPLOY.md                    # Guía de secretos, despliegue Docker y Render
└── src/
    ├── app/
    │   ├── apple-icon.tsx       # Icono PWA iOS (estático)
    │   ├── icon.tsx             # Icono PWA Android / web (estático)
    │   ├── manifest.ts          # Web App Manifest (estático)
    │   ├── globals.css          # Sistema visual Teletexto y CRT
    │   ├── layout.tsx           # Fuentes y metadatos
    │   └── page.tsx             # Generación estática en build time
    ├── components/
    │   ├── TeletextoApp.tsx     # Contenedor, navegación, teclado y mando
    │   └── pages/               # Vistas P.100 – P.268
    └── lib/
        ├── goal-api.ts          # Cliente GOAL API (soporta env y BuildKit secret)
        ├── teletext-format.ts   # Formateo, zonas horarias y rachas
        └── types.ts             # Tipos TypeScript
```

## Puesta en marcha

### En desarrollo local

**Requisitos:** Node.js 22+ y una clave gratuita de [GOAL API](https://goal-api.com/signup).

```bash
git clone https://github.com/gonjmc/Teletexto-RFEF.git
cd Teletexto-RFEF
cp .env.example .env.local
```

Configura tu clave en `.env.local` (`GOAL_API_KEY` o `GOALAPI_KEY`), instala dependencias y arranca:

```bash
npm install
npm run dev
```

### Con Docker bastionado y despliegue continuo

Consulta la guía completa en [DEPLOY.md](./DEPLOY.md) para ejecutar la imagen en modo `--read-only`, verificar las cabeceras de seguridad y configurar los secretos de GitHub Actions.
