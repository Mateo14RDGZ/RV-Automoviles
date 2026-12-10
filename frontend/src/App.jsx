import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import PrivateRoute from './components/PrivateRoute';
import RoleBasedRedirect from './components/RoleBasedRedirect';
import AdminOnlyRoute from './components/AdminOnlyRoute';
import Layout from './components/Layout';
import ChoferLayout from './components/ChoferLayout';
import ThemeTransitionOverlay from './components/ThemeTransitionOverlay';
import InstallPWABanner from './components/InstallPWABanner';
import SplashScreen from './components/SplashScreen';
import AtajoZoom from './components/AtajoZoom';
import SincronizadorAuxilio from './components/SincronizadorAuxilio';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import EmpleadoDashboard from './pages/EmpleadoDashboard';
import Autos from './pages/Autos';
import Clientes from './pages/Clientes';
import Pagos from './pages/Pagos';
import Comprobantes from './pages/Comprobantes';
import Reportes from './pages/Reportes';
import ClienteDashboard from './pages/ClienteDashboard';
import HistorialPagos from './pages/HistorialPagos';
import Auxilio from './pages/Auxilio';
import Configuracion from './pages/Configuracion';

// La pantalla de carga se muestra al abrir la app; al recargar la página en la misma sesión se omite.
const SPLASH_KEY = 'rv-splash-visto';
const splashYaVisto = () => {
  try {
    return sessionStorage.getItem(SPLASH_KEY) === '1';
  } catch {
    return false;
  }
};
const marcarSplashVisto = () => {
  try {
    sessionStorage.setItem(SPLASH_KEY, '1');
  } catch {
    // sin sessionStorage: se mostrará de nuevo, sin otras consecuencias
  }
};

// Los choferes del camión usan un diseño sin menú lateral
const LayoutSegunRol = () => {
  const { user } = useAuth();
  return user?.rol === 'chofer' ? <ChoferLayout /> : <Layout />;
};

function App() {
  const [showSplash, setShowSplash] = useState(() => !splashYaVisto());

  if (showSplash) {
    return (
      <SplashScreen
        onFinish={() => {
          marcarSplashVisto();
          setShowSplash(false);
        }}
      />
    );
  }

  return (
    <ThemeProvider>
      <ThemeTransitionOverlay />
      <ToastProvider>
        <AtajoZoom />
        <AuthProvider>
          <SincronizadorAuxilio />
          <Router>
            <Routes>
              <Route path="/login" element={<Login />} />
              
              <Route element={<PrivateRoute />}>
                <Route element={<LayoutSegunRol />}>
                  <Route path="/" element={<RoleBasedRedirect />} />
                  
                  {/* Rutas solo para admin */}
                  <Route element={<AdminOnlyRoute />}>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/reportes" element={<Reportes />} />
                    {/* Configuración: no está en el menú, se abre con Shift + C */}
                    <Route path="/configuracion" element={<Configuracion />} />
                  </Route>
                  
                  {/* Dashboard para empleados */}
                  <Route path="/empleado-dashboard" element={<EmpleadoDashboard />} />
                  
                  {/* Rutas para staff (admin y empleado) */}
                  <Route path="/autos" element={<Autos />} />
                  <Route path="/clientes" element={<Clientes />} />
                  <Route path="/pagos" element={<Pagos />} />
                  <Route path="/comprobantes" element={<Comprobantes />} />

                  {/* Servicio de auxilio (camión): administrador y choferes */}
                  <Route path="/auxilio" element={<Auxilio />} />
                  
                  {/* Ruta para clientes */}
                  <Route path="/mi-dashboard" element={<ClienteDashboard />} />
                  <Route path="/historial-pagos" element={<HistorialPagos />} />
                </Route>
              </Route>
            </Routes>
            
            {/* Banner de instalación PWA */}
            <InstallPWABanner />
          </Router>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
