## Pruebas de seguridad y auditoría

Se auditó la app y la API el 04-12-2026. El informe completo, con cada hallazgo, su evidencia y su corrección, está en [docs/auditoria-seguridad.md](docs/auditoria-seguridad.md).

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
- La próxima revisión de los riesgos aceptados es el 11-12-2026.
