# Registro de datos de auditoría de seguridad

- **Fecha:** 2026-12-04
- **Commit base:** `75aa6a1`
- **Etapa:** Estado inicial (sin modificaciones de código)
- **Referencia:** `docs/brief-auditoria.md` (secciones 3, 4 y 8) y `docs/auditoria-seguridad.md`

---

## 1. Resumen cuantitativo de `npm audit`

| Proyecto | Comando | Total | Críticas | Altas | Moderadas | Bajas |
|----------|---------|------:|---------:|------:|----------:|------:|
| App (raíz `/`) | `npm.cmd audit` | 26 | 1 | 4 | 21 | 0 |
| API (`api/`) | `npm.cmd audit` (en `api/`) | 21 | 2 | 1 | 18 | 0 |

---

## 2. Salida completa de `npm audit` — App (raíz `/`)

```text
# npm audit report

cross-spawn  7.0.0 - 7.1.0
Severity: critical
cross-spawn: Command injection on Windows when spawning batch files - https://github.com/advisories/GHSA-ghv9-86vm-4v8m
cross-spawn: Argument injection on Windows via backslashes before a double quote - https://github.com/advisories/GHSA-m6qr-m48x-3xhh
cross-spawn: Command injection on Windows when the command is not a plain program name or path - https://github.com/advisories/GHSA-w3gc-668g-rf8f
fix available via `npm audit fix`
node_modules/cross-spawn

glob  9.0.0 - 14.0.5
Severity: moderate
Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal - https://github.com/advisories/GHSA-3g3m-2fjr-6pw4
Glob : `ignore` patterns lack the braceExpandMax limit applied to `pattern` - https://github.com/advisories/GHSA-qxr8-q827-836c
Depends on vulnerable versions of minimatch
fix available via `npm audit fix --force`
Will install jest@30.4.2, which is a breaking change
node_modules/@jest/core/node_modules/glob
node_modules/@jest/reporters/node_modules/test-exclude/node_modules/glob
node_modules/glob
node_modules/jest-config/node_modules/test-exclude/node_modules/glob
node_modules/jest-expo/node_modules/glob
node_modules/jest-runner/node_modules/glob
node_modules/jest-runtime/node_modules/test-exclude/node_modules/glob
node_modules/jest-snapshot/node_modules/glob
  test-exclude  >=7.0.0
  Depends on vulnerable versions of glob
  Depends on vulnerable versions of minimatch
  node_modules/@jest/core/node_modules/test-exclude
  node_modules/@jest/reporters/node_modules/test-exclude
  node_modules/jest-config/node_modules/test-exclude
  node_modules/jest-expo/node_modules/test-exclude
  node_modules/jest-runner/node_modules/test-exclude
  node_modules/jest-runtime/node_modules/test-exclude
  node_modules/jest-snapshot/node_modules/test-exclude
    babel-plugin-istanbul  >=8.0.0
    Depends on vulnerable versions of test-exclude
    node_modules/@jest/core/node_modules/babel-plugin-istanbul
    node_modules/@jest/reporters/node_modules/babel-plugin-istanbul
    node_modules/jest-config/node_modules/babel-plugin-istanbul
    node_modules/jest-expo/node_modules/babel-plugin-istanbul
    node_modules/jest-runner/node_modules/babel-plugin-istanbul
    node_modules/jest-runtime/node_modules/babel-plugin-istanbul
    node_modules/jest-snapshot/node_modules/babel-plugin-istanbul
      @jest/transform  >=30.5.0
      Depends on vulnerable versions of babel-plugin-istanbul
      node_modules/@jest/core/node_modules/@jest/transform
      node_modules/@jest/reporters/node_modules/@jest/transform
      node_modules/jest-config/node_modules/@jest/transform
      node_modules/jest-expo/node_modules/@jest/transform
      node_modules/jest-runner/node_modules/@jest/transform
      node_modules/jest-runtime/node_modules/@jest/transform
      node_modules/jest-snapshot/node_modules/@jest/transform
        @jest/core  >=30.5.0
        Depends on vulnerable versions of @jest/reporters
        Depends on vulnerable versions of @jest/transform
        Depends on vulnerable versions of jest-config
        Depends on vulnerable versions of jest-resolve-dependencies
        Depends on vulnerable versions of jest-runner
        Depends on vulnerable versions of jest-runtime
        Depends on vulnerable versions of jest-snapshot
        node_modules/@jest/core
          jest  >=30.5.0
          Depends on vulnerable versions of @jest/core
          Depends on vulnerable versions of jest-cli
          node_modules/jest
        @jest/reporters  >=30.5.0
        Depends on vulnerable versions of @jest/transform
        node_modules/@jest/reporters
        jest-runner  >=30.5.0
        Depends on vulnerable versions of @jest/transform
        Depends on vulnerable versions of jest-runtime
        node_modules/jest-runner
        jest-runtime  >=30.5.0
        Depends on vulnerable versions of @jest/globals
        Depends on vulnerable versions of @jest/transform
        Depends on vulnerable versions of jest-snapshot
        node_modules/jest-runtime
          jest-circus  >=30.5.0
          Depends on vulnerable versions of @jest/expect
          Depends on vulnerable versions of jest-runtime
          Depends on vulnerable versions of jest-snapshot
          node_modules/jest-circus
        jest-snapshot  >=30.5.0
        Depends on vulnerable versions of @jest/transform
        node_modules/jest-snapshot
          @jest/expect  >=30.5.0
          Depends on vulnerable versions of jest-snapshot
          node_modules/@jest/expect
            @jest/globals  >=30.5.0
            Depends on vulnerable versions of @jest/expect
            node_modules/@jest/globals
          jest-resolve-dependencies  >=30.5.0
          Depends on vulnerable versions of jest-snapshot
          node_modules/jest-resolve-dependencies
      babel-jest  >=30.5.0
      Depends on vulnerable versions of @jest/transform
      Depends on vulnerable versions of babel-plugin-istanbul
      node_modules/jest-config/node_modules/babel-jest
      node_modules/jest-expo/node_modules/babel-jest
        jest-config  >=30.5.0
        Depends on vulnerable versions of babel-jest
        Depends on vulnerable versions of jest-circus
        Depends on vulnerable versions of jest-runner
        node_modules/jest-config
          jest-cli  >=30.5.0
          Depends on vulnerable versions of @jest/core
          Depends on vulnerable versions of jest-config
          node_modules/jest-cli

minimatch  7.0.0 - 11.0.7
Severity: moderate
minimatch has potential denial of service via globparts amplification - https://github.com/advisories/GHSA-g3hv-75wg-m249
minimatch: minimatch.escape() output matches more or less than the literal input - https://github.com/advisories/GHSA-c859-jr93-m5j4
fix available via `npm audit fix --force`
Will install expo@52.0.49, which is a breaking change
node_modules/@jest/core/node_modules/glob/node_modules/minimatch
node_modules/@jest/reporters/node_modules/test-exclude/node_modules/glob/node_modules/minimatch
node_modules/jest-config/node_modules/test-exclude/node_modules/glob/node_modules/minimatch
node_modules/jest-expo/node_modules/glob/node_modules/minimatch
node_modules/jest-runner/node_modules/glob/node_modules/minimatch
node_modules/jest-runtime/node_modules/test-exclude/node_modules/glob/node_modules/minimatch
node_modules/jest-snapshot/node_modules/glob/node_modules/minimatch
node_modules/minimatch
  @expo/fingerprint  >=0.11.12-canary-20250303-4dba60e
  Depends on vulnerable versions of minimatch
  node_modules/@expo/fingerprint
    expo  >=53.0.0-canary-20241211-61c49bd
    Depends on vulnerable versions of @expo/fingerprint
    node_modules/expo

node-forge  <=1.4.3
Severity: high
Forge: ASN.1 OID first arc truncation in asn1.oidToDer - https://github.com/advisories/GHSA-4642-5mcj-2rqw
Forge: Prototype Pollution in forge.http cookie handling via a malicious Set-Cookie - https://github.com/advisories/GHSA-6wvx-3r32-xmcg
Forge: TLS client crash when the server sends no certificate - https://github.com/advisories/GHSA-525v-9gp9-w22h
Forge: Regular expression denial of service in PEM decoding (pem.decode) - https://github.com/advisories/GHSA-7wch-p9px-956x
Forge: Denial of Service via infinite loop in BigInteger.modInverse() with negative input (incomplete fix of CVE-2026-33891) - https://github.com/advisories/GHSA-h6cr-wjv9-3cpp
Forge: verifyCertificateChain() removes trusted CA certificates with the same subject from the CA store - https://github.com/advisories/GHSA-4487-j8r4-4g2f
Forge: AES-GCM authentication bypass via unvalidated tagLength option - https://github.com/advisories/GHSA-5cwg-6vw7-rj6p
Forge: PKCS#12 MAC forgery and constant-key PBE via zero iteration count - https://github.com/advisories/GHSA-jc66-7q78-782g
Forge: Denial of service in TLS record processing via a record interleaved with a fragmented handshake message - https://github.com/advisories/GHSA-8hrf-8g6f-7xwp
Forge: Denial of service in TLS record processing via call stack exhaustion - https://github.com/advisories/GHSA-hqq3-7jhf-c5jx
Forge: X.509 basicConstraints bypass in verifyCertificateChain() via deprecated extension OIDs 2.5.29.10 and 2.5.29.13 - https://github.com/advisories/GHSA-5x38-2vff-x55p
Forge: Certificate signature verified with the issuer's RSA signature scheme - https://github.com/advisories/GHSA-9wg5-mj3p-v49q
Forge: Incomplete PKCS#7 padding validation in AES/DES CBC and ECB decryption - https://github.com/advisories/GHSA-2vgq-wchc-25w7
Forge: X.509 pathLenConstraint not enforced by verifyCertificateChain() for CA certificates without keyUsage - https://github.com/advisories/GHSA-h46v-rmh6-fq4f
Forge: ASN.1 resource exhaustion via BIT STRING decoding in asn1.fromDer - https://github.com/advisories/GHSA-rhr8-3pm8-cq29
Forge: RSA PKCS#1 v1.5 signature forgery via non-canonical DigestInfo encoding - https://github.com/advisories/GHSA-6qrw-m8cv-hcxf
Forge: Ed25519 signature verification accepts small-order public keys - https://github.com/advisories/GHSA-6889-vf6x-f3g5
Forge: TLS client crash on an unsupported ServerHello compression method - https://github.com/advisories/GHSA-w4xr-hqv8-ch44
Forge: TLS client crash on a handshake record received without a session - https://github.com/advisories/GHSA-j8rw-jp99-435v
Forge: ReDoS in forge.http response header and cookie trimming - https://github.com/advisories/GHSA-6cv4-p8m7-4r25
node-forge: RSA PKCS#1 v1.5 signature forgery via extra elements in nested DigestAlgorithm - https://github.com/advisories/GHSA-2g46-22mc-6gwp
Forge: RSA multi-prime private keys are read as two-prime keys, and signatures leak a factor of the modulus - https://github.com/advisories/GHSA-w73w-hhm4-q25p
fix available via `npm audit fix`
node_modules/node-forge

terser  5.0.0 - 5.51.2
Severity: moderate
Terser: Input sourcemap sourcesContent leaks, revealing input source code - https://github.com/advisories/GHSA-6jpm-p5cq-9q44
fix available via `npm audit fix`
node_modules/terser

ws  7.0.0 - 7.5.13 || 8.0.0 - 8.22.2
Severity: high
ws: Memory exhaustion DoS via unbounded automatic pong responses - https://github.com/advisories/GHSA-37g9-w4hg-h9qr
ws: Memory exhaustion DoS via unbounded automatic pong responses - https://github.com/advisories/GHSA-37g9-w4hg-h9qr
fix available via `npm audit fix`
node_modules/expo/node_modules/ws
node_modules/jsdom/node_modules/ws
node_modules/ws

zod  <4.6.6
Severity: high
Zod can exhaust memory while validating oversized constrained collections - https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
fix available via `npm audit fix`
node_modules/zod
  @expo/cli  54.1.0-canary-20250930-9dc59d3 - 57.0.32 || 58.0.0-canary-20260806-8c2d007 - 58.1.17
  Depends on vulnerable versions of zod
  node_modules/expo/node_modules/@expo/cli

26 vulnerabilities (21 moderate, 4 high, 1 critical)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force
```

