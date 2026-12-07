import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '../common/Feedback.jsx';
import { useAuth } from '../../context/authState.js';

export default function RequireAuth() {
  const session = useAuth();
  const location = useLocation();
  if (session.loading) return <div className="shell page"><Loading>Restoring your session…</Loading></div>;
  if (!session.user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}
