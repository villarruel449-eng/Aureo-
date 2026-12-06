# Firebase STAGING — AUREO PRUEBAS

Esta guía corresponde únicamente a la rama `aureo/pruebas`. La aplicación web de esta rama no debe conectarse al proyecto productivo `aureo-app-3b6f8`.

## Estado actual

- Proyecto de pruebas previsto: `aureo-staging-52143`.
- Las seis pantallas web importan una única configuración desde `firebase-config.js`.
- La configuración está deliberadamente incompleta: faltan los valores `apiKey`, `authDomain`, `storageBucket`, `messagingSenderId` y `appId` de la aplicación web registrada dentro del proyecto STAGING.
- Mientras falten esos valores, la función de configuración falla antes de inicializar Firebase. Esto es intencional: evita que una prueba termine escribiendo en producción.

## Completar cuando se tenga acceso a Firebase Console

1. Abrir el proyecto `aureo-staging-52143` (no `aureo-app-3b6f8`).
2. En Configuración del proyecto > General, registrar o seleccionar una aplicación web.
3. Copiar la configuración web que Firebase muestra para esa aplicación.
4. En la rama `aureo/pruebas`, reemplazar únicamente los cinco valores pendientes en `firebase-config.js`: `apiKey`, `messagingSenderId` y `appId`. Mantener `projectId` exactamente como `aureo-staging-52143`.
5. Verificar que `authDomain` y `storageBucket` correspondan también al proyecto STAGING.
6. Ejecutar las pruebas automáticas antes de conectar o desplegar cualquier servicio.

La configuración web de Firebase identifica el proyecto, pero no sustituye reglas de seguridad ni credenciales privadas. No incluir claves de servicio, contraseñas, tokens de pago ni archivos de cuenta de servicio en el repositorio.

## Android

La actividad Android actual carga la URL pública de GitHub Pages, que corresponde al sitio publicado y no garantiza que cargue esta rama. Por eso el APK de pruebas no debe considerarse aislado todavía. La URL de la app Android de pruebas se separará en una tarea posterior, una vez definido y verificado el alojamiento de esta rama.

## Prohibiciones de esta etapa

- No desplegar reglas en Firebase.
- No cambiar el proyecto de producción.
- No fusionar esta rama con `main` ni con `release/play-store`.
- No publicar APK/AAB ni activar pagos reales.


## APK Android de pruebas

La rama `aureo/pruebas` genera una variante Android separada:
- Paquete: `com.aureo.delivery.staging`.
- URL de inicio: `https://raw.githack.com/villarruel449-eng/Aureo-/aureo/pruebas/index.html`.
- La variante de producción conserva el paquete y URL de producción.
- El workflow de GitHub Actions de esta rama construye únicamente el APK STAGING. No firma ni publica un paquete de producción.

El APK STAGING no podrá operar con Firebase hasta completar los cinco valores de configuración web anteriores. Su objetivo es verificar que Android abra la rama de pruebas, sin confundirla con la aplicación pública.
