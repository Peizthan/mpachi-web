import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/supabaseClient';

export interface AdminGuide {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  image_url: string | null;
  category: string | null;
  slug: string | null;
  price_cents: number | null;
  price_amount: number | null;
  alternate_price: number | null;
  currency: string;
  is_published: boolean;
  is_active: boolean;
  author_id: string;
  created_at: string;
  updated_at: string;
  bundle_guide_ids: string[];
}

export interface GuideFormInput {
  title: string;
  description: string;
  content: string;
  image_url: string;
  category: string;
  slug: string;
  price_cents: number | null;
  price_amount: number | null;
  alternate_price: number | null;
  currency: string;
  is_published: boolean;
  is_active: boolean;
  bundle_guide_ids: string[];
}

const normalizeSlug = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

const mapGuideToInput = (input: GuideFormInput) => ({
  p_title: input.title.trim(),
  p_description: input.description.trim() || null,
  p_content: input.content.trim() || null,
  p_image_url: input.image_url.trim() || null,
  p_category: input.category.trim() || null,
  p_slug: normalizeSlug(input.slug || input.title) || null,
  p_price_cents: input.price_cents,
  p_currency: input.currency.trim().toLowerCase(),
  p_price_amount: input.price_amount,
  p_alternate_price: input.alternate_price,
  p_is_published: input.is_published,
  p_is_active: input.is_active,
  p_bundle_guide_ids: input.bundle_guide_ids,
});

const GUIDE_COLUMNS =
  'id,title,description,image_url,category,slug,price_cents,price_amount,alternate_price,currency,is_published,is_active,author_id,created_at,updated_at';

export const useAdminGuides = () => {
  const [guides, setGuides] = useState<AdminGuide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingGuideId, setSavingGuideId] = useState<string | null>(null);

  const fetchGuides = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data, error: fetchError } = await supabase
        .from('guides')
        .select(GUIDE_COLUMNS)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      const rows = data ?? [];
      const guideIds = rows.map((guide) => guide.id);
      const contentByGuide = new Map<string, string | null>();
      const bundleMembers = new Map<string, string[]>();

      if (guideIds.length > 0) {
        const [contentResult, bundleResult] = await Promise.all([
          supabase.from('guide_content').select('guide_id,content').in('guide_id', guideIds),
          supabase.from('bundle_guides').select('bundle_id,guide_id').in('bundle_id', guideIds),
        ]);
        if (contentResult.error) throw contentResult.error;
        if (bundleResult.error) throw bundleResult.error;
        for (const row of contentResult.data ?? []) {
          contentByGuide.set(row.guide_id, row.content);
        }
        for (const row of bundleResult.data ?? []) {
          bundleMembers.set(row.bundle_id, [...(bundleMembers.get(row.bundle_id) ?? []), row.guide_id]);
        }
      }

      setGuides(
        rows.map((guide) => ({
          ...guide,
          content: contentByGuide.get(guide.id) ?? null,
          bundle_guide_ids: bundleMembers.get(guide.id) ?? [],
        })) as AdminGuide[],
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar las guías');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchGuides();
  }, [fetchGuides]);

  const saveGuide = async (guideId: string | null, input: GuideFormInput) => {
    const savingId = guideId ?? 'new';
    try {
      setSavingGuideId(savingId);
      setError(null);
      const { data, error: saveError } = await supabase.rpc('admin_save_priced_guide', {
        p_guide_id: guideId,
        ...mapGuideToInput(input),
      });
      if (saveError) throw saveError;

      const guide = {
        ...(data as AdminGuide),
        bundle_guide_ids: input.bundle_guide_ids,
      };
      setGuides((previous) =>
        guideId
          ? previous.map((item) => (item.id === guide.id ? guide : item))
          : [guide, ...previous],
      );
      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar la guía';
      setError(message);
      return { error: err };
    } finally {
      setSavingGuideId(null);
    }
  };

  const createGuide = (input: GuideFormInput) => saveGuide(null, input);
  const updateGuide = (guideId: string, input: GuideFormInput) => saveGuide(guideId, input);

  const deleteGuide = async (guideId: string) => {
    const guide = guides.find((item) => item.id === guideId);
    if (!guide) return { error: new Error('No se encontró la guía que quieres archivar') };
    return updateGuide(guideId, {
      title: guide.title,
      description: guide.description || '',
      content: guide.content || '',
      image_url: guide.image_url || '',
      category: guide.category || '',
      slug: guide.slug || '',
      price_cents: guide.price_cents,
      price_amount: guide.price_amount,
      alternate_price: guide.alternate_price,
      currency: guide.currency,
      bundle_guide_ids: guide.bundle_guide_ids,
      is_published: false,
      is_active: false,
    });
  };

  const togglePublished = (guide: AdminGuide) =>
    updateGuide(guide.id, {
      ...guide,
      description: guide.description || '',
      content: guide.content || '',
      image_url: guide.image_url || '',
      category: guide.category || '',
      slug: guide.slug || '',
      bundle_guide_ids: guide.bundle_guide_ids,
      is_published: !guide.is_published,
    });

  const toggleActive = (guide: AdminGuide) =>
    updateGuide(guide.id, {
      ...guide,
      description: guide.description || '',
      content: guide.content || '',
      image_url: guide.image_url || '',
      category: guide.category || '',
      slug: guide.slug || '',
      bundle_guide_ids: guide.bundle_guide_ids,
      is_active: !guide.is_active,
    });

  return {
    guides,
    loading,
    error,
    savingGuideId,
    createGuide,
    updateGuide,
    deleteGuide,
    togglePublished,
    toggleActive,
    refetch: fetchGuides,
  };
};
