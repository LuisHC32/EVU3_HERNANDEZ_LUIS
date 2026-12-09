# Evaluacion 3 DESARROLLO DE APLICACIONES MÓVILES
**Alumno:** Luis Hernandez.
**Profesor:** Boris Belmar.
**Institución:** IPSS.

La parte 1 (listar, crear, editar, buscar, completar y eliminar) quedó en [docs/readmev1.md](docs/readmev1.md), con las capturas de `imgs/imgsv1/`. La parte 2 (foto, ubicación, permisos, guardado en el dispositivo y envío a la API) quedó en [docs/readmev2.md](docs/readmev2.md), con las de `imgs/imgsv2/`. 

La parte 3 cubre las nuevas implementaciones, osea cuenta de usuario, tareas separadas por persona, sincronización automática, fecha límite con feriados de Chile y recuperación de contraseña. 

| # | Requisito | Cómo quedó |
|---|-----------|------------|
| Cuentas | Registrar, iniciar y cerrar sesión | `POST /auth/register` y `POST /auth/login` devuelven un JWT. La contraseña se guarda con bcrypt y no sale en la respuesta. El token vive en SecureStore, no en AsyncStorage. |
| Aislamiento | Cada usuario ve solo sus tareas | Todas las rutas `/tasks` exigen `Authorization: Bearer`. La consulta filtra por `user_id`. Una tarea de otra persona responde 404. En el teléfono las claves son `tasks:{id}` y `queue:{id}`. |
| Cerrar sesión | No sale de inmediato | El ícono de cuenta abre el menú **Cerrar sesión**. Si hay red, los pendientes se envían antes. Si no hay red, un diálogo avisa que quedan en el dispositivo. |
| Sincronización automática | Ya no hace falta el ícono de cada tarjeta | Al guardar, al volver la red, al pasar la app a primer plano y justo después de iniciar sesión se corre la cola. `GET /tasks` mezcla lo remoto con lo local: lo pendiente local gana. |
| Fecha límite y feriados | Dato opcional, aviso si es feriado en Chile | El formulario tiene **Fecha límite (opcional)**. Al guardar se consulta Nager.Date. El aviso es **La fecha límite es día feriado (Nombre)**. En la tarjeta el chip de fecha pasa a color de advertencia: `DD-MM-AAAA · Feriado: Nombre`. |
| Recuperar contraseña | Código de 6 dígitos, sin correo real | `POST /auth/forgot` siempre responde 200. Si el correo existe, el código se imprime en la consola de la API y vence a los 15 minutos. `POST /auth/reset` cambia el hash y marca el código como usado. A los 5 intentos fallidos queda invalidado. |

## Estructura que se suma

```
EVU3_HERNANDEZ_LUIS/
├── App.tsx                 # Sin sesión: Login, Register, Forgot, Reset. Con sesión: lista y formulario
├── imgs/                   # Capturas de esta parte (1 a 18). imgsv1 e imgsv2 son de las anteriores
├── src/
│   ├── components/
│   │   ├── DueDateField.tsx
│   │   └── MetaChip.tsx    # Mismo chip para foto, fecha y dirección
│   ├── context/AuthContext.tsx
│   ├── screens/            # Login, Register, ForgotPassword, ResetPassword
│   └── services/
│       ├── auth.ts         # /auth/login, /auth/register, /auth/forgot, /auth/reset, /auth/me
│       ├── session.ts      # SecureStore y la clave tasks:{id} / queue:{id}
│       ├── dates.ts
│       └── holidays.ts     # Nager.Date, caché holidays:{año}
└── api/src/
    ├── middleware/requireAuth.ts
    ├── routes/auth.ts
    ├── controllers/authController.ts
    └── repository/         # usersRepository.ts y passwordResetsRepository.ts
```

## Cómo queda la sesión

Al abrir la app, si hay token, se llama a `GET /auth/me`. Si no hay red, se usa el usuario guardado en SecureStore para poder seguir trabajando. Sin sesión el stack es Login, Registro, Recuperar contraseña y Nueva contraseña. Con sesión se entra a la lista.

