import { useAuthContext } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, ShoppingBag } from 'lucide-react';
import { ProfileForm } from '@/components/ProfileForm';
import { OrdersList } from '@/components/OrdersList';
import { GuidesList } from '@/components/GuidesList';
import Navigation from '@/components/Navigation';

const Dashboard = () => {
  const { signOut } = useAuthContext();
  const navigate = useNavigate();

  const scrollToSection = (id: string) => {
    const section = document.getElementById(id);
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSignOut = async () => {
    const { error } = await signOut();
    if (!error) {
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 pt-32 pb-16 px-4">
      <Navigation />
      <div className="container mx-auto max-w-4xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400">Bienvenido a tu panel de control</p>
        </div>

        <div className="mb-6 rounded-xl border bg-card p-4">
          <p className="text-sm font-medium text-muted-foreground mb-3">Menú rápido</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => scrollToSection('perfil-section')}>
              Mi perfil
            </Button>
            <Button variant="outline" size="sm" onClick={() => scrollToSection('pedidos-section')}>
              Mis pedidos
            </Button>
            <Button variant="outline" size="sm" onClick={() => scrollToSection('guias-section')}>
              Mis guías
            </Button>
            <Button variant="outline" size="sm" onClick={() => scrollToSection('acciones-section')}>
              Acciones
            </Button>
          </div>
        </div>

        {/* Perfil Editable */}
        <div id="perfil-section" className="mb-8 scroll-mt-36">
          <ProfileForm />
        </div>

        {/* Próximas Secciones */}
        <div className="grid grid-cols-1 gap-8 mb-8">
          <div id="pedidos-section" className="scroll-mt-36">
            <OrdersList />
          </div>
          <div id="guias-section" className="scroll-mt-36">
            <GuidesList />
          </div>
        </div>

        {/* Acciones */}
        <div id="acciones-section" className="flex gap-4 scroll-mt-36">
          <Button onClick={() => navigate('/store')} variant="default" className="flex items-center gap-2">
            <ShoppingBag size={18} />
            Ir a la tienda
          </Button>
          <Button onClick={() => navigate('/')} variant="outline" className="flex items-center gap-2">
            <ArrowLeft size={18} />
            Volver al inicio
          </Button>
          <Button onClick={handleSignOut} variant="destructive" className="flex items-center gap-2">
            <LogOut size={18} />
            Cerrar Sesión
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
