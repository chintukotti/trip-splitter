import { createContext, useContext, useEffect, type ReactNode } from 'react';

type Theme = 'light';

const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({
  theme: 'light',
  toggle: () => {},
});

/** The app is light-theme only. This provider keeps the old API intact
 * while guaranteeing the dark class is never applied. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try {
      localStorage.setItem('ts-theme', 'light');
    } catch {
      // storage unavailable — ignore
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ theme: 'light', toggle: () => {} }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
