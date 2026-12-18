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
4. Ejecutar `npx wrangler secret put FIREBASE_SERVICE_ACCOUNT` y pegar el contenido completo del JSON cuando la terminal lo solicite. El secreto queda en Cloudflare, no en el repo.
5. Ejecutar `npx wrangler deploy`. Copiar la URL Worker que informa Wrangler.
6. Configurar esa URL como `AUREO_DELIVERY_API` en el portal del repartidor (variable indicada en el código). La URL debe ser HTTPS.
7. Revisar reglas Firestore para impedir que el cliente y repartidor puedan modificar directamente `estado=entregado`, `entregadoMs`, `codigoEntregaHash` e `intentosCodigoEntrega`. No desplegar reglas hasta revisar las reglas activas actuales.

## Importante
- El Worker está preparado para STAGING únicamente. No usarlo con producción.
- El hash SHA-256 de seis dígitos solo es defendible porque el hash queda inaccesible a clientes y la validación se hace en servidor; mantener estrictamente las reglas de lectura.
- El endpoint debe probarse con un repartidor autenticado y un pedido asignado antes de considerarlo operativo.
- El update del pedido usa precondición updateTime para evitar dobles confirmaciones concurrentes. El seguimiento se actualiza después; si falla esa segunda actualización, administración debe revisar la consistencia.
- La creación de la cuenta de servicio y la publicación requieren acciones dentro de tu cuenta Google Cloud/Cloudflare. No compartas claves privadas.
