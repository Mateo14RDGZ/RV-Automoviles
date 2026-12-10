import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import PageTransition from './PageTransition';
import { 
  LayoutDashboard, 
  Car, 
  Users, 
  CreditCard, 
  FileText,
  LogOut,
  Menu,
  X,
  TrendingUp,
  AlertCircle,
  Receipt,
  Truck
} from 'lucide-react';
import { useState, useEffect } from 'react';
import api from '../services/api';
import { usePolling } from '../utils/usePolling';
import { ponerModoPrueba, modoPruebaActivo } from '../utils/modoPrueba';
import ContenidoConConexion from './ContenidoConConexion';

const Layout = () => {
  const { user, logout } = useAuth();
  const { toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Con el menú del celular abierto, las barras fijas de abajo se esconden (en iPhone podían tapar los toques) y el fondo no se desliza
  useEffect(() => {
    document.body.classList.toggle('menu-abierto', sidebarOpen);
    return () => document.body.classList.remove('menu-abierto');
  }, [sidebarOpen]);
  const [cuotasVencidas, setCuotasVencidas] = useState(0);
  const isStaff = user?.rol === 'admin' || user?.rol === 'empleado';

  // Cargar cuotas vencidas para staff y actualizar cada 30 segundos (solo con la pestaña a la vista)
  useEffect(() => {
    if (isStaff) loadCuotasVencidas();
  }, [isStaff]);
  usePolling(() => loadCuotasVencidas(), 30000, isStaff);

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

  // Atajo Shift+A (solo administrador): abre la sección de auxilio, que no figura en el menú
  useEffect(() => {
    if (user?.rol !== 'admin') return undefined;
    const handleKeyDown = (e) => {
      if (e.code !== 'KeyA' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      e.preventDefault();
      navigate('/auxilio');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [user?.rol, navigate]);

  // Atajo Shift+P (solo administrador): modo prueba del servicio de auxilio. Entra a auxilio en modo prueba; otra vez Shift+P sale.
  // Lo de prueba se guarda aparte, no cuenta en nada real y no avisa a nadie. Vale solo dentro de auxilio.
  useEffect(() => {
    if (user?.rol !== 'admin') return undefined;
    const handleKeyDown = (e) => {
      if (e.code !== 'KeyP' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      e.preventDefault();
      if (window.location.pathname !== '/auxilio') {
        ponerModoPrueba(true);
        navigate('/auxilio');
      } else {
        ponerModoPrueba(!modoPruebaActivo());
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [user?.rol, navigate]);

  // El modo prueba solo vale dentro de auxilio: al ir a cualquier otra sección, o al cerrar sesión, se apaga
  useEffect(() => {
    if (location.pathname !== '/auxilio') ponerModoPrueba(false);
  }, [location.pathname]);
  useEffect(() => () => ponerModoPrueba(false), []);

  // Atajo Shift+C (solo administrador): abre la configuración de la app, que no figura en el menú
  useEffect(() => {
    if (user?.rol !== 'admin') return undefined;
    const handleKeyDown = (e) => {
      if (e.code !== 'KeyC' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      e.preventDefault();
      navigate('/configuracion');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [user?.rol, navigate]);

  const loadCuotasVencidas = async () => {
    try {
      const response = await api.get('/pagos/vencidas/cantidad');
      setCuotasVencidas(response.data.cantidad);
    } catch (error) {
      console.error('Error al cargar cuotas vencidas:', error);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleCuotasVencidasClick = () => {
    navigate('/pagos', { state: { filterVencidos: true } });
  };

  // Items del menú según el rol
  const getNavItems = () => {
    if (user?.rol === 'admin') {
      return [
        { to: '/dashboard', icon: LayoutDashboard, label: 'Escritorio' },
        { to: '/autos', icon: Car, label: 'Autos' },
        { to: '/clientes', icon: Users, label: 'Clientes' },
        { to: '/pagos', icon: CreditCard, label: 'Pagos' },
        { to: '/comprobantes', icon: Receipt, label: 'Comprobantes' },
        { to: '/reportes', icon: FileText, label: 'Reportes' },
      ];
    }
    
    if (user?.rol === 'empleado') {
      return [
        { to: '/empleado-dashboard', icon: LayoutDashboard, label: 'Escritorio' },
        { to: '/autos', icon: Car, label: 'Autos' },
        { to: '/clientes', icon: Users, label: 'Clientes' },
        { to: '/pagos', icon: CreditCard, label: 'Pagos' },
        { to: '/comprobantes', icon: Receipt, label: 'Comprobantes' },
      ];
    }
    
    // Chofer del camión de auxilio: solo ve su sección
    if (user?.rol === 'chofer') {
      return [{ to: '/auxilio', icon: Truck, label: 'Auxilio' }];
    }

    // Cliente
    return [
      { to: '/mi-dashboard', icon: TrendingUp, label: 'Mi Escritorio' },
      { to: '/pagos', icon: CreditCard, label: 'Mis Cuotas' },
    ];
  };

  const navItems = getNavItems();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Sidebar para desktop */}
      <aside className="hidden md:fixed md:inset-y-0 md:flex md:w-64 md:flex-col">
        <div className="flex flex-col flex-grow bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 overflow-y-auto">
          <div className="flex items-center justify-center flex-shrink-0 bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900 py-6 px-4 shadow-lg">
            <div className="text-center w-full">
              <div className="flex flex-col items-center">
                <div className="text-5xl font-extrabold tracking-tight text-white drop-shadow-lg">
                  RV
                </div>
                <div className="text-sm font-light text-white/95 tracking-widest uppercase mt-1" style={{letterSpacing: '0.25em'}}>
                  Automóviles
                </div>
                <div className="flex items-center gap-1 mt-3">
                  <div className="w-8 h-px bg-white/40"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-white/60"></div>
                  <div className="w-8 h-px bg-white/40"></div>
                </div>
              </div>
              <p className="text-white/80 text-xs font-medium mt-3 tracking-wide">Sistema de Gestión</p>
            </div>
          </div>
          
          <nav className="flex-1 px-4 py-6 space-y-2">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors ${
                    isActive
                      ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                      : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'
                  }`
                }
              >
                <item.icon className="h-5 w-5 mr-3" />
                {item.label}
              </NavLink>
            ))}

            {/* Cuotas Vencidas - Solo para staff */}
            {isStaff && (
              <button
                onClick={handleCuotasVencidasClick}
                className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium rounded-lg transition-colors text-gray-700 hover:bg-red-50 hover:text-red-700 dark:text-gray-300 dark:hover:bg-red-900/20 dark:hover:text-red-400 group"
              >
                <div className="flex items-center">
                  <AlertCircle className="h-5 w-5 mr-3 text-red-600 group-hover:text-red-700 dark:text-red-400 dark:group-hover:text-red-300" />
                  <span>Cuotas Vencidas</span>
                </div>
                {cuotasVencidas > 0 && (
                  <span className="inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white bg-red-600 rounded-full animate-pulse">
                    {cuotasVencidas}
                  </span>
                )}
              </button>
            )}
          </nav>

          <div className="flex-shrink-0 px-4 py-4 border-t border-gray-200 dark:border-gray-700">
            <div className="flex items-center px-4 py-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg mb-3">
              {user?.rol === 'admin' ? (
                <button
                  type="button"
                  onClick={() => { setSidebarOpen(false); navigate('/configuracion'); }}
                  className="flex-1 min-w-0 text-left min-h-[44px] -my-1 flex flex-col justify-center"
                  title="Configuración y notificaciones"
                  aria-label="Abrir configuración y notificaciones"
                >
                  <span className="block text-sm font-medium text-gray-900 dark:text-white truncate">
                    {user?.nombre || user?.email}
                  </span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400 truncate">Administrador</span>
                </button>
              ) : (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {user?.nombre || user?.email}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {user?.rol === 'empleado' ? 'Empleado' : user?.rol === 'chofer' ? 'Chofer' : 'Cliente'}
                  </p>
                </div>
              )}
              <button
                onClick={handleLogout}
                className="ml-3 p-2 text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                title="Cerrar sesión"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
            
            {/* Crédito del desarrollador */}
            <div className="text-center">
              <a
                href="https://www.mateordgz.dev"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Visitar el sitio de MR14"
                className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-500 dark:hover:text-blue-400 transition-colors duration-200 inline-flex items-baseline gap-1.5 tracking-[0.08em]"
              >
                <span>Desarrollado por</span>
                <span className="text-sm font-bold italic tracking-[0.04em]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>MR14</span>
              </a>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="fixed inset-0 bg-gray-600 bg-opacity-75"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex flex-col w-64 bg-white dark:bg-gray-800">
            <div className="flex items-center justify-center bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900 py-5 px-4">
              <div className="flex items-center justify-between w-full">
                <div className="flex flex-col items-center justify-center flex-1">
                  <div className="flex flex-col items-center">
                    <div className="text-4xl font-extrabold tracking-tight text-white drop-shadow-lg">
                      RV
                    </div>
                    <div className="text-xs font-light text-white/95 tracking-widest uppercase" style={{letterSpacing: '0.2em'}}>
                      Automóviles
                    </div>
                  </div>
                  <p className="text-white/80 text-xs font-medium mt-2 tracking-wide">Sistema de Gestión</p>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-2 text-white flex-shrink-0"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>
            </div>
            
            <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors ${
                      isActive
                        ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                        : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'
                    }`
                  }
                >
                  <item.icon className="h-5 w-5 mr-3" />
                  {item.label}
                </NavLink>
              ))}

              {/* Cuotas Vencidas - Solo para staff (Mobile) */}
              {isStaff && (
                <button
                  onClick={() => {
                    handleCuotasVencidasClick();
                    setSidebarOpen(false);
                  }}
                  className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium rounded-lg transition-colors text-gray-700 hover:bg-red-50 hover:text-red-700 dark:text-gray-300 dark:hover:bg-red-900/20 dark:hover:text-red-400 group"
                >
                  <div className="flex items-center">
                    <AlertCircle className="h-5 w-5 mr-3 text-red-600 group-hover:text-red-700 dark:text-red-400 dark:group-hover:text-red-300" />
                    <span>Cuotas Vencidas</span>
                  </div>
                  {cuotasVencidas > 0 && (
                    <span className="inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white bg-red-600 rounded-full animate-pulse">
                      {cuotasVencidas}
                    </span>
                  )}
                </button>
              )}
            </nav>

            <div className="flex-shrink-0 px-4 pt-4 border-t border-gray-200 dark:border-gray-700" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
              <div className="flex items-center px-4 py-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg mb-3">
                {user?.rol === 'admin' ? (
                  <button
                    type="button"
                    onClick={() => { setSidebarOpen(false); navigate('/configuracion'); }}
                    className="flex-1 min-w-0 text-left min-h-[44px] -my-1 flex flex-col justify-center"
                    title="Configuración y notificaciones"
                    aria-label="Abrir configuración y notificaciones"
                  >
                    <span className="block text-sm font-medium text-gray-900 dark:text-white truncate">
                      {user?.nombre || user?.email}
                    </span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400 truncate">Administrador</span>
                  </button>
                ) : (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {user?.nombre || user?.email}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {user?.rol === 'empleado' ? 'Empleado' : user?.rol === 'chofer' ? 'Chofer' : 'Cliente'}
                    </p>
                  </div>
                )}
                <button
                  onClick={handleLogout}
                  className="ml-3 p-2 text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  title="Cerrar sesión"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
              
              {/* Crédito del desarrollador */}
              <div className="text-center">
                <a
                  href="https://www.mateordgz.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Visitar el sitio de MR14"
                  className="text-xs text-gray-400 dark:text-gray-500 hover:text-blue-500 dark:hover:text-blue-400 transition-colors duration-200 inline-flex items-baseline gap-1.5 tracking-[0.08em]"
                >
                  <span>Desarrollado por</span>
                  <span className="text-sm font-bold italic tracking-[0.04em]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>MR14</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="md:pl-64 flex flex-col flex-1">
        {/* Mobile header */}
        <div className="sticky top-0 z-10 md:hidden bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú"
            className="-m-2.5 p-2.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>

        {/* Page content */}
        <main className="flex-1">
          <div className="py-6 px-4 sm:px-6 lg:px-8">
            <PageTransition>
              <ContenidoConConexion />
            </PageTransition>
          </div>
        </main>
      </div>

    </div>
  );
};

export default Layout;
