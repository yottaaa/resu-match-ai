import { Navigate } from 'react-router-dom';

interface LegacyAuthRedirectProps {
  mode: 'login' | 'register';
  role: 'candidate' | 'recruiter';
}

export function LegacyAuthRedirect({ mode, role }: LegacyAuthRedirectProps) {
  return <Navigate to={`/${mode}?role=${role}`} replace />;
}
