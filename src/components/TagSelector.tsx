import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { 
  Popover, 
  PopoverContent, 
  PopoverTrigger 
} from '@/components/ui/popover';
import { 
  Command, 
  CommandEmpty, 
  CommandGroup, 
  CommandInput, 
  CommandItem, 
  CommandList 
} from '@/components/ui/command';
import { Check, ChevronsUpDown, Tag, X, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface InspectionTag {
  tag_id: string;
  tag_name: string;
  tag_value: string;
  description?: string;
}

interface TagSelectorProps {
  selectedTags: string[];
  onTagsChange: (tagIds: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  showCreateNew?: boolean;
  onCreateNew?: () => void;
}

export function TagSelector({
  selectedTags,
  onTagsChange,
  placeholder = "Select tags...",
  disabled = false,
  className,
  showCreateNew = false,
  onCreateNew
}: TagSelectorProps) {
  const [availableTags, setAvailableTags] = useState<InspectionTag[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadTags();
  }, []);

  const loadTags = async () => {
    try {
      setLoading(true);
      // Mock data since inspection_tags table doesn't exist in current schema
      const mockTags: InspectionTag[] = [
        { tag_id: '1', tag_name: 'Engine', tag_value: 'Good', description: 'Engine condition' },
        { tag_id: '2', tag_name: 'Brakes', tag_value: 'Excellent', description: 'Brake system status' },
        { tag_id: '3', tag_name: 'Tires', tag_value: 'Fair', description: 'Tire condition' },
        { tag_id: '4', tag_name: 'Lights', tag_value: 'Good', description: 'Lighting system' },
        { tag_id: '5', tag_name: 'Safety', tag_value: 'Excellent', description: 'Safety equipment' }
      ];
      setAvailableTags(mockTags);
    } catch (error) {
      console.error('Error loading tags:', error);
      toast({
        title: "Error",
        description: "Failed to load tags",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleTagToggle = (tagId: string) => {
    if (selectedTags.includes(tagId)) {
      onTagsChange(selectedTags.filter(id => id !== tagId));
    } else {
      onTagsChange([...selectedTags, tagId]);
    }
  };

  const handleRemoveTag = (tagId: string) => {
    onTagsChange(selectedTags.filter(id => id !== tagId));
  };

  const getSelectedTagLabels = () => {
    return selectedTags.map(tagId => {
      const tag = availableTags.find(t => t.tag_id === tagId);
      if (!tag) return tagId;
      
      // Handle JSON array format
      try {
        const parsedValue = JSON.parse(tag.tag_value);
        if (Array.isArray(parsedValue)) {
          return `${tag.tag_name}: ${parsedValue.join(', ')}`;
        }
      } catch {
        // If not JSON, use as is
      }
      
      return `${tag.tag_name}: ${tag.tag_value}`;
    });
  };

  const groupedTags = availableTags.reduce((acc, tag) => {
    if (!acc[tag.tag_name]) {
      acc[tag.tag_name] = [];
    }
    acc[tag.tag_name].push(tag);
    return acc;
  }, {} as Record<string, InspectionTag[]>);

  return (
    <div className={cn("space-y-2", className)}>
      <Label>Tags</Label>
      
      {/* Selected Tags Display */}
      {selectedTags.length > 0 && (
        <div className="flex flex-wrap gap-2 p-2 border rounded-md bg-gray-50">
          {getSelectedTagLabels().map((label, index) => (
            <Badge
              key={selectedTags[index]}
              variant="secondary"
              className="flex items-center space-x-1 bg-blue-100 text-blue-800"
            >
              <Tag className="w-3 h-3" />
              <span>{label}</span>
              {!disabled && (
                <button
                  onClick={() => handleRemoveTag(selectedTags[index])}
                  className="ml-1 hover:bg-blue-200 rounded-full p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}

      {/* Tag Selection Popover */}
      {!disabled && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="w-full justify-between"
            >
              {selectedTags.length > 0 
                ? `${selectedTags.length} tag${selectedTags.length > 1 ? 's' : ''} selected`
                : placeholder
              }
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0" align="start">
            <Command>
              <CommandInput placeholder="Search tags..." />
              <CommandList>
                <CommandEmpty>
                  <div className="text-center py-4">
                    <Tag className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                    <p className="text-sm text-gray-600">No tags found</p>
                    {showCreateNew && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2"
                        onClick={() => {
                          setOpen(false);
                          onCreateNew?.();
                        }}
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Create New Tag
                      </Button>
                    )}
                  </div>
                </CommandEmpty>
                {Object.entries(groupedTags).map(([tagName, tagList]) => (
                  <CommandGroup key={tagName} heading={tagName}>
                    {tagList.map((tag) => (
                      <CommandItem
                        key={tag.tag_id}
                        value={`${tag.tag_name} ${tag.tag_value}`.replace(/[\[\]"]/g, '')}
                        onSelect={() => handleTagToggle(tag.tag_id)}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            selectedTags.includes(tag.tag_id) ? "opacity-100" : "opacity-0"
                          )}
                        />
                        <div className="flex-1">
                          <div className="font-medium">
                            {(() => {
                              try {
                                const parsedValue = JSON.parse(tag.tag_value);
                                if (Array.isArray(parsedValue)) {
                                  return parsedValue.join(', ');
                                }
                              } catch {
                                // If not JSON, use as is
                              }
                              return tag.tag_value;
                            })()}
                          </div>
                          {tag.description && (
                            <div className="text-xs text-gray-500">{tag.description}</div>
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))}
                {showCreateNew && (
                  <CommandGroup>
                    <CommandItem onSelect={() => {
                      setOpen(false);
                      onCreateNew?.();
                    }}>
                      <Plus className="mr-2 h-4 w-4" />
                      Create New Tag
                    </CommandItem>
                  </CommandGroup>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

export default TagSelector;
