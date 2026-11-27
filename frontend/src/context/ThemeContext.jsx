import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

const ThemeContext = createContext();

const STORAGE_KEY = 'theme';

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme debe usarse dentro de ThemeProvider');
  }
  return context;
};

// Por defecto la app es clara; solo es oscura si el usuario lo eligió.
const readSavedTheme = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
};

const applyTheme = (theme) => {
  const root = window.document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(theme);
};

export const ThemeProvider = ({ children }) => {
  const [theme, setThemeState] = useState(readSavedTheme);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const transitionTimer = useRef(null);

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // localStorage no disponible: el tema solo dura la sesión
    }
  }, [theme]);

  useEffect(() => () => clearTimeout(transitionTimer.current), []);

  const themeRef = useRef(theme);
  themeRef.current = theme;

  // Cambia el tema con un fundido único de toda la pantalla (View Transitions). Si el
  // navegador no lo soporta o el usuario pidió menos movimiento, se aplica directo.
  const changeTheme = useCallback((next) => {
    if (next !== 'light' && next !== 'dark') return;
    if (next === themeRef.current) return;

    const apply = () => {
      flushSync(() => setThemeState(next));
      applyTheme(next);
    };

    const root = window.document.documentElement;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (typeof document.startViewTransition === 'function' && !reduceMotion) {
      root.classList.add('theme-switching');
      const transition = document.startViewTransition(apply);
      transition.finished.finally(() => root.classList.remove('theme-switching'));
      return;
    }

    setIsTransitioning(true);
    clearTimeout(transitionTimer.current);
    transitionTimer.current = setTimeout(() => setIsTransitioning(false), 300);
    apply();
  }, []);

  const setTheme = changeTheme;

  const toggleTheme = useCallback(() => {
    changeTheme(themeRef.current === 'dark' ? 'light' : 'dark');
  }, [changeTheme]);

  const value = {
    theme,
    setTheme,
    toggleTheme,
    isDark: theme === 'dark',
    isTransitioning
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};
