# Continuar el desarrollo en otra PC

Requisitos: Git, Node.js 22 con npm y MySQL/MariaDB (por ejemplo XAMPP). Ejecuta los comandos de esta guía en PowerShell.

## Descargar el avance

Para una copia nueva:

```powershell
git clone https://github.com/alex7845828/plataforma_sinergia_comecyt.git
cd plataforma_sinergia_comecyt
```

Para un clon existente, guarda primero cualquier trabajo local y ejecuta desde su raíz:

```powershell
git pull --ff-only origin main
```

## Instalar y configurar

Desde la raíz del repositorio:

```powershell
npm.cmd --prefix Comecyt/Comecyt/Backend ci
npm.cmd --prefix Comecyt/Comecyt/RedesSociales/Comecyt/RedesSociales ci
Copy-Item Comecyt/Comecyt/Backend/.env.example Comecyt/Comecyt/Backend/.env
```

Si ya existe `.env`, conserva tu configuración y edítala; no la sobrescribas con la plantilla. Configura `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` y `JWT_SECRET`. El usuario de MySQL debe existir y tener permisos sobre esa base. Puedes generar una clave privada nueva con:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Copia el resultado en `JWT_SECRET`. No subas esta clave a Git. Una clave nueva invalida las sesiones anteriores. Para habilitar el tutor, configura `OPENROUTER_API_KEY` en el `.env` del backend; `OPENROUTER_MODEL` selecciona el modelo. Deja estas claves fuera de Git y del frontend. `OPENAI_API_KEY` solo corresponde a las funciones que todavía usen esa integración.

## Base nueva o traslado de la base actual

**Instalación vacía:** crea `bd_comecyt` (o el nombre elegido en `.env`) en MySQL e importa `Comecyt/bd_comecyt_schema.sql`, por ejemplo con phpMyAdmin. Este archivo solo contiene estructura e incluye `DROP TABLE`: úsalo exclusivamente en una base nueva, nunca sobre una base con trabajo que quieras conservar.

**Para conservar alumnos, docentes, resultados y avances:** exporta la base de la PC original con estructura y datos mediante phpMyAdmin o mysqldump. Transfiere ese respaldo por un medio privado y restáuralo en la base de destino. Copia también `Comecyt/Comecyt/Backend/Certificados` y los archivos de avatares cargados si los utilizas, conservando sus rutas. Git no incluye esos datos ni los PDF generados. No necesitas importar el esquema vacío si restauraste un respaldo completo.

En ambos casos, inicia MySQL y ejecuta:

```powershell
cd Comecyt/Comecyt/Backend
npm.cmd run catalogo:revisar
npm.cmd run catalogo:aplicar
npm.cmd run datos:preparar
npm.cmd run datos:revisar
```

Estos comandos sincronizan el catálogo, preparan las tablas de seguimiento, gestión, experiencia, tutor y observabilidad, y revisan inconsistencias. El backend también ejecuta esta preparación al arrancar. En una **base nueva**, ejecuta además `npm.cmd run admin:configurar` una sola vez para crear la cuenta `agora`. No lo ejecutes sobre una base restaurada: el script actualiza la contraseña de `agora` si ya existe. Una instalación vacía no contiene cuentas de alumnos o docentes: los alumnos pueden registrarse y el administrador crea las cuentas docentes desde su panel. Si el catálogo detecta relaciones antiguas incompatibles, detente y consulta `Comecyt/README.md`, especialmente la migración de Seguridad Digital; no borres datos para forzar la sincronización.

## Arrancar

Abre dos terminales en la carpeta `Comecyt` situada directamente dentro de la raíz del repositorio:

```powershell
npm.cmd run dev:api
```

```powershell
npm.cmd run dev:web
```

Abre la dirección `Local` de Vite (normalmente `http://localhost:5173/login`). La API usa el puerto 4000 de la plantilla. Actualiza frontend y backend juntos y vuelve a iniciar sesión.

## Verificar y seguir trabajando

Desde `Comecyt`, `npm.cmd run build:web` compila el frontend. Desde `Comecyt/Comecyt/Backend`, `npm.cmd test` ejecuta las pruebas de integración contra la base configurada; usa una base local de pruebas con al menos dos alumnos y un docente. `npm.cmd run datos:revisar` permite revisar el seguimiento sin modificar registros.

Antes de pasar nuevamente de una PC a otra, guarda tus cambios con un commit y súbelos. Los cambios en datos, PDF y configuración privada requieren su propio traslado o una base compartida.

## Actualizar el catálogo después de descargar cambios

Con MySQL encendido y el archivo .env configurado, desde la raíz del repositorio:

```powershell
git pull --ff-only origin main
npm.cmd --prefix Comecyt/Comecyt/Backend ci
npm.cmd --prefix Comecyt/Comecyt/RedesSociales/Comecyt/RedesSociales ci
cd Comecyt/Comecyt/Backend
npm.cmd run respaldo:crear
npm.cmd run pc:sincronizar
```

El último comando sincroniza módulos, descripciones, lecciones y evaluaciones con el catálogo versionado, prepara el seguimiento y revisa incidencias. Conserva cuentas, resultados e historial y se detiene ante IDs incompatibles. Si falla, no borres tablas ni importes el esquema vacío para forzarlo.

La actualización del catálogo no copia las cuentas, calificaciones ni PDF de otra PC. Para que ambos equipos tengan también esos mismos datos, traslada el respaldo completo por un medio privado según las instrucciones anteriores. Consulta el estado local posterior en `AVANCE_2026-12-01.md`.