Las peticiones de tareas llevan `Authorization: Bearer <token>`. Un `401` cierra la sesión y muestra **Tu sesión expiró. Inicia sesión nuevamente.** El cuerpo de error de la API sigue siendo `{ "error": "..." }` en español. `/health` queda público.

La cola de la parte 2 se mantiene, pero ya no espera a que se toque el ícono. `processQueue` corre al guardar (si hay red), al recuperar la conexión, al volver a primer plano y después del login. Si ya hay un envío en curso, el siguiente espera: un fallo de una tarea no corta las demás. El ícono de la tarjeta queda para reintentar la que falló. El chip de la barra dice **Sincronizando…** mientras corre, **Sin conexión** o **N pendiente(s)** cuando corresponde, y no se muestra si no hay nada pendiente.

## Lo nuevo en pantalla

### Inicio de sesión

La app ya no abre en la lista. La primera pantalla pide correo y contraseña, con el ojo para mostrar u ocultar la clave. **Iniciar sesión** es el botón principal. Abajo están **¿Olvidaste tu contraseña?** y **Regístrate**.

![Pantalla de inicio de sesión](imgs/1%20Inicio%20de%20Sesion.png)

Si el correo o la clave no coinciden, los campos se quedan llenos y el aviso inferior dice **Email o contraseña incorrectos**. El mismo texto sale si el correo no existe, para no revelar qué cuentas hay.

![Credenciales incorrectas](imgs/2%20Error%20Credenciales.png)

### Registro

**Regístrate** pide nombre, correo, contraseña y confirmación. Las dos claves tienen su propio ojo. El enlace de abajo vuelve al inicio de sesión.

![Formulario de registro vacío](imgs/3%20Registro%20de%20Usuario.png)

Un correo que ya está en `users` responde 409. El formulario no se vacía y el aviso dice **El email ya está registrado**. La contraseña corta (menos de 8 caracteres) o un correo inválido se rechazan antes, en el propio formulario.

![Correo ya registrado](imgs/4%20Error%20Correo%20Registrado.png)

### Lista de quien inició sesión

Después de entrar, la barra muestra **Lista de tareas**, la lupa y, junto al ícono de cuenta, el nombre de la sesión. En esta captura es **Luis Hernandez**. La tarea **Comprar pan** ya trae lo de las partes anteriores y lo nuevo: chip **1 foto**, chip de fecha `25-12-2026 · Feriado: Navidad` y chip de dirección **Plaza de Armas, Santiago**. Los tres usan `MetaChip`, así que comparten alto, borde, ícono y texto. Solo la fecha feriada cambia a color de advertencia. El contador dice **1 activa**. No hay chip de pendientes: la tarea ya está en el servidor.

![Lista de Luis Hernandez al iniciar sesión](imgs/5%20Lista%20Tras%20Iniciar%20Sesion.png)

### Otro usuario no ve esas tareas

**Maria Garcia** entra en el mismo teléfono y la lista sale vacía: **No hay tareas. Toca + para crear la primera.** La barra muestra su nombre, no el de Luis. La búsqueda sigue arriba. No aparece el chip de pendientes porque esta cuenta no tiene nada encolado. En la API la consulta también va filtrada por su `user_id`.

![Segunda cuenta, sin las tareas de la primera](imgs/6%20Segundo%20Usuario%20Sin%20Tareas%20Ajenas.png)

### Cerrar sesión con cambios pendientes

El ícono de cuenta no cierra la sesión al primer toque: abre el menú **Cerrar sesión**. Si hay cambios y no hay red, el diálogo avisa que siguen guardados en el dispositivo hasta volver a entrar. Los botones son **Cancelar** y **Cerrar sesión**. En la captura hay **1 pendiente** y la tarea **Comprar pan** sigue en la lista, con su foto y su fecha.