---

## 3. Salida completa de `npm audit` — API (`api/`)

```text
# npm audit report

cross-spawn  7.0.0 - 7.1.0
Severity: critical
cross-spawn: Command injection on Windows when spawning batch files - https://github.com/advisories/GHSA-ghv9-86vm-4v8m
cross-spawn: Argument injection on Windows via backslashes before a double quote - https://github.com/advisories/GHSA-m6qr-m48x-3xhh
cross-spawn: Command injection on Windows when the command is not a plain program name or path - https://github.com/advisories/GHSA-w3gc-668g-rf8f
fix available via `npm audit fix`
node_modules/cross-spawn

glob  9.0.0 - 14.0.5
Severity: moderate
Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal - https://github.com/advisories/GHSA-3g3m-2fjr-6pw4
Glob : `ignore` patterns lack the braceExpandMax limit applied to `pattern` - https://github.com/advisories/GHSA-qxr8-q827-836c
Depends on vulnerable versions of minimatch
fix available via `npm audit fix --force`
Will install jest@30.4.2, which is a breaking change
node_modules/glob
node_modules/test-exclude/node_modules/glob
  @jest/reporters  >=30.5.0
  Depends on vulnerable versions of @jest/transform
  Depends on vulnerable versions of glob
  node_modules/@jest/reporters
  jest-config  >=30.5.0
  Depends on vulnerable versions of babel-jest
  Depends on vulnerable versions of glob
  Depends on vulnerable versions of jest-circus
  Depends on vulnerable versions of jest-runner
  node_modules/jest-config
    @jest/core  >=30.5.0
    Depends on vulnerable versions of @jest/reporters
    Depends on vulnerable versions of @jest/transform
    Depends on vulnerable versions of jest-config
    Depends on vulnerable versions of jest-resolve-dependencies
    Depends on vulnerable versions of jest-runner
    Depends on vulnerable versions of jest-runtime
    Depends on vulnerable versions of jest-snapshot
    node_modules/@jest/core
    jest-cli  >=30.5.0
    Depends on vulnerable versions of @jest/core
    Depends on vulnerable versions of jest-config
    node_modules/jest-cli
      jest  >=30.5.0
      Depends on vulnerable versions of @jest/core
      Depends on vulnerable versions of jest-cli
      node_modules/jest
  jest-runtime  >=30.5.0
  Depends on vulnerable versions of @jest/globals
  Depends on vulnerable versions of @jest/transform
  Depends on vulnerable versions of glob
  Depends on vulnerable versions of jest-snapshot
  node_modules/jest-runtime
    jest-circus  >=30.5.0
    Depends on vulnerable versions of @jest/expect
    Depends on vulnerable versions of jest-runtime
    Depends on vulnerable versions of jest-snapshot
    node_modules/jest-circus
    jest-runner  >=30.5.0
    Depends on vulnerable versions of @jest/transform
    Depends on vulnerable versions of jest-runtime
    node_modules/jest-runner
  test-exclude  >=7.0.0
  Depends on vulnerable versions of glob
  Depends on vulnerable versions of minimatch
  node_modules/test-exclude
    babel-plugin-istanbul  >=8.0.0
    Depends on vulnerable versions of test-exclude
    node_modules/babel-plugin-istanbul
      @jest/transform  >=30.5.0
      Depends on vulnerable versions of babel-plugin-istanbul
      node_modules/@jest/transform
        jest-snapshot  >=30.5.0
        Depends on vulnerable versions of @jest/transform
        node_modules/jest-snapshot
          @jest/expect  >=30.5.0
          Depends on vulnerable versions of jest-snapshot
          node_modules/@jest/expect
            @jest/globals  >=30.5.0
            Depends on vulnerable versions of @jest/expect
            node_modules/@jest/globals
          jest-resolve-dependencies  >=30.5.0
          Depends on vulnerable versions of jest-snapshot
          node_modules/jest-resolve-dependencies
      babel-jest  >=30.5.0
      Depends on vulnerable versions of @jest/transform
      Depends on vulnerable versions of babel-plugin-istanbul
      node_modules/babel-jest

minimatch  7.0.0 - 11.0.7
Severity: moderate
minimatch has potential denial of service via globparts amplification - https://github.com/advisories/GHSA-g3hv-75wg-m249
minimatch: minimatch.escape() output matches more or less than the literal input - https://github.com/advisories/GHSA-c859-jr93-m5j4
fix available via `npm audit fix --force`
Will install jest@30.4.2, which is a breaking change
node_modules/minimatch
node_modules/test-exclude/node_modules/glob/node_modules/minimatch

tar  <=8.0.1
Severity: critical
node-tar Vulnerable to Arbitrary File Creation/Overwrite via Hardlink Path Traversal - https://github.com/advisories/GHSA-34x7-hfp2-rc4v
node-tar is Vulnerable to Arbitrary File Overwrite and Symlink Poisoning via Insufficient Path Sanitization - https://github.com/advisories/GHSA-8qq5-rm4j-mr97
Arbitrary File Read/Write via Hardlink Target Escape Through Symlink Chain in node-tar Extraction - https://github.com/advisories/GHSA-83g3-92jg-28cx
tar has Hardlink Path Traversal via Drive-Relative Linkpath - https://github.com/advisories/GHSA-qffp-2rhf-9h96
node-tar Symlink Path Traversal via Drive-Relative Linkpath - https://github.com/advisories/GHSA-9ppj-qmqm-q256
Race Condition in node-tar Path Reservations via Unicode Ligature Collisions on macOS APFS - https://github.com/advisories/GHSA-r6q2-hw4h-h46w
node-tar applies PAX size override to intermediary GNU long-name/long-link headers, causing tar parser interpretation differential (file smuggling) - https://github.com/advisories/GHSA-vmf3-w455-68vh
node-tar: Process crash via PAX numeric path type confusion - https://github.com/advisories/GHSA-w8wr-v893-vjvp
node-tar: Decompression/parse DoS via unlimited input - https://github.com/advisories/GHSA-23hp-3jrh-7fpw
node-tar: Negative tar entry size causes infinite loop in archive replace - https://github.com/advisories/GHSA-8x88-c5mf-7j5w
node-tar: Uncaught Exception DoS via NUL byte in PAX path/linkpath records - https://github.com/advisories/GHSA-gvwx-54wh-qm9j
node-tar: Uncontrolled recursion in mapHas/filesFilter allows uncatchable stack-overflow DoS via crafted long-path tar with member selection - https://github.com/advisories/GHSA-r292-9mhp-454m
node-tar: Symlink containment bypass via nested symlink + '..' (lexical linkpath check) - https://github.com/advisories/GHSA-mhqm-9wj8-w7r4
node-tar: SymbolicLink extraction escapes the extraction directory on non-Windows hosts via a backslash separator differential - https://github.com/advisories/GHSA-hqgx-p3r3-2cfg
node-tar: Symlink linkpath escape check is lexical: '..' after an in-archive symlink creates symlinks outside the extraction directory - https://github.com/advisories/GHSA-gvrf-jx37-rjv5
node-tar: Incomplete NUL-byte truncation in ustar, GNU, and PAX names causes name differentials and async crashes - https://github.com/advisories/GHSA-wpwg-r92p-fjjh
node-tar: Archive framing differential from PAX size still being applied to GNU/PAX meta entries via ReadEntry and related size/precedence inconsistencies - https://github.com/advisories/GHSA-qv2w-fc3h-pm27
node-tar: Newline injection in PAX extended-header records enables entry-attribute forgery (path overwrite → npm postinstall RCE on Windows) - https://github.com/advisories/GHSA-mpg7-vg3p-wc3m
node-tar: Global PAX extended header injects attacker-controlled linkpath into tar.Parser entries, bypassing strict-mode validation - https://github.com/advisories/GHSA-ffhw-4r4q-5cwv
node-tar: A small archive exhausts memory or CPU through path-reservation bookkeeping - https://github.com/advisories/GHSA-7c32-79xj-j3jp
node-tar PathReservations.getDirs() quadratic memory amplification via unbounded symlink linkpath depth — uncatchable OOM process kill - https://github.com/advisories/GHSA-xm6h-2993-3ch9
node-tar: Decompression within the ratio limit is buffered in memory without backpressure, and zero-size entries queue without bound - https://github.com/advisories/GHSA-9hmx-4f52-v64x
fix available via `npm audit fix`
node_modules/tar
  @mapbox/node-pre-gyp  <=1.0.11
  Depends on vulnerable versions of tar
  node_modules/@mapbox/node-pre-gyp

21 vulnerabilities (18 moderate, 1 high, 2 critical)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force
```

