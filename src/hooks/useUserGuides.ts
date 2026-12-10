import { useState, useEffect } from 'react';
import { useAuthContext } from '@/context/AuthContext';
import { supabase } from '@/supabaseClient';

export interface UserGuide {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  image_url: string | null;
  category: string | null;
  created_at: string;
}

type GuideRow = Omit<UserGuide, 'content'>;

export const useUserGuides = () => {
  const { user } = useAuthContext();
  const [guides, setGuides] = useState<UserGuide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setGuides([]);
      setLoading(false);
      return;
    }

    const fetchGuides = async () => {
      try {
        setLoading(true);
        setError(null);
        const { data: paidOrders, error: ordersError } = await supabase
          .from('orders')
          .select('id')
          .eq('user_id', user.id)
          .eq('payment_status', 'paid')
          .in('status', ['confirmed', 'shipped', 'delivered']);
        if (ordersError) throw ordersError;

        const orderIds = (paidOrders ?? []).map((order) => order.id);
        if (orderIds.length === 0) {
          setGuides([]);
          return;
        }

        const { data: entitlements, error: entitlementsError } = await supabase
          .from('order_entitlements')
          .select('guide_id')
          .in('order_id', orderIds);
        if (entitlementsError) throw entitlementsError;

        const guideIds = [...new Set((entitlements ?? []).map((item) => item.guide_id))];
        if (guideIds.length === 0) {
          setGuides([]);
          return;
        }

        const [{ data: guideRows, error: guideError }, { data: contentRows, error: contentError }] =
          await Promise.all([
            supabase
              .from('guides')
              .select('id,title,description,image_url,category,created_at')
              .in('id', guideIds),
            supabase
              .from('guide_content')
              .select('guide_id,content')
              .in('guide_id', guideIds),
          ]);
        if (guideError) throw guideError;
        if (contentError) throw contentError;

        const contentByGuide = new Map((contentRows ?? []).map((item) => [item.guide_id, item.content]));
        setGuides(
          ((guideRows ?? []) as GuideRow[]).map((guide) => ({
            ...guide,
            content: contentByGuide.get(guide.id) ?? null,
          })),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar las guías');
        setGuides([]);
      } finally {
        setLoading(false);
      }
    };

    void fetchGuides();
  }, [user]);

  return { guides, loading, error };
};
