import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from './Spinner';
import AccessDenied from '../pages/AccessDenied';

// <ProtectedRoute roles={['organizer']}>…</ProtectedRoute>
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner label="Checking your session" full />;
  if (!user) return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <AccessDenied />;
  return children;
}
