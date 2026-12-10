import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ponerModoPrueba, modoPruebaActivo } from '../utils/modoPrueba';
import { useCola, colaDe } from '../utils/sinSenal';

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

  // Atajo Shift+P: modo prueba (no cuenta en nada real y no manda avisos). Otra vez Shift+P sale. Se apaga al cerrar sesión.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code !== 'KeyP' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      e.preventDefault();
      ponerModoPrueba(!modoPruebaActivo());
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => { window.removeEventListener('keydown', handleKeyDown); ponerModoPrueba(false); };
  }, []);

  const cola = useCola();
  const salir = () => {
    const sinEnviar = colaDe(cola, user?.id).length;
    if (sinEnviar > 0 && !window.confirm(`Hay ${sinEnviar} ${sinEnviar === 1 ? 'carga' : 'cargas'} sin enviar. Se van a enviar cuando vuelvas a entrar con tu usuario. ¿Cerrar sesión igual?`)) return;
    logout();
    navigate('/login');
  };

  return (
    <div className="auxilio-app ios min-h-screen">
      <header className="ios-brand-header sticky top-0 z-20">
        <div className="max-w-xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 text-white">
            <span className="text-3xl font-extrabold tracking-tight">RV</span>
            <span className="text-xs font-light uppercase text-white/90" style={{ letterSpacing: '0.25em' }}>Automóviles</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right text-white leading-tight min-w-0 hidden sm:block">
              <div className="text-sm font-semibold truncate">{user?.email}</div>
              <div className="text-xs text-white/80">Chofer</div>
            </div>
            <button onClick={salir} className="flex items-center gap-2 px-4 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors min-h-[44px]" title="Cerrar sesión">
              <LogOut className="w-4 h-4" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-xl mx-auto px-4 pt-3 pb-8 md:pt-8">
        <Outlet />
      </main>
    </div>
  );
};

export default ChoferLayout;