---

## 4. Trazas de dependencias vulnerables

### App (`npm.cmd ls cross-spawn node-forge ws zod terser`)

```text
evu3_hernandez_luis@1.0.0 C:\Users\Luis\Desktop\Proyectos\EVU1_HERNANDEZ_LUIS
+-- expo-location@58.0.20
| `-- @expo/image-utils@0.12.6
|   `-- @expo/spawn-async@1.8.0
|     `-- cross-spawn@7.0.6
+-- expo@58.0.19
| +-- @expo/cli@58.1.15
| | +-- @expo/code-signing-certificates@0.0.7
| | | `-- node-forge@1.4.0 deduped
| | +-- @expo/ws-tunnel@2.0.1
| | | `-- ws@8.22.0 deduped
| | +-- @react-native/dev-middleware@0.88.0
| | | +-- @react-native/debugger-shell@0.88.0
| | | | `-- cross-spawn@7.0.6 deduped
| | | `-- ws@7.5.13 deduped
| | +-- node-forge@1.4.0
| | +-- ws@8.22.0
| | `-- zod@3.25.76
| `-- @expo/metro@58.0.0
|   +-- metro-minify-terser@0.87.1
|   | `-- terser@5.51.2
|   `-- metro@0.87.1
|     `-- ws@7.5.13 deduped
+-- jest-expo@58.0.14
| +-- babel-jest@30.5.2
| | `-- babel-plugin-istanbul@8.0.0
| |   `-- test-exclude@7.0.2
| |     `-- glob@10.5.0
| |       `-- foreground-child@3.3.1
| |         `-- cross-spawn@7.0.6 deduped
| `-- jest-environment-jsdom@30.5.2
|   `-- jsdom@26.1.0
|     `-- ws@8.22.1
+-- jest@30.5.2
| `-- @jest/core@30.5.2
|   `-- jest-changed-files@30.5.1
|     `-- execa@5.1.1
|       `-- cross-spawn@7.0.6 deduped
`-- react-native@0.88.0
  +-- react-devtools-core@6.1.5
  | `-- ws@7.5.13 deduped
  `-- ws@7.5.13
