
import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface EnumContextType {
  enums: Record<string, string[]>;
  loading: boolean;
  error: string | null;
}

const EnumContext = createContext<EnumContextType>({
  enums: {},
  loading: true,
  error: null,
});

export const useEnums = () => {
  const context = useContext(EnumContext);
  if (!context) {
    throw new Error('useEnums must be used within an EnumProvider');
  }
  return context;
};

export const EnumProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [enums, setEnums] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchEnums = async () => {
      try {
        const { data, error } = await supabase.rpc('get_app_enums');
        if (error) throw error;
        // Properly cast the JSON response to the expected type
        setEnums((data as Record<string, string[]>) || {});
      } catch (err) {
        console.error('Error fetching enums:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch enums');
      } finally {
        setLoading(false);
      }
    };

    fetchEnums();
  }, []);

  return (
    <EnumContext.Provider value={{ enums, loading, error }}>
      {children}
    </EnumContext.Provider>
  );
};
