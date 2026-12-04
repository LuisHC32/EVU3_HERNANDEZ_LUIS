# Brief Parte 3: Pruebas de seguridad y auditorías periódicas

## 1. Objetivo
Cerrar el punto de la pauta **"Pruebas de Seguridad y Auditorías"**: implementar pruebas de seguridad automatizadas para encontrar y corregir vulnerabilidades, y dejar auditorías periódicas (npm audit, CI y Dependabot).

El login, la sincronización automática, los feriados y la recuperación de contraseña ya están implementados. Esta etapa no los rehace: parte de esos controles, agrega las pruebas que faltan, endurece la API donde hoy hay huecos, y deja un informe reutilizable.

Stack actual: app Expo / React Native Paper y API Express 5 + PostgreSQL en `api/`. No documentes esto en el README.

## 2. Orden de implementación
1. Endurecer la API (mensaje 401, Helmet, rate limit, CORS, límite de cuerpo, `JWT_SECRET` al arrancar, `photoUri`, algoritmo del JWT).
2. Pruebas de seguridad nuevas en la API (supertest), sin duplicar las que ya pasan.
3. Pruebas de seguridad en la app (Jest).
4. Remediar `npm audit` y dejar los scripts `audit` / `security:test`.
5. Flujo de GitHub Actions y Dependabot.
6. Informe en `docs/auditoria-seguridad.md`.

Cada paso termina con `npx tsc --noEmit` y `npx jest` en verde (app y `api/`).

---

## 3. Lo que ya está cubierto (no duplicar)

Estas pruebas ya existen y deben seguir pasando. Si un cambio de mensaje o de cabecera las rompe, actualízalas; no crees otra igual.

**API (`api/__tests__/tasks.test.ts`):**
- `POST /auth/register` devuelve token y usuario, y no expone `password_hash` ni la contraseña en texto.
- Email duplicado responde 409.
- Login con contraseña incorrecta o email desconocido responde 401 con el mismo mensaje (`Email o contraseña incorrectos`).
- `GET /tasks` sin token responde 401 (hoy no afirma el texto; al cambiar el mensaje, agrega la aserción en este test).
- Un usuario no puede ver (`GET`), reemplazar (`PUT`) ni borrar (`DELETE`) la tarea de otro (404). Falta cubrir `PATCH`; agrégalo a este mismo test.
- La contraseña se guarda como hash bcrypt, no en texto plano.

**API (`api/__tests__/passwordReset.test.ts`):**
- `POST /auth/forgot` responde 200 con el mensaje genérico si el correo no existe.
- Un código correcto cambia la clave y la anterior deja de servir.
- Un código vencido o ya usado responde 400 (`Código inválido o vencido.`).
- Cinco intentos fallidos invalidan el código.

**App:**
- `__tests__/authContext.test.tsx`: el login guarda el token en SecureStore (`auth-token`) y el logout lo borra.
- `__tests__/apiAuth.test.ts`: las peticiones llevan `Authorization: Bearer …` y un 401 dispara el cierre de sesión una sola vez.

---

## 4. Endurecimiento de la API

### 4.1 Mensaje 401 sin token
En `api/src/middleware/requireAuth.ts`, hoy cualquier fallo (incluido "no hay token") responde `"Tu sesión expiró. Inicia sesión nuevamente."`.

- Sin header `Authorization`, header mal formado o sin `Bearer`: `401 { error: "Autenticación requerida." }`.
- Token presente pero inválido, vencido, con firma falsa o `alg: none`: se puede mantener `"Tu sesión expiró. Inicia sesión nuevamente."`.
- Fuerza el algoritmo en la verificación: `jwt.verify(token, secret, { algorithms: ['HS256'] })`.

Actualiza también los 401 de "sin userId" en `tasksController.ts` / `authController.ts` si se alcanzan sin token; el caso normal de sesión vencida puede conservar el texto actual.

### 4.2 Configuración al arrancar
Crea `api/src/config.ts` con `assertConfig()`, llamado desde `api/src/index.ts` antes de `app.listen`:

- `JWT_SECRET` es obligatorio, tiene al menos 32 caracteres y no puede ser el valor de ejemplo de `.env.example`.
- Si falta o es corto, el proceso termina con un error claro. No arranca la API.
- Actualiza `api/jest.setup.js` con un secreto de prueba de 32 caracteres o más, para que los tests no fallen.
- Actualiza `api/.env.example`:
  ```
  JWT_SECRET=cambia-esto-por-un-secreto-de-al-menos-32-caracteres
  JWT_EXPIRES_IN=7d
  CORS_ORIGIN=http://localhost:8081
  ```

