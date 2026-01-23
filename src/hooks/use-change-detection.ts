import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Deep comparison function to check if two objects are equal
 */
function deepEqual(obj1: any, obj2: any): boolean {
  if (obj1 === obj2) return true;
  
  if (obj1 == null || obj2 == null) return obj1 === obj2;
  
  if (typeof obj1 !== typeof obj2) return false;
  
  if (typeof obj1 !== 'object') return obj1 === obj2;
  
  if (Array.isArray(obj1) !== Array.isArray(obj2)) return false;
  
  if (Array.isArray(obj1)) {
    if (obj1.length !== obj2.length) return false;
    for (let i = 0; i < obj1.length; i++) {
      if (!deepEqual(obj1[i], obj2[i])) return false;
    }
    return true;
  }
  
  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);
  
  if (keys1.length !== keys2.length) return false;
  
  for (const key of keys1) {
    if (!keys2.includes(key)) return false;
    if (!deepEqual(obj1[key], obj2[key])) return false;
  }
  
  return true;
}

/**
 * Hook for detecting changes in array data (useful for forms with multiple items)
 * @param currentItems - The current array of items
 * @param originalItems - The original array of items
 * @param keyField - The field to use as unique identifier for items
 */
export function useArrayChangeDetection<T extends Record<string, any>>(
  currentItems: T[],
  originalItems: T[],
  keyField: keyof T = 'id' as keyof T
) {
  const [hasChanges, setHasChanges] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const originalItemsRef = useRef<T[]>(originalItems);

  // Compare arrays by checking if items have been added, removed, or modified
  const compareArrays = useCallback((current: T[], original: T[]): boolean => {
    if (current.length !== original.length) return false;

    // Create maps for easier comparison
    const currentMap = new Map(current.map(item => [item[keyField], item]));
    const originalMap = new Map(original.map(item => [item[keyField], item]));

    // Check if all keys exist in both maps
    if (currentMap.size !== originalMap.size) return false;

    // Check if all items are equal
    for (const [key, currentItem] of currentMap) {
      const originalItem = originalMap.get(key);
      if (!originalItem || !deepEqual(currentItem, originalItem)) {
        return false;
      }
    }

    return true;
  }, [keyField]);

  // Update hasChanges when currentItems or originalItems change
  useEffect(() => {
    if (!isInitialized) {
      setIsInitialized(true);
      return;
    }

    const changed = !compareArrays(currentItems, originalItemsRef.current);
    setHasChanges(changed);
  }, [currentItems, compareArrays, isInitialized]);

  // Update original items reference when originalItems changes
  useEffect(() => {
    originalItemsRef.current = originalItems;
    if (isInitialized) {
      const changed = !compareArrays(currentItems, originalItems);
      setHasChanges(changed);
    }
  }, [originalItems, currentItems, compareArrays, isInitialized]);

  // Reset changes (useful after successful save)
  const resetChanges = useCallback(() => {
    originalItemsRef.current = currentItems;
    setHasChanges(false);
  }, [currentItems]);

  // Update original items (useful when loading new data)
  const updateOriginalItems = useCallback((newOriginalItems: T[]) => {
    originalItemsRef.current = newOriginalItems;
    const changed = !compareArrays(currentItems, newOriginalItems);
    setHasChanges(changed);
  }, [currentItems, compareArrays]);

  return {
    hasChanges,
    isInitialized,
    resetChanges,
    updateOriginalItems
  };
}

export default useArrayChangeDetection;
