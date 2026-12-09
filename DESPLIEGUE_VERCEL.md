# Frontend en Vercel

Repositorio: alex7845828/plataforma_sinergia_comecyt. Rama de producción: main.

## Importar proyecto

- Framework: Vite.
- Root Directory: `Comecyt/Comecyt/RedesSociales/Comecyt/RedesSociales`.
- Install Command: `npm ci`.
- Build Command: `npm run build`.
- Output Directory: `dist`.
- `vercel.json` de esa carpeta configura las rutas SPA y evita cachear indefinidamente el service worker.

## Variables

Configurar `VITE_API_URL` con la URL HTTPS pública del backend, sin `/api` y sin barra final. No usar localhost para alumnos externos. Cambiar esta variable requiere recompilar el frontend. No incluir claves de OpenRouter, JWT ni MySQL en variables VITE.

En backend configurar `CORS_ORIGINS` con el origen exacto de producción de Vercel. Para previews usar un backend y base de pruebas; no abrir CORS a todos los subdominios de Vercel. Ajustar `AGORA_VERIFICACION_URL` a la URL pública del backend para los QR.

## Orden

Se puede publicar el frontend antes del backend para revisar el diseño, pero login, tutor y guardado requieren backend público y MySQL. Una vez disponible, configurar `VITE_API_URL`, volver a desplegar y probar login, recarga de rutas internas, constancias, imágenes y tutor.

Los pushes a main pueden activar despliegues automáticos al importar el repositorio. Los datos de MySQL, avatares y PDFs no se transfieren mediante Git; necesitan migración y almacenamiento persistente aparte.

## Proyecto publicado

- Proyecto: agora-revision-diseno.
- URL: https://agora-revision-diseno.vercel.app
- Rama: main, conectada a GitHub.
- Root Directory configurado con la carpeta del frontend indicada arriba.
- Primer despliegue READY; rutas /login, /registro, /perfil y /repaso-sw.js verificadas por HTTPS.
- El backend sigue pendiente de publicarse y configurar en VITE_API_URL.