### 4.3 Cabeceras, CORS, cuerpo y rate limit
En `api/src/app.ts` (y un middleware nuevo si hace falta, p. ej. `api/src/middleware/rateLimit.ts`):

- Instala `helmet` y `express-rate-limit` (con tipos si no vienen incluidos).
- `app.use(helmet())`.
- CORS restringido por `CORS_ORIGIN`. No uses `app.use(cors())` abierto. Si la variable no está en producción, falla en `assertConfig()`; en desarrollo, un origen local está bien.
- `express.json({ limit: '50kb' })`. Si el cuerpo excede el límite, responde 413 (maneja `err.type === 'entity.too.large'` en el error handler, junto al JSON inválido que ya existe). El handler de 500 sigue devolviendo solo `{ error: "Error interno del servidor" }`, sin stack ni rutas de archivo.
- Rate limit solo en `POST /auth/login` y `POST /auth/forgot` (no en `/tasks` ni en `/auth/register` o `/auth/reset` de forma que rompa la suite). Por defecto: 10 intentos / 15 minutos por IP, respuesta `429 { error: "Demasiados intentos. Prueba más tarde." }`.
- Para no interferir con el resto de tests, el `max` debe ser configurable (p. ej. `AUTH_RATE_LIMIT_MAX`). La prueba del 429 monta un `express()` pequeño con el mismo middleware y un `max` bajo (3), o resetea la store; no desactives el limiter en toda la suite.

### 4.4 `photoUri` (blob / data URI)
En `api/src/controllers/tasksController.ts`, `photoUri` es un `TEXT` sin tope y hoy acepta cualquier string, incluido `data:image/…;base64,…`. Eso permite guardar una foto enorme en la base.

- Rechaza URIs que empiecen con `data:` (400, mensaje claro).
- Limita la longitud (p. ej. 2048 caracteres) para aceptar `file://` o rutas de Expo, no un base64.
- Aplícalo en `POST`, `PUT` y `PATCH`.

### 4.5 Código de recuperación en consola
`api/src/controllers/authController.ts` imprime `[reset] código para email: 123456`. Es necesario para la demo (no hay correo) y los tests de reset lo leen. No lo elimines.

- Solo imprímelo si `NODE_ENV !== 'production'`.
- Déjalo documentado como riesgo aceptado en el informe.

---

## 5. Pruebas de seguridad de la API (nuevas)

Crea `api/__tests__/security.test.ts` (supertest, misma base `todo_test` y el mismo `beforeAll` de migrate / `afterAll` con `pool.end()` que ya usan los otros tests). No copies los casos de la sección 3.

**Autenticación (JWT):**
- Sin token: 401 y el cuerpo es `"Autenticación requerida."` (si ya lo afirmaste en `tasks.test.ts`, aquí basta un caso de `GET /auth/me` o `PATCH /tasks/1`).
- Token malformado (`Bearer not-a-jwt`, `Bearer a.b`, header sin Bearer): 401.
- Token vencido (firmado con `exp` en el pasado o `expiresIn` ya cumplido): 401.
- Token con firma de otro secreto: 401.
- Token con `alg: "none"` y payload `{ sub }` de un usuario real: 401 (no se autentica).

**Autorización (IDOR):**
- Extiende el test existente con `PATCH` a la tarea de otro usuario → 404 y el recurso no cambia.
- No hace falta repetir GET/PUT/DELETE si ya quedan en `tasks.test.ts`.

**Validación y mass assignment:**
- `POST /tasks` con `titulo` vacío o de más de 120 caracteres: 400.
- Tipos incorrectos (`titulo: 1`, `completada: "sí"`, `descripcion: 3`): 400.
- `POST /tasks` con un `user_id` ajeno (y el resto válido): la tarea queda del usuario del token, no del `user_id` enviado. El dueño ajeno no la ve.

**Inyección SQL:**
- Payloads como `' OR 1=1 --`, `"; DROP TABLE tasks; --` en `titulo`, en el email de login/forgot y en el parámetro `:id` no tiran la API ni borran tablas. Responden 400/401/404 según corresponda. Las consultas siguen parametrizadas (`tasksRepository.ts`, `usersRepository.ts`, `passwordResetsRepository.ts`).

