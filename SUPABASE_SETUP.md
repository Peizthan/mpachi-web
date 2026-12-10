# Configuración local de Supabase

Esta guía es únicamente para desarrollo y pruebas locales. No enlaces la CLI a producción ni uses credenciales de producción para ejecutar pruebas.

## Requisitos

- Node.js 20 o posterior.
- Docker Desktop instalado y en ejecución.
- Dependencias instaladas con `npm install`.

## Iniciar el entorno aislado

```powershell
npx supabase start
npx supabase status
```

Configura un archivo ignorado `.env.local` con el URL local y la clave anon local que muestre `supabase status`. No incluyas una clave `service_role` en el frontend. Si no está disponible Docker, detén las pruebas de integración; nunca las sustituyas por la base remota.

Para reconstruir la base local desde cero, usa únicamente:

```powershell
npx supabase db reset
```

Este comando aplica las migraciones locales y `supabase/seed.sql`. El seed contiene guías sintéticas y deja vacíos los datos bancarios, por lo que las solicitudes de compra permanecen bloqueadas hasta configurar datos exclusivamente de prueba en el entorno local.

## Verificaciones locales

```powershell
npm run lint
npx tsc --noEmit -p tsconfig.app.json
npm run build
npm run test:unit
npm run test:db
```

Los tests de `supabase/tests/secure_manual_sales.test.sql` comprueban privilegios, RLS y autorización básica de RPC. Para pruebas manuales de compra, usa solo la base local, usuarios sintéticos e instrucciones de transferencia ficticias claramente identificadas como datos de prueba. No compartas enlaces a una cuenta real ni uses comprobantes reales.

## Estado remoto y migraciones

El inventario remoto restaurado informó que el proyecto está activo y saludable, pero su historial registra migraciones solo hasta `20260422000300_page_content_and_discounts`. El repositorio también contiene `20260424000100_backfill_missing_profiles.sql` y `20260424000200_fix_profiles_rls_recursion.sql`, además de la nueva migración de seguridad. No ejecutes `supabase db push`, `migration repair`, SQL manual, seed ni cambios de datos remotos hasta que el dueño y la auditoría de infraestructura comparen el esquema real con los efectos de esas migraciones y aprueben un procedimiento.

Consulta la [lista de verificación de producción](docs/production-release-checklist.md). La retirada remota de Stripe tiene su propia [lista de aprobación](docs/stripe-decommission-checklist.md) y no forma parte de la migración local.
