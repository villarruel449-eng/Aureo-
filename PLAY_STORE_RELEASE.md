# Preparación de AUREO para Google Play

## Versión candidata única

La rama `release/play-store` es la candidata de publicación. No publicar desde ramas de reparación ni fusionar reglas de Firebase a producción hasta completar las pruebas de extremo a extremo.

## Arquitectura prevista

- La aplicación Android de Play Store es la experiencia de clientes: catálogo, carrito, pedido y seguimiento.
- Administración, historial interno y franquicias son herramientas privadas para personal autorizado. No deben quedar enlazadas como navegación pública para clientes.
- Los permisos reales se controlan en Firebase Authentication y Firestore Rules; ocultar un enlace no es una medida de seguridad.
- El APK de prueba y el AAB de Play Store se generan desde esta rama.

## Firma de Play Store

La clave de carga (upload key) debe crearse una sola vez, guardarse fuera del repositorio y respaldarse de forma segura. No subir el archivo .jks ni sus contraseñas a GitHub como archivos.

Configurar estos cuatro secretos en Settings → Secrets and variables → Actions del repositorio:

- `AUREO_UPLOAD_KEYSTORE_BASE64`: contenido del archivo JKS codificado en Base64.
- `AUREO_UPLOAD_KEYSTORE_PASSWORD`: contraseña del almacén.
- `AUREO_UPLOAD_KEY_ALIAS`: alias de la clave.
- `AUREO_UPLOAD_KEY_PASSWORD`: contraseña de la clave.

El workflow de la rama `release/play-store` comprueba los cuatro secretos y genera `app-release.aab`. Si falta alguno, se detiene y muestra cuál debe configurarse. El AAB no debe considerarse publicable hasta que el workflow termine correctamente y se valide en Play Console.

## Antes de publicar

1. Confirmar nombre, identidad visual, política de privacidad y datos de contacto del desarrollador.
2. Revisar permisos de ubicación y explicar su uso en la aplicación.
3. Probar creación de pedido, seguimiento con token, estados, asignación y entrega con cuentas de prueba.
4. Desplegar las reglas de Firestore junto con el código compatible, en una ventana controlada; nunca publicar reglas nuevas por separado del código que las necesita.
5. Verificar que el acceso administrativo esté protegido por Firebase Auth y rol de administrador.
6. Completar ficha de Play Console, clasificación de contenido, seguridad de datos, pruebas internas y requisitos de cuentas de prueba.
7. Incrementar `versionCode` en cada nueva versión que se suba a Play.

## Estado conocido al preparar esta rama

- El proyecto Android ya existe y abre la web principal de AUREO mediante WebView.
- La configuración actual usa `applicationId com.aureo.delivery`, `versionCode 2`, `versionName 1.1` y `targetSdk 35`.
- El workflow anterior solo producía un APK de depuración. Esta rama añade el paso para crear un AAB firmado cuando estén configurados los secretos.
- La firma, la publicación y el despliegue real de Firebase todavía no están completados.
