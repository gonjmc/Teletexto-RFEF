# Guía de Despliegue DevSecOps — Teletexto Tercera RFEF (Grupo 10)

Esta guía resume cómo configurar los secretos en GitHub, probar el contenedor bastionado en local (por ejemplo, en tu servidor Debian) y desplegar gratis en **Render**.

---

## 1. Secretos en GitHub Actions

En tu repositorio de GitHub, ve a **Settings → Secrets and variables → Actions → New repository secret** y añade:

| Secreto | Obligatorio | Descripción |
| :--- | :---: | :--- |
| `GOALAPI_KEY` | Sí | Tu clave de [GOAL API](https://goal-api.com). Solo se monta en tiempo de compilación mediante Docker BuildKit secrets y **nunca** se incluye en la imagen final. |
| `RENDER_DEPLOY_HOOK_URL` | Opcional | URL de *Deploy Hook* de tu servicio en Render (Plan Free) para refrescar la web automáticamente tras cada build validado. |

---

## 2. Probar el contenedor bastionado en local (Debian / Docker)

### 2.1 Construir la imagen con BuildKit Secret (sin exponer la clave)

Desde la raíz del proyecto (en tu Debian o máquina con Docker):

```bash
# 1. Crear archivo temporal con permisos estrictos (solo lectura para tu usuario)
printf '%s' 'TU_CLAVE_GOAL_API' > /tmp/goalapi_key
chmod 600 /tmp/goalapi_key

# 2. Construir imagen multietapa pasando el secreto por BuildKit
DOCKER_BUILDKIT=1 docker build \
  --secret id=goalapi_key,src=/tmp/goalapi_key \
  -t teletexto-rfef10:local .

# 3. Borrar inmediatamente el archivo temporal
rm -f /tmp/goalapi_key
```

### 2.2 Verificar que la clave NO quedó en la imagen

```bash
docker history --no-trunc teletexto-rfef10:local | grep -i goal || echo "OK: sin rastro de GOALAPI_KEY en capas"
```

### 2.3 Arrancar el contenedor en modo solo lectura y mínimo privilegio

```bash
docker run --rm -d \
  --name teletexto-rfef10 \
  -p 8080:8080 \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=64m \
  --cap-drop=ALL \
  --security-opt=no-new-privileges:true \
  teletexto-rfef10:local
```

Abre en tu navegador **`http://<TU_IP_LOCAL>:8080`** (o `http://localhost:8080` en local).

### 2.4 Verificar el bastión HTTP y estado de salud

```bash
# Comprobar cabeceras de seguridad (server_tokens off, CSP, X-Frame-Options, etc.)
curl -I http://127.0.0.1:8080

# Comprobar healthcheck y usuario no-root
curl -s http://127.0.0.1:8080/healthz
docker exec teletexto-rfef10 id
```

Para detenerlo:

```bash
docker stop teletexto-rfef10
```

---

## 3. Despliegue gratuito en Render (desde GHCR)

1. Tras el primer `push` a `main` con `GOALAPI_KEY` configurada, GitHub Actions ejecutará:
   - `npm audit --audit-level=high`
   - Build Docker con BuildKit secret
   - Escaneo **Trivy** (bloquea si hay vulnerabilidades `CRITICAL` con parche)
   - Publicación en `ghcr.io/<tu-usuario>/teletexto-rfef:latest`
2. **Visibilidad del paquete en GHCR (dos opciones):**
   - **Recomendada (principio de mínimo privilegio — servidor propio / VPS):** mantén el paquete **Privado** y autentica tu servidor con un token de GitHub que tenga **únicamente el permiso `read:packages`** (`echo '<TOKEN>' | docker login ghcr.io -u <tu-usuario> --password-stdin`).
   - **Alternativa (Render Plan Free sin credenciales de registro):** marca el paquete como **Public** en *Packages → Package settings*. La imagen contiene **solo archivos estáticos públicos** (sin API keys ni código fuente).
3. En [Render](https://render.com) → **New → Web Service → Existing Image**:
   - **Image URL:** `ghcr.io/<tu-usuario>/teletexto-rfef:latest`
   - **Instance Type:** `Free`
   - **Port:** Render detecta `EXPOSE 8080` automáticamente (o añade variable `PORT=8080`).
4. Copia la **Deploy Hook URL** desde *Settings* de tu servicio en Render y guárdala como secreto `RENDER_DEPLOY_HOOK_URL` en GitHub.

A partir de ahí, cada `push` a `main` y cada franja de partidos de sábados/domingos actualizará la web automáticamente tras pasar todas las puertas de seguridad.
