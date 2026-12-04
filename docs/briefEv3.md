# Brief Parte 3: Login, sincronización automática y feriados

## 1. Objetivo
Evolucionar la app de tareas (Expo + React Native Paper + API Express/PostgreSQL) con:
1. **Autenticación de usuarios:** cada usuario tiene su cuenta y solo ve sus tareas.
2. **Sincronización automática:** las tareas se suben solas a la API y se descargan al iniciar sesión.
3. **Datos adicionales desde una API externa:** fecha límite con aviso de feriados de Chile.

El almacenamiento local (AsyncStorage + cola offline) ya existe y se mantiene.

## 2. Orden de implementación
1. Etapa 1: Login (API + app).
2. Etapa 2: Sincronización automática (depende del token).
3. Etapa 3: Fecha límite y feriados.

Cada etapa termina con `npx tsc --noEmit` y `npx jest` en verde (app y `api/`).

---

## 3. Etapa 1: Autenticación

### 3.1 API (`api/`)
**Dependencias:** `bcrypt`, `jsonwebtoken` (+ `@types/bcrypt`, `@types/jsonwebtoken`).

**Variables en `.env` / `.env.example`:**
```
JWT_SECRET=cambia-esto-por-un-secreto-largo
JWT_EXPIRES_IN=7d
```

**Migración (`schema.sql`):**
```sql
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  nombre        VARCHAR(80)  NOT NULL,
  email         VARCHAR(160) NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id);
```

**Endpoints nuevos:**
| Método | Ruta | Cuerpo | Respuesta |
|---|---|---|---|
| POST | `/auth/register` | `{ nombre, email, password }` | `201 { token, user: { id, nombre, email } }` |
| POST | `/auth/login` | `{ email, password }` | `200 { token, user }` |
| GET | `/auth/me` | (token) | `200 { user }` |

**Reglas:**
- Contraseña mínima de 8 caracteres; email válido y se guarda en minúsculas.
- La contraseña se guarda solo como hash bcrypt (10 rondas). Nunca se devuelve `password_hash`.
- Email repetido: `409 { error: "El email ya está registrado" }`.
- Login incorrecto: `401 { error: "Email o contraseña incorrectos" }` (mismo mensaje si el email no existe).
- Middleware `requireAuth` lee `Authorization: Bearer <token>`, valida el JWT y deja `req.userId`. Sin token o token inválido: `401`.
- **Todas las rutas `/tasks` usan `requireAuth`** y filtran por `user_id = req.userId`. Una tarea de otro usuario responde `404`.
- `/health` sigue público.

**Estructura:**
```
api/src/routes/auth.ts
api/src/controllers/authController.ts
api/src/repository/usersRepository.ts
api/src/middleware/requireAuth.ts
```

### 3.2 App
**Dependencia:** `expo-secure-store` (el token se guarda cifrado, no en AsyncStorage).

**Pantallas nuevas:**
- `LoginScreen`: email, contraseña (con ícono para mostrar/ocultar), botón "Iniciar sesión", enlace "Crear cuenta".
- `RegisterScreen`: nombre, email, contraseña, confirmar contraseña, botón "Registrarme".
- Validación en el formulario (HelperText de Paper) y errores de la API en Snackbar.
- `ActivityIndicator` mientras se envía.

**Contexto `AuthContext`:**
- Estado: `user`, `token`, `loading`.
- Funciones: `login`, `register`, `logout`.
- Al abrir la app lee el token de SecureStore y llama a `/auth/me`. Sin red, confía en el usuario guardado para poder trabajar offline.

**Navegación:**
- Sin sesión: stack con Login y Register.
- Con sesión: stack actual (lista y formulario).
- El header de la lista muestra el nombre del usuario y un ícono `logout`.

**`services/api.ts`:** agrega `Authorization: Bearer <token>` a todas las peticiones. Si la API responde `401`, se cierra la sesión y se muestra "Tu sesión expiró. Inicia sesión nuevamente."

**Datos locales por usuario:**
- Las claves de AsyncStorage pasan a incluir el id del usuario: `tasks:{userId}` y `queue:{userId}`.
- Así, si dos usuarios usan el mismo celular, cada uno ve solo sus tareas.

**Cerrar sesión:**
- Si hay cambios pendientes y hay red, se sincronizan antes de salir.
- Si hay pendientes y no hay red, Dialog: "Tienes N cambios sin sincronizar. Si cierras sesión se mantendrán en este dispositivo hasta que vuelvas a entrar." con "Cancelar" y "Cerrar sesión".
- Se borra el token de SecureStore.

---

## 4. Etapa 2: Sincronización automática

**Cuándo se sincroniza (llamando a `processQueue`):**
1. Al guardar, editar, completar o eliminar una tarea, si hay conexión.
2. Al volver la conexión (`subscribeOnline` ya lo detecta).
3. Al volver la app a primer plano (`AppState` ya está escuchado).
4. Justo después de iniciar sesión.

