import { useAuthContext } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LogOut, BarChart3, ShoppingCart, BookOpen, Settings, Clock3 } from 'lucide-react';
import { useAllOrders } from '@/hooks/useAllOrders';
import { AllOrdersList } from '@/components/AllOrdersList';
import { AdminGuidesManager } from '@/components/AdminGuidesManager';
import { AdminSiteSettings } from '@/components/AdminSiteSettings';
import { AdminPageContent } from '@/components/AdminPageContent';
import { formatCurrencyAmount } from '@/lib/currency';
import Navigation from '@/components/Navigation';

const AdminHome = () => {
  const navigate = useNavigate();
  const { orders, loading } = useAllOrders();
  const now = new Date();
  const pendingCount = orders.filter(
    (order) => order.status === 'pending' && order.payment_status === 'pending',
  ).length;
  const totals = new Map<string, number>();
  for (const order of orders) {
    const date = new Date(order.created_at);
    if (
      order.payment_status === 'paid' &&
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      order.currency
    ) {
      totals.set(order.currency, (totals.get(order.currency) ?? 0) + order.total_amount);
    }
  }
  const monthlySales = [...totals.entries()];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock3 size={20} />Pagos pendientes</CardTitle>
            <CardDescription>Transferencias que necesitan revisión manual</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{loading ? '…' : pendingCount}</p>
            <Button className="mt-4 min-h-11" variant="outline" onClick={() => navigate('/admin?section=orders')}>
              Revisar pedidos
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Ventas confirmadas este mes</CardTitle>
            <CardDescription>Totales separados por moneda</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p>Cargando...</p>
            ) : monthlySales.length === 0 ? (
              <p className="text-muted-foreground">Todavía no hay ventas confirmadas este mes.</p>
            ) : (
              <ul className="space-y-1">
                {monthlySales.map(([currency, amount]) => (
                  <li key={currency} className="text-xl font-semibold">
                    {formatCurrencyAmount(amount, currency)}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Accesos rápidos</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button className="min-h-11" onClick={() => navigate('/admin?section=orders')}>
            <ShoppingCart size={16} className="mr-2" />Pedidos
          </Button>
          <Button className="min-h-11" variant="outline" onClick={() => navigate('/admin?section=guides')}>
            <BookOpen size={16} className="mr-2" />Gestión de guías
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

const AdminDashboard = () => {
  const { signOut } = useAuthContext();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSection = searchParams.get('section');
  const activeSection = ['home', 'orders', 'guides', 'settings'].includes(requestedSection ?? '')
    ? requestedSection ?? 'home'
    : 'home';

  const handleSignOut = async () => {
    const { error } = await signOut();
    if (!error) navigate('/');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 px-4 pb-16 pt-32 dark:from-slate-900 dark:to-slate-800">
      <Navigation />
      <div className="container mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold">
              <BarChart3 size={40} />
              Panel administrativo
            </h1>
            <p className="text-gray-600 dark:text-gray-400">Gestiona pedidos, guías y ajustes desde un solo lugar.</p>
          </div>
          <Button onClick={handleSignOut} variant="outline" className="min-h-11 flex items-center gap-2">
            <LogOut size={18} />
            Cerrar sesión
          </Button>
        </div>

        <Tabs
          value={activeSection}
          onValueChange={(section) => setSearchParams({ section }, { replace: true })}
          className="space-y-6"
        >
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
            <TabsTrigger value="home">Inicio</TabsTrigger>
            <TabsTrigger value="orders">Pedidos</TabsTrigger>
            <TabsTrigger value="guides">Guías</TabsTrigger>
            <TabsTrigger value="settings"><Settings size={16} className="mr-2" />Ajustes</TabsTrigger>
          </TabsList>

          <TabsContent value="home"><AdminHome /></TabsContent>
          <TabsContent value="orders"><AllOrdersList /></TabsContent>
          <TabsContent value="guides"><AdminGuidesManager /></TabsContent>
          <TabsContent value="settings" className="space-y-6">
            <AdminSiteSettings />
            <AdminPageContent />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