**Password reset (solo lo que falta):**
- `POST /auth/forgot` con un correo existente y con uno inexistente responde el mismo 200 y el mismo cuerpo (no enumeración).
- Contraseña de menos de 8 caracteres en `POST /auth/register` y en `POST /auth/reset`: 400. El reset no cambia la clave.
- Ninguna respuesta de `/auth/login`, `/auth/me`, `/auth/forgot` ni `/auth/reset` incluye `password_hash`, `code` ni `code_hash`.

**Errores y plataforma:**
- El 500 (puedes forzar un error en un repositorio o pasar por el middleware) no incluye `stack`, `at ` ni rutas de archivo en el JSON.
- Tras instalar Helmet, `GET /health` trae al menos `X-Content-Type-Options: nosniff`.
- CORS: con `Origin` permitido aparece `Access-Control-Allow-Origin` de ese origen; con un origen no permitido no se refleja ese origen.
- Cuerpo mayor a 50 kb: 413.
- Rate limit: el 11.º `POST /auth/login` (o el que corresponda al `max` de la prueba) responde 429.
- `assertConfig()` lanza si `JWT_SECRET` falta o es corto (test unitario del helper, sin levantar el puerto).

---

## 6. Pruebas de seguridad en la app

Crea `__tests__/session.security.test.ts` (y extiende algo existente solo si es el lugar natural). SecureStore y AsyncStorage ya están simulados en `jest.setup.js`.

1. **Token solo en SecureStore:** `saveSession` llama a `SecureStore.setItemAsync('auth-token', token)` (y guarda el usuario). Espía `AsyncStorage.setItem` y comprueba que ninguna clave ni valor contiene el token.
2. **Logout limpia la sesión en memoria y en SecureStore:** después de `clearSession()` / `logout`, `getToken()` es `null`, `getActiveUser()` es `null`, y se llama a `SecureStore.deleteItemAsync` para `auth-token` y `auth-user`. Las tareas en AsyncStorage bajo `tasks:{userId}` y `queue:{userId}` se conservan a propósito (cambios pendientes al volver a entrar); no las borres en el logout.
3. **401 cierra la sesión:** ya está en `apiAuth.test.ts`; no lo dupliques.
4. **Aislamiento por clave de almacenamiento:** con `setActiveUser(1)` guardas tareas (o una cola); con `setActiveUser(2)`, `loadTasks()` / `loadQueue()` no devuelven esos datos. Las claves son `tasks:{id}` y `queue:{id}` (`src/services/session.ts`, `storage.ts`, `queue.ts`).
5. **Sin datos sensibles en logs:** un spy sobre `console.log` / `console.error` / `console.debug` durante login, `saveSession` y una petición de `api.ts` no debe registrar el token ni la contraseña. Los `console.error` de sync que solo llevan `taskId` y status están bien.

---

## 7. Auditorías periódicas

### 7.1 Scripts
En el `package.json` de la app y en `api/package.json`:

```
"audit": "npm audit --audit-level=high",
"security:test": "jest --testPathPattern=security"
```

En la API, `security:test` corre `api/__tests__/security.test.ts`. En la app, el patrón debe encontrar `__tests__/session.security.test.ts`. El `test` normal sigue corriendo toda la suite.

### 7.2 Remediar los hallazgos actuales de `npm audit`
Corrido el 4 de diciembre de 2026 (zona America/Santiago) sobre `main` (`75aa6a1`):

| Proyecto | Total | Críticas | Altas | Moderadas | Bajas |
|---|---:|---:|---:|---:|---:|
| App (raíz) | 26 | 1 | 4 | 21 | 0 |
| API (`api/`) | 21 | 2 | 1 | 18 | 0 |

**App:**
- Crítica: `cross-spawn` 7.0.0–7.0.6 (inyección de comandos en Windows), tránsito de Expo / Jest. `npm audit fix` indica parche disponible. Aplícalo.
- Altas: `node-forge`, `zod` (vía `@expo/cli`) y `ws` (Expo / React Native / jest-expo). `npm audit fix` (sin `--force`) indica corrección. Si alguna queda clavada por Expo, no bajes `expo` a la 52 (eso es lo que propone `--force`). Documéntala como riesgo aceptado del tooling hasta que Expo publique parche.
- Moderadas: casi todas por `jest@30.5.2` (`glob` / `minimatch`) y `@expo/fingerprint`. `--force` propondría bajar Jest a 30.4.2 o Expo a 52: no lo hagas.

