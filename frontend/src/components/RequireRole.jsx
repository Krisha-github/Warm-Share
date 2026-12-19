import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function RequireRole({ role, children }) {
  const { loading, role: currentRole } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="ws-route-loading" role="status">Checking your session…</div>;
  }
  if (currentRole !== role) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
