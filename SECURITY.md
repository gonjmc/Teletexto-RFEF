# Security Policy

## Supported Versions

Only the `main` branch and the latest published container image (`ghcr.io/gonjmc/teletexto-rfef:latest`) receive security updates and dependency patches.

## Reporting a Vulnerability

If you discover a security vulnerability in this repository, please **do not open a public issue**.

Instead, report it privately through one of the following channels:
- **GitHub Private Vulnerability Reporting** (preferred): use the **Security → Advisories → Report a vulnerability** button in this repository.
- **Direct contact:** `gonzalojmc@gmail.com`

You can expect an initial acknowledgment within **72 hours**.

## Security Architecture & Secret Handling

- This application uses Next.js static export (`output: 'export'`). External API credentials (`GOALAPI_KEY`) are consumed **strictly at build time** via Docker BuildKit secrets (`--mount=type=secret`) and are never embedded in image layers, `docker history`, or client-side bundles.
- Every commit to `main` passes automated security gates (`npm audit --audit-level=high` and `Trivy` container scanning for fixable `HIGH`/`CRITICAL` CVEs) prior to publishing to GHCR.
- Production containers run as non-root (`UID 101`, `nginx-unprivileged`) with a read-only root filesystem, all Linux capabilities dropped (`--cap-drop=ALL`), and `no-new-privileges`.
