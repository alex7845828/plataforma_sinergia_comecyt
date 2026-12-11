# Backend de ÁGORA en Railway

1. Conecta el repositorio al servicio de backend desde la raíz del repositorio. Railway detecta el archivo Dockerfile. El contenedor conserva la estructura que usan el catálogo, el tutor y Repaso. Selecciona la rama main para despliegues automáticos.
2. Crea la base en la misma red privada. La instalación original usa MariaDB 10.4 en Windows con lower_case_table_names=1. Para el piloto, usa MariaDB 10.11 con volumen y lower_case_table_names=1 desde la primera inicialización, o valida primero la importación en un MySQL de prueba con ese ajuste. Cambiarlo después de inicializar la base puede impedir su arranque. Importa primero a una base vacía y revisa tablas, definidores y disparadores. La aplicación presupone el esquema base y aplica sus migraciones al iniciar.
3. Configura DB_HOST, DB_PORT, DB_USER, DB_PASSWORD y DB_NAME con referencias a las credenciales de la base privada. La cuenta debe poder aplicar las migraciones del proyecto. Usa HTTPS solo para la API pública. El archivo railway.toml configura /health como comprobación de arranque y deja que Railway proporcione PORT.
4. Monta un volumen del backend en /data y configura AGORA_DATA_DIR=/data. Copia los archivos conservando Certificados/ y public/avatars/. Coloca la firma autorizada en un PNG recortado en /data/privado/firma-autorizada.png y configura AGORA_FIRMA_PNG con esa ruta. Mantén la firma fuera de los directorios públicos y de Git. Los PDF ya emitidos conservan el QR original. Si apuntan a localhost, conserva su respaldo y verifica la estrategia de reemisión antes de migrarlos. Programa respaldos de ambos volúmenes y comprueba una restauración antes de mover datos reales. El PDF histórico faltante requiere el archivo del equipo o respaldo de origen.
5. Configura JWT_SECRET, ADMIN_PASSWORD_HASH y OPENROUTER_API_KEY como secretos del servicio. Genera una clave JWT propia del entorno y usa un hash de administrador aprobado para esa instalación. Si se habilita WhatsApp, configura también su App Secret. Limita CORS_ORIGINS al dominio de la interfaz autorizada y configura AGORA_VERIFICACION_URL con el dominio HTTPS de la API.
6. En Vercel configura VITE_API_URL con ese mismo dominio de la API, sin /api, y recompila la interfaz. Valida registro, login, recuperación, curso, guardado, tutor, emisión y consulta de constancias desde el navegador. Comprueba que los avatares y certificados sigan disponibles tras reiniciar y desplegar de nuevo.

El piloto debe funcionar con datos sintéticos antes de importar cuentas y avances reales. El respaldo y los secretos se transfieren por un canal privado, fuera de Git. Evita dar por probada la restauración en Railway por haberla restaurado en XAMPP.

- [Construcción con Dockerfile](https://docs.railway.com/builds/dockerfiles)
- [Base de datos MySQL](https://docs.railway.com/databases/mysql)
- [Volúmenes](https://docs.railway.com/volumes/reference)

Tras actualizar Railway o Vercel, desde la raíz del repositorio ejecuta:

```sh
node Comecyt/Comecyt/Backend/scripts/verificarIntegracion.mjs https://tu-frontend.vercel.app https://tu-api.up.railway.app
```

La comprobación es de solo lectura y valida la URL compilada, la conexión con MySQL, CORS, la protección de sesión y el catálogo publicado. En producción enumera en `CORS_ORIGINS` todos los orígenes de frontend autorizados.

GitHub Actions ejecuta esa comprobación al actualizar main, cada 30 minutos y cuando se lanza manualmente. Comprueba la versión que responde en las URL públicas en ese momento. En Railway, confirma además que el último despliegue corresponde al commit esperado. La ruta /health exige que MySQL tenga el catálogo inicial con módulos y contenidos. Los reintentos del arranque se limitan a errores transitorios.

El usuario administrativo es `agora`. El backend exige `ADMIN_PASSWORD_HASH` en producción y obtiene de ese valor la versión de las sesiones administrativas. Para cambiar la contraseña, guarda su nuevo hash bcrypt en las variables del backend de Railway y aplica el despliegue. Las sesiones administrativas anteriores caducan con el cambio. Comprueba el acceso desde el frontend público y abre el panel de administración después del despliegue.

Para actualizar la firma, guarda el JPEG o PNG autorizado en base64 en la variable privada `AGORA_FIRMA_IMAGEN_BASE64` del backend de Railway. Esta variable tiene prioridad sobre las fuentes de firma anteriores. El cambio se aplica a nuevas emisiones y conserva el PDF y el QR de las constancias vigentes ya descargables.

En el servicio del backend, comprueba que Railway tenga aplicada la sonda HTTP /health, además de su declaración en railway.toml. La sonda consulta el catálogo de MariaDB por la red privada. Conserva el puerto de MariaDB dentro de esa red. Si el plan no permite copias de volumen, prepara respaldos lógicos y una restauración de prueba en otra base antes de incorporar información real. El monitor de GitHub revisa las URL públicas y puede retrasarse por la cola de ejecución.
