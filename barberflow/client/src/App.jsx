import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import PublicLayout from './components/PublicLayout.jsx';
import DashboardLayout from './components/DashboardLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { Loading } from './components/ui.jsx';
import Home from './pages/Home.jsx';

// Las páginas internas se cargan bajo demanda: el cliente que reserva no descarga el panel.
const BookingPage = lazy(() => import('./pages/booking/BookingPage.jsx'));
const BookingDetail = lazy(() => import('./pages/booking/BookingDetail.jsx'));
const FindBooking = lazy(() => import('./pages/booking/FindBooking.jsx'));
const MockPayment = lazy(() => import('./pages/MockPayment.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Agenda = lazy(() => import('./pages/barber/Agenda.jsx'));
const Blocks = lazy(() => import('./pages/barber/Blocks.jsx'));
const Earnings = lazy(() => import('./pages/barber/Earnings.jsx'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard.jsx'));
const Barbers = lazy(() => import('./pages/admin/Barbers.jsx'));
const Services = lazy(() => import('./pages/admin/Services.jsx'));
const Clients = lazy(() => import('./pages/admin/Clients.jsx'));
const Promos = lazy(() => import('./pages/admin/Promos.jsx'));
const Waitlist = lazy(() => import('./pages/admin/Waitlist.jsx'));
const Settings = lazy(() => import('./pages/admin/Settings.jsx'));

const NotFound = () => (
  <div className="container" style={{ padding: 'var(--space-8) 0' }}>
    <h1>Página no encontrada</h1>
  </div>
);

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="reservar" element={<BookingPage />} />
          <Route path="cita/:code" element={<BookingDetail />} />
          <Route path="mi-cita" element={<FindBooking />} />
          <Route path="pago/simulado/:id" element={<MockPayment />} />
          <Route path="login" element={<Login />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="barbero" element={<ProtectedRoute roles={['barber']}><DashboardLayout /></ProtectedRoute>}>
          <Route index element={<Agenda />} />
          <Route path="bloqueos" element={<Blocks />} />
          <Route path="ganancias" element={<Earnings />} />
        </Route>

        <Route path="admin" element={<ProtectedRoute roles={['admin']}><DashboardLayout /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="agenda" element={<Agenda />} />
          <Route path="barberos" element={<Barbers />} />
          <Route path="servicios" element={<Services />} />
          <Route path="clientes" element={<Clients />} />
          <Route path="promociones" element={<Promos />} />
          <Route path="lista-espera" element={<Waitlist />} />
          <Route path="bloqueos" element={<Blocks />} />
          <Route path="ganancias" element={<Earnings />} />
          <Route path="ajustes" element={<Settings />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
