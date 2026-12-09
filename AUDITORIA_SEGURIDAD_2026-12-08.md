# Auditoría y refuerzo de seguridad — 8 de diciembre de 2026

## Correcciones aplicadas

- Sesión conectada validada en `/api/auth/sesion`: identidad y rol se recuperan del servidor antes de mostrar paneles; no se confía en el rol guardado en localStorage.
- Guardia de frontend rechaza sesión ausente y deriva perfiles hacia su área; `/admin` redirige a inicio administrativo.
- JWT restringido a HS256, ID entero positivo, rol conocido y claims de rol coherentes.
- CORS deja de reflejar cualquier origen. Se permiten dominios configurados y localhost solo en desarrollo. `CORS_ORIGINS` agrega orígenes explícitos.
- Cabeceras contra interpretación de tipos, enmarcado y permisos innecesarios. Respuestas API no se almacenan en caché.
- JSON limitado a 1 MB; se conservó el límite multipart de avatar.
- Webhook de WhatsApp valida HMAC SHA256 del cuerpo original con comparación en tiempo constante. Sin `WHATSAPP_APP_SECRET` rechaza eventos con 503; firma incorrecta retorna 403. El GET exige verify token configurado y modo subscribe.
- Se eliminó el verificador de JWT duplicado sin uso. El manejador de errores respeta respuestas ya iniciadas.
- Login rechaza credenciales sobredimensionadas.
- Dependencias actualizadas con correcciones compatibles: npm encontró 10 vulnerabilidades de producción del backend (1 crítica); después de actualizar, audit reportó 0. Audit del frontend completo reportó 0 tras actualizar.
- Las pruebas de acceso usan una dirección de fixture aislada para no agotar el límite real de recuperación al repetir la batería.

## Verificación

- Backend: 55/55 pruebas aprobadas.
- Frontend: ESLint sin errores ni avisos; Repaso 5/5; compilación de producción correcta.
- Navegador: panel administrativo, crear docente, login docente y publicar complemento funcionan con sesión validada. Los registros sintéticos se limpiaron.
- Navegador: token falso y rol admin alterado localmente rechazados al abrir `/admin/inicio`, `/docente/inicio` y `/perfil`.
- Repaso sin conexión conserva una excepción local para alumno con token no vencido y usuario coincidente. Cada llamada de API sigue exigiendo verificación criptográfica del backend.

## Configuración y límites

Configurar `WHATSAPP_APP_SECRET` para recibir eventos de Meta firmados. Definir el dominio real del frontend en `CORS_ORIGINS` al desplegar en producción. No se cambiaron credenciales administrativas.

Permanece la ausencia conocida del PDF histórico del alumno 49/módulo 11; debe recuperarse del origen. Repositorio, ejecutable y firma de constancia siguen pendientes por instrucción del usuario.

Esta auditoría cubre código, dependencias y pruebas funcionales locales; no es una prueba de penetración externa ni una prueba de carga de 30–50 usuarios. Los tokens siguen almacenados en el navegador: una futura migración a cookies HttpOnly requiere diseñar CSRF y compatibilidad del modo offline. Los folios de constancia y sus documentos mantienen el modelo actual de acceso mediante enlace UUID.