![Confirmación antes de salir, con un cambio sin sincronizar](imgs/7%20Cerrar%20Sesion%20Cambios%20Pendientes.png)

### Recuperar la contraseña

**¿Olvidaste tu contraseña?** abre una pantalla con el correo y el botón **Enviar código**. El texto aclara que el código de 6 dígitos solo se genera si ese correo está registrado. Sin conexión el aviso es **Necesitas conexión para recuperar tu contraseña.**

![Pedir el código de recuperación](imgs/8%20Olvide%20Contrasena.png)

La API responde siempre lo mismo, exista o no el correo: **Si el correo existe, se generó un código de recuperación.** No hay servicio de correo. Si la cuenta existe, la consola de la API imprime `[reset] código para correo@ejemplo.com: 123456`. El código es un hash bcrypt, vence a los 15 minutos y, después de 5 intentos fallidos, deja de servir.

La pantalla siguiente pide el código con teclado numérico, la nueva contraseña y la confirmación. Tienen que coincidir y tener al menos 8 caracteres.

![Código y nueva contraseña](imgs/9%20Restablecer%20Contrasena.png)

Al terminar se vuelve al inicio de sesión con el aviso **Contraseña actualizada. Inicia sesión.** La clave anterior ya no entra.

![Aviso de contraseña actualizada, de vuelta en el login](imgs/10%20Contrasena%20Actualizada.png)

### Guardar sin conexión

La lista sigue usable sin red. El chip de la barra pasa a **Sin conexión** y el aviso dice exactamente **Sin conexión. La tarea se guardó en este dispositivo y se sincronizará automáticamente al volver la conexión.** **Comprar pan** queda con **1 foto** y la fecha `25-12-2026`. El ícono de la tarjeta es la nube con alerta: todavía no hay `remoteId`.

![Tarea guardada solo en el teléfono](imgs/11%20Tarea%20Guardada%20Sin%20Conexion.png)

### Sincronizar sola

Al volver la conexión la cola sale sola. El chip cambia a **Sincronizando…** y el ícono de la tarjeta muestra la nube en curso. No hace falta pulsar nada. Cuando la respuesta coincide con lo guardado, la tarjeta pasa al visto y el chip de pendientes desaparece.

![Envío automático en curso](imgs/12%20Sincronizando.png)

### Volver a entrar

Después de cerrar sesión y entrar de nuevo, `GET /tasks` trae las tareas de esa cuenta y las combina con las locales. **Comprar pan** y **Enviar informe** aparecen con el visto. La primera conserva foto y fecha; la segunda no tiene chips de metadatos. El contador dice **2 activas** y no hay pendientes.

![Tareas recuperadas desde la API al reingresar](imgs/13%20Tareas%20Recuperadas%20Tras%20Reingresar.png)

### Fecha límite

En el formulario, bajo la foto, **Fecha límite (opcional)** abre el calendario. En la captura está diciembre de 2026 y el día 25 marcado. **Quitar fecha** solo se habilita cuando ya hay una fecha elegida. El campo no es obligatorio: se puede guardar sin él.

![Selector de fecha límite](imgs/14%20Selector%20Fecha%20Limite.png)

Al guardar, `getHoliday` revisa si ese día es feriado en Chile (Nager.Date, `GET /PublicHolidays/{año}/CL`). El año se cachea en AsyncStorage (`holidays:{año}`) para no repetir la consulta. Si lo es, el aviso dice **La fecha límite es día feriado (Navidad)** y la tarjeta muestra el chip de advertencia `25-12-2026 · Feriado: Navidad`, al lado de **1 foto**. Una dirección larga se corta con `…` en el mismo tipo de chip, en la fila de abajo. Si no hay red al guardar, la tarea se guarda igual y el feriado se completa cuando vuelve la conexión.

![Aviso de feriado al guardar, y el chip en la lista](imgs/15%20Aviso%20Feriado.png)

### La API exige el token

