import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import type { UserRole } from '@/lib/api';

interface ProtectedRouteProps {
  children: React.ReactNode;
  role?: UserRole;
}

export function ProtectedRoute({ children, role }: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p className="text-muted-foreground">Loading...</p>;
  }

  if (!user) {
    const loginRole = role === 'recruiter' ? 'recruiter' : 'candidate';
    return (
      <Navigate
        to={`/login?role=${loginRole}`}
        state={{ from: location.pathname, role: loginRole }}
        replace
      />
    );
  }

  if (role && user.role !== role) {
    return <Navigate to={user.role === 'recruiter' ? '/recruiter' : '/'} replace />;
  }

  return <>{children}</>;
}
