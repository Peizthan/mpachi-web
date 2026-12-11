import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Landmark, Loader2, MessageCircle, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import Navigation from '@/components/Navigation';
import { useAuthContext } from '@/context/AuthContext';
import { useStoreGuides } from '@/hooks/useStoreGuides';
import { formatCurrencyAmount, resolveGuidePrice } from '@/lib/currency';
import { supabase } from '@/supabaseClient';

interface PaymentInstructions {
  whatsapp_number: string | null;
  bank_name: string | null;
  beneficiary_name: string | null;
  account_number: string | null;
  account_number_usd: string | null;
  payment_instructions: string | null;
}

interface PendingOrder {
  id: string;
  order_number: string;
  product_name_snapshot: string;
  total_amount: number;
  currency: string;
  bank_name_snapshot: string | null;
  bank_beneficiary_snapshot: string | null;
  bank_account_snapshot: string | null;
  bank_instructions_snapshot: string | null;
  whatsapp_number_snapshot: string | null;
}

const Store = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuthContext();
  const { guides, loading, error } = useStoreGuides();
  const [instructions, setInstructions] = useState<PaymentInstructions | null>(null);
  const [instructionsLoading, setInstructionsLoading] = useState(true);
  const [instructionsError, setInstructionsError] = useState<string | null>(null);
  const [order, setOrder] = useState<PendingOrder | null>(null);
  const [requestingProductId, setRequestingProductId] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const examplesOnly = guides.length > 0 && guides.every((guide) => guide.example);
  const selectedProductId = searchParams.get('product');

  const purchaseConfigured = Boolean(
    instructions?.whatsapp_number?.trim() &&
      instructions.bank_name?.trim() &&
      instructions.beneficiary_name?.trim() &&
      (instructions.account_number?.trim() || instructions.account_number_usd?.trim()),
  );
  const orderInstructions = order
    ? {
        whatsapp_number: order.whatsapp_number_snapshot,
        bank_name: order.bank_name_snapshot,
        beneficiary_name: order.bank_beneficiary_snapshot,
        account_number: order.bank_account_snapshot,
        payment_instructions: order.bank_instructions_snapshot,
      }
    : instructions;
  const orderPaymentConfigured = Boolean(
    orderInstructions?.whatsapp_number?.trim() &&
      orderInstructions.bank_name?.trim() &&
      orderInstructions.beneficiary_name?.trim() &&
      orderInstructions.account_number?.trim(),
  );
  const whatsappUrl = useMemo(() => {
    if (!order) return null;
    const snapshot = order.whatsapp_number_snapshot?.replace(/\D/g, '');
    const phone = snapshot || instructions?.whatsapp_number?.replace(/\D/g, '');
    if (!phone || !/^[1-9]\d{7,14}$/.test(phone)) return null;
    const isTest = order.bank_name_snapshot?.startsWith('SIMULACIÓN');
    const message = [
      isTest
        ? `PRUEBA · Pedido ${order.order_number} sin transferencia real.`
        : `Hola, Pachi. Quiero enviar el comprobante del pedido ${order.order_number}.`,
      `Producto: ${order.product_name_snapshot}.`,
      `Monto: ${formatCurrencyAmount(order.total_amount, order.currency)}.`,
    ].join('\n');
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }, [order, instructions?.whatsapp_number]);

  useEffect(() => {
    const loadInstructions = async () => {
      try {
        const { data, error: fetchError } = await supabase.rpc('get_transfer_accounts');
        if (fetchError) {
          setInstructionsError('No se pudieron cargar las instrucciones de pago. Intenta nuevamente más tarde.');
          return;
        }

        const rows = data as PaymentInstructions[] | null;
        setInstructions(rows?.[0] ?? null);
      } catch {
        setInstructionsError('No se pudieron cargar las instrucciones de pago. Intenta nuevamente más tarde.');
      } finally {
        setInstructionsLoading(false);
      }
    };

    void loadInstructions();
  }, []);

  useEffect(() => {
    if (!selectedProductId || loading) return;
    document.getElementById(`product-${selectedProductId}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [loading, selectedProductId]);

  useEffect(() => {
    if (!user) {
      setOrder(null);
      return;
    }

    const loadPendingOrder = async () => {
      const { data, error: fetchError } = await supabase
        .from('orders')
        .select('id,order_number,product_name_snapshot,total_amount,currency,bank_name_snapshot,bank_beneficiary_snapshot,bank_account_snapshot,bank_instructions_snapshot,whatsapp_number_snapshot')
        .eq('user_id', user.id)
        .eq('status', 'pending')
        .eq('payment_status', 'pending')
        .not('product_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (fetchError) {
        setRequestError('No se pudo consultar tu pedido pendiente.');
        return;
      }

      if (data) {
        setOrder({
          ...data,
          total_amount: Number(data.total_amount),
          currency: data.currency ?? '',
          product_name_snapshot: data.product_name_snapshot ?? 'Producto',
          bank_name_snapshot: data.bank_name_snapshot,
          bank_beneficiary_snapshot: data.bank_beneficiary_snapshot,
          bank_account_snapshot: data.bank_account_snapshot,
          bank_instructions_snapshot: data.bank_instructions_snapshot,
          whatsapp_number_snapshot: data.whatsapp_number_snapshot,
        });
      }
    };

    void loadPendingOrder();
  }, [user]);

  const requestPurchase = async (guideId: string, currency: string) => {
    if (!guides.some((guide) => guide.id === guideId && !guide.example)) return;
    if (!user) {
      navigate(`/auth?redirect=${encodeURIComponent(`/store?product=${guideId}&currency=${currency}`)}`);
      return;
    }

    if (!purchaseConfigured) {
      setRequestError('Todavía no están completas las instrucciones de transferencia. Por ahora no se pueden solicitar compras.');
      return;
    }

    try {
      setRequestingProductId(guideId);
      setRequestError(null);
      const { data: orderId, error: createError } = await supabase.rpc('create_manual_order_in_currency', {
        p_currency: currency,
        p_product_id: guideId,
      });
      if (createError) {
        if (createError.message.includes('pedido pendiente en otra moneda')) {
          setRequestError('Ya tenés un pedido pendiente en otra moneda. Revisá el pedido antes de continuar.');
          return;
        }
        throw createError;
      }

      const { data, error: orderError } = await supabase
        .from('orders')
        .select('id,order_number,product_name_snapshot,total_amount,currency,bank_name_snapshot,bank_beneficiary_snapshot,bank_account_snapshot,bank_instructions_snapshot,whatsapp_number_snapshot')
        .eq('id', orderId)
        .single();
      if (orderError) throw orderError;

      setOrder({
        ...data,
        total_amount: Number(data.total_amount),
        currency: data.currency ?? '',
        product_name_snapshot: data.product_name_snapshot ?? 'Producto',
        bank_name_snapshot: data.bank_name_snapshot,
        bank_beneficiary_snapshot: data.bank_beneficiary_snapshot,
        bank_account_snapshot: data.bank_account_snapshot,
        bank_instructions_snapshot: data.bank_instructions_snapshot,
        whatsapp_number_snapshot: data.whatsapp_number_snapshot,
      });
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : 'No se pudo crear el pedido. Intenta nuevamente.');
    } finally {
      setRequestingProductId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 px-4 pb-16 pt-32 dark:from-slate-900 dark:to-slate-800">
      <Navigation />
      <div className="container mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold">
              <ShoppingBag size={36} />
              Guías
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              {examplesOnly ? 'Catálogo de ejemplo. Los precios son ilustrativos y las compras están deshabilitadas.' : purchaseConfigured ? 'Elegí tu guía y solicitá la compra por transferencia bancaria.' : 'Conocé las guías de crianza por edad.'}
            </p>
          </div>
          <Button onClick={() => navigate(user ? '/dashboard' : '/')} variant="outline" className="flex items-center gap-2">
            <ArrowLeft size={18} />
            Volver
          </Button>
        </div>

        {!examplesOnly && !instructionsLoading && !purchaseConfigured && !order && guides.length > 0 && !instructionsError && (
          <Alert className="mb-6">
            <AlertTitle>Compras temporalmente no disponibles</AlertTitle>
            <AlertDescription>
              Las instrucciones de transferencia todavía no están completas. Puedes consultar las guías mientras se actualizan.
            </AlertDescription>
          </Alert>
        )}

        {instructionsError && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{instructionsError}</AlertDescription>
          </Alert>
        )}

        {selectedProductId && !examplesOnly && purchaseConfigured && (
          <Alert className="mb-6">
            <AlertTitle>Tu selección está lista</AlertTitle>
            <AlertDescription>Revisa la guía seleccionada y elige «Solicitar compra» para continuar.</AlertDescription>
          </Alert>
        )}

        {requestError && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{requestError}</AlertDescription>
          </Alert>
        )}

        {order && (
          <Card className="mb-8 border-primary/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Landmark size={22} />
                Realizar transferencia
              </CardTitle>
              <CardDescription>
                Pedido {order.order_number} · {order.product_name_snapshot} ·{' '}
                {formatCurrencyAmount(order.total_amount, order.currency)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {orderPaymentConfigured ? (
                <>
                  <p><strong>Banco:</strong> {orderInstructions?.bank_name}</p>
                  <p><strong>Titular:</strong> {orderInstructions?.beneficiary_name}</p>
                  <p><strong>Cuenta o alias:</strong> {orderInstructions?.account_number}</p>
                  {orderInstructions?.payment_instructions && <p>{orderInstructions.payment_instructions}</p>}
                  <p className="font-medium">Estado: Pendiente de confirmación</p>
                  {whatsappUrl && (
                    <Button asChild className="min-h-11 w-full sm:w-auto">
                      <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={18} className="mr-2" />
                        Enviar comprobante por WhatsApp
                      </a>
                    </Button>
                  )}
                  <p className="text-sm text-muted-foreground">
                    El acceso se habilitará cuando Pachi confirme la recepción de la transferencia.
                  </p>
                </>
              ) : (
                <p>Las instrucciones de transferencia aún no están disponibles.</p>
              )}
            </CardContent>
          </Card>
        )}

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {loading ? (
          <div className="py-10 text-center text-gray-600">Cargando catálogo...</div>
        ) : guides.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>No hay guías disponibles</CardTitle>
              <CardDescription>En este momento no hay guías publicadas para consultar.</CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {guides.map((guide) => {
              const primary = guide.currency.toUpperCase();
              const other = primary === 'USD' ? 'PYG' : 'USD';
              const preferred = choices[guide.id] ?? (selectedProductId === guide.id ? searchParams.get('currency') : null);
              const currency = guide.alternate_price && preferred === other ? other : primary;
              const amount = currency === primary
                ? resolveGuidePrice(guide.price_amount, guide.price_cents, primary)
                : guide.alternate_price ?? null;
              const account = currency === 'USD' ? instructions?.account_number_usd : instructions?.account_number;
              const requesting = requestingProductId === guide.id;
              return (
                <Card
                  key={guide.id}
                  id={`product-${guide.id}`}
                  className={`overflow-hidden ${selectedProductId === guide.id ? 'ring-2 ring-primary' : ''}`}
                >
                  {guide.image_url && <img src={guide.image_url} alt={guide.title} className="h-44 w-full object-cover" />}
                  <CardHeader>
                    <CardTitle className="line-clamp-2">{guide.title}</CardTitle>
                    <CardDescription className="line-clamp-3">{guide.description || 'Más información próximamente.'}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {guide.alternate_price && (
                      <label className="block text-sm font-medium">
                        Moneda de pago
                        <select className="mt-1 block h-11 w-full rounded-md border bg-background px-3"
                          value={currency}
                          onChange={(event) => {
                            const next = event.target.value;
                            setChoices((prev) => ({ ...prev, [guide.id]: next }));
                          }}>
                          <option value="PYG">Guaraníes (PYG)</option>
                          <option value="USD">Dólares estadounidenses (USD)</option>
                        </select>
                      </label>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {guide.category ? <Badge>{guide.category}</Badge> : <span />}
                      <p className="text-xl font-bold">
                        {amount === null ? 'Precio en revisión' : formatCurrencyAmount(amount, currency)}
                      </p>
                    </div>
                    {purchaseConfigured && !guide.example && !account?.trim() && (
                      <p className="text-sm text-muted-foreground">Las transferencias en {currency} todavía no están habilitadas.</p>
                    )}
                    <Button
                      className="min-h-11 w-full"
                      disabled={guide.example || !account?.trim() || requestingProductId !== null || amount === null || !purchaseConfigured}
                      onClick={() => void requestPurchase(guide.id, currency)}
                    >
                      {guide.example ? 'Ejemplo · Próximamente' : requesting ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 size={16} className="animate-spin" />
                          Creando pedido...
                        </span>
                      ) : (
                        'Solicitar compra'
                      )}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Store;