```

### API (`npm.cmd ls cross-spawn` y entradas de `api/package-lock.json`)

```text
todo-api@1.0.0 C:\Users\Luis\Desktop\Proyectos\EVU1_HERNANDEZ_LUIS\api
+-- jest@30.5.2
| `-- @jest/core@30.5.2
|   `-- jest-changed-files@30.5.1
|     `-- execa@5.1.1
|       `-- cross-spawn@7.0.6
`-- ts-jest@29.4.15
  `-- @jest/transform@30.5.2
    `-- babel-plugin-istanbul@8.0.0
      `-- test-exclude@7.0.2
        `-- glob@10.5.0
          `-- foreground-child@3.3.1
            `-- cross-spawn@7.0.6 deduped
```

Cadena `bcrypt` → `@mapbox/node-pre-gyp` → `tar` en `api/package-lock.json`:
- `api/package-lock.json:2834`: `"node_modules/bcrypt"` (`5.1.1`) → depende de `"@mapbox/node-pre-gyp": "^1.0.11"` (`api/package.json:22`).
- `api/package-lock.json:1510`: `"node_modules/@mapbox/node-pre-gyp"` (`1.0.11`).
- `api/package-lock.json:6659`: `"node_modules/tar"` (`6.2.1`, marcado `deprecated`).

