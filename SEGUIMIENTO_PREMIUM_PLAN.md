# AUREO — Plan de pruebas de Seguimiento Premium y confirmación de entrega

Rama de trabajo: `aureo/pruebas`  
Base: `release/play-store`

## Objetivo

Completar una experiencia de seguimiento para el cliente y exigir un código de un solo uso para confirmar cada entrega. Todo cambio se prueba aquí; no se publica automáticamente.

## Auditoría inicial (2026-12-06)

- La tienda crea el pedido y el documento público de seguimiento en un batch.
- El checkout actual no tiene integración de pagos ni un estado de pago verificado. El ticket se deriva a WhatsApp.
- La página de seguimiento ya muestra estado y ubicación del repartidor, pero calcula minutos con distancia en línea recta y velocidad fija; no es ETA de ruta/ tráfico.
- El mapa solo aparece si el documento de seguimiento contiene coordenadas del cliente y del repartidor.
- La página del repartidor hoy permite marcar el pedido como entregado directamente, sin código.
- Las reglas actuales permiten al repartidor asignado cambiar el estado a entregado. Esto debe cambiarse junto con la validación segura.
- Los HTML de esta rama todavía inicializan Firebase con el proyecto de producción `aureo-app-3b6f8`. Por eso no se debe usar esta rama para pedidos de prueba hasta cambiar la configuración a staging y verificar las reglas/autenticación de staging.

## Diseño funcional aprobado para implementar

1. El pedido se crea como pendiente de pago.
2. El código de entrega no se crea ni se muestra hasta que un administrador o proveedor de pagos confirme el pago.
3. El código será aleatorio, de seis dígitos, de un solo uso y almacenado como hash en el servidor.
4. El cliente lo verá únicamente en su seguimiento privado después de la confirmación del pago.
5. El repartidor ingresará el código en su panel al entregar.
6. Una función de servidor validará el código, el repartidor asignado, el estado del pedido y los intentos; solo entonces marcará pedido y seguimiento como entregados.
7. El enlace público de seguimiento nunca expondrá el código, su hash ni datos privados del pedido.
8. Se registrarán fecha/hora de confirmación y el repartidor que completó la entrega.
9. El seguimiento mostrará progreso y ubicación en vivo; la ruta/ETA avanzada solo se anunciará como estimada cuando haya un servicio de rutas configurado.

## Condiciones técnicas antes de habilitar pruebas

- Separar configuración de Firebase de prueba y producción en todos los HTML y Android WebView.
- Confirmar que Authentication, Firestore y las reglas estén configurados en el proyecto staging.
- Añadir Firebase Cloud Functions (o backend equivalente) para crear y validar códigos de forma confiable.
- Definir cómo se confirma el pago: integración automática con proveedor o confirmación manual del administrador.
- Añadir pruebas automatizadas para código correcto, incorrecto, expirado/reutilizado, intentos excesivos, repartidor no asignado y transición de estado inválida.

## Seguridad y publicación

- No desplegar reglas, funciones ni sitio público desde esta rama.
- No hacer merge a `main` ni publicar APK/AAB hasta completar pruebas y aprobación expresa.
- La versión de producción conserva sus datos y configuración hasta la publicación coordinada.
