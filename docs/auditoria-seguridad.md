# Informe de auditoría de seguridad

- Fecha: 2026-12-04
- Alcance: app Expo (sesión, SecureStore, almacenamiento por usuario) y API Express/PostgreSQL (auth, tasks, password reset).
- Herramientas: Jest/supertest, npm audit, GitHub Actions (`.github/workflows/security.yml`), Dependabot (`.github/dependabot.yml`).
- Próxima auditoría: 2026-12-11 (una semana después, alineada al cron semanal `0 12 * * 1`, lunes 09:00 America/Santiago).

## Resultados de las pruebas

- API: **39 pasaron / 39 en total** en 3 suites (`api/__tests__/tasks.test.ts`, `api/__tests__/passwordReset.test.ts`, `api/__tests__/security.test.ts`; `npm run security:test`: 20/20). `npx tsc --noEmit`: 0 errores.
- App: **77 pasaron / 77 en total** en 14 suites (incluye `__tests__/session.security.test.ts`; `npm run security:test`: 4/4). `npx tsc --noEmit`: 0 errores.
- npm audit (app): **0 críticas, 0 altas, 20 moderadas, 0 bajas** (`npm run audit` con `--audit-level=high` en verde; antes: 26 totales — 1 crítica, 4 altas, 21 moderadas).
- npm audit (api): **0 críticas, 0 altas, 18 moderadas, 0 bajas** (`npm run audit` con `--audit-level=high` en verde; antes: 21 totales — 2 críticas, 1 alta, 18 moderadas).

## Hallazgos