---

## 5. Registro de hallazgos iniciales (Sección 4) y controles verificados (Sección 3)

### Hallazgos iniciales (todos en estado `Pendiente`)

| ID | Severidad | Archivo(s) y líneas | Hallazgo | Estado |
|----|-----------|---------------------|----------|--------|
| A1 | Media | `api/src/app.ts` (L1, L10); `api/.env.example` (L1–L4) | `app.use(cors())` sin restricción por `CORS_ORIGIN`. | Pendiente |
| A2 | Media | `api/src/routes/auth.ts` (L8–L9); `api/package.json` (L21–L28) | Sin rate limit en `POST /auth/login` ni `POST /auth/forgot`. | Pendiente |
| A3 | Media | `api/src/index.ts` (L1–L7); `api/src/middleware/requireAuth.ts` (L13–L17); `api/src/controllers/authController.ts` (L19–L21); `api/.env.example` (L3); `api/jest.setup.js` (L3) | Sin `api/src/config.ts` / `assertConfig()` al arrancar para exigir `JWT_SECRET` ≥ 32 caracteres y distinto al placeholder; secreto de test de 16 caracteres. | Pendiente |
| A4 | Media | `api/src/controllers/tasksController.ts` (L95–L99, L145–L149); `api/src/db/schema.sql` (L6) | `photoUri` acepta `data:` / base64 y longitud sin límite en `POST`, `PUT` y `PATCH`. | Pendiente |
| A5 | Baja | `api/src/middleware/requireAuth.ts` (L4, L7–L12); `api/src/controllers/tasksController.ts` (L189–L195); `api/src/controllers/authController.ts` (L131–L135); `api/__tests__/tasks.test.ts` (L215–L218) | Peticiones sin token / sin `Bearer` responden 401 con `"Tu sesión expiró. Inicia sesión nuevamente."` en vez de `"Autenticación requerida."`. | Pendiente |
| A6 | Baja | `api/src/app.ts` (L1–L27); `api/package.json` (L21–L28) | `helmet` no instalado ni configurado; faltan cabeceras de seguridad HTTP. | Pendiente |
| A7 | Baja | `api/src/controllers/authController.ts` (L94) | Código de recuperación impreso en consola sin guard `NODE_ENV !== 'production'`. | Pendiente |
| A8 | Crítica / Alta | `package.json` (L12, L27–L28); salida `npm audit` en `/` | 26 vulnerabilidades en dependencias de la app (1 crítica, 4 altas, 21 moderadas). | Pendiente |
| A9 | Crítica / Alta | `api/package.json` (L22, L38); `api/package-lock.json` (L1510, L2834, L6659); salida `npm audit` en `api/` | 21 vulnerabilidades en dependencias de la API (2 críticas, 1 alta, 18 moderadas). | Pendiente |
| A10 | Media | `api/src/middleware/requireAuth.ts` (L19) | `jwt.verify(match[1], secret)` no restringe `{ algorithms: ['HS256'] }`. | Pendiente |
| A11 | Media | `api/src/app.ts` (L11, L20–L27) | `express.json()` sin `limit: '50kb'` y error handler sin manejo de `entity.too.large` (413). | Pendiente |

