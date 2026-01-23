/**
 * ResizeObserver error suppression utility
 * 
 * This utility suppresses the "ResizeObserver loop completed with undelivered notifications" 
 * warning that commonly occurs in React applications using Radix UI components.
 * 
 * The warning is benign and does not affect functionality - it occurs when ResizeObserver
 * detects rapid resize changes that cannot be processed within a single animation frame.
 */

let resizeObserverErrorSuppressed = false;

export const suppressResizeObserverErrors = () => {
  if (resizeObserverErrorSuppressed) return;
  
  // Store the original console.error
  const originalError = console.error;
  
  // Override console.error to filter out ResizeObserver warnings
  console.error = (...args: any[]) => {
    // Check if this is the specific ResizeObserver warning
    if (
      args.length > 0 &&
      typeof args[0] === 'string' &&
      args[0].includes('ResizeObserver loop completed with undelivered notifications')
    ) {
      // Suppress this specific warning but log a single debug message
      if (process.env.NODE_ENV === 'development') {
        console.debug('ResizeObserver warning suppressed (this is normal behavior)');
      }
      return;
    }
    
    // For all other errors, use the original console.error
    originalError.apply(console, args);
  };
  
  resizeObserverErrorSuppressed = true;
};

export const createDebouncedResizeObserver = (
  callback: ResizeObserverCallback,
  delay: number = 100
): ResizeObserver => {
  let timeoutId: NodeJS.Timeout;
  
  const debouncedCallback: ResizeObserverCallback = (entries, observer) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      callback(entries, observer);
    }, delay);
  };
  
  return new ResizeObserver(debouncedCallback);
};