**API:**
- Críticas: `cross-spawn` (dev, Jest/execa), parche con `npm audit fix`; `tar` (vía `bcrypt@5.1.1` → `@mapbox/node-pre-gyp`). Si `npm audit fix` no saca `tar`, actualiza `bcrypt` a 6.x (ya no usa `node-pre-gyp`) y ajusta `@types/bcrypt` si hace falta. Vuelve a correr login y reset.
- Alta: `@mapbox/node-pre-gyp`, consecuencia de `tar`. Debería desaparecer con lo anterior.
- Moderadas: cadena de `jest@30.5.2`. No bajes Jest con `--force`. Si no hay parche compatible, déjalas como riesgo aceptado de desarrollo en el informe.

Proceso fijo para el informe y para el futuro:
1. `npm audit` en la raíz y en `api/`.
2. `npm audit fix` (nunca `--force` si baja Expo o Jest).
3. Actualización puntual de una dependencia directa (p. ej. `bcrypt`) si el arreglo transitivo no llega.
4. `npx tsc --noEmit` y `npm test`.
5. Lo que no se pueda corregir sin romper el stack se documenta en el informe (paquete, severidad, por qué se acepta, fecha de revisión).

### 7.3 GitHub Actions
Crea `.github/workflows/security.yml`:

- Disparadores: `push` y `pull_request` a `main`, y `schedule` semanal (`cron: "0 12 * * 1"`, lunes 09:00 America/Santiago).
- Job de la app: `npm ci`, `npx tsc --noEmit`, `npm test`, `npm run audit`.
- Job de la API: servicio PostgreSQL, `DATABASE_URL` apuntando a ese servicio (en local los tests usan `localhost:5433/todo_test`; en CI usa el puerto del service, normalmente 5432), `JWT_SECRET` largo en las env del job, `npm ci` en `api/`, migrate si hace falta, `npx tsc --noEmit`, `npm test`, `npm run audit`.
- Si, después de remediar, alguna alta de Expo/Jest no se puede sacar, deja el `audit` en el flujo y documenta la excepción en el informe; no silencies el resto.

### 7.4 Dependabot
Crea `.github/dependabot.yml` con actualizaciones semanales de npm en `/` y en `/api`.

### 7.5 ESLint (opcional)
No hay ESLint en el repo. Si da el tiempo, puedes agregar `eslint` + `eslint-plugin-security` solo sobre `src/` y `api/src/`, con un script `lint`. No es obligatorio para cerrar la pauta.

---

## 8. Informe de auditoría

Crea `docs/auditoria-seguridad.md` con esta estructura (rellénalo con los resultados reales después de implementar; abajo va el estado de partida de esta fecha):

```
# Informe de auditoría de seguridad

- Fecha:
- Alcance: app Expo (sesión, SecureStore, almacenamiento por usuario) y API Express/PostgreSQL (auth, tasks, password reset).
- Herramientas: Jest/supertest, npm audit, GitHub Actions, Dependabot.
- Próxima auditoría: (una semana después, alineada al cron).

## Resultados de las pruebas
- API: N pasaron / M en total (incluye security.test.ts).
- App: N pasaron / M en total (incluye session.security.test.ts).
- npm audit (app): …
- npm audit (api): …

## Hallazgos

| ID | Severidad | Hallazgo | Estado | Corrección |
|----|-----------|----------|--------|------------|
| … | Crítica / Alta / Media / Baja | … | Corregido / Aceptado / Pendiente | … |
```

**Hallazgos de partida (4 de diciembre de 2026, antes de esta etapa), para que el informe no arranque vacío.** Al terminar, actualiza la columna Estado.