### Controles verificados y archivos ausentes al inicio

- **Archivos de la etapa aún no creados:** `api/src/config.ts`, `api/__tests__/security.test.ts`, `__tests__/session.security.test.ts`, `.github/workflows/security.yml`, `.github/dependabot.yml`.
- **Variables sensibles fuera de Git:** `.env` y `api/.env` ignorados en `.gitignore` (L34) y sin seguimiento en Git (`git ls-files .env api/.env` vacío).
- **Controles ya operativos confirmados:**
  - Consultas parametrizadas: `api/src/repository/tasksRepository.ts` (L77–L182), `api/src/repository/usersRepository.ts` (L23–L45), `api/src/repository/passwordResetsRepository.ts` (L16–L54).
  - Hash `bcrypt` (10 rondas) sin exponer `password_hash`: `api/src/controllers/authController.ts` (L8, L55, L81, L92, L120); tests en `api/__tests__/tasks.test.ts` (L172–L188, L245–L252).
  - Registro duplicado `409` y login con mensaje único `401`: `api/src/controllers/authController.ts` (L10, L60–L63, L77–L80); tests en `api/__tests__/tasks.test.ts` (L190–L213).
  - Aislamiento por `user_id` (`404`) y sin mass assignment de `user_id`: `api/src/controllers/tasksController.ts` (L189–L195, L222–L231), `api/src/repository/tasksRepository.ts` (L76–L183); test en `api/__tests__/tasks.test.ts` (L220–L243, cubre `GET`/`PUT`/`DELETE`, pendiente agregar `PATCH`).
  - `POST /auth/forgot` con 200 genérico y reset con vencimiento (15 min), un solo uso y tope de 5 intentos: `api/src/controllers/authController.ts` (L11–L13, L85–L129), `api/src/repository/passwordResetsRepository.ts` (L23–L61); tests en `api/__tests__/passwordReset.test.ts` (L63–L146).
  - Error `500` genérico sin stack trace: `api/src/app.ts` (L25–L26).
  - Token de la app en `SecureStore` (`auth-token`) y claves aisladas por usuario (`tasks:{userId}`, `queue:{userId}`): `src/services/session.ts` (L3–L4, L25–L28, L49–L55, L73–L78), `src/services/storage.ts` (L7–L13), `src/services/queue.ts` (L7–L9); test en `__tests__/authContext.test.tsx` (L41–L70).
  - Cabecera `Authorization: Bearer …` y cierre de sesión único ante `401`: `src/services/api.ts` (L61–L64, L94–L97, L115–L120), `src/services/session.ts` (L43–L47); test en `__tests__/apiAuth.test.ts` (L13–L40).
