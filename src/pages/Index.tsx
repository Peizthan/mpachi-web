import { useNavigate } from "react-router-dom";
import { usePageContent } from "@/hooks/usePageContent";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useStoreGuides } from "@/hooks/useStoreGuides";
import { formatCurrencyAmount, resolveGuidePrice } from "@/lib/currency";

const Index = () => {
  const navigate = useNavigate();
  const { content: pc, error: pageContentError } = usePageContent();
  const { guides, loading: guidesLoading, error: guidesError } = useStoreGuides();
  const contact = /^https:\/\/wa\.me\/([1-9]\d{7,14})\/?(?:\?.*)?$/.exec(pc.consultations_whatsapp.trim());
  const whatsappUrl = 'https://wa.me/' + (contact?.[1] ?? '595983448991');
  const consultationUrl = whatsappUrl + '?text=' + encodeURIComponent('Hola, Pachi. Me gustaría consultar sobre una sesión, los horarios disponibles y los honorarios.');

  // Función para scroll suave a una sección
  const scrollToSection = (sectionId: string) => {
    const element = document.querySelector(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors">
      <Navigation />
      {pageContentError && (
        <p role="status" className="sr-only">
          No se pudo actualizar parte del contenido del sitio. Se muestran textos básicos.
        </p>
      )}

      {/* ============================================================
          SECCIÓN HERO - id="inicio"
          El punto de entrada principal con título, subtítulo y CTA
          ============================================================ */}
      <section 
        id="inicio" 
        className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden pt-32 transition-colors"
      >
        {/* Decoración - logo en top right (solo desktop) */}
        <div className="hidden lg:block absolute top-40 right-10 animate-float opacity-80">
          <img src="/assets/brand-logo.png" alt="Brand Logo" width={80} height={80} className="drop-shadow-lg" />
        </div>

        {/* Logo centrado en la parte inferior */}
        <div className="flex justify-center w-full absolute left-0 right-0" style={{ bottom: 15 }}>
          <img src="/assets/brand-logo.png" alt="Brand Logo" width={60} height={60} className="drop-shadow-lg" />
        </div>

        <div className="container mx-auto px-4 py-20">
          <div className="max-w-4xl mx-auto text-center animate-fade-in relative z-10">
            <h1 className="font-heading text-5xl font-bold mb-6 text-foreground uppercase tracking-wider">
                {pc.hero_title}
            </h1>
            <p className="font-decorative text-2xl md:text-3xl mb-8 text-secondary-orange tracking-wide">
                {pc.hero_subtitle}
            </p>
            <p className="font-decorative text-lg md:text-xl mb-12 text-foreground/90 leading-relaxed max-w-3xl mx-auto">
                {pc.hero_description}
            </p>

            {/* Botón CTA que desplaza a la sección de productos */}
            <Button 
              size="lg" 
              className="font-heading text-base min-w-[200px] shadow-medium hover:shadow-hover transition-all"
              onClick={() => scrollToSection("#productos")}
            >
              Ver Guías
            </Button>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECCIÓN PRODUCTOS - id="productos"
          Grid de cuatro tarjetas para las guías por edad
          ============================================================ */}
      <section id="productos" className="py-20 bg-background relative">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <h2 className="font-heading text-4xl font-bold text-center mb-4 text-foreground">
              Nuestras Guías
            </h2>
            <p className="font-decorative text-lg text-center text-foreground/80 mb-12">
              Herramientas prácticas adaptadas a cada edad
            </p>

            {guidesLoading ? (
              <p className="text-center text-muted-foreground">Cargando guías...</p>
            ) : guidesError ? (
              <p className="text-center text-destructive">No se pudo cargar el catálogo. Intenta nuevamente más tarde.</p>
            ) : guides.length === 0 ? (
              <p className="text-center text-muted-foreground">Estamos preparando las próximas guías.</p>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
                {guides.map((guide) => {
                  const amount = resolveGuidePrice(guide.price_amount, guide.price_cents, guide.currency);
                  const isPack = guide.category?.toLowerCase() === 'pack';
                  return (
                    <div
                      key={guide.id}
                      className={`rounded-lg border border-border bg-card p-6 shadow-soft transition-all hover:shadow-hover ${
                        isPack ? 'ring-2 ring-primary' : ''
                      }`}
                    >
                      {guide.example && <p className="mb-2 text-sm font-semibold text-muted-foreground">Ejemplo · No disponible para compra</p>}
                      <h3 className={`mb-3 font-heading text-xl font-bold ${isPack ? 'text-primary' : 'text-foreground'}`}>
                        {guide.title}
                      </h3>
                      <p className="mb-4 font-decorative text-sm leading-relaxed text-foreground/80">
                        {guide.description || 'Más información próximamente.'}
                      </p>
                      <p className="mb-5 text-lg font-semibold">
                        {guide.example && 'Referencia · '}{amount === null ? 'Precio en revisión' : formatCurrencyAmount(amount, guide.currency)}
                        {guide.alternate_price && (
                          <span className="block">{formatCurrencyAmount(guide.alternate_price, guide.currency.toUpperCase() === 'PYG' ? 'USD' : 'PYG')}</span>
                        )}
                      </p>
                      <Button
                        size="sm"
                        variant={isPack ? 'default' : 'outline'}
                        className="min-h-11 w-full"
                        onClick={() => navigate(`/store?product=${encodeURIComponent(guide.id)}`)}
                      >
                        {guide.example ? 'Ver ejemplo' : 'Ver guía'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============================================================
          SECCIÓN SOBRE MÍ - id="sobre-mi"
          Biografia en dos columnas con imagen
          ============================================================ */}
      <section id="sobre-mi" className="py-20 bg-card/50 relative">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <h2 className="font-heading text-4xl font-bold text-center mb-12 text-foreground">
                {pc.about_title}
            </h2>

            {/* Grid de dos columnas: biografía + imagen */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
              {/* Columna izquierda: Texto biográfico */}
              <div className="space-y-6">
                <p className="font-decorative text-lg text-foreground/90 leading-relaxed">
                  {pc.about_bio_1}
                </p>
              </div>

              {/* Columna derecha: Imagen */}
              <div className="flex justify-center">
                <img 
                  src="/images/1.png" 
                  alt="María Paz Jiménez" 
                  className="w-80 h-80 md:w-96 md:h-96 object-contain rounded-lg shadow-medium"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECCIÓN CONSULTAS - id="consultas"
          Información sobre consultas 1:1 y cómo reservar
          ============================================================ */}
      <section id="consultas" className="py-20 bg-background relative">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="font-heading text-4xl font-bold mb-4 text-foreground">
                {pc.consultations_title}
            </h2>
            <p className="font-decorative text-lg text-foreground/80 mb-12">
                {pc.consultations_subtitle}
            </p>

            {/* Card de información */}
            <div className="bg-card border border-border rounded-lg shadow-soft p-8 mb-8">
              <h3 className="font-heading text-2xl font-bold mb-4 text-foreground">
                Detalles de la Sesión
              </h3>
              
              <p className="mb-8 font-decorative text-lg text-foreground/90">
                Escribime para consultar modalidad, disponibilidad y honorarios.
              </p>
              <Button asChild size="lg" className="h-auto min-h-11 max-w-full whitespace-normal px-4 font-heading text-base">
                <a href={consultationUrl} target="_blank" rel="noopener noreferrer">
                  Consultar por WhatsApp
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <Footer whatsappUrl={whatsappUrl} />
    </div>
  );
};

export default Index;

