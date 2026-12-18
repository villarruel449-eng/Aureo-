# AUREO · Servicio de validación de entrega (STAGING)

Este servicio permite mantener Firebase en Spark: la validación corre en Cloudflare Workers y usa una cuenta de servicio de Firebase guardada como secreto de Cloudflare. No se guardan claves privadas en GitHub.

## Qué hace
- Verifica el ID token de Firebase Auth (proyecto STAGING).
- Exige que repartidores/{uid}.activo sea true y que pedidos/{pedidoId}.repartidorUid coincida con el UID autenticado.
- Comprueba el SHA-256 del código de seis dígitos, limita a cinco intentos y cambia el pedido a entregado.
- Nunca devuelve el hash ni el código al repartidor.

## Preparación en Cloudflare (no subir secretos al repositorio)
1. Crear una cuenta Cloudflare y abrir Workers & Pages.
2. En este directorio ejecutar: `npm install`.
3. Crear una cuenta de servicio en Google Cloud IAM para el proyecto `aureo-staging-52143`, con permiso mínimo de lectura/escritura de Firestore (Firestore User). Descargar su JSON y guardarlo localmente; NO enviarlo por WhatsApp, GitHub ni ChatGPT.
4. En Cloudflare, abrir el Worker `aureo-delivery-staging` → Configuración → Variables y secretos de runtime → Producción → Agregar → Secreto. Nombre: `FIREBASE_SERVICE_ACCOUNT`. Valor: contenido completo del JSON de la cuenta de servicio. Guardarlo como secreto, nunca como variable normal ni en GitHub. No enviar ese JSON por chat.
5. Cloudflare debe desplegar automáticamente al recibir el commit de la rama `feature/aureo-driver-foundation`. Comprobar el endpoint GET `/health`; debe responder con `ok: true`, `service: aureo-delivery-staging` y `status: online`.
6. Configurar esa URL como `AUREO_DELIVERY_API` en el portal del repartidor (variable indicada en el código). La URL debe ser HTTPS.
7. Revisar y publicar las reglas `firestore.rules` de esta rama en Firebase Console → Firestore Database → Reglas, solo después de comparar con las reglas activas. Estas reglas permiten al repartidor consultar solo pedidos asignados, crear/actualizar GPS y evitan que cliente o repartidor lean el código privado o marquen una entrega como completada.

## Importante
- El Worker está preparado para STAGING únicamente. No usarlo con producción.
- El hash SHA-256 de seis dígitos solo es defendible porque el hash queda inaccesible a clientes y la validación se hace en servidor; mantener estrictamente las reglas de lectura.
- El endpoint debe probarse con un repartidor autenticado y un pedido asignado antes de considerarlo operativo.
- El update del pedido usa precondición updateTime para evitar dobles confirmaciones concurrentes. El seguimiento se actualiza después; si falla esa segunda actualización, administración debe revisar la consistencia.
- La creación de la cuenta de servicio y la publicación requieren acciones dentro de tu cuenta Google Cloud/Cloudflare. No compartas claves privadas.