| ID | Severidad | Hallazgo | Evidencia inicial (archivos / líneas) | Estado | Corrección |
|----|-----------|----------|---------------------------------------|--------|------------|
| A1 | Media | `app.use(cors())` permitía cualquier origen sin restricción mediante `CORS_ORIGIN`. | `api/src/app.ts` (L1, L10); `api/.env.example` (L1–L4). | Corregido | CORS restringido por lista blanca en `api/src/app.ts` usando `getAllowedOrigins()` de `api/src/config.ts` (`CORS_ORIGIN`); `api/.env.example` actualizado y validado en `api/__tests__/security.test.ts`. |
| A2 | Media | No existía rate limit en `POST /auth/login` ni `POST /auth/forgot`. | `api/src/routes/auth.ts` (L8–L9); `api/package.json` (sin `express-rate-limit`). | Corregido | Instalado `express-rate-limit@^8.7.5`, creado `api/src/middleware/rateLimit.ts` (10 intentos / 15 min por IP, configurable con `AUTH_RATE_LIMIT_MAX`, respuesta `429 { error: "Demasiados intentos. Prueba más tarde." }`) y aplicado en `api/src/routes/auth.ts`. Verificado en `api/__tests__/security.test.ts`. |
| A3 | Media | `JWT_SECRET` no se validaba al arrancar; `api/.env.example` usaba un placeholder y `api/jest.setup.js` un secreto de 16 caracteres. | `api/src/index.ts` (L1–L7); `api/.env.example` (L3); `api/jest.setup.js` (L3). | Corregido | Creado `api/src/config.ts` con `assertConfig()` (exige `JWT_SECRET` ≥ 32 caracteres distinto al ejemplo y `CORS_ORIGIN` en producción sin `*`), invocado en `api/src/index.ts` antes de `app.listen()`. Actualizados `api/.env.example` y `api/jest.setup.js` (49 caracteres). Verificado con test unitario en `api/__tests__/security.test.ts`. |
| A4 | Media | `photoUri` aceptaba URIs `data:` / base64 y cadenas sin límite de longitud en `POST`, `PUT` y `PATCH`. | `api/src/controllers/tasksController.ts` (L95–L99, L145–L149); `api/src/db/schema.sql` (L6). | Corregido | Agregado `readPhotoUri()` en `api/src/controllers/tasksController.ts` rechazando `^data:` (insensible a mayúsculas) y longitudes > 2048 caracteres con `400` en `POST`, `PUT` y `PATCH`. Verificado en `api/__tests__/security.test.ts`. |
| A5 | Baja | Peticiones sin cabecera `Authorization`, mal formadas o sin `Bearer` respondían 401 con `"Tu sesión expiró. Inicia sesión nuevamente."`. | `api/src/middleware/requireAuth.ts` (L4, L7–L12); `api/src/controllers/tasksController.ts` (L189–L195); `api/src/controllers/authController.ts` (L131–L135). | Corregido | `api/src/middleware/requireAuth.ts` responde `401 { error: "Autenticación requerida." }` ante ausencia/formato inválido de `Authorization`, manteniendo el mensaje de sesión expirada para tokens inválidos/vencidos; actualizados respaldos `!req.userId` en ambos controladores y aserciones en `api/__tests__/tasks.test.ts` y `api/__tests__/security.test.ts`. |
| A6 | Baja | No se enviaban cabeceras de seguridad HTTP de Helmet. | `api/src/app.ts` (L1–L27); `api/package.json` (sin `helmet`). | Corregido | Instalado `helmet@^8.3.0` y registrado `app.use(helmet())` en `api/src/app.ts`. Verificado `X-Content-Type-Options: nosniff` en `GET /health` en `api/__tests__/security.test.ts`. |
| A7 | Baja | El código de recuperación se imprimía en la consola del servidor sin verificar el entorno. | `api/src/controllers/authController.ts` (L94). | Riesgo aceptado | Mitigado en `api/src/controllers/authController.ts` con `if (process.env.NODE_ENV !== 'production')` (verificado en `api/__tests__/security.test.ts`). Aceptado solo en entornos de demo/desarrollo y pruebas por ausencia de servidor de correo; revisión: 2026-12-11. |
| A8 | Crítica / Alta | App (raíz): 1 vulnerabilidad crítica (`cross-spawn`), 4 altas (`node-forge`, `ws`, `zod` / `@expo/cli`) y 1 moderada parcheable (`terser`). | Salida inicial de `npm audit` en `/` (26 totales: 1 crítica, 4 altas, 21 moderadas). | Corregido | Aplicado `npm audit fix` (sin `--force`): eliminadas todas las vulnerabilidades críticas, altas y `terser` (`npm run audit` en verde con 0 críticas y 0 altas). |
| A8-M | Media | App (raíz): 20 vulnerabilidades moderadas residuales en `glob` (`9.0.0 - 14.0.5`) y `minimatch` (`7.0.0 - 11.0.7`) vía `jest@30.5.2` y `@expo/fingerprint`/`expo@58`. | Salida final de `npm audit` en `/` (20 moderadas). | Riesgo aceptado | Solo tooling/desarrollo (`jest`) y cálculo local de fingerprint (`@expo/fingerprint`). `npm audit fix --force` degradaría `jest` a `30.4.2` o `expo` a `52.0.49` rompiendo el stack; se mantiene monitoreo semanal vía CI y Dependabot. Revisión: 2026-12-11. |
| A9 | Crítica / Alta | API (`api/`): 2 vulnerabilidades críticas (`cross-spawn`, `tar`) y 1 alta (`@mapbox/node-pre-gyp`, transitivas de `bcrypt@5.1.1`). | Salida inicial de `npm audit` en `api/` (21 totales: 2 críticas, 1 alta, 18 moderadas); `api/package.json` (`bcrypt@^5.1.1`). | Corregido | Aplicado `npm audit fix` (sin `--force`) para `cross-spawn` y actualizado `bcrypt` a `^6.0.0` (eliminó `@mapbox/node-pre-gyp` y `tar`, removiendo 45 paquetes transitivos). Actualizado `allowScripts` en `api/package.json` y verificado con suite completa (`tasks`, `passwordReset`, `security`). |
| A9-M | Media | API (`api/`): 18 vulnerabilidades moderadas residuales en `glob` y `minimatch` vía `jest@30.5.2`. | Salida final de `npm audit` en `api/` (18 moderadas). | Riesgo aceptado | Únicamente en `devDependencies` (suite de pruebas Jest); no se ejecuta en el runtime de producción de la API. `npm audit fix --force` degradaría `jest` a `30.4.2`. Monitoreo semanal vía CI y Dependabot. Revisión: 2026-12-11. |
| A10 | Media | `jwt.verify(match[1], secret)` no restringía el algoritmo permitido (`HS256`). | `api/src/middleware/requireAuth.ts` (L19). | Corregido | Restringido a `jwt.verify(match[1], secret, { algorithms: ['HS256'] })` en `api/src/middleware/requireAuth.ts` y firma explícita `algorithm: 'HS256'` en `api/src/controllers/authController.ts`. Verificado rechazo de `alg: "none"`, firma falsa y vencido en `api/__tests__/security.test.ts`. |
| A11 | Media | `express.json()` no limitaba el cuerpo a `50kb` y el error handler no capturaba `entity.too.large` (413). | `api/src/app.ts` (L11, L20–L27). | Corregido | Configurado `express.json({ limit: '50kb' })` y manejo de `err.type === 'entity.too.large'` devolviendo `413` en `api/src/app.ts`, manteniendo el `500` genérico sin stack ni rutas. Verificado en `api/__tests__/security.test.ts`. |

