import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/Toast';
import AppShell from './components/AppShell';
import RequireRole from './components/RequireRole';
import './styles/global.css';
import './styles/components.css';
import './app.css';

const LandingPage = lazy(() => import('./pages/LandingPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const DonorPage = lazy(() => import('./pages/DonorPage.jsx'));
const NGOPage = lazy(() => import('./pages/NGOPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const WarehousePage = lazy(() => import('./pages/WarehousePage.jsx'));

function DemoBanner() {
  const { isDemo, signOut } = useAuth();
  const navigate = useNavigate();

  if (!isDemo) return null;

  const exitDemo = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <aside className="ws-demo-banner" role="status" aria-live="polite">
      <span>Demo mode - sample data</span>
      <button type="button" onClick={exitDemo}>Exit demo</button>
    </aside>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <DemoBanner />
          <Suspense fallback={<div className="ws-route-loading" role="status">Loading Warm Share…</div>}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route element={<RequireRole role="Donor"><AppShell /></RequireRole>}>
                <Route path="/donor" element={<DonorPage />} />
              </Route>
              <Route element={<RequireRole role="NGO"><AppShell /></RequireRole>}>
                <Route path="/ngo" element={<NGOPage />} />
              </Route>
              <Route element={<RequireRole role="Admin"><AppShell /></RequireRole>}>
                <Route path="/admin" element={<AdminPage />} />
              </Route>
              <Route element={<RequireRole role="WarehouseOperator"><AppShell /></RequireRole>}>
                <Route path="/warehouse" element={<WarehousePage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
