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
