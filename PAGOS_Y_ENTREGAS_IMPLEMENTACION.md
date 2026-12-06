# Pagos y confirmación de entrega — AUREO PRUEBAS

## Medios de pago registrados en el checkout

- Mercado Pago
- Tarjeta de débito o crédito (a través de una pasarela compatible)
- Transferencia bancaria
- Otras billeteras digitales
- Efectivo contraentrega

El checkout registra la elección y el estado inicial, pero no afirma que un pago digital se haya cobrado. Los pagos digitales nacen como `pendiente_pago`; el efectivo contraentrega nace como `pendiente_cobro_contraentrega`.

## Estados de pago previstos

`pendiente_pago`, `pago_en_revision`, `pagado`, `pago_rechazado`, `pendiente_cobro_contraentrega`, `cobrado`.

En esta versión, el administrador puede verificar manualmente una operación digital con una referencia comprobable. La conexión real con Mercado Pago, bancos, tarjetas y billeteras requiere las cuentas comerciales, credenciales privadas, webhooks firmados y pruebas que solo podrán completarse cuando estén disponibles.

## PIN de entrega

1. El administrador verifica un pago digital o el repartidor registra el efectivo recibido.
2. Cuando el pedido está en camino y el pago está confirmado, el administrador emite un PIN aleatorio de seis dígitos.
3. El PIN se comunica al cliente por WhatsApp desde el panel de administración. El administrador debe confirmar el envío en WhatsApp.
4. El repartidor ingresa el PIN en su aplicación.
5. Una función de servidor valida asignación, pago, vencimiento, intentos y uso único. Solo esa función cambia el pedido a `entregado` y actualiza el seguimiento.

El PIN no se almacena en el pedido ni en el documento público de seguimiento. Se guarda un hash con sal en `deliverySecrets/{pedidoId}`, colección denegada a clientes y repartidores. El código vence a las dos horas y admite hasta cinco intentos.

## Seguridad y límites actuales

- Las reglas Firestore impiden que clientes, repartidores y panel web marquen directamente una entrega como completada.
- El servidor usa Firebase Admin para efectuar la confirmación luego de validar el PIN.
- La colección de secretos queda bloqueada por la regla general de denegación.
- No se ha desplegado ninguna función ni regla a Firebase.
- No se han conectado pasarelas reales, cuentas bancarias, credenciales privadas ni webhooks.
- No se han hecho cobros reales ni envíos reales de WhatsApp desde una cuenta comercial.

## Qué queda para más adelante

- Copiar la configuración web real del proyecto `aureo-staging-52143`.
- Desplegar funciones y reglas únicamente en STAGING, después de aprobar todas las pruebas.
- Configurar las cuentas de cobro y webhooks oficiales.
- Probar pagos, reembolsos, pagos rechazados y contracargos en sandbox.
- Confirmar la recepción del PIN y el circuito completo en dispositivos reales.
- Recién después de la aprobación expresa, preparar el pase a producción.
