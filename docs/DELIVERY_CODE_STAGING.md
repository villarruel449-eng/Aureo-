# Confirmación de entrega por código — STAGING

## Flujo
1. El formulario genera un código aleatorio de seis dígitos con Web Crypto.
2. Guarda únicamente el SHA-256 del código en `pedidos/{pedidoId}.codigoEntregaHash`; el cliente lo ve una sola vez al confirmar el pedido.
3. El repartidor autenticado ingresa el código.
4. La callable `confirmDelivery` comprueba identidad, `repartidores/{uid}.activo`, asignación del pedido, código y límite de cinco intentos.
5. Solo la función, usando Admin SDK, cambia el pedido y el documento `seguimientos/{token}` a `entregado`, y elimina el hash.

## Despliegue limitado a STAGING
Este repositorio incluye `.firebaserc` apuntando por defecto a `aureo-staging-52143`. No contiene configuración de despliegue de reglas Firestore.

Desde la raíz del repositorio, con Firebase CLI y permisos de despliegue:
```sh
cd functions
npm install
cd ..
firebase deploy --only functions:confirmDelivery --project aureo-staging-52143
```

No ejecutar `firebase deploy --only firestore:rules` ni desplegar funciones a producción como parte de esta prueba.

## Requisitos de prueba
- Habilitar Firebase Authentication (Email/Password) en STAGING.
- Crear usuario de repartidor y documento `repartidores/{UID}` con `activo: true` desde un entorno administrativo confiable.
- Asignar un pedido al campo `repartidorUid` con el UID exacto.
- Las reglas activas de STAGING deben permitir la creación del campo `codigoEntregaHash` y `intentosCodigoEntrega` en el documento del pedido. La función usa Admin SDK para confirmar entrega y no requiere que el cliente repartidor escriba el estado final.
- El cliente debe conservar el código mostrado al crear el pedido; no se almacena en texto plano ni se puede recuperar desde la pantalla pública de seguimiento.

La prueba todavía no está desplegada. Los pedidos existentes creados antes de este cambio no tienen hash y no admiten confirmación por código.
