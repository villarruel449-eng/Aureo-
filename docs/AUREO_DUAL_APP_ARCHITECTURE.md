# AUREO — arquitectura para dos aplicaciones

## Objetivo

Desarrollar primero una experiencia integrada y mantener el proyecto preparado para generar dos APK independientes sin duplicar la lógica ni la infraestructura:

- **AUREO Cliente**: crear pedidos, consultar su estado y seguir al repartidor.
- **AUREO Repartidor**: iniciar una entrega asignada, compartir ubicación GPS y marcarla como entregada.
- **AUREO Admin**: asignar repartidores, cambiar estados y supervisar pedidos.

## Estado comprobado en el repositorio

- `index.html` crea pedidos en Firestore y guarda `clienteLat` / `clienteLng` cuando el cliente concede ubicación.
- `seguimiento.html` escucha el documento del pedido y ya espera `deliveryLat` / `deliveryLng` para mostrar la ruta.
- `delivery.html` contiene un prototipo anterior de repartidor, pero su usuario y contraseña están escritos directamente en el JavaScript.
- `firestore.rules` actualmente permite actualizar pedidos solo a administradores autenticados. El prototipo de repartidor no inicia sesión con Firebase Auth, por lo que no puede publicar coordenadas con esas reglas.

**No desplegar ni distribuir el prototipo actual de repartidor.** Las credenciales embebidas no constituyen autenticación segura.

## Contrato de datos compartido

Documento: `pedidos/{pedidoId}`

Campos existentes:
- `nombre`, `direccion`, `items`, `total`, `estado`
- `clienteLat`, `clienteLng` (opcionales)
- `timestamp`, `timestampMs`

Campos de entrega propuestos:
- `repartidorUid`: UID de Firebase Auth asignado por administración.
- `repartidorNombre`: nombre visible del repartidor.
- `deliveryLat`, `deliveryLng`: última ubicación GPS válida.
- `deliveryTs`: instante de la última actualización.
- `salidaMs`, `entregadoMs`: marcas de tiempo de estados.

Estados: `nuevo` → `preparando` → `en_camino` → `entregado`; cancelación solo por rol autorizado.

## Seguridad obligatoria antes de activar GPS

1. Cada repartidor debe iniciar sesión con Firebase Authentication; no usar usuarios/contraseñas fijos en el código.
2. Crear `repartidores/{uid}` desde un proceso administrativo confiable, con `activo: true`.
3. Las reglas deben permitir al repartidor leer solo pedidos asignados a su UID.
4. Las reglas deben permitirle actualizar únicamente ubicación y los cambios de estado autorizados, nunca precio, cliente, dirección o asignación.
5. El cliente solo debe poder leer el pedido mediante su identificador de seguimiento; no listar pedidos.
6. Probar primero en Firebase staging. No publicar cambios de reglas en producción sin validar todos los flujos.

## Preparación para APK separados

Mantener módulos y configuración compartidos, con dos variantes Android:
- `cliente` → paquete previsto `com.aureo.cliente`
- `repartidor` → paquete previsto `com.aureo.repartidor`

La variante cliente abre la experiencia de compra/seguimiento; la variante repartidor abre el flujo autenticado de entregas. La primera entrega puede ofrecer selector de perfil, pero los APK separados deben poder compilarse desde las mismas fuentes.

## Entornos

Staging y producción deben tener configuración Firebase independiente. Ningún cambio de reglas o credenciales debe copiarse entre proyectos automáticamente. Antes de generar APK, verificar el `projectId` y mostrar claramente si la compilación es de pruebas o producción.

## Limitación de GPS

La geolocalización web dentro de WebView puede dejar de actualizarse si Android suspende la aplicación o el usuario la cierra. Para seguimiento continuo con pantalla apagada, la variante Android del repartidor necesitará un servicio de ubicación en primer plano, permiso de notificación y los permisos de ubicación correspondientes; debe iniciarse explícitamente por el repartidor al comenzar una entrega y detenerse al finalizarla.


## Inspección adicional del código Android actual

- Android actual es un único módulo Gradle `:app`, namespace y applicationId `com.aureo.delivery`, versionName `1.1`.
- `MainActivity` abre por WebView la URL pública de GitHub Pages `https://villarruel449-eng.github.io/Aureo-/`; no empaqueta los HTML como assets locales.
- El manifiesto solicita permisos de ubicación precisa/aproximada, pero no declara servicio de ubicación en primer plano ni permisos de notificación. Por tanto, no garantiza seguimiento GPS con la app en segundo plano o pantalla apagada.
- El workflow de GitHub Actions actual compila un único APK debug y solo se dispara por push a `main` (o manualmente). No genera artefactos Cliente/Repartidor separados.
- El prototipo `delivery.html` escribe coordenadas `deliveryLat`/`deliveryLng` en Firestore del proyecto de producción `aureo-app-3b6f8`, usa una contraseña fija en el HTML y no usa Firebase Authentication. No debe instalarse ni utilizarse con pedidos reales hasta reemplazar esa autenticación y definir permisos de Firestore específicos.

## Próxima implementación pendiente (no desplegada)

