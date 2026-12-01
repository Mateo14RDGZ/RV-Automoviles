import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

// Diseño de los choferes del camion: sin menu lateral, solo la barra superior y la seccion de auxilio.
const ChoferLayout = () => {
  const { user, logout } = useAuth();
  const { toggleTheme } = useTheme();
  const navigate = useNavigate();

  // Atajo Shift+L: alterna modo claro/oscuro (no actúa mientras se escribe en un campo)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code !== 'KeyL' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      e.preventDefault();
      toggleTheme();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleTheme]);

  const salir = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="auxilio-app min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900 shadow-lg" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-6xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 text-white">
            <span className="text-3xl font-extrabold tracking-tight">RV</span>
            <span className="text-xs font-light uppercase text-white/90" style={{ letterSpacing: '0.25em' }}>Automóviles</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right text-white leading-tight min-w-0 hidden sm:block">
              <div className="text-sm font-semibold truncate">{user?.email}</div>
              <div className="text-xs text-white/80">Chofer</div>
            </div>
            <button
              onClick={salir}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors min-h-[44px]"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-4 md:py-8">
        <Outlet />
      </main>
    </div>
  );
};

export default ChoferLayout;
