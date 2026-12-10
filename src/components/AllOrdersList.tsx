import { useState } from 'react';
import { useAllOrders, type AdminOrder } from '@/hooks/useAllOrders';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Order } from '@/hooks/useOrders';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { MessageCircle, ShoppingCart } from 'lucide-react';
import { formatCurrencyAmount } from '@/lib/currency';

const statusLabel: Record<Order['status'], string> = {
  pending: 'Pendiente',
  confirmed: 'Pago confirmado',
  shipped: 'Pago confirmado',
  delivered: 'Pago confirmado',
  cancelled: 'Cancelado',
};

const customerMessageUrl = (order: AdminOrder) => {
  const phone = order.customer?.phone?.replace(/\D/g, '');
  if (!phone) return null;
  const message = `Hola, te escribimos sobre tu pedido ${order.order_number} de ${order.product_name_snapshot ?? 'tu compra'}.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
};

export const AllOrdersList = () => {
  const { orders, loading, error, updatingOrderId, confirmPayment, cancelOrder } = useAllOrders();
  const [confirmingOrder, setConfirmingOrder] = useState<AdminOrder | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<AdminOrder | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const confirm = async () => {
    if (!confirmingOrder) return;
    const result = await confirmPayment(confirmingOrder);
    if (result.error) {
      setActionError(result.error instanceof Error ? result.error.message : 'No se pudo confirmar el pago');
    } else {
      setActionError(null);
    }
    setConfirmingOrder(null);
  };

  const cancel = async () => {
    if (!cancellingOrder) return;
    const result = await cancelOrder(cancellingOrder);
    if (result.error) {
      setActionError(result.error instanceof Error ? result.error.message : 'No se pudo cancelar el pedido');
    } else {
      setActionError(null);
    }
    setCancellingOrder(null);
  };

  if (loading) {
    return (
      <Card>
        <CardHeader><CardTitle>Pedidos</CardTitle></CardHeader>
        <CardContent><div className="py-8 text-center text-gray-600">Cargando pedidos...</div></CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader><CardTitle>Pedidos</CardTitle></CardHeader>
        <CardContent><div className="py-8 text-center text-red-600">Error: {error}</div></CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShoppingCart size={22} />Pedidos</CardTitle>
          <CardDescription>Pedidos de transferencia y confirmación de pagos</CardDescription>
        </CardHeader>
        <CardContent>
          {(actionError || error) && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{actionError ?? error}</AlertDescription>
            </Alert>
          )}
          {orders.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">No hay pedidos registrados.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pedido / producto</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Monto</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => {
                    const whatsapp = customerMessageUrl(order);
                    return (
                      <TableRow key={order.id}>
                        <TableCell>
                          <div className="font-medium">{order.order_number}</div>
                          <div className="text-sm text-muted-foreground">
                            {order.product_name_snapshot ?? 'Producto histórico'}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>{order.customer?.full_name || order.customer?.email || 'Cliente'}</div>
                          {order.customer?.full_name && (
                            <div className="text-sm text-muted-foreground">{order.customer.email}</div>
                          )}
                          {whatsapp && (
                            <a
                              className="mt-1 inline-flex min-h-9 items-center text-sm text-primary hover:underline"
                              href={whatsapp}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <MessageCircle size={14} className="mr-1" /> WhatsApp
                            </a>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={order.status === 'cancelled' ? 'destructive' : order.status === 'pending' ? 'secondary' : 'default'}>
                            {statusLabel[order.status]}
                          </Badge>
                          {order.payment_status === 'paid' && (
                            <div className="mt-1 text-xs text-muted-foreground">Pago confirmado</div>
                          )}
                        </TableCell>
                        <TableCell className="font-semibold">
                          {order.currency
                            ? formatCurrencyAmount(order.total_amount, order.currency)
                            : `${order.total_amount} · Moneda no registrada`}
                        </TableCell>
                        <TableCell>{new Date(order.created_at).toLocaleDateString('es-PY')}</TableCell>
                        <TableCell>
                          {order.status === 'pending' && order.payment_status === 'pending' && (
                            <div className="flex min-w-48 flex-col gap-2 sm:flex-row">
                              <Button
                                size="sm"
                                disabled={updatingOrderId === order.id || !order.currency}
                                onClick={() => setConfirmingOrder(order)}
                              >
                                Confirmar pago recibido
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={updatingOrderId === order.id}
                                onClick={() => setCancellingOrder(order)}
                              >
                                Cancelar
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={Boolean(confirmingOrder)} onOpenChange={(open) => !open && setConfirmingOrder(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar transferencia recibida</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmingOrder?.currency
                ? `¿Confirmás que recibiste la transferencia de ${formatCurrencyAmount(
                    confirmingOrder.total_amount,
                    confirmingOrder.currency,
                  )} correspondiente al pedido ${confirmingOrder.order_number}?`
                : 'No se puede confirmar un pedido sin moneda registrada.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction disabled={!confirmingOrder?.currency} onClick={(event) => {
              event.preventDefault();
              void confirm();
            }}>
              Confirmar pago
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(cancellingOrder)} onOpenChange={(open) => !open && setCancellingOrder(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar pedido pendiente</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Querés cancelar el pedido {cancellingOrder?.order_number}? No se habilitará el acceso al contenido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction onClick={(event) => {
              event.preventDefault();
              void cancel();
            }}>
              Cancelar pedido
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
