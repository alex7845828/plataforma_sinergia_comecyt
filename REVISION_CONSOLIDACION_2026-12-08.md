# Consolidación funcional — 8 de diciembre de 2026

## Resultado

- Backend: 52/52 pruebas aprobadas, ejecutadas secuencialmente para evitar interferencia entre fixtures.
- Frontend: ESLint sin errores ni avisos; build de producción correcto; repaso 5/5.
- Navegador: registro y login alumno, inicio, perfil, tamaño de lectura y persistencia, memorama con recarga, lección, tutor con respuesta real, vista móvil sin desbordamiento.
- Administración: sesión administrativa de prueba firmada con la configuración local (sin cambiar ni conocer la contraseña real), panel, alta de docente, borrador y publicación. No se probó escribir la contraseña real del administrador en el formulario.
- Docente: login real con cuenta sintética creada por administración y carga del panel; las pruebas backend verifican cifras, permisos, perfil, contraseña e historial.
- Recuperación por HTTP: solicitud, emisión admin, rechazo a alumno, restablecimiento, rechazo al reuso del código, rechazo de contraseña anterior e invalidación de sesión previa.
- Constancias por HTTP: rechazo sin avance, PDF para fixture elegible, folio verificable y segunda descarga idéntica. La elegibilidad sintética se preparó directamente en MySQL; no equivale a un alumno resolviendo todas las lecciones en navegador.
- Catálogo: 11 módulos coinciden con MySQL.

## Refuerzo aplicado

El proveedor del tutor acepta una señal de cancelación. Al cerrar la conexión HTTP se aborta la llamada al proveedor, sin reintentar una consulta cancelada. Se agregó prueba de regresión. Se valida el modo mediante propiedades propias para rechazar nombres heredados del prototipo.

## Limpieza y límites

Se retiraron las cuentas y revisiones sintéticas creadas en esta revisión y el PDF de prueba. Se detectó y retiró una cuenta smoke-timer de una prueba anterior.

Continúa faltando el PDF histórico de alumno 49/módulo 11. Su constancia y resultado se preservan; la versión acreditada tenía 4 contenidos y el temario actual tiene 6. El avance actual es 3/6, pendientes 4,5,6. Recuperar el original desde el equipo o respaldo de origen. No se fabricó una constancia nueva para reemplazarlo.

Repositorio, ejecutable y firma continúan fuera del alcance solicitado. Esta revisión no representa una prueba de carga de 30–50 usuarios ni garantiza disponibilidad futura de OpenRouter. No se probó entrega externa de correos o WhatsApp.
