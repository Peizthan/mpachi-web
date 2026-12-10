# Retirada remota de Stripe — requiere aprobación

Esta lista describe trabajo futuro de la dueña/coordinador. No se ejecutó ninguna acción remota como parte de esta implementación local.

1. **Pausar nuevas sesiones de checkout:** revisar los enlaces y clientes que todavía puedan invocar `create-checkout-session`; bloquear nuevas ventas de forma coordinada y confirmar que no quedan puntos de entrada públicos.
2. **Revisar sesiones pendientes:** en Stripe, buscar sesiones abiertas, pagos en proceso, reintentos, disputas y reembolsos. Resolverlas y registrar los pedidos asociados antes de cambiar webhooks o funciones.
3. **Conciliar el historial:** exportar y respaldar identificadores Stripe, órdenes, importes, monedas, estados y registros necesarios para soporte y contabilidad. No borrar columnas o datos históricos de Supabase.
4. **Coordinar webhooks:** identificar eventos en cola/reintentos y establecer con el responsable de Stripe el momento de desactivar `stripe-webhook`. Mantener una vía de reconciliación hasta confirmar que los eventos pendientes fueron procesados.
5. **Retirar funciones desplegadas:** con aprobación, retirar `create-checkout-session` y luego `stripe-webhook`, verificando que el nuevo flujo manual funciona y que ninguna versión del frontend los invoca.
6. **Retirar secretos:** solo después de comprobar que las funciones ya no existen ni están referenciadas, eliminar `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` y cualquier secreto específico de Stripe. No eliminar claves generales de Supabase ni credenciales de otros servicios.
7. **Verificación posterior:** revisar logs, errores de checkout, pagos entrantes y capacidad de soporte. Conservar los datos financieros históricos y documentar fecha, responsable y autorizaciones.

No deshabilitar webhooks externos, eliminar funciones desplegadas ni borrar secretos sin autorización explícita de la dueña. La lista no sustituye la revisión financiera ni legal.
