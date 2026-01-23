import React, { useState, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Upload, X, Image as ImageIcon, Plus, Eye, ZoomIn, Camera } from 'lucide-react';

interface ImageUploadProps {
  onImageUploaded: (urls: string[]) => void;
  currentImages?: string[];
  disabled?: boolean;
  itemId: string;
  submissionId?: string;
  hidePreview?: boolean;
  maxImages?: number;
}

export function ImageUpload({ 
  onImageUploaded, 
  currentImages = [], 
  disabled, 
  itemId,
  submissionId,
  hidePreview = false,
  maxImages = 5
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [previews, setPreviews] = useState<string[]>(currentImages || []);
  const [uploadingFiles, setUploadingFiles] = useState<Set<string>>(new Set());
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const lastCallbackData = useRef<string>('');
  const isCameraUpload = useRef<boolean>(false);

  // Sync previews with currentImages when they change
  useEffect(() => {
    setPreviews(currentImages || []);
  }, [currentImages]);

  // Cleanup effect to remove any event listeners
  useEffect(() => {
    return () => {
      // Remove any beforeunload listeners on cleanup
      const preventRefresh = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        e.returnValue = '';
        return '';
      };
      window.removeEventListener('beforeunload', preventRefresh);
    };
  }, []);

  const compressImage = (file: File, maxWidth: number = 1920, maxHeight: number = 1080, quality: number = 0.8): Promise<File> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        // Calculate new dimensions while maintaining aspect ratio
        let { width, height } = img;
        
        if (width > height) {
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = (width * maxHeight) / height;
            height = maxHeight;
          }
        }

        // Set canvas dimensions
        canvas.width = width;
        canvas.height = height;

        // Draw and compress
        ctx?.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const compressedFile = new File([blob], file.name, {
                type: 'image/jpeg',
                lastModified: Date.now(),
              });
              resolve(compressedFile);
            } else {
              resolve(file); // Fallback to original file
            }
          },
          'image/jpeg',
          quality
        );
      };

      img.src = URL.createObjectURL(file);
    });
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    event.preventDefault();
    event.stopPropagation();
    
    // Prevent page refresh for camera uploads
    event.nativeEvent.stopImmediatePropagation();
    
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    // Check if adding these files would exceed max limit
    if (previews.length + files.length > maxImages) {
      toast({
        title: "Too many images",
        description: `You can only upload up to ${maxImages} images. Currently have ${previews.length}, trying to add ${files.length}.`,
        variant: "destructive"
      });
      return;
    }

    // Validate each file
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        toast({
          title: "Invalid file type",
          description: `${file.name} is not a valid image file (JPG, PNG, GIF, WebP)`,
          variant: "destructive"
        });
        return;
      }

      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: `${file.name} is larger than 10MB`,
          variant: "destructive"
        });
        return;
      }
    }

    // Create previews for all files first and update state immediately
    const previewPromises = files.map(file => {
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const previewUrl = e.target?.result as string;
          resolve(previewUrl);
        };
        reader.readAsDataURL(file);
      });
    });

    // Wait for all previews to be created, then update state and start upload
    Promise.all(previewPromises).then(async (previewUrls) => {
      // Add previews to state immediately
      setPreviews(prev => [...prev, ...previewUrls]);
      
      // Now process each file sequentially to avoid race conditions
      const uploadedUrls: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileId = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
        setUploadingFiles(prev => new Set(prev).add(fileId));

        // Compress and upload file
        try {
          const compressedFile = await compressImage(file);
          const uploadedUrl = await uploadFile(compressedFile, fileId);
          uploadedUrls.push(uploadedUrl);
        } catch (error) {
          console.error('❌ Error compressing/uploading image:', error);
          // Fallback to original file if compression fails
          try {
            const uploadedUrl = await uploadFile(file, fileId);
            uploadedUrls.push(uploadedUrl);
          } catch (fallbackError) {
            console.error('❌ Fallback upload also failed:', fallbackError);
          }
        }
      }

      // Update all previews with actual URLs and call onImageUploaded
      if (uploadedUrls.length > 0) {
        // Create the final previews array by combining existing previews with new URLs
        setPreviews(prev => {
          // Filter out blob URLs and base64 data URLs, keep only actual uploaded URLs
          const existingPreviews = prev.filter(p => 
            !p.startsWith('blob:') && !p.startsWith('data:')
          );
          const finalPreviews = [...existingPreviews, ...uploadedUrls];
          
          // Only call onImageUploaded if the data has actually changed
          const finalPreviewsString = JSON.stringify(finalPreviews);
          if (finalPreviewsString !== lastCallbackData.current) {
            lastCallbackData.current = finalPreviewsString;
            onImageUploaded(finalPreviews);
          }
          
          return finalPreviews;
        });
      } else {
        const previewUrlsString = JSON.stringify(previewUrls);
        if (previewUrlsString !== lastCallbackData.current) {
          lastCallbackData.current = previewUrlsString;
          onImageUploaded(previewUrls);
        }
      }
    });

    // Clear the input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = '';
    }
  };

  const uploadFile = async (file: File, fileId: string): Promise<string> => {
    try {
      setUploading(true);
      
      // Generate unique filename with submission and item context
      const fileExt = file.name.split('.').pop();
      const timestamp = Date.now();
      const randomId = Math.random().toString(36).substring(2, 8);
      const fileName = `${submissionId || 'temp'}_${itemId}_${timestamp}_${randomId}.${fileExt}`;
      
      // Upload to the public folder as per your policy
      const filePath = `public/${fileName}`;

      console.log('📤 Uploading file:', fileName, 'to path:', filePath);

      // Upload to Supabase Storage
      const { data, error } = await supabase.storage
        .from('inspection-photos')
        .upload(filePath, file);

      if (error) {
        console.error('❌ Supabase upload error:', error);
        throw error;
      }

      console.log('✅ Supabase upload successful, data:', data);

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('inspection-photos')
        .getPublicUrl(filePath);

      console.log('🔗 Generated public URL:', publicUrl);

      toast({
        title: "Image uploaded successfully",
        description: "Your image has been uploaded and is ready to use."
      });

      return publicUrl;

    } catch (error) {
      console.error('Error uploading image:', error);
      toast({
        title: "Upload failed",
        description: "There was an error uploading your image. Please try again.",
        variant: "destructive"
      });
      throw error;
    } finally {
      setUploading(false);
      setUploadingFiles(prev => {
        const newSet = new Set(prev);
        newSet.delete(fileId);
        return newSet;
      });
    }
  };

  const removeImage = (index: number) => {
    const newPreviews = previews.filter((_, i) => i !== index);
    setPreviews(newPreviews);
    // Call onImageUploaded after state update
    onImageUploaded(newPreviews);
  };

  const viewImage = (url: string) => {
    setSelectedImage(url);
  };

  const closeModal = () => {
    setSelectedImage(null);
  };

  const triggerFileSelect = () => {
    isCameraUpload.current = false;
    fileInputRef.current?.click();
  };

  const triggerCameraCapture = () => {
    isCameraUpload.current = true;
    cameraInputRef.current?.click();
  };

  return (
    <div className="space-y-4">
      {/* Hidden file input for gallery */}
      <Input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileSelect}
        disabled={uploading || disabled}
        className="hidden"
      />
      
      {/* Hidden file input for camera */}
      <Input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelect}
        onFocus={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onBlur={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        disabled={uploading || disabled}
        className="hidden"
      />
      
      {/* Image Previews Grid */}
      {previews.length > 0 && !hidePreview && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {previews.map((preview, index) => (
            <div key={index} className="relative group">
              <div className="aspect-square rounded-lg overflow-hidden border-2 border-gray-200 hover:border-gray-300 transition-colors">
                <img
                  src={preview}
                  alt={`Preview ${index + 1}`}
                  className="w-full h-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
                  onClick={() => viewImage(preview)}
                />
                
                {/* Overlay with actions */}
                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-all duration-200 flex items-center justify-center">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-8 w-8 rounded-full p-0"
                      onClick={() => viewImage(preview)}
                    >
                      <ZoomIn className="h-4 w-4" />
                    </Button>
                    {!disabled && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="h-8 w-8 rounded-full p-0"
                        onClick={() => removeImage(index)}
                        disabled={uploading}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Image number badge */}
              <div className="absolute -top-1 -left-1 bg-blue-600 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-medium">
                {index + 1}
              </div>
            </div>
          ))}
        </div>
      )}
      
      {/* Upload area */}
      {previews.length < maxImages && (
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
          <div className="space-y-4">
            <div className="flex justify-center">
              <ImageIcon className="h-12 w-12 text-gray-400" />
            </div>
            <div className="space-y-2">
              <p className="text-sm text-gray-600">
                {previews.length > 0 
                  ? `Add more images (${previews.length}/${maxImages})`
                  : 'Upload inspection photos'
                }
              </p>
              {!disabled && (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      triggerCameraCapture();
                    }}
                    disabled={uploading}
                    className="flex-1"
                  >
                    <Camera className="h-4 w-4 mr-2" />
                    {uploading ? 'Uploading...' : 'Camera'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      triggerFileSelect();
                    }}
                    disabled={uploading}
                    className="flex-1"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    {uploading ? 'Uploading...' : 'Gallery'}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* Upload progress */}
      {uploadingFiles.size > 0 && (
        <div className="text-sm text-blue-600 text-center">
          <div className="flex items-center justify-center space-x-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            <span>Uploading {uploadingFiles.size} image{uploadingFiles.size > 1 ? 's' : ''}...</span>
          </div>
        </div>
      )}

      {/* Image Modal */}
      {selectedImage && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
          onClick={closeModal}
        >
          <div className="relative max-w-4xl max-h-full">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="absolute -top-2 -right-2 h-8 w-8 rounded-full p-0 z-10"
              onClick={closeModal}
            >
              <X className="h-4 w-4" />
            </Button>
            <img
              src={selectedImage}
              alt="Full size preview"
              className="max-w-full max-h-full object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
}