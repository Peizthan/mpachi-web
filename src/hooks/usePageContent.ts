import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/supabaseClient';

export interface PageContent {
  hero_title: string;
  hero_subtitle: string;
  hero_description: string;
  about_title: string;
  about_bio_1: string;
  about_bio_2: string;
  about_bio_3: string;
  consultations_title: string;
  consultations_subtitle: string;
  consultations_duration: string;
  consultations_price: string;
  consultations_schedule: string;
  consultations_whatsapp: string;
  blog_title: string;
  blog_subtitle: string;
  blog_post_1_title: string;
  blog_post_1_body: string;
  blog_post_2_title: string;
  blog_post_2_body: string;
  blog_post_3_title: string;
  blog_post_3_body: string;
}

export const PAGE_CONTENT_DEFAULTS: PageContent = {
  hero_title: 'Qué hacer cuando mi hijo/a explota',
  hero_subtitle: 'Guías prácticas para manejar crisis emocionales en la primera infancia',
  hero_description: 'Organizadas por edad, diseñadas para padres que quieren entender y apoyar mejor a sus hijos',
  about_title: 'Sobre Mí',
  about_bio_1:
    'Soy María Paz Jiménez, psicóloga clínica y cofundadora de BEING Educación Emocional.',
  about_bio_2: '',
  about_bio_3: '',
  consultations_title: 'Consultas',
  consultations_subtitle: 'Escribime para consultar disponibilidad y detalles.',
  consultations_duration: '',
  consultations_price: '',
  consultations_schedule: '',
  consultations_whatsapp: '',
  blog_title: '',
  blog_subtitle: '',
  blog_post_1_title: '',
  blog_post_1_body: '',
  blog_post_2_title: '',
  blog_post_2_body: '',
  blog_post_3_title: '',
  blog_post_3_body: '',
};

type RawRow = { key: string; value: string };

const rowsToContent = (rows: RawRow[]): PageContent => {
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return Object.fromEntries(
    Object.entries(PAGE_CONTENT_DEFAULTS).map(([k, def]) => [k, map[k] ?? def])
  ) as PageContent;
};

export const usePageContent = () => {
  const [content, setContent] = useState<PageContent>(PAGE_CONTENT_DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchContent = useCallback(async () => {
    try {
      setError(null);
      const { data, error: fetchError } = await supabase.rpc('get_public_page_content');
      if (fetchError) throw fetchError;
      if (data) setContent(rowsToContent(data as RawRow[]));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el contenido público');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContent();
  }, [fetchContent]);

  return { content, loading, error };
};
