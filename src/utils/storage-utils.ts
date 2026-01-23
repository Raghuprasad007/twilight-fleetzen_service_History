import { supabase } from '@/integrations/supabase/client';

/**
 * Check if the vehicle-documents storage bucket exists
 */
export const checkStorageBucketExists = async (): Promise<boolean> => {
  try {
    const { data, error } = await supabase.storage.listBuckets();
    
    if (error) {
      console.error('Error checking storage buckets:', error);
      return false;
    }
    
    const bucketExists = data?.some(bucket => bucket.name === 'vehicle-documents') || false;
    console.log('vehicle-documents bucket exists:', bucketExists);
    
    return bucketExists;
  } catch (error) {
    console.error('Failed to check storage buckets:', error);
    return false;
  }
};

/**
 * Get storage setup instructions
 */
export const getStorageSetupInstructions = () => {
  return {
    title: "Storage Setup Required",
    instructions: [
      "1. Go to your Supabase project dashboard",
      "2. Navigate to Storage section",
      "3. Click 'Create Bucket'", 
      "4. Name it 'vehicle-documents'",
      "5. Set it as Public if you want direct file access",
      "6. Save and try uploading again"
    ]
  };
};

/**
 * Handle file upload with proper error handling
 */
export const uploadDocumentFile = async (
  file: File, 
  vehicleNumber: string, 
  documentType: string
): Promise<{ success: boolean; url?: string; error?: string }> => {
  try {
    // Check if bucket exists first
    const bucketExists = await checkStorageBucketExists();
    
    if (!bucketExists) {
      return {
        success: false,
        error: "Storage bucket 'vehicle-documents' not found. Please create it in your Supabase dashboard."
      };
    }
    
    const fileExt = file.name.split('.').pop();
    const fileName = `${vehicleNumber}_${documentType}_${Date.now()}.${fileExt}`;
    
    const { data, error } = await supabase.storage
      .from('vehicle-documents')
      .upload(fileName, file);
    
    if (error) {
      return {
        success: false,
        error: error.message
      };
    }
    
    const { data: { publicUrl } } = supabase.storage
      .from('vehicle-documents')
      .getPublicUrl(fileName);
    
    return {
      success: true,
      url: publicUrl
    };
    
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Unknown upload error'
    };
  }
};