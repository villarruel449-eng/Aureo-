# Configuración segura de Firebase para Aureo

Proyecto: `aureo-app-3b6f8`

## 1. Activar el acceso de administradores
1. Abrí Firebase Console y elegí el proyecto `aureo-app-3b6f8`.
2. Entrá en **Authentication > Comenzar > Método de acceso**.
3. Activá **Correo electrónico/contraseña** y guardá.
4. En **Authentication > Usuarios**, agregá un usuario administrador con un correo tuyo y una contraseña segura. No compartas la contraseña en el repositorio ni en el chat.
5. Abrí ese usuario y copiá su **UID**.

## 2. Autorizar ese UID en Firestore
1. Entrá en **Firestore Database > Datos**.
2. Creá una colección llamada `admins`.
3. Como ID del documento usá exactamente el UID del usuario creado en Authentication.
4. Agregá un campo de texto `rol` con valor `admin`.

No crees el documento con un ID inventado. La app y las reglas verifican el UID autenticado.

## 3. Publicar las reglas
1. En **Firestore Database > Reglas**, reemplazá las reglas actuales por el contenido completo de `firestore.rules` de este repositorio.
2. Revisá que sea el proyecto `aureo-app-3b6f8`.
3. Tocá **Publicar**.

Las reglas propuestas permiten crear pedidos nuevos desde la tienda, consultar un pedido individual mediante su enlace de seguimiento y reservan el listado/historial, los cambios de pedidos y toda la colección de franquicias a administradores autenticados.

## 4. Entrar a Aureo
En Panel y Red, iniciá sesión con el correo y la contraseña del usuario creado en Firebase Authentication. Ya no se usa el usuario local compartido que estaba escrito en el código.

## Importante
- No habilites lectura/escritura pública para toda la base.
- No borres documentos de `pedidos` ni de `franquicias`.
- Antes de publicar reglas, comparalas con las reglas que ya usa el proyecto y hacé una copia. Si hay otras colecciones legítimas, integrá sus permisos específicos; la regla final de cierre las bloqueará.
