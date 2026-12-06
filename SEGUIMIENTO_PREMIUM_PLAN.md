# AUREO — Plan de trabajo desde el contexto actual

Rama de trabajo: `aureo/pruebas`  
Base: `release/play-store`

## Criterio de trabajo

El titular del proyecto actualmente está privado de su libertad. Por eso, priorizamos tareas que se puedan realizar remotamente desde GitHub y que no requieran trámites presenciales, cuentas bancarias, dispositivos físicos, acuerdos comerciales ni validaciones externas. El objetivo es dejar AUREO lo más preparado posible para que, al recuperar la libertad, solo resten los retoques operativos y las activaciones que necesariamente requieran su intervención.

No se publicará nada automáticamente. Todo avance se desarrolla y verifica en esta rama de prueba; producción queda intacta hasta aprobación expresa.

## Pagos: todos los medios

Diseñar una capa de pagos extensible, sin casarse con un único proveedor:

- Mercado Pago: checkout/link y confirmación automática mediante webhook cuando se habilite la cuenta.
- Transferencia bancaria: instrucciones y referencia de pago; conciliación/confirmación por administrador al principio, automatizable si el banco/proveedor lo permite.
- Tarjetas de débito y crédito: mediante proveedor habilitado (por ejemplo, Mercado Pago u otro adquirente disponible).
- Efectivo al recibir: el repartidor registra el cobro; el cliente confirma recepción con su código de entrega.
- Billeteras y otros medios locales: sumar mediante proveedores compatibles sin rehacer el flujo de pedidos.

Estados separados y explícitos: `pendiente_pago`, `pago_en_revision`, `pagado`, `pago_rechazado`, `pendiente_cobro_contraentrega`, `cobrado`. No confiar en una pantalla de retorno del proveedor como prueba de pago; para pagos digitales debe existir confirmación verificable del servidor/webhook o confirmación manual administrativa auditada.

## Código de confirmación de entrega

- Código aleatorio de 6 dígitos, único por pedido, de un solo uso y con vencimiento.
- Nunca incluir código ni hash en el documento público de seguimiento.
- Para pagos digitales, emitir/habilitar el código solo después de confirmar el pago.
- Para efectivo contraentrega, el repartidor registra primero que recibió el dinero y el sistema habilita la confirmación final; el cliente dicta el código para cerrar la entrega.
- El repartidor no puede leer el código desde su panel.
- Validación en backend (Cloud Functions o servidor), no en JavaScript del navegador.
- Verificar pedido, repartidor asignado, estado válido, expiración y límite de intentos. Registrar fecha/hora y UID del repartidor.
- El repartidor no podrá marcar `entregado` directamente desde Firestore.

## Seguimiento Premium

- Estados visibles: recibido, confirmado, preparando, listo, en camino y entregado.
- Posición del repartidor en vivo durante el trayecto y hora de última actualización.
- Mapa solo cuando existan coordenadas válidas del cliente y repartidor.
- Ruta y ETA avanzada solo después de configurar y probar un proveedor de mapas/rutas. No prometer tráfico en vivo si no está implementado.
- El token del enlace es una credencial privada: no exponer nombre, dirección completa, importes ni datos de pago.

## Auditoría técnica inicial

- El checkout actual crea pedido y seguimiento y envía ticket por WhatsApp; no tiene integración de pagos ni verificación de pago.
- El checkout puede solicitar ubicación del cliente, pero si no la obtiene el mapa de ruta no aparece.
- La página de seguimiento estima minutos con distancia en línea recta y velocidad fija, no ruta real.
- El panel de repartidor hoy permite marcar entregado sin código.
- Las reglas actuales permiten que el repartidor asignado cambie el estado a entregado; esto debe cerrarse al incorporar backend.
- Los HTML revisados todavía usan Firebase de producción `aureo-app-3b6f8`. Antes de probar pedidos hay que separar toda la configuración a staging `aureo-staging-52143`, incluidas tienda, admin, historial, franquicias, seguimiento y delivery.
- Android WebView actualmente carga GitHub Pages de producción. La app Android de prueba debe apuntar a un preview de prueba o a los assets empaquetados de la rama de pruebas; nunca a producción por accidente.

## Trabajo que sí se puede adelantar ahora

1. Separar configuraciones de prueba y producción de manera explícita, sin publicar reglas ni modificar datos reales.
2. Diseñar el modelo de datos de pedidos, pagos, estados y auditoría.
3. Preparar backend y reglas para confirmación de pago y código de entrega.
4. Implementar la interfaz del cliente, repartidor y administrador.
5. Agregar pruebas automatizadas: pago confirmado/no confirmado, código correcto/incorrecto, vencido/reutilizado, intentos excesivos, repartidor no asignado y transiciones inválidas.
6. Preparar documentación paso a paso para activar proveedores de pago, claves restringidas de mapas, cuentas y publicación cuando sea posible.

## Tareas que quedan para cuando el titular pueda intervenir desde fuera

- Abrir/validar cuentas comerciales y de cobro, completar KYC y vincular cuenta bancaria.
- Aportar credenciales privadas de proveedores (guardadas como secretos, nunca en el repositorio).
- Verificar medios de pago reales y hacer una transacción de prueba con autorización.
- Probar GPS/mapas en teléfonos reales y la operación con repartidores.
- Definir cuenta receptora, política de devoluciones, comprobantes y datos fiscales/comerciales.
- Aprobar expresamente el paso a producción y la publicación en Play Store.

## Regla de seguridad

No desplegar reglas, funciones ni sitio público desde esta rama. No hacer merge a `main`, no publicar APK/AAB y no modificar Firebase de producción sin pruebas completas y aprobación expresa.