`GET /tasks` sin `Authorization` responde **401** y el mensaje **Tu sesión expiró. Inicia sesión nuevamente.** En la captura se ve el estado, el tiempo de la petición y el cuerpo JSON. No se devuelve el arreglo.

![GET /tasks sin token](imgs/16%20API%20Sin%20Token%20401.png)

Con el Bearer del login, la misma ruta responde **200** y solo las tareas de ese usuario. En la captura hay dos: **Comprar pan** (`userId` 1, `fechaLimite` `2026-12-25`, `feriado` Navidad, `photo_uri` y la ubicación de Plaza de Armas) y **Enviar informe** (sin foto, sin fecha y sin ubicación). No aparece ninguna tarea de otra cuenta.

![GET /tasks con token, solo las tareas de ese usuario](imgs/17%20API%20Con%20Token%20Tareas%20del%20Usuario.png)

### Qué queda en el teléfono

AsyncStorage no guarda el token: eso está en SecureStore. Lo que se ve en la captura es la clave `tasks:1`, el arreglo de Luis. **Comprar pan** trae `fechaLimite`, `feriado` (Navidad), la foto, la dirección y `sync` en null porque esa copia todavía no se había enviado. **Enviar informe** está en la misma clave, con su `remoteId`. La cola de esa cuenta va en `queue:1`. Al entrar Maria, la app lee `tasks` de su id, no esta clave.

![AsyncStorage de la cuenta 1](imgs/18%20Almacenamiento%20Local.png)

## Pruebas

`npx tsc --noEmit` y `npm test` en la app y en `api/`. Lo de la parte 2 sigue cubierto. Se suma:

| Archivo | Qué verifica |
|---|---|
| `api/__tests__/tasks.test.ts` | Registro sin `password_hash`, correo repetido en 409, login incorrecto en 401, `GET /tasks` sin token en 401, un usuario no ve ni modifica las tareas de otro, fecha límite y feriado se persisten. |
| `api/__tests__/passwordReset.test.ts` | `forgot` responde 200 aunque el correo no exista. Un código correcto cambia la clave y la anterior deja de servir. Un código vencido o ya usado responde 400. Al quinto intento fallido el código queda invalidado. |
| `__tests__/login.test.tsx` | El login no llama a la API con campos vacíos y muestra el error que devuelve el servidor. |
| `__tests__/authContext.test.tsx` | Login guarda el token; logout lo borra. |
| `__tests__/apiAuth.test.ts` | Las peticiones llevan `Authorization`. Un 401 cierra la sesión. |
| `__tests__/resetPassword.test.tsx` | El reset no se envía si el código o las claves no sirven. Desde el login se abre **¿Olvidaste tu contraseña?** Sin red no llama a la API. |
| `__tests__/holidays.test.ts` | Un feriado devuelve fecha y nombre. Un día normal devuelve null. La segunda consulta usa la caché. Un fallo de red no lanza. |
| `__tests__/TaskFormScreen.test.tsx` | Guardar un feriado muestra **La fecha límite es día feriado (Navidad)**. Sin conexión el aviso es el de guardado local y sincronización automática. |

## Pruebas Grok Bot
Tambien se realizaron pruebas con grok bot, como prueba de ello, las fotos utilizadas para este readme fueron obtenidas por el.

## Tecnologías que se suman

- `bcrypt` y `jsonwebtoken` en la API. `JWT_SECRET` y `JWT_EXPIRES_IN` van en `api/.env`.
- `expo-secure-store` para el token y el usuario.
- Nager.Date (`https://date.nager.at`) para los feriados de Chile, sin clave.
- El formulario usa `KeyboardAvoidingView` (padding en iOS, height en Android) para que el teclado no tape **Ubicación** ni **Guardar tarea** dentro de Expo Go.

## Pruebas de seguridad y auditoría

Se auditó la app y la API. El informe completo, con cada hallazgo, su evidencia y su corrección, está en [docs/auditoria-seguridad.md](docs/auditoria-seguridad.md).

### Qué se encontró y cómo se corrigió

