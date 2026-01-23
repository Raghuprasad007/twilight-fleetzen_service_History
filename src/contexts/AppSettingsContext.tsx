
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

type Theme = "light" | "dark" | "system";

interface AppSettingsContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  isDarkMode: boolean;
  locale: string;
}

const AppSettingsContext = createContext<AppSettingsContextType | undefined>(undefined);

export const AppSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('theme') as Theme) || 'light';
    }
    return 'light';
  });
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [locale] = useState('en-US'); // Default locale

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");

    let effectiveTheme = theme;
    if (theme === "system") {
      effectiveTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    
    // Default to light mode
    if (!effectiveTheme || effectiveTheme === "system") {
      effectiveTheme = "light";
    }
    
    root.classList.add(effectiveTheme);
    setIsDarkMode(effectiveTheme === 'dark');
    localStorage.setItem('theme', theme);
  }, [theme]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  const value = { theme, setTheme, isDarkMode, locale };

  return (
    <AppSettingsContext.Provider value={value}>
      {children}
    </AppSettingsContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(AppSettingsContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within an AppSettingsProvider');
  }
  return context;
};
