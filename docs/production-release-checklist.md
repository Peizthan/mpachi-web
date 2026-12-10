# Lista de verificación para producción

**No ejecutar durante la preparación del release candidate.** Requiere revisión y autorización explícita de la dueña después de la auditoría integrada.

## 1. Respaldar y conciliar

- Confirmar proyecto y organización correctos con la dueña; no usar credenciales pegadas en el repositorio.
- Crear y verificar respaldos recientes de base de datos, Auth y Storage; conservarlos cifrados y fuera de este repositorio.
- Registrar conteos e identificadores de perfiles, guías, contenido, pedidos, ítems, ajustes, contenido de página, descuentos, logs y objetos de Storage.
- Probar restauración del respaldo en un entorno desechable antes de cualquier cambio.
- Revisar órdenes y valores históricos con `currency` nula o desconocida y reportarlos; no inferir USD/PGY ni sumar monedas distintas.
- Revisar guías antiguas con moneda distinta de USD y `price_amount` nulo. No reinterpretar `price_cents`.

## 2. Resolver el historial de migraciones

El inventario restaurado indicó que el remoto registra migraciones hasta `20260422000300_page_content_and_discounts`. En el repositorio, después aparecen:

- `20260424000100_backfill_missing_profiles.sql`
- `20260424000200_fix_profiles_rls_recursion.sql`
- `20261209000100_secure_manual_sales.sql`

Antes de aplicar algo, comparar el esquema y los efectos remotos con el contenido de cada SQL, incluidos perfiles, funciones, políticas y triggers. Confirmar con el auditor qué migraciones ya fueron aplicadas de hecho aunque falte su registro.

**No ejecutar `supabase db push` ni `supabase migration repair` para “arreglar” el ledger por defecto.** Si hay discrepancia, documentar la decisión del dueño, el orden exacto, el mecanismo de aplicación y cómo abortar/recuperar. No marcar una migración como aplicada sin demostrar que sus efectos existen.

## 3. Revisar la nueva migración

- Revisión independiente de `20261209000100_secure_manual_sales.sql` y de los tests pgTAP.
- Aplicación y tests completos en Supabase local con Docker, luego en una copia restaurada/desposable del remoto.
- Verificar preservación del contenido antiguo en `guide_content`, de órdenes y de identificadores Stripe históricos.
- Revisar privilegios, RLS, resultados de asesores de seguridad y consultas directas a REST/Storage.
- Confirmar que no se filtra el contenido pagado a visitantes, usuarios sin compra o cuentas distintas.
- Confirmar que el pack tiene una lista de guías aprobada y que los precios/códigos de moneda fueron validados.
- Confirmar que los importes históricos sin moneda identificable permanecen sin moneda inferida.

## 4. Aprobaciones de negocio

- Aprobar cada precio, moneda, precio PYG entero y composición del pack.
- Aprobar instrucciones bancarias, beneficiario, cuenta/alias y WhatsApp.
- Aprobar biografía, experiencia, duración, honorarios y disponibilidad de consultas usando la casilla de publicación.
- Revisar el texto corregido de las guías y el copy público completo.
- Probar desde teléfono real con cuentas sintéticas, sin enviar dinero ni comprobantes.

## 5. Operaciones de release

Solo después de la autorización: aplicar la secuencia aprobada, repetir conteos y pruebas de seguridad, validar Auth y Storage, configurar variables públicas de frontend y ejecutar la prueba final integrada. La publicación a GitHub/Vercel y cualquier cambio remoto requieren autorización separada.

Stripe tiene un procedimiento remoto separado en [stripe-decommission-checklist.md](./stripe-decommission-checklist.md). No retirar sus funciones o secretos hasta completar esa coordinación.