| ID | Severidad | Hallazgo | Estado inicial | Corrección esperada |
|----|-----------|----------|----------------|---------------------|
| A1 | Media | `app.use(cors())` en `api/src/app.ts` permite cualquier origen | Pendiente | Restringir con `CORS_ORIGIN` |
| A2 | Media | No hay rate limit en `/auth/login` ni `/auth/forgot` | Pendiente | `express-rate-limit`, respuesta 429 |
| A3 | Media | `JWT_SECRET` no se valida al arrancar; el ejemplo de `.env` es un placeholder | Pendiente | `assertConfig()`: obligatorio, ≥ 32 caracteres, no usar el ejemplo |
| A4 | Media | `photoUri` acepta `data:` / base64 sin límite (`tasksController.ts`, columna `TEXT`) | Pendiente | Rechazar `data:` y limitar longitud |
| A5 | Baja | `GET /tasks` sin token responde "Tu sesión expiró…" | Pendiente | `"Autenticación requerida."` |
| A6 | Baja | No se envían cabeceras de Helmet | Pendiente | `helmet()` |
| A7 | Baja | El código de reset se imprime en la consola del servidor (`authController.ts`) | Aceptado (demo, sin correo) | No imprimir en `production`; documentar |
| A8 | Crítica / Alta | App: 26 vulnerabilidades npm (1 crítica, 4 altas, 21 moderadas): `cross-spawn`, `node-forge`, `zod`, `ws`, más Jest/Expo en moderadas | Pendiente | `npm audit fix`; no usar `--force` que baje Expo/Jest |
| A9 | Crítica / Alta | API: 21 vulnerabilidades npm (2 críticas, 1 alta, 18 moderadas): `cross-spawn`, `tar`/`@mapbox/node-pre-gyp` (vía `bcrypt@5.1.1`), Jest en moderadas | Pendiente | `npm audit fix`; si `tar` queda, subir `bcrypt` a 6.x |

Controles que ya operan y deben figurar como verificados (no son fallos): consultas parametrizadas, hash bcrypt, aislamiento por `user_id` (404), mensaje único de login, forgot sin enumeración de correos, tope de 5 intentos en el código, 500 genérico, token de la app en SecureStore y no en AsyncStorage.

---

## 9. Evidencia sugerida para la entrega
No hace falta una captura por cada test. Con estas basta, en una carpeta tipo `imgs/auditoria/` o la que ya uses para la parte 3:

1. Suite de la API en verde, incluyendo `security.test.ts`.
2. Suite de la app en verde, incluyendo `session.security.test.ts`.
3. `GET /tasks` (o `/auth/me`) sin token, con 401 y `"Autenticación requerida."`.
4. Petición con JWT `alg: none` o firma falsa, 401.
5. `POST /auth/login` repetido hasta el 429.
6. Cabeceras de `GET /health` (Helmet), p. ej. `X-Content-Type-Options: nosniff`.
7. Salida de `npm audit` en la app y en `api/` (después de remediar; si queda algún riesgo aceptado, que se vea en el informe).
8. El workflow `security.yml` ejecutado en GitHub (o el YAML más la corrida local de los mismos comandos, si aún no hay run remoto).
9. El informe `docs/auditoria-seguridad.md` lleno.

---

## 10. Criterios de aceptación
- [ ] `GET /tasks` sin token responde 401 con `"Autenticación requerida."`.
- [ ] JWT malformado, vencido, con firma falsa o `alg: none` responde 401 y no autentica.
- [ ] `PATCH` (además de GET/PUT/DELETE) a la tarea de otro usuario responde 404.
- [ ] Un `user_id` enviado en el cuerpo no cambia el dueño de la tarea.
- [ ] Payloads de inyección SQL en campos y parámetros no rompen la API; las consultas siguen parametrizadas.
- [ ] Forgot no enumera correos; la contraseña corta se rechaza; las respuestas no exponen `password_hash` ni el código.
- [ ] Hay rate limit 429 en login y forgot, Helmet está activo, CORS se limita por env y el cuerpo grande responde 413.
- [ ] La API no arranca sin un `JWT_SECRET` válido (≥ 32 caracteres).
- [ ] `photoUri` en formato `data:` o demasiado largo se rechaza.
- [ ] El token de la app solo se guarda en SecureStore; el logout lo borra de ahí y de la memoria; las claves `tasks:{userId}` / `queue:{userId}` aíslan a cada usuario.
- [ ] Un 401 sigue cerrando la sesión (test ya existente en verde).
- [ ] Existen `npm run audit` y `npm run security:test` en la app y en `api/`.
- [ ] `.github/workflows/security.yml` corre tests + audit en push/PR y una vez por semana; `.github/dependabot.yml` actualiza `/` y `/api`.
- [ ] `docs/auditoria-seguridad.md` está completo, con hallazgos, severidad, estado y próxima fecha.
- [ ] `npx tsc --noEmit` y `npx jest` pasan en la app y en `api/`.
