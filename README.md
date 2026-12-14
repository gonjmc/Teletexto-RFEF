# Teletexto · Tercera División RFEF (Grupo 10)

Aplicación web en **Next.js** que recrea la estética y navegación del **Teletexto clásico español** para el seguimiento en tiempo real de la **Tercera División RFEF — Grupo 10** (Andalucía Occidental y Ceuta), alimentada mediante **GOAL API**.

## Características principales

- **Interfaz fiel al Teletexto clásico:** paleta RGB pura de nivel 1, encabezados a doble altura, filas alternas, modo CRT opcional y navegación mediante teclas numéricas de 3 dígitos, flechas y accesos rápidos *Fastext* (Rojo, Verde, Amarillo y Cian).
- **Cobertura completa de la competición:** clasificación (General, Local y Visitante), resultados de las 34 jornadas, próxima jornada, marcador en directo, estadísticas/rachas, actas con goleadores por minuto y fichas de los 18 equipos.
- **Arquitectura orientada a ahorro de cuota:** proxy en servidor que mantiene privada la `GOAL_API_KEY`, caché multinivel (disco/memoria + Next.js Data Cache + cabeceras CDN), detección automática de cambios en la clasificación para invalidar el calendario y sondeo *live* restringido a la ventana horaria de partidos.
- **Normalización de datos:** conversión automática de horarios UTC a `Europe/Madrid`, reconciliación de identificadores de equipos y detección de jornadas futuras con horario provisional (`PEND. / S/H`).
- **Instalable como PWA:** `manifest.webmanifest`, iconos dedicados para iOS/Android y diseño adaptable a dispositivos móviles.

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

- **Framework:** Next.js 15 (App Router) · React 19 · TypeScript
- **Fuente de datos:** GOAL API (`v1`)
- **Estilos:** CSS nativo con fuentes monoespaciadas (`IBM Plex Mono` + `VT323`)

## Estructura del proyecto

```text
src/
├── app/
│   ├── api/
│   │   ├── group10/route.ts             # Endpoint principal con caché multinivel
│   │   └── match/[id]/events/route.ts   # Goleadores e incidencias bajo demanda
│   ├── apple-icon.tsx                   # Icono PWA iOS
│   ├── icon.tsx                         # Icono PWA Android / web
│   ├── manifest.ts                      # Web App Manifest
│   ├── globals.css                      # Sistema visual Teletexto y CRT
│   ├── layout.tsx                       # Fuentes y metadatos
│   └── page.tsx                         # Carga inicial SSR
├── components/
│   ├── TeletextoApp.tsx                 # Contenedor, navegación, teclado y mando
│   └── pages/                           # Vistas P.100 – P.268
└── lib/
    ├── goal-api.ts                      # Cliente GOAL API y caché
    ├── teletext-format.ts               # Formateo, zonas horarias y rachas
    └── types.ts                         # Tipos TypeScript
```

## Puesta en marcha en local

**Requisitos:** Node.js 20 o superior y una clave gratuita de [GOAL API](https://goal-api.com/signup).

```bash
git clone https://github.com/gonjmc/Teletexto-RFEF.git
cd Teletexto-RFEF
cp .env.example .env.local
```

Configura tu clave en `.env.local`:

```env
GOAL_API_KEY=tu_api_key
```

Instala dependencias y arranca el entorno de desarrollo:

```bash
npm install
npm run dev
```

La aplicación quedará disponible en `http://localhost:3000`.
