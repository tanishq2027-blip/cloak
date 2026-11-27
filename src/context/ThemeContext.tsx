import React from 'react';

// Light-mode only — no theme switching needed.
// Kept as a no-op provider so existing imports don't break.
export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <>{children}</>;
};

export const useTheme = () => ({ theme: 'light' as const, toggleTheme: () => {}, setTheme: () => {} });
