import { useMemo, useState } from 'react';
import { Pencil, Plus, RefreshCcw, Store, Eye } from 'lucide-react';
import { useAdminGuides, type AdminGuide, type GuideFormInput } from '@/hooks/useAdminGuides';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { formatCurrencyAmount, resolveGuidePrice } from '@/lib/currency';

const getDefaultForm = (): GuideFormInput => ({
  title: '',
  description: '',
  content: '',
  image_url: '',
  category: '',
  slug: '',
  price_cents: null,
  price_amount: null,
  alternate_price: null,
  currency: 'PYG',
  is_published: false,
  is_active: true,
  bundle_guide_ids: [],
});

const mapGuideToForm = (guide: AdminGuide): GuideFormInput => ({
  title: guide.title,
  description: guide.description || '',
  content: guide.content || '',
  image_url: guide.image_url || '',
  category: guide.category || '',
  slug: guide.slug || '',
  price_cents: guide.price_cents,
  price_amount:
    guide.price_amount ??
    (guide.currency.toUpperCase() === 'USD' && guide.price_cents !== null
      ? guide.price_cents / 100
      : null),
  currency: guide.currency.toUpperCase(),
  alternate_price: guide.alternate_price,
  is_published: guide.is_published,
  is_active: guide.is_active,
  bundle_guide_ids: guide.bundle_guide_ids,
});

