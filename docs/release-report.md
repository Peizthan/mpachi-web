# Informe del release candidate

## Alcance completado

- Se preparó el flujo de compra por transferencia manual con importes y formato de moneda adecuados para PYG y USD.
- Los pedidos, ítems, confirmaciones, cancelaciones y auditoría se gestionan mediante funciones protegidas de Supabase; las instrucciones de pago quedan guardadas en cada pedido.
- El contenido de las guías se separó de sus metadatos públicos y el acceso depende de un pedido pagado.
- Se simplificó el panel administrativo para pedidos, guías, ajustes bancarios y publicación de contenido.
- Se retiraron del código local la interfaz y las funciones de checkout/webhook de Stripe. Los datos históricos no se eliminan; la retirada remota está documentada por separado.
- Se actualizaron README, configuración de Supabase, guía operativa, guion de demostración y listas de verificación.

## Verificación local

| Comprobación | Resultado |
| --- | --- |
| `npm run lint` | Correcto |
| `npx tsc --noEmit -p tsconfig.app.json` | Correcto |
| `npm run build` | Correcto |
| `npm run test:unit` | Correcto: 3 pruebas |
| `git diff --check` | Correcto |
| `npm run test:db` | No ejecutado: no hay PostgreSQL local escuchando en `127.0.0.1:54322`; Docker no está disponible en este entorno |
| `npx supabase db lint --local` | No ejecutado por el mismo bloqueo de base local |

El build informa que los datos de Browserslist están desactualizados y que el bundle JavaScript principal supera 500 kB. No impidieron completar el build.

Los 19 assertions pgTAP están escritos, pero **no se consideran verificados** hasta correrlos contra una instancia local. Tampoco se verificaron en una base desechable las políticas, funciones, migración de contenido ni los asesores de seguridad de Supabase.

## Bloqueos y riesgos pendientes

1. **Historial remoto de migraciones:** el inventario facilitado termina en `20260422000300`; el repositorio contiene además `20260424000100`, `20260424000200` y `20261209000100`. Hay que comparar los efectos reales del remoto antes de aplicar o reparar el ledger. No ejecutar `supabase db push` ni `supabase migration repair` por defecto.
2. **Validación de base de datos:** ejecutar la migración y `npm run test:db` en Supabase local con Docker y luego en una copia restaurada/desposable del remoto. Resolver cualquier error antes de solicitar el release.
3. **Datos históricos:** revisar importes y monedas desconocidas y las guías con precio legado no USD. No inferir moneda ni reinterpretar `price_cents`.
4. **Aprobaciones de negocio:** confirmar precios, monedas, composición del pack, cuenta bancaria, beneficiario, WhatsApp y copy público. Probar desde un teléfono con cuentas sintéticas, sin transferir dinero.
5. **Stripe y despliegue:** coordinar sesiones pendientes, webhooks y secretos con quien administre Stripe. Durante la preparación local no se modificaron funciones remotas, secretos ni la base de producción.

## Estado

Este es un candidato para revisión, no una aprobación para producción. La publicación del frontend por sí sola no aplica las migraciones de Supabase. Revisar [production-release-checklist.md](./production-release-checklist.md) y [stripe-decommission-checklist.md](./stripe-decommission-checklist.md) antes de cambiar la base de datos o retirar Stripe.