---

## Riesgos aceptados (seguimiento periódico)

| ID | Paquete / Componente | Severidad | Motivo de aceptación | Mitigación activa | Fecha de revisión |
|----|----------------------|-----------|----------------------|-------------------|-------------------|
| A7 | `console.log` de código de reset (`api/src/controllers/authController.ts`) | Baja | Necesario para demostración y pruebas locales al no disponer de servicio SMTP. | Bloqueado si `NODE_ENV === 'production'` (cubierto por test en `api/__tests__/security.test.ts`). | 2026-12-11 |
| A8-M | `glob` / `minimatch` (vía `jest@30.5.2` y `@expo/fingerprint` en `expo@58`) | Moderada | Sin parche sin breaking change; `--force` bajaría `jest` a `30.4.2` o `expo` a `52.0.49`. | Solo presentes en tooling de desarrollo/build, no en lógica de negocio runtime; seguimiento semanal con Dependabot y `security.yml`. | 2026-12-11 |
| A9-M | `glob` / `minimatch` (vía `jest@30.5.2` en `api/`) | Moderada | Sin parche compatible en `jest@30.5.2`; `--force` bajaría `jest` a `30.4.2`. | Exclusivo de `devDependencies` (no se despliega en producción); seguimiento semanal con Dependabot y `security.yml`. | 2026-12-11 |

---

## Controles verificados

Controles de seguridad operativos y cubiertos por pruebas automatizadas:

| Control verificado | Implementación | Cobertura automatizada |
|--------------------|----------------|------------------------|
| Consultas SQL parametrizadas (`$1`, `$2`, …) | `api/src/repository/tasksRepository.ts`, `usersRepository.ts`, `passwordResetsRepository.ts` | `api/__tests__/security.test.ts` (payloads `' OR 1=1 --`, `"; DROP TABLE tasks; --` en título, email y `:id`). |
| Hash `bcrypt` (v6.0.0) sin exposición de `password_hash`, `code` ni `code_hash` | `api/src/controllers/authController.ts`, `api/src/repository/usersRepository.ts` | `api/__tests__/tasks.test.ts` y `api/__tests__/security.test.ts`. |
| Email duplicado (409) y login con mensaje único (401) | `api/src/controllers/authController.ts`, `api/src/db/schema.sql` | `api/__tests__/tasks.test.ts`. |
| Aislamiento por `user_id` (404 en `GET`, `PUT`, `PATCH`, `DELETE`) y protección contra mass assignment de `user_id` | `api/src/controllers/tasksController.ts`, `api/src/repository/tasksRepository.ts` | `api/__tests__/tasks.test.ts` (`GET`/`PUT`/`PATCH`/`DELETE`) y `api/__tests__/security.test.ts` (`user_id` ajeno). |
| `POST /auth/forgot` sin enumeración de correos, contraseña ≥ 8 caracteres, código de un solo uso con vencimiento (15 min) y tope de 5 intentos | `api/src/controllers/authController.ts`, `api/src/repository/passwordResetsRepository.ts` | `api/__tests__/passwordReset.test.ts` y `api/__tests__/security.test.ts`. |
| Error `500` genérico sin stack trace ni rutas de archivo | `api/src/app.ts` | `api/__tests__/security.test.ts`. |
| Token de la app solo en `SecureStore` (nunca en `AsyncStorage`), limpieza en logout, aislamiento por `tasks:{userId}` / `queue:{userId}` y sin credenciales en logs | `src/services/session.ts`, `storage.ts`, `queue.ts`, `auth.ts`, `api.ts` | `__tests__/authContext.test.tsx`, `__tests__/apiAuth.test.ts` y `__tests__/session.security.test.ts`. |