export const AdminGuidesManager = () => {
  const { toast } = useToast();
  const {
    guides,
    loading,
    error,
    savingGuideId,
    createGuide,
    updateGuide,
    deleteGuide,
    togglePublished,
    toggleActive,
    refetch,
  } = useAdminGuides();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGuide, setEditingGuide] = useState<AdminGuide | null>(null);
  const [formData, setFormData] = useState<GuideFormInput>(getDefaultForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [viewFilter, setViewFilter] = useState<'all' | 'draft' | 'published' | 'live'>('all');

  const stats = useMemo(() => {
    const publishedCount = guides.filter((guide) => guide.is_published).length;
    const activeCount = guides.filter((guide) => guide.is_active).length;
    const liveCount = guides.filter((guide) => guide.is_published && guide.is_active).length;
    const draftCount = guides.length - liveCount;
    return { publishedCount, activeCount, liveCount, draftCount };
  }, [guides]);

  const filteredGuides = useMemo(() => {
    if (viewFilter === 'draft') {
      return guides.filter((guide) => !guide.is_published || !guide.is_active);
    }

    if (viewFilter === 'published') {
      return guides.filter((guide) => guide.is_published);
    }

    if (viewFilter === 'live') {
      return guides.filter((guide) => guide.is_published && guide.is_active);
    }

    return guides;
  }, [guides, viewFilter]);

  const openCreateDialog = () => {
    setEditingGuide(null);
    setFormData(getDefaultForm());
    setFormError(null);
    setDialogOpen(true);
  };

  const openEditDialog = (guide: AdminGuide) => {
    setEditingGuide(guide);
    setFormData(mapGuideToForm(guide));
    setFormError(null);
    setDialogOpen(true);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;

    if (name === 'currency') {
      setFormData((prev) => ({ ...prev, currency: value, price_cents: null,
        price_amount: prev.alternate_price, alternate_price: prev.price_amount }));
      return;
    }

    if (name === 'price_amount' || name === 'alternate_price') {
      const priceValue = value.trim() ? Number.parseFloat(value) : null;
      setFormData((prev) => ({
        ...prev,
        price_cents: null,
        [name]: priceValue !== null && Number.isFinite(priceValue) ? priceValue : null,
      }));
      return;
    }

    if (type === 'checkbox') {
      const checkbox = e.target as HTMLInputElement;
      setFormData((prev) => ({ ...prev, [name]: checkbox.checked }));
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const validateForm = () => {
    if (!formData.title.trim()) return 'El titulo es obligatorio';
    const currency = formData.currency.trim().toUpperCase();
    const hasLegacyUsdPrice = currency === 'USD' && (formData.price_cents ?? 0) > 0;
    if (formData.price_amount !== null && formData.price_amount <= 0) return 'El precio debe ser mayor a 0';
    if (formData.is_published && formData.is_active && formData.price_amount === null && !hasLegacyUsdPrice) {
      return 'Configura un precio aprobado antes de publicar la guía.';
    }
    if (currency === 'PYG' && formData.price_amount !== null && !Number.isInteger(formData.price_amount)) {
      return 'Los precios en guaraníes deben ser números enteros.';
    }
    if (!['PYG', 'USD'].includes(currency)) return 'Seleccioná PYG o USD.';
    if (formData.alternate_price !== null && (formData.price_amount === null || formData.alternate_price <= 0)) {
      return 'Ingresá primero un precio principal y luego un segundo precio positivo.';
    }
    const pyg = currency === 'PYG' ? formData.price_amount : formData.alternate_price;
    const usd = currency === 'USD' ? formData.price_amount : formData.alternate_price;
    if (pyg !== null && !Number.isInteger(pyg)) return 'Ingresá un precio entero en guaraníes.';
    if (usd !== null && Number(usd.toFixed(2)) !== usd) return 'Usá hasta dos decimales en dólares.';
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const result = editingGuide
      ? await updateGuide(editingGuide.id, formData)
      : await createGuide(formData);

    if (result.error) {
      setFormError(result.error instanceof Error ? result.error.message : 'No se pudo guardar la guia');
      return;
    }

    toast({
      title: editingGuide ? 'Guia actualizada' : 'Guia creada',
      description: editingGuide
        ? 'Los cambios se guardaron correctamente.'
        : 'La nueva guia se agrego al catalogo.',
    });

    setDialogOpen(false);
  };

  const handleTogglePublished = async (guide: AdminGuide) => {
    const result = await togglePublished(guide);
    if (result.error) {
      toast({
        title: 'No se pudo actualizar',
        description: result.error instanceof Error ? result.error.message : 'Error inesperado',
        variant: 'destructive',
      });
      return;
    }

    toast({
      title: guide.is_published ? 'Guia despublicada' : 'Guia publicada',
      description: guide.is_published
        ? 'La guia ya no es visible en tienda.'
        : 'La guia ya puede mostrarse en tienda.',
    });
  };

  const handleToggleActive = async (guide: AdminGuide) => {
    const result = await toggleActive(guide);
    if (result.error) {
      toast({
        title: 'No se pudo actualizar',
        description: result.error instanceof Error ? result.error.message : 'Error inesperado',
        variant: 'destructive',
      });
      return;
    }

    toast({
      title: guide.is_active ? 'Guia desactivada' : 'Guia activada',
      description: guide.is_active
        ? 'La guia no estara disponible para venta.'
        : 'La guia vuelve a estar disponible para venta.',
    });
  };

  const handleDeleteGuide = async (guide: AdminGuide) => {
    const confirmed = window.confirm(`¿Querés archivar la guía "${guide.title}"? No se eliminarán sus datos ni compras anteriores.`);
    if (!confirmed) return;

    const result = await deleteGuide(guide.id);
    if (result.error) {
      toast({
        title: 'No se pudo archivar',
        description: result.error instanceof Error ? result.error.message : 'Error inesperado',
        variant: 'destructive',
      });
      return;
    }

    toast({
      title: 'Guía archivada',
      description: 'La guía ya no se ofrece para nuevas compras. Los accesos existentes se conservan.',
    });
  };

  const handlePublishAndActivate = async (guide: AdminGuide) => {
    const result = await updateGuide(guide.id, {
      title: guide.title,
      description: guide.description || '',
      content: guide.content || '',
      image_url: guide.image_url || '',
      category: guide.category || '',
      slug: guide.slug || '',
      price_cents: guide.price_cents,
      price_amount: guide.price_amount,
      currency: guide.currency.toUpperCase(),
  alternate_price: guide.alternate_price,
      bundle_guide_ids: guide.bundle_guide_ids,
      is_published: true,
      is_active: true,
    });

    if (result.error) {
      toast({
        title: 'No se pudo publicar',
        description: result.error instanceof Error ? result.error.message : 'Error inesperado',
        variant: 'destructive',
      });
      return;
    }

    toast({
      title: 'Item publicado en tienda',
      description: 'Ahora esta visible y disponible para compra.',
    });
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Catalogo de Guias</CardTitle>
          <CardDescription>Cargando guias...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Gestor de Items de Tienda</CardTitle>
          <CardDescription>
            Total: {guides.length} | Publicadas: {stats.publishedCount} | Activas: {stats.activeCount} | En tienda: {stats.liveCount}
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => window.open('/store', '_blank')} className="flex items-center gap-2">
            <Eye size={16} />
            Ver tienda
          </Button>
          <Button variant="outline" onClick={refetch} className="flex items-center gap-2">
            <RefreshCcw size={16} />
            Recargar
          </Button>
          <Button onClick={openCreateDialog} className="flex items-center gap-2">
            <Plus size={16} />
            Nueva guia
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-6 rounded-xl border bg-muted/30 p-4">
          <div className="mb-3 flex items-center gap-2">
            <Store size={18} />
            <p className="font-semibold">Flujo recomendado para crear items</p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-lg border bg-background p-3">
              <p className="text-xs text-muted-foreground">Paso 1</p>
              <p className="font-medium">Crear borrador</p>
              <p className="text-sm text-muted-foreground">Define titulo, precio, contenido e imagen.</p>
            </div>
            <div className="rounded-lg border bg-background p-3">
              <p className="text-xs text-muted-foreground">Paso 2</p>
              <p className="font-medium">Publicar</p>
              <p className="text-sm text-muted-foreground">Marca el item como publicado cuando este listo.</p>
            </div>
            <div className="rounded-lg border bg-background p-3">
              <p className="text-xs text-muted-foreground">Paso 3</p>
              <p className="font-medium">Activar para venta</p>
              <p className="text-sm text-muted-foreground">Activa el item para que aparezca en la tienda.</p>
            </div>
          </div>
          <div className="mt-3 text-sm text-muted-foreground">
            Borradores: {stats.draftCount} | Items visibles en tienda: {stats.liveCount}
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="mb-4 flex flex-wrap gap-2">
          <Button variant={viewFilter === 'all' ? 'default' : 'outline'} size="sm" onClick={() => setViewFilter('all')}>
            Todos ({guides.length})
          </Button>
          <Button variant={viewFilter === 'draft' ? 'default' : 'outline'} size="sm" onClick={() => setViewFilter('draft')}>
            Borradores ({stats.draftCount})
          </Button>
          <Button variant={viewFilter === 'published' ? 'default' : 'outline'} size="sm" onClick={() => setViewFilter('published')}>
            Publicados ({stats.publishedCount})
          </Button>
          <Button variant={viewFilter === 'live' ? 'default' : 'outline'} size="sm" onClick={() => setViewFilter('live')}>
            En tienda ({stats.liveCount})
          </Button>
        </div>

        {guides.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
            Aun no hay items en la tienda. Crea el primero con "Nueva guia".
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Titulo</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Precio</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Actualizado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredGuides.map((guide) => (
                  <TableRow key={guide.id}>
                    <TableCell className="font-medium">
                      <div>{guide.title}</div>
                      <div className="text-xs text-muted-foreground">/{guide.slug || 'sin-slug'}</div>
                    </TableCell>
                    <TableCell>{guide.category || '-'}</TableCell>
                    <TableCell>
                      {(() => {
                        const amount = resolveGuidePrice(guide.price_amount, guide.price_cents, guide.currency);
                        if (amount === null) return 'Precio en revisión';
                        const primary = formatCurrencyAmount(amount, guide.currency);
                        const other = guide.currency.toUpperCase() === 'PYG' ? 'USD' : 'PYG';
                        return guide.alternate_price ? primary + ' / ' + formatCurrencyAmount(guide.alternate_price, other) : primary;
                      })()}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant={guide.is_published ? 'default' : 'secondary'}>
                          {guide.is_published ? 'Publicada' : 'Borrador'}
                        </Badge>
                        <Badge variant={guide.is_active ? 'default' : 'outline'}>
                          {guide.is_active ? 'Activa' : 'Inactiva'}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>{new Date(guide.updated_at).toLocaleDateString('es-ES')}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => openEditDialog(guide)}>
                          <Pencil size={14} className="mr-1" />
                          Editar
                        </Button>
                        {(!guide.is_published || !guide.is_active) && (
                          <Button
                            size="sm"
                            variant="default"
                            disabled={savingGuideId === guide.id}
                            onClick={() => handlePublishAndActivate(guide)}
                          >
                            Publicar y activar
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={savingGuideId === guide.id}
                          onClick={() => handleTogglePublished(guide)}
                        >
                          {guide.is_published ? 'Despublicar' : 'Publicar'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={savingGuideId === guide.id}
                          onClick={() => handleToggleActive(guide)}
                        >
                          {guide.is_active ? 'Desactivar' : 'Activar'}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={savingGuideId === guide.id}
                          onClick={() => handleDeleteGuide(guide)}
                        >
                          Archivar
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredGuides.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                      No hay items para el filtro seleccionado.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingGuide ? 'Editar guia' : 'Nueva guia'}</DialogTitle>
            <DialogDescription>
              Define contenido, publicacion y datos de venta para la guia.
            </DialogDescription>
          </DialogHeader>

          {formError && (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="title" className="text-sm font-medium">
                  Titulo
                </label>
                <Input id="title" name="title" value={formData.title} onChange={handleChange} required />
              </div>

              <div className="space-y-2">
                <label htmlFor="slug" className="text-sm font-medium">
                  Slug
                </label>
                <Input
                  id="slug"
                  name="slug"
                  value={formData.slug}
                  onChange={handleChange}
                  placeholder="se-completa-con-el-titulo-si-vacio"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="category" className="text-sm font-medium">
                  Categoria
                </label>
                <Input id="category" name="category" value={formData.category} onChange={handleChange} />
              </div>

              {formData.category.trim().toLowerCase() === 'pack' && (
                <fieldset className="space-y-2 md:col-span-2">
                  <legend className="text-sm font-medium">Guías incluidas en el pack</legend>
                  <p className="text-xs text-muted-foreground">
                    Solo se pueden incluir guías individuales publicadas y activas.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {guides
                      .filter(
                        (guide) =>
                          guide.id !== editingGuide?.id &&
                          guide.category?.toLowerCase() !== 'pack' &&
                          guide.is_published &&
                          guide.is_active,
                      )
                      .map((guide) => (
                        <label key={guide.id} className="flex min-h-11 items-center gap-2 rounded border p-2 text-sm">
                          <input
                            type="checkbox"
                            checked={formData.bundle_guide_ids.includes(guide.id)}
                            onChange={(event) => {
                              setFormData((previous) => ({
                                ...previous,
                                bundle_guide_ids: event.target.checked
                                  ? [...previous.bundle_guide_ids, guide.id]
                                  : previous.bundle_guide_ids.filter((id) => id !== guide.id),
                              }));
                            }}
                          />
                          {guide.title}
                        </label>
                      ))}
                    {guides.filter(
                      (guide) =>
                        guide.id !== editingGuide?.id &&
                        guide.category?.toLowerCase() !== 'pack' &&
                        guide.is_published &&
                        guide.is_active,
                    ).length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        Publica y activa al menos una guía individual para configurar este pack.
                      </p>
                    )}
                  </div>
                </fieldset>
              )}

              <div className="space-y-2">
                <label htmlFor="currency" className="text-sm font-medium">Moneda principal</label>
                <select id="currency" name="currency" className="flex h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={formData.currency.toUpperCase()} onChange={handleChange}>
                  <option value="PYG">Guaraníes (PYG)</option>
                  <option value="USD">Dólares estadounidenses (USD)</option>
                </select>
              </div>
              <div className="space-y-2">
                <label htmlFor="price_amount" className="text-sm font-medium">Precio en {formData.currency}</label>
                <Input id="price_amount" name="price_amount" type="number"
                  min={formData.currency === 'PYG' ? 1 : 0.01} step={formData.currency === 'PYG' ? 1 : 0.01}
                  value={formData.price_amount ?? ''} onChange={handleChange} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="alternate_price" className="text-sm font-medium">
                  Precio en {formData.currency === 'PYG' ? 'USD' : 'PYG'} (opcional)
                </label>
                <Input id="alternate_price" name="alternate_price" type="number"
                  min={formData.currency === 'PYG' ? 0.01 : 1} step={formData.currency === 'PYG' ? 0.01 : 1}
                  value={formData.alternate_price ?? ''} onChange={handleChange} />
                <p className="text-xs text-muted-foreground">Si cargás los dos precios, la persona que compra puede elegir la moneda. No se aplica un tipo de cambio automático.</p>
              </div>
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="image_url" className="text-sm font-medium">
                  URL de imagen
                </label>
                <Input id="image_url" name="image_url" value={formData.image_url} onChange={handleChange} />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label htmlFor="description" className="text-sm font-medium">
                  Descripcion
                </label>
                <Textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows={3}
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label htmlFor="content" className="text-sm font-medium">
                  Contenido de la guia
                </label>
                <Textarea id="content" name="content" value={formData.content} onChange={handleChange} rows={8} />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 border-t pt-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="is_published"
                  checked={formData.is_published}
                  onChange={handleChange}
                />
                Publicada
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="is_active" checked={formData.is_active} onChange={handleChange} />
                Activa para venta
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={savingGuideId === 'new' || (!!editingGuide && savingGuideId === editingGuide.id)}>
                {savingGuideId ? 'Guardando...' : editingGuide ? 'Guardar cambios' : 'Crear guia'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
