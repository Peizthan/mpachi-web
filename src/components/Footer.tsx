import { Instagram, Linkedin, Facebook, MessageCircle } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

const socials = [
  { label: 'Instagram', Icon: Instagram, href: 'https://www.instagram.com/psi.mariapazjimenez/' },
  { label: 'LinkedIn', Icon: Linkedin, href: 'https://www.linkedin.com/in/mar%C3%ADa-paz-jim%C3%A9nez-frontanilla-78747996/' },
  { label: 'Facebook', Icon: Facebook, href: 'https://www.facebook.com/psi.mariapazjimenez/' },
];

const Footer = ({ whatsappUrl }: { whatsappUrl?: string }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === '/';

  const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, anchor: string) => {
    e.preventDefault();
    if (isHome) {
      const element = document.querySelector(anchor);
      if (element) element.scrollIntoView({ behavior: "smooth" });
    } else {
      navigate('/' + anchor);
    }
  };

  return (
    <footer className="bg-foreground text-background py-6">
      <div className="container mx-auto px-4">
        <div className="space-y-6 mb-6">
          <div className="space-y-4">
            <h3 className="font-heading text-xl font-bold text-accent text-center">Sígueme en redes</h3>
            <div className="flex flex-wrap justify-center gap-x-3 gap-y-4 font-decorative sm:gap-x-6">
              {[...socials, ...(whatsappUrl ? [{ label: 'WhatsApp', Icon: MessageCircle, href: whatsappUrl }] : [])].map(({ label, Icon, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-28 flex-col items-center gap-1 rounded-lg py-2 text-center transition-colors hover:bg-background/10 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <span className="flex h-12 w-12 items-center justify-center text-accent">
                    <Icon size={24} aria-hidden="true" />
                  </span>
                  <span>{label}</span>
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-4 pt-6 border-t border-background/20">
            <h3 className="font-heading text-xl font-bold text-accent text-center">¡Conocé más sobre mí!</h3>
            <nav className="flex flex-wrap justify-center items-center gap-y-3 font-decorative divide-x divide-background/20">
              <a href="/#inicio" onClick={(e) => handleAnchorClick(e, "#inicio")} className="hover:text-accent transition-colors px-2 text-sm md:text-base">
                Inicio
              </a>
              <a href="/#productos" onClick={(e) => handleAnchorClick(e, "#productos")} className="hover:text-accent transition-colors px-2 text-sm md:text-base">
                Productos
              </a>
              <a href="/#sobre-mi" onClick={(e) => handleAnchorClick(e, "#sobre-mi")} className="hover:text-accent transition-colors px-2 text-sm md:text-base">
                Sobre Mí
              </a>
              <a href="/#consultas" onClick={(e) => handleAnchorClick(e, "#consultas")} className="hover:text-accent transition-colors px-2 text-sm md:text-base">
                Consultas
              </a>
            </nav>
          </div>
        </div>

        <div className="border-t border-background/20 pt-4 font-decorative text-center">
          <div className="flex flex-col items-center gap-1">
            <p className="text-base">© {new Date().getFullYear()} María Paz Jiménez. Todos los derechos reservados.</p>
            <p className="text-sm text-background/60">Psicología Clínica • Educación Emocional • BEING</p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
