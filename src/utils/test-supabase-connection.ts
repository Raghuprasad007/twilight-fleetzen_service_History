import { supabase } from '@/integrations/supabase/client';

export async function testSupabaseConnection() {
  try {
    console.log('🔍 Testing Supabase connection...');
    
    // Test 1: Basic connection
    const { data: authData, error: authError } = await supabase.auth.getSession();
    console.log('✅ Auth session check:', authError ? `Error: ${authError.message}` : 'Success');
    
    // Test 2: Check if we can access a simple table
    const { data: testData, error: testError } = await supabase
      .from('vehicles')
      .select('vehicle_number')
      .limit(1);
    
    if (testError) {
      console.error('❌ Database access error:', testError.message || JSON.stringify(testError));
      return {
        success: false,
        error: testError.message || 'Unknown database error',
        details: testError
      };
    }
    
    console.log('✅ Database access successful, found vehicles:', testData?.length || 0);
    
    // Test 3: Check document types table
    const { data: docTypesData, error: docTypesError } = await supabase
      .from('document_types')
      .select('name')
      .limit(1);
    
    if (docTypesError) {
      console.warn('⚠️ Document types table error:', docTypesError.message);
    } else {
      console.log('✅ Document types table accessible');
    }
    
    // Test 4: Check ops_team table
    const { data: opsData, error: opsError } = await supabase
      .from('ops_team')
      .select('id')
      .limit(1);
    
    if (opsError) {
      console.warn('⚠️ Ops team table error:', opsError.message);
    } else {
      console.log('✅ Ops team table accessible');
    }
    
    return {
      success: true,
      tables: {
        vehicles: !testError,
        document_types: !docTypesError,
        ops_team: !opsError
      }
    };
    
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : JSON.stringify(error);
    console.error('❌ Connection test failed:', errorMsg);
    return {
      success: false,
      error: errorMsg,
      details: error
    };
  }
}

// Auto-run the test in development
if (import.meta.env.DEV) {
  testSupabaseConnection();
}