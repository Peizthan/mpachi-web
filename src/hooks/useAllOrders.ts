import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/supabaseClient';
import { Order } from '@/hooks/useOrders';

export interface AdminOrder extends Order {
  customer: {
    full_name: string | null;
    email: string;
    phone: string | null;
  } | null;
}

export const useAllOrders = () => {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data, error: fetchError } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (fetchError) throw fetchError;

      const rows = data ?? [];
      const userIds = [...new Set(rows.map((order) => order.user_id))];
      const customerById = new Map<string, AdminOrder['customer']>();
      if (userIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id,full_name,email,phone')
          .in('id', userIds);
        if (profilesError) throw profilesError;
        for (const profile of profiles ?? []) {
          customerById.set(profile.id, {
            full_name: profile.full_name,
            email: profile.email,
            phone: profile.phone,
          });
        }
      }

      setOrders(
        rows.map((order) => ({
          ...order,
          currency: order.currency ?? null,
          customer: customerById.get(order.user_id) ?? null,
        })) as AdminOrder[],
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar pedidos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const confirmPayment = async (order: AdminOrder) => {
    if (!order.currency) return { error: new Error('El pedido no tiene una moneda registrada') };
    try {
      setUpdatingOrderId(order.id);
      setError(null);
      const { error: rpcError } = await supabase.rpc('confirm_manual_payment', {
        p_order_id: order.id,
        p_payment_amount: order.total_amount,
        p_payment_currency: order.currency,
        p_payment_reference: null,
        p_payment_note: null,
      });
      if (rpcError) throw rpcError;

      setOrders((previous) =>
        previous.map((item) =>
          item.id === order.id
            ? {
                ...item,
                status: 'confirmed',
                payment_status: 'paid',
                payment_method: 'bank_transfer',
                payment_amount: order.total_amount,
                payment_currency: order.currency,
              }
            : item,
        ),
      );
      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo confirmar el pago';
      setError(message);
      return { error: err };
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const cancelOrder = async (order: AdminOrder) => {
    try {
      setUpdatingOrderId(order.id);
      setError(null);
      const { error: rpcError } = await supabase.rpc('cancel_manual_order', {
        p_order_id: order.id,
      });
      if (rpcError) throw rpcError;

      setOrders((previous) =>
        previous.map((item) =>
          item.id === order.id ? { ...item, status: 'cancelled' } : item,
        ),
      );
      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo cancelar el pedido';
      setError(message);
      return { error: err };
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return { orders, loading, error, updatingOrderId, confirmPayment, cancelOrder, refetch: fetchOrders };
};
