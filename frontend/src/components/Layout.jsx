import { Outlet, NavLink, useNavigate } from 'react-router-dom';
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
  ChevronDown
} from 'lucide-react';
import { useState, useEffect } from 'react';
import api from '../services/api';

const Layout = () => {
  const { user, logout } = useAuth();
  const { toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cuotasVencidas, setCuotasVencidas] = useState(0);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const isStaff = user?.rol === 'admin' || user?.rol === 'empleado';

  useEffect(() => {
    if (isStaff) {
      loadCuotasVencidas();
      const interval = setInterval(() => {
        loadCuotasVencidas();
      }, 30000);
      return () => clearInterval(interval);
    }
  }, [isStaff]);

  // Shortcut Shift+L para modo oscuro
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.shiftKey && (e.key === 'L' || e.key === 'l')) {
        e.preventDefault();
        toggleTheme();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleTheme]);

  const loadCuotasVencidas = async () => {
    try {
      const response = await api.get('/pagos', {
        params: { vencidos: 'true' }
      });
      setCuotasVencidas(response.data.length);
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
    setSidebarOpen(false);
  };

  const getNavItems = () => {
    if (user?.rol === 'admin') {
      return [
        { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { to: '/autos', icon: Car, label: 'Autos' },
        { to: '/clientes', icon: Users, label: 'Clientes' },
        { to: '/pagos', icon: CreditCard, label: 'Pagos' },
        { to: '/comprobantes', icon: Receipt, label: 'Comprobantes' },
        { to: '/reportes', icon: FileText, label: 'Reportes' },
      ];
    }

    if (user?.rol === 'empleado') {
      return [
        { to: '/empleado-dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { to: '/autos', icon: Car, label: 'Autos' },
        { to: '/clientes', icon: Users, label: 'Clientes' },
        { to: '/pagos', icon: CreditCard, label: 'Pagos' },
        { to: '/comprobantes', icon: Receipt, label: 'Comprobantes' },
      ];
    }

    return [
      { to: '/mi-dashboard', icon: TrendingUp, label: 'Mi Dashboard' },
      { to: '/pagos', icon: CreditCard, label: 'Mis Cuotas' },
    ];
  };

  const navItems = getNavItems();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:flex md:w-64 md:flex-col bg-corporate-dark dark:bg-gray-900">
        <div className="flex flex-col flex-grow overflow-y-auto">
          {/* Sidebar Header */}
          <div className="flex items-center justify-center flex-shrink-0 px-4 py-8 border-b border-secondary-700 dark:border-gray-800">
            <div className="text-center">
              <h1 className="text-3xl font-extrabold text-white tracking-tight">RV</h1>
              <p className="text-secondary-300 text-xs font-medium tracking-wide mt-1">AUTOMÓVILES</p>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-3 py-6 space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${
                    isActive
                      ? 'bg-primary-600 text-white shadow-md'
                      : 'text-secondary-300 hover:text-white hover:bg-secondary-700/50'
                  }`
                }
              >
                <item.icon className="w-5 h-5" />
                <span>{item.label}</span>
              </NavLink>
            ))}

            {/* Overdue Payments Alert */}
            {isStaff && cuotasVencidas > 0 && (
              <button
                onClick={handleCuotasVencidasClick}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg mt-4 transition-all duration-200 bg-red-600/20 text-red-300 hover:bg-red-600/30"
              >
                <AlertCircle className="w-5 h-5" />
                <span className="flex-1 text-left">Cuotas Vencidas</span>
                <span className="inline-flex items-center justify-center w-6 h-6 text-xs font-bold rounded-full bg-red-600 text-white">
                  {cuotasVencidas}
                </span>
              </button>
            )}
          </nav>

          {/* Sidebar Footer */}
          <div className="flex-shrink-0 px-3 py-4 border-t border-secondary-700 dark:border-gray-800 space-y-4">
            {/* User Info */}
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="w-full flex items-center gap-3 px-3 py-3 bg-secondary-700/50 hover:bg-secondary-700 rounded-lg transition-all duration-200"
            >
              <div className="flex-1 min-w-0 text-left">
                <p className="text-sm font-semibold text-white truncate">
                  {user?.nombre || user?.email}
                </p>
                <p className="text-xs text-secondary-300 truncate mt-0.5">
                  {user?.rol === 'admin' ? 'Administrador' : user?.rol === 'empleado' ? 'Empleado' : 'Cliente'}
                </p>
              </div>
              <ChevronDown className={`w-4 h-4 text-secondary-300 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Logout Button - Only show if dropdown is open or always visible */}
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 bg-red-600/20 text-red-300 hover:bg-red-600/30"
              title="Cerrar sesión"
            >
              <LogOut className="w-5 h-5" />
              <span>Cerrar Sesión</span>
            </button>

            {/* Footer Link */}
            <div className="text-center">
              <a
                href="https://www.mateordgz.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-secondary-400 hover:text-secondary-200 transition-colors"
              >
                Desarrollado por MR14
              </a>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            className="fixed inset-0 bg-black/40 dark:bg-black/60"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex flex-col w-64 bg-corporate-dark dark:bg-gray-900 shadow-lg">
            {/* Mobile Sidebar Header */}
            <div className="flex items-center justify-between px-4 py-6 border-b border-secondary-700 dark:border-gray-800">
              <div>
                <h1 className="text-2xl font-extrabold text-white">RV</h1>
                <p className="text-secondary-300 text-xs font-medium mt-1">AUTOMÓVILES</p>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="p-2 text-secondary-300 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Mobile Navigation */}
            <nav className="flex-1 px-3 py-6 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${
                      isActive
                        ? 'bg-primary-600 text-white shadow-md'
                        : 'text-secondary-300 hover:text-white hover:bg-secondary-700/50'
                    }`
                  }
                >
                  <item.icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </NavLink>
              ))}

              {/* Overdue Payments Alert (Mobile) */}
              {isStaff && cuotasVencidas > 0 && (
                <button
                  onClick={handleCuotasVencidasClick}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg mt-4 transition-all duration-200 bg-red-600/20 text-red-300 hover:bg-red-600/30"
                >
                  <AlertCircle className="w-5 h-5" />
                  <span className="flex-1 text-left">Cuotas Vencidas</span>
                  <span className="inline-flex items-center justify-center w-6 h-6 text-xs font-bold rounded-full bg-red-600 text-white">
                    {cuotasVencidas}
                  </span>
                </button>
              )}
            </nav>

            {/* Mobile Sidebar Footer */}
            <div className="flex-shrink-0 px-3 py-4 border-t border-secondary-700 dark:border-gray-800 space-y-4">
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="w-full flex items-center gap-3 px-3 py-3 bg-secondary-700/50 hover:bg-secondary-700 rounded-lg transition-all duration-200"
              >
                <div className="flex-1 min-w-0 text-left">
                  <p className="text-sm font-semibold text-white truncate">
                    {user?.nombre || user?.email}
                  </p>
                  <p className="text-xs text-secondary-300 truncate mt-0.5">
                    {user?.rol === 'admin' ? 'Administrador' : user?.rol === 'empleado' ? 'Empleado' : 'Cliente'}
                  </p>
                </div>
              </button>

              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 bg-red-600/20 text-red-300 hover:bg-red-600/30"
                title="Cerrar sesión"
              >
                <LogOut className="w-5 h-5" />
                <span>Cerrar Sesión</span>
              </button>

              <div className="text-center">
                <a
                  href="https://www.mateordgz.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-secondary-400 hover:text-secondary-200 transition-colors"
                >
                  Desarrollado por MR14
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="md:pl-64 flex flex-col flex-1">
        {/* Mobile Header */}
        <div className="sticky top-0 z-10 md:hidden bg-gradient-to-r from-secondary-600 to-secondary-700 dark:from-secondary-800 dark:to-secondary-900 px-4 py-3 flex items-center justify-between shadow-md">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 text-white hover:bg-secondary-700/50 rounded-lg transition-colors"
          >
            <Menu className="w-6 h-6" />
          </button>
          <div className="flex-1 text-center">
            <h1 className="text-lg font-bold text-white">RV Automóviles</h1>
          </div>
          <div className="w-10" />
        </div>

        {/* Page Content */}
        <main className="flex-1">
          <div className="py-8 px-4 sm:px-6 lg:px-8">
            <PageTransition>
              <Outlet />
            </PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
