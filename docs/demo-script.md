# Guion de demostración

Duración sugerida: 5 minutos. Ejecuta la demostración únicamente con Supabase local, usuarios sintéticos y datos de prueba. No uses la base restaurada, cuentas bancarias reales ni comprobantes de clientes.

1. **Catálogo público (45 s):** abre la página en una ventana sin sesión, desplázate a las guías y abre una ficha desde su tarjeta. Muestra que título, descripción y precio provienen del catálogo.
2. **Autenticación (45 s):** pulsa **Solicitar compra**. Muestra el regreso a la guía seleccionada después de iniciar sesión.
3. **Solicitud y transferencia (60 s):** configura temporalmente valores claramente sintéticos en Ajustes locales. Crea un pedido y muestra número, producto, monto, moneda, instrucciones y estado pendiente.
4. **WhatsApp (30 s):** inspecciona el mensaje prellenado; contiene solo número de pedido, producto y monto. No lo envíes a un contacto real.
5. **Confirmación del administrador (60 s):** abre el panel admin en la misma base local. Explica que Pachi debe verificar el ingreso en el banco antes de confirmar. En esta demo, usa el diálogo de confirmación solo como acción de prueba.
6. **Acceso (45 s):** vuelve a la cuenta de prueba y muestra la guía habilitada en **Mis guías**. Indica que un segundo usuario sin compra no puede leer ese contenido, incluso consultando la API directamente.
7. **Cierre (15 s):** aclara que la demo usa datos sintéticos, que no hay integración bancaria automática y que precios, contenido, datos bancarios y textos profesionales esperan aprobación de la clienta.

Al terminar, descarta el entorno local de prueba. Nunca copies las instrucciones ficticias a producción.
