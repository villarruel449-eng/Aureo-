# Configuración segura de Firebase para AUREO

Proyecto: `aureo-app-3b6f8`

> Importante: esta guía corresponde a la rama `aureo/estabilizacion-seguridad`. No publiques las reglas nuevas por separado mientras la web publicada siga usando el código anterior. El cambio de tienda, seguimiento, panel admin y reparto debe desplegarse de forma coordinada.

## 1. Administrador

1. En Firebase Console, elegí el proyecto `aureo-app-3b6f8`.
2. En **Authentication > Usuarios**, creá o verificá el usuario administrador con correo y contraseña seguros.
3. Copiá el UID de Authentication.
4. En **Firestore Database > Datos**, creá `admins/{UID}` y agregá el campo `rol` de tipo string con valor `admin`.
5. No compartas credenciales ni las guardes en el repositorio.

## 2. Crear una cuenta de repartidor

Para cada repartidor:

1. En **Authentication > Usuarios**, creá un usuario con correo y contraseña propios.
2. Copiá su UID.
3. En Firestore, creá `repartidores/{UID}`.
4. Agregá `activo` de tipo boolean con valor `true` y `nombre` de tipo string.
5. El repartidor ingresará en `delivery.html` con ese correo y contraseña. Ya no existe una contraseña compartida escrita en el código.
6. En el Panel administrador, abrí el pedido y usá **Asignar repartidor**. Pegá el UID exacto de la cuenta habilitada.

El repartidor solo puede consultar pedidos cuyo campo `repartidorUid` coincida con su propio UID. No puede consultar el historial general ni administrar franquicias.

## 3. Privacidad del seguimiento

Los pedidos completos permanecen en `pedidos/{pedidoId}` y requieren sesión administrativa o de repartidor asignado.

La tienda genera un token aleatorio de 256 bits y crea en un mismo batch:
- el pedido privado, con el campo `trackingToken`;
- un documento `seguimientos/{token}` con el ID del pedido, estado y coordenadas necesarias para el mapa.

El enlace contiene el token secreto. El seguimiento no muestra nombre, dirección escrita, productos ni importe. No compartas el enlace públicamente: funciona como una credencial de acceso al estado y ubicación del envío.

Las reglas también validan los productos, las cantidades máximas y el total usando los precios actuales de la tienda. Si se modifica un precio o se agrega un producto, actualizá en conjunto el catálogo de `index.html` y la función `validItemsAndTotal()` de `firestore.rules`.

## 4. Publicación coordinada de reglas

El archivo `firestore.rules` de esta rama cierra la lectura pública de pedidos, limita el listado de pedidos al administrador y al repartidor autenticado con consulta por UID, y permite leer un documento de seguimiento por token.

**No pegues estas reglas en Firebase mientras la web de `main` siga activa.** La versión anterior crea pedidos sin token y el seguimiento antiguo lee el documento privado. Si se aplican las reglas nuevas antes de publicar el código compatible, los pedidos antiguos y la creación de nuevos pedidos pueden fallar.

Antes de publicar:
1. Exportá o respaldá los datos existentes de `pedidos`, `franquicias`, `admins` y cualquier otra colección utilizada.
2. Coordiná la actualización de GitHub Pages y la publicación de reglas en una misma ventana de mantenimiento.
3. Creá y probá al menos una cuenta admin y una cuenta de repartidor.
4. Probá un pedido nuevo completo: creación, cambio de estado, asignación, GPS y seguimiento.
5. Probá que una ventana privada sin sesión no pueda leer `pedidos`, y que un repartidor no pueda leer pedidos ajenos.
6. Conservá las reglas anteriores como respaldo hasta verificar el funcionamiento.

Las reglas nuevas no borran documentos, pero sí cambian quién puede leerlos y modificarlos. Los enlaces antiguos basados en el ID del pedido dejarán de servir cuando se cierre el acceso público; los pedidos históricos seguirán disponibles desde el panel administrativo.

## 5. Verificación final

- Administrador: inicia sesión con Firebase Authentication y tiene documento `admins/{UID}`.
- Repartidor: inicia sesión con Firebase Authentication y tiene documento `repartidores/{UID}` con `activo: true`.
- La asignación se guarda en el pedido como `repartidorUid`.
- No habilites lectura/escritura pública general.
- No borres documentos existentes para solucionar errores de permisos.
