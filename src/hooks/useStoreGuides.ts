import { useEffect, useState } from 'react';
import { supabase } from '@/supabaseClient';

export interface StoreGuide {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  category: string | null;
  slug: string | null;
  price_cents: number | null;
  price_amount: number | null;
  currency: string;
  example?: boolean;
  alternate_price?: number | null;
}

// Display-only fallback. These items never enter the orders database.
const examples: StoreGuide[] = [
  {
    "id": "ejemplo-1",
    "title": "Guía 0-1 años: Entendiendo los primeros berrinches",
    "description": "Estrategias para los primeros meses de vida. Aprende a interpretar el llanto y las señales emocionales de tu bebé.",
    "image_url": null,
    "category": "crianza-0-1",
    "slug": "guia-0-1-anos",
    "price_cents": 1500,
    "price_amount": null,
    "currency": "usd",
    "alternate_price": 100000,
    "example": true
  },
  {
    "id": "ejemplo-2",
    "title": "Guía 1-3 años: La etapa de los \"no\"",
    "description": "Herramientas para navegar las crisis emocionales intensas en la primera infancia.",
    "image_url": null,
    "category": "crianza-1-3",
    "slug": "guia-1-3-anos",
    "price_cents": 1500,
    "price_amount": null,
    "currency": "usd",
    "alternate_price": 100000,
    "example": true
  },
  {
    "id": "ejemplo-3",
    "title": "Guía 3-5 años: Construyendo inteligencia emocional",
    "description": "Preescolar y la importancia de la comunicación. Herramientas concretas para el día a día.",
    "image_url": null,
    "category": "crianza-3-5",
    "slug": "guia-3-5-anos",
    "price_cents": 1500,
    "price_amount": null,
    "currency": "usd",
    "alternate_price": 100000,
    "example": true
  },
  {
    "id": "ejemplo-4",
    "title": "Pack Completo 0-5 años",
    "description": "Las tres guías de crianza reunidas en un solo pack.",
    "image_url": null,
    "category": "pack",
    "slug": "pack-completo-0-5",
    "price_cents": 3375,
    "price_amount": null,
    "currency": "usd",
    "alternate_price": 225000,
    "example": true
  }
];

export const useStoreGuides = () => {
  const [guides, setGuides] = useState<StoreGuide[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStoreGuides = async () => {
      try {
        setLoading(true);
        setError(null);

        const { data, error: fetchError } = await supabase.rpc('get_priced_catalog');

        if (fetchError) throw fetchError;
        setGuides(data?.length ? data : examples);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar catalogo');
      } finally {
        setLoading(false);
      }
    };

    fetchStoreGuides();
  }, []);

  return { guides, loading, error };
};
