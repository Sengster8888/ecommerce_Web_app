import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/hooks/useAuth';

interface StorefrontRouteProps {
  children: React.ReactNode;
}

export const StorefrontRoute: React.FC<StorefrontRouteProps> = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center">
        <div className="flex flex-col items-center gap-space-sm">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="font-body-md text-on-surface-variant">Verifying session...</p>
        </div>
      </div>
    );
  }

  // If logged in as admin, they should not access storefront/customer routes.
  if (isAuthenticated && user?.role?.toUpperCase() === 'ADMIN') {
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
};
