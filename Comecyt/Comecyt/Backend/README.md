# Actualización del seguimiento académico

Para instalar desde cero o trasladar la plataforma, consulta [INSTALACION_OTRA_PC.md](../../../INSTALACION_OTRA_PC.md). Ejecuta los comandos de este documento desde esta carpeta del backend.

Antes de iniciar el backend actualizado:

1. Configurar `JWT_SECRET` con una clave privada en el entorno o en `.env` (este archivo se excluye de Git). El servidor ya no acepta una clave predeterminada.
2. Ejecutar `npm run datos:preparar` para crear las tablas de identificación de envíos y autorizaciones docentes. El comando es idempotente y no modifica resultados existentes.
3. Reiniciar el backend y volver a iniciar sesión. Publicar el frontend y backend de esta actualización juntos: las rutas antiguas que recibían un puntaje del navegador devuelven 410.

## Verificación

- `npm test`: pruebas de seguimiento, permisos, integridad, evaluación y concurrencia.
- `npm run datos:revisar`: informe de inconsistencias sin modificar registros.
- `node --test scripts/administrador.test.js`: prueba de acceso administrativo; requiere `AGORA_TEST_PASSWORD` en el entorno de prueba.

## Criterios

- Las diez evaluaciones se califican en el servidor. Los cuatro exámenes clásicos conservan su escala de 15 puntos, mínimo de 70% y límites de intentos; las evaluaciones guiadas conservan su escala de 100 puntos y mínimo de 80%.
- Un resultado aprobado y el avance correspondiente se guardan en una misma transacción. Un identificador de envío repetido no crea otro intento.
- Un docente o administrador puede autorizar un intento adicional a través de la sección de calificaciones cuando se agotó el límite. Se conservan los resultados y se registran responsable, fecha y motivo.
- La vista previa no registra resultados ni avances ni emite constancias.
- Se distinguen contenidos terminados, evaluación aprobada y constancia emitida. Las inconsistencias se muestran al alumno y al docente; no se rellenan lecciones automáticamente.
- Las constancias existentes se conservan. Si falta el archivo y no se cumplen los requisitos actuales, se solicita revisión antes de generar un reemplazo.
