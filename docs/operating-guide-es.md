# Guía de operación para Pachi

El panel funciona desde el teléfono. Inicia sesión con la cuenta administradora y abre **Panel administrativo**.

## Inicio

Revisa cuántas transferencias están pendientes y las ventas confirmadas del mes. Los ingresos se muestran separados por moneda; no sumes guaraníes y dólares entre sí.

## Pedidos

1. Abre **Pedidos** y revisa el número de pedido, producto, cliente, monto y moneda.
2. Verifica en la cuenta bancaria que recibiste el monto exacto indicado. Un mensaje o una captura enviada por WhatsApp no confirma el pago.
3. Si hace falta, contacta a la persona desde el enlace de WhatsApp de la fila.
4. Pulsa **Confirmar pago recibido** solo después de comprobar el movimiento bancario y confirma el diálogo.
5. El acceso a las guías incluidas se activa junto con la confirmación. No hace falta asignar permisos por separado.
6. Usa **Cancelar** solo para pedidos pendientes que no deban continuar. Los pedidos confirmados no se pueden cancelar desde esta acción.

La persona compradora ve el estado **Pendiente de confirmación** y puede enviar el comprobante por WhatsApp. No se envían contraseñas, datos de cuenta ni información clínica en ese mensaje.

## Guías

- Crea y edita borradores; el contenido completo solo lo ve una persona administradora o alguien con acceso pagado.
- Ingresa el precio aprobado en la unidad principal de la moneda: por ejemplo, un monto entero en PYG. No ingreses centavos para guaraníes.
- Los `price_cents` históricos en USD conservan su interpretación anterior. Si una guía antigua usa otra moneda y no tiene precio explícito nuevo, revisa el monto antes de publicarla.
- Para un pack, escribe `pack` en **Categoría** y marca las guías individuales publicadas que realmente incluye. El pack no se ofrece si la selección está vacía o contiene guías inactivas.
- Despublica o desactiva para dejar de aceptar pedidos nuevos. **Archivar** conserva contenido, historial y accesos anteriores.

No publiques precios, contenido, inclusión de packs ni textos profesionales hasta que estén aprobados.

## Ajustes

- Completa WhatsApp, banco, titular, cuenta o alias e instrucciones solo con datos confirmados por la dueña.
- Si faltan el número de WhatsApp o cualquiera de los datos bancarios, la tienda muestra un aviso y bloquea nuevas solicitudes.
- En **Contenido de la página**, cada texto tiene una casilla para publicarlo. Los textos biográficos y de consultas comienzan ocultos porque requieren aprobación. El blog se mantiene oculto mientras no tenga artículos listos.
- No copies secretos, contraseñas, comprobantes ni datos privados en los textos públicos.

Si algo no carga, anota el mensaje y contacta al responsable técnico. No uses Supabase, GitHub o Vercel para resolver tareas cotidianas.
