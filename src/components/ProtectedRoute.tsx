import { Navigate } from 'react-router-dom';
import { useAuth, UserRole } from '../context/AuthContext';

export function ProtectedRoute({
  children,
  roles,
}: {
  children: JSX.Element;
  roles?: UserRole[];
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] academy-page-bg flex items-center justify-center p-4">
        <div className="academy-card px-8 py-6 text-sm text-academy-muted">
          Loading Master Academy Portal...
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