| ID | Hallazgo | Severidad | Estado |
|----|----------|-----------|--------|
| A1 | CORS abierto a cualquier origen | Media | Corregido: solo los orígenes de `CORS_ORIGIN` |
| A2 | Sin límite de intentos en login y recuperación | Media | Corregido: 10 intentos cada 15 min, luego 429 |
| A3 | `JWT_SECRET` sin validar al arrancar | Media | Corregido: la API no arranca con un secreto débil o de ejemplo |
| A4 | `photoUri` aceptaba `data:` y cualquier largo | Media | Corregido: se rechaza `data:` y más de 2048 caracteres |
| A5 | Sin token, el 401 decía "Tu sesión expiró" | Baja | Corregido: ahora dice "Autenticación requerida." |
| A6 | Sin cabeceras de seguridad HTTP | Baja | Corregido: se agregó Helmet |
| A7 | El código de recuperación sale en la consola | Baja | Riesgo aceptado: no se imprime en producción |
| A8 | Dependencias de la app: 1 crítica y 4 altas | Crítica / Alta | Corregido con `npm audit fix` |
| A9 | Dependencias de la API: 2 críticas y 1 alta | Crítica / Alta | Corregido: `npm audit fix` y `bcrypt` 6 |
| A10 | El JWT no fijaba el algoritmo | Media | Corregido: solo se acepta `HS256` |
| A11 | Sin límite de tamaño del cuerpo | Media | Corregido: máximo 50 kb, luego 413 |

### npm audit, antes y después

| Proyecto | Antes | Después |
|----------|-------|---------|
| App | 26 (1 crítica, 4 altas, 21 moderadas) | 0 críticas, 0 altas, 20 moderadas |
| API | 21 (2 críticas, 1 alta, 18 moderadas) | 0 críticas, 0 altas, 18 moderadas |

Las moderadas que quedan vienen de `glob` y `minimatch`, que usan Jest y las herramientas de Expo solo durante el desarrollo. Corregirlas con `npm audit fix --force` bajaría Jest o Expo a versiones incompatibles, así que quedan como riesgo aceptado y se revisan cada semana. Los conteos corresponden a la fecha del informe, porque la base de avisos de npm cambia con el tiempo.

### Pruebas de seguridad automatizadas

- **API:** `api/__tests__/security.test.ts` tiene 20 casos. Prueba tokens ausentes, falsos, vencidos y con `alg: none`, el acceso a tareas de otro usuario, la inyección SQL, la validación de datos, la recuperación sin revelar correos, Helmet, CORS, el 413 y el 429.
- **App:** `__tests__/session.security.test.ts` comprueba que el token se guarda solo en SecureStore, que cerrar sesión borra los datos, que las tareas de cada usuario quedan separadas y que no aparecen credenciales en los logs.
- **Resultado:** en la API pasan 39 de 39 pruebas y en la app 77 de 77, sin errores de TypeScript.

### Auditorías periódicas

- `npm run audit` falla si aparece una vulnerabilidad alta o crítica, y `npm run security:test` corre solo las pruebas de seguridad. Ambos scripts están en la app y en `api/`.
- El flujo de GitHub Actions `.github/workflows/security.yml` corre en cada push o PR a `main`, cada lunes a las 09:00 y también a mano. Compila, ejecuta las pruebas y `npm audit` en la app y en la API, con PostgreSQL 16.
- Dependabot (`.github/dependabot.yml`) revisa las dependencias de `/` y `/api` cada lunes.

## Cómo ejecutarla

Siguen valiendo los comandos de la parte 2. Para esta parte la API tiene que poder migrar `users`, `user_id` y `password_resets`:

```bash
npm install
npm install --prefix api
npm run migrate --prefix api
npm run dev --prefix api
npx expo start
```

En el celular, `EXPO_PUBLIC_API_URL` apunta a la IP del computador, no a `localhost`. El código de recuperación no llega por correo: hay que mirarlo en la terminal donde corre la API.