---

## Auditorías periódicas configuradas

- **Scripts npm (app `/` y API `api/`):**
  - `"audit": "npm audit --audit-level=high"`
  - `"security:test": "jest --testPathPatterns=security"`
- **GitHub Actions (`.github/workflows/security.yml`):** se ejecuta en `push` y `pull_request` a `main`, semanalmente cada lunes (`cron: "0 12 * * 1"`) y bajo demanda (`workflow_dispatch`). Corre `npm ci`, `npx tsc --noEmit`, `npm test` y `npm run audit` en el job `app`, y levanta servicio `postgres:16-alpine` + `npm run migrate`, `npx tsc --noEmit`, `npm test` y `npm run audit` en el job `api`.
- **Dependabot (`.github/dependabot.yml`):** revisiones semanales de dependencias `npm` para `/` y `/api` cada lunes a las 09:00 (`America/Santiago`).

---

## Comparativa y salida final de `npm audit`

| Proyecto | Estado inicial (2026-12-04) | Estado final (2026-12-04) | Resultado `npm run audit` (`--audit-level=high`) |
|----------|-----------------------------|---------------------------|--------------------------------------------------|
| App (raíz `/`) | 26 (1 crítica, 4 altas, 21 moderadas) | **20** (0 críticas, 0 altas, 20 moderadas) | **PASS** (código de salida `0`) |
| API (`api/`) | 21 (2 críticas, 1 alta, 18 moderadas) | **18** (0 críticas, 0 altas, 18 moderadas) | **PASS** (código de salida `0`) |

### App (raíz `/`) — salida final de `npm run audit`

```text
> evu3_hernandez_luis@1.0.0 audit
> npm audit --audit-level=high

# npm audit report

glob  9.0.0 - 14.0.5
Severity: moderate
Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal - https://github.com/advisories/GHSA-3g3m-2fjr-6pw4
Glob : `ignore` patterns lack the braceExpandMax limit applied to `pattern` - https://github.com/advisories/GHSA-qxr8-q827-836c
Depends on vulnerable versions of minimatch
fix available via `npm audit fix --force`
Will install jest@30.4.2, which is a breaking change
node_modules/glob (+ copias bajo @jest/*, jest-*, test-exclude)

minimatch  7.0.0 - 11.0.7
Severity: moderate
minimatch has potential denial of service via globparts amplification - https://github.com/advisories/GHSA-g3hv-75wg-m249
minimatch: minimatch.escape() output matches more or less than the literal input - https://github.com/advisories/GHSA-c859-jr93-m5j4
fix available via `npm audit fix --force`
Will install expo@52.0.49, which is a breaking change
node_modules/minimatch (+ copias bajo jest/glob)
  @expo/fingerprint  >=0.11.12-canary-20250303-4dba60e
    expo  >=53.0.0-canary-20241211-61c49bd

20 moderate severity vulnerabilities
```

### API (`api/`) — salida final de `npm run audit`

```text
> todo-api@1.0.0 audit
> npm audit --audit-level=high

# npm audit report

glob  9.0.0 - 14.0.5
Severity: moderate
Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal - https://github.com/advisories/GHSA-3g3m-2fjr-6pw4
Glob : `ignore` patterns lack the braceExpandMax limit applied to `pattern` - https://github.com/advisories/GHSA-qxr8-q827-836c
Depends on vulnerable versions of minimatch
fix available via `npm audit fix --force`
Will install jest@30.4.2, which is a breaking change
node_modules/glob
node_modules/test-exclude/node_modules/glob
  (@jest/*, jest@>=30.5.0, babel-jest, babel-plugin-istanbul, test-exclude)

minimatch  7.0.0 - 11.0.7
Severity: moderate
minimatch has potential denial of service via globparts amplification - https://github.com/advisories/GHSA-g3hv-75wg-m249
minimatch: minimatch.escape() output matches more or less than the literal input - https://github.com/advisories/GHSA-c859-jr93-m5j4
fix available via `npm audit fix --force`
Will install jest@30.4.2, which is a breaking change
node_modules/minimatch
node_modules/test-exclude/node_modules/glob/node_modules/minimatch

18 moderate severity vulnerabilities
```