1. Obtener la configuración Web de Firebase del proyecto de staging `aureo-staging-52143` desde Configuración del proyecto > Tus apps > SDK web. No se necesita ni se debe compartir un archivo de cuenta de servicio.
2. Implementar autenticación Firebase para repartidores y documentos `repartidores/{uid}` provisionados por administración.
3. Aplicar reglas mínimas por rol y probarlas en Emulator Suite o en staging antes de producción.
4. Añadir servicio Android de ubicación en primer plano para repartidor, con notificación visible y botón explícito para iniciar/finalizar la entrega.
5. Añadir productFlavors `cliente` y `repartidor` y compilar ambos APK desde el mismo repositorio. Mantener Firebase staging y producción como variantes de entorno separadas.
6. Actualizar GitHub Actions para construir y publicar ambos artefactos de pruebas; ejecutar instalación y prueba real con dos teléfonos antes de etiquetar un APK como listo.

No se modificaron las reglas de Firestore ni los HTML de producción durante esta inspección.


## Configuración web de Firebase STAGING recibida

El usuario proporcionó la configuración de la aplicación web del proyecto de pruebas. Identificadores confirmados:

- Firebase project ID: `aureo-staging-52143`
- Auth domain: `aureo-staging-52143.firebaseapp.com`
- Storage bucket: `aureo-staging-52143.firebasestorage.app`
- Messaging sender ID: `84589951409`
- Firebase web app ID: `1:84589951409:web:d9671cdb32b98c5c23e590`
- Analytics measurement ID: `G-42D21ZY337`

La configuración fue recibida, pero aún no está conectada a las páginas ni a las variantes Android. La clave web no se copia a este documento. La configuración de producción existente en `index.html` y `seguimiento.html` permanece sin cambios. El siguiente paso es crear rutas/páginas de staging aisladas y variantes de compilación que seleccionen explícitamente el proyecto correcto, y validar pedidos/autenticación/seguimiento en staging antes de cualquier cambio en producción.


## Primer corte implementado: páginas web aisladas de STAGING

Se añadieron dos archivos nuevos en la rama de trabajo:

- `index-staging.html`: copia del flujo de pedidos, configurada exclusivamente con el proyecto `aureo-staging-52143`.
- `seguimiento-staging.html`: copia del seguimiento, configurada exclusivamente con el mismo proyecto STAGING.
- Los enlaces generados desde la página de pedidos STAGING apuntan a `seguimiento-staging.html`.
- Se muestra una franja visible "ENTORNO DE PRUEBAS · STAGING".
- Se omitió el registro del service worker en la página STAGING para evitar que el caché PWA compartido interfiera con la versión de producción.
- `index.html` y `seguimiento.html` de producción no se modificaron.

## Revisión de reglas versionadas

El archivo `firestore.rules` de esta rama permite crear pedidos nuevos sin iniciar sesión, y permite leer un documento individual de pedido por su ID; reserva listar/actualizar/eliminar pedidos a administradores. Esto es compatible con el flujo básico de pedido y seguimiento de prueba, siempre que esas reglas estén instaladas en el proyecto STAGING. No se desplegaron reglas ni se verificó todavía la configuración activa de reglas en Firebase Console.

## URLs de archivos en la rama de desarrollo

- `https://github.com/villarruel449-eng/Aureo-/blob/feature/aureo-dual-app-foundation/index-staging.html`
- `https://github.com/villarruel449-eng/Aureo-/blob/feature/aureo-dual-app-foundation/seguimiento-staging.html`

Estas son vistas de código en GitHub, no enlaces de ejecución de GitHub Pages. La publicación web de esta rama y las pruebas reales contra Firebase STAGING siguen pendientes. No se modificó `main` ni producción.


## Segundo corte: compatibilidad de STAGING con las reglas compartidas

Se actualizaron las páginas aisladas para respetar el esquema de seguridad que el usuario compartió para Firestore STAGING:

### `index-staging.html`

- Añade captura y validación de teléfono de 13 dígitos con prefijo `549`.
- Añade selección de medio de pago con los valores permitidos por las reglas.
- Informa claramente que los medios electrónicos quedan pendientes: no hay integración de cobro real en este corte.
- Genera un token aleatorio de 256 bits con `crypto.getRandomValues`, codificado como 64 caracteres hexadecimales.
- Crea el documento privado `pedidos/{pedidoId}` y el documento público mínimo `seguimientos/{token}` mediante un único `writeBatch` atómico.
- El pedido guarda `trackingToken`, `medioPago` y el estado de pago inicial esperado por las reglas.
- El enlace de seguimiento contiene el token, no el ID del pedido.

### `seguimiento-staging.html`

- Escucha exclusivamente `seguimientos/{token}`.
- No intenta leer `pedidos/{pedidoId}`, que las reglas correctamente mantienen privado.
- Presenta el estado y la ubicación del repartidor cuando se publiquen `deliveryLat` y `deliveryLng`.
- Si el cliente compartió GPS, usa sus coordenadas como destino de ruta. Si no, muestra solamente la ubicación del repartidor, sin exponer dirección ni datos personales.

### Límites y verificaciones pendientes

- No se desplegaron reglas ni se modificó ningún archivo de producción.
- El código todavía necesita una prueba real en el proyecto STAGING con un pedido de prueba.
- La regla `getAfter` requiere que ambos documentos se creen en la misma operación atómica; el formulario ahora usa `writeBatch` para cumplirlo.
- Los pagos electrónicos no se procesan: se registran como `pendiente_pago`. No debe interpretarse como pago recibido.
- El seguimiento en vivo depende de que un repartidor autenticado, asignado y autorizado publique coordenadas en `seguimientos/{token}`; ese cliente Android/servicio GPS todavía no está implementado.
- Las páginas están en la rama de desarrollo y aún no están publicadas como URLs ejecutables de GitHub Pages.

