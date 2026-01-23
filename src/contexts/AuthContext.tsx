
/*
  How I disabled the Navbar components based on roles:

  1. **Role Propagation via AuthContext**:
     - In the `AuthContext`, I made sure to fetch and store the user's role (e.g., 'Admin', 'Fleet Manager', 'Parking Incharge', etc.) as soon as the user logs in.
     - This role is made available throughout the app via the `useAuth()` hook.

  2. **Consuming Role in Navbar**:
     - In the `Navbar` component, I used the `useAuth()` hook to access the current user's `role`.
     - Example: `const { user, name, signOut, role } = useAuth();`

  3. **Conditional Rendering of Nav Items**:
     - I defined the navigation items (and sub-items) as arrays of objects.
     - For items that should only be visible to certain roles, I used conditional logic to include or exclude them.
     - Example:
       ```
       const driversSubItems = [
         { title: 'Drivers List', path: '/drivers' },
         { title: 'Helpers List', path: '/helpers' },
         ...(role !== 'Parking Incharge' ? [
           { title: 'Payouts', path: '/drivers/payouts' },
           { title: 'Manage Rules', path: '/drivers/rules' },
         ] : []),
       ];
       ```
     - This pattern can be used for any nav item or section: just check the `role` and include/exclude as needed.

*/
import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';


interface AuthContextType {
  user: User | null;
  name: string | null;
  loading: boolean;
  role: string | null;
  parkingLocationId: string | null;
  opsTeamId: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<string | null>(null);
  const [parkingLocationId, setParkingLocationId] = useState<string | null>(null);
  const [opsTeamId, setOpsTeamId] = useState<string | null>(null);


  // Fetch user role and parking location from ops_team table (optional - don't block loading)
  const fetchUserData = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('ops_team')
        .select('id, role, parking_location_id')
        .eq('user_id', userId)
        .single();

      if (error) {
        console.log('User not found in ops_team table:', error.message);
        setRole(null);
        setParkingLocationId(null);
        setOpsTeamId(null);
        return;
      }

      setRole(data?.role || null);
      setParkingLocationId(data?.parking_location_id || null);
      setOpsTeamId(data?.id || null);
      console.log('✅ User data fetched:', { 
        userId,
        opsTeamId: data?.id,
        role: data?.role, 
        parkingLocationId: data?.parking_location_id 
      });
    } catch (error) {
      console.log('Error fetching user data (non-blocking):', error);
      setRole(null);
      setParkingLocationId(null);
      setOpsTeamId(null);
    }
  };

  // Sign out function.
  const signOut = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setRole(null);
      setParkingLocationId(null);
      setOpsTeamId(null);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  useEffect(() => {
    // Get initial session
    const getInitialSession = async () => {
      try {
        console.log('🔍 Getting initial session...');
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('❌ Error getting session:', error);
          return;
        }

        console.log('📋 Session data:', { 
          hasSession: !!session, 
          hasUser: !!session?.user,
          userEmail: session?.user?.email 
        });

        if (session?.user) {
          console.log('✅ User found, setting user state');
          setUser(session.user);
          // Fetch user data in background, don't wait for it
          fetchUserData(session.user.id);
        } else {
          console.log('ℹ️ No user session found');
        }
      } catch (error) {
        console.error('❌ Error in getInitialSession:', error);
      } finally {
        console.log('🏁 Setting loading to false');
        setLoading(false);
      }
    };

    getInitialSession();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('🔄 Auth state change:', event, { 
          hasSession: !!session, 
          hasUser: !!session?.user 
        });
        
        if (event === 'SIGNED_IN' && session?.user) {
          console.log('✅ User signed in');
          setUser(session.user);
          // Fetch user data in background, don't wait for it
          fetchUserData(session.user.id);
        } else if (event === 'SIGNED_OUT') {
          console.log('👋 User signed out');
          setUser(null);
          setRole(null);
          setParkingLocationId(null);
          setOpsTeamId(null);
        }
        setLoading(false);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const value: AuthContextType = {
    user,
    name: user?.email || null,
    loading,
    role,
    parkingLocationId,
    opsTeamId,
    signOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

