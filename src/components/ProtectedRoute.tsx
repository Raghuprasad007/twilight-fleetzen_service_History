
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Skeleton } from './ui/skeleton';

const ProtectedRoute = ({ children }: { children: React.ReactElement }) => {
  const { user, loading, role } = useAuth();
  const location = useLocation();
  
  console.log('🛡️ ProtectedRoute render:', { 
    path: location.pathname, 
    user: !!user, 
    loading 
  });

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center space-y-4 flex-col">
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }


  // Redirect Parking Incharge to Inspections Submissions (Completed tab) on entry
  if (
    role === 'Parking Incharge' &&
    !location.pathname.startsWith('/inspections/schedules')
  ) {
    // Only intercept common landing routes to avoid hijacking deep links
    const landingPaths = ['/', '/trips', '/inspections', '/inspections/forms'];
    if (landingPaths.includes(location.pathname)) {
      return <Navigate to="/inspections/schedules?tab=completed" replace />;
    }
  }

  return children;
};

export default ProtectedRoute;