**Descarga al iniciar sesión:**
- Después del login se llama a `GET /tasks` y se combinan con las locales usando `remoteId`:
  - Tarea remota sin copia local: se agrega.
  - Tarea local con cambios pendientes: gana la local.
- Resultado esperado: si el usuario cierra sesión o cambia de celular, al entrar de nuevo ve sus tareas.

**UI:**
- Se mantiene el botón por tarea como "Reintentar" cuando una tarea queda con error.
- Chip del header: "Sincronizando…" mientras corre, "Sin conexión · N" sin red, y se oculta cuando no hay pendientes.
- Los textos de error actuales se mantienen.

**Reglas:**
- Si ya hay una sincronización corriendo, no se inicia otra (la cola `enqueueRun` ya lo asegura).
- Un error de una tarea no detiene las demás.

---

## 5. Etapa 3: Fecha límite y feriados (API externa)

**Servicio externo:** Nager.Date, gratis y sin clave.
```
GET https://date.nager.at/api/v3/PublicHolidays/{año}/CL
→ [{ "date": "2026-12-25", "localName": "Navidad", ... }]
```

**Modelo (`Task` y `TaskInput`):**
```ts
fechaLimite?: string;                          // 'YYYY-MM-DD'
feriado?: { fecha: string; nombre: string };
```
- API propia: columnas `fecha_limite DATE` y `feriado_nombre TEXT` para que el dato se sincronice.
- `storage.ts` valida ambos campos al leer.

**Requisitos:**
- **Fecha límite:** campo opcional en el formulario con selector de fecha y opción para quitarla.
- **Consulta:** al guardar con fecha límite, `getHoliday(fecha)` revisa si es feriado y guarda `feriado`.
- **Aviso:**
  - Tarjeta: chip con la fecha (ícono `calendar`) y, si corresponde, un chip de advertencia (ícono `alert`) con el texto "Feriado: Navidad".
  - Al guardar: Snackbar "La fecha límite cae en feriado (Navidad)."
- **Caché:** los feriados de cada año se guardan en AsyncStorage (`holidays:{año}`); solo se llama a la API si el año no está en caché.
- **Sin conexión o error:** la tarea se guarda igual sin `feriado` y se revisa al volver la conexión. Timeout de 5 s con `AbortController`.
- Si se cambia o se quita la fecha, el aviso se recalcula o desaparece.
- Formato mostrado: `25-12-2026`.

**Estructura:**
```
src/services/holidays.ts
src/components/DueDateField.tsx
src/components/HolidayChip.tsx
```

---

## 6. Estructura nueva (resumen)
```
api/src/middleware/requireAuth.ts
api/src/routes/auth.ts
api/src/controllers/authController.ts
api/src/repository/usersRepository.ts
src/context/AuthContext.tsx
src/screens/LoginScreen.tsx
src/screens/RegisterScreen.tsx
src/services/auth.ts          // llamadas a /auth y SecureStore
src/services/holidays.ts
src/components/DueDateField.tsx
src/components/HolidayChip.tsx
```

## 7. Pruebas

**API (supertest, base `todo_test`):**
1. Registro correcto devuelve token y no expone `password_hash`.
2. Email repetido responde 409.
3. Login con contraseña incorrecta responde 401.
4. `GET /tasks` sin token responde 401.
5. Usuario A no puede ver, editar ni borrar tareas de usuario B (404).
6. La contraseña queda guardada como hash, no en texto plano.

**App (Jest, `fetch` y SecureStore simulados):**
1. `LoginScreen`: valida campos vacíos y muestra el error de la API.
2. `AuthContext`: login guarda el token; logout lo borra.
3. `api.ts`: envía el header `Authorization`; un 401 cierra la sesión.
4. Sincronización: guardar con red llama a `processQueue`; volver la red también.
5. Descarga al iniciar sesión: combina remotas y locales sin duplicar.
6. `holidays`: fecha feriado devuelve `{ fecha, nombre }`; fecha normal, `null`; segunda consulta usa caché; error o timeout no lanza excepción.
7. `TaskFormScreen`: elegir una fecha feriado y guardar muestra el aviso.

## 8. Criterios de aceptación
- [ ] Se puede crear cuenta, iniciar y cerrar sesión.
- [ ] Cada usuario ve solo sus tareas, en la app y en la API.
- [ ] Al cerrar sesión y volver a entrar, las tareas siguen ahí (descargadas de la API).
- [ ] Al guardar con conexión, la tarea queda sincronizada sin tocar ningún botón.
- [ ] Al guardar sin conexión, la tarea se sube sola al volver la red.
- [ ] Una tarea con fecha límite 25-12-2026 muestra "Feriado: Navidad".
- [ ] Sin internet la app sigue funcionando con los datos locales.
- [ ] `npx tsc --noEmit` y `npx jest` pasan en la app y en `api/`.
