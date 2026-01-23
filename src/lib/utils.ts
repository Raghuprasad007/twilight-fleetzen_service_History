import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Safely converts a Date object to YYYY-MM-DD format without timezone conversion issues
 * This prevents the "one day prior" problem that occurs with toISOString()
 */
export function toDateString(date: Date | undefined | null): string | undefined {
  if (!date) return undefined
  
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  
  return `${year}-${month}-${day}`
}
