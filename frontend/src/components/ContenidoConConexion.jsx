import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useEnLinea } from '../utils/conexion';

// Solo el servicio de auxilio funciona sin señal. Todo lo demás necesita wifi o datos móviles:
// sin conexión, cualquier otra sección muestra este aviso en lugar de su contenido.
const SinConexion = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="max-w-lg mx-auto text-center py-16 px-4" role="alert">
      <WifiOff className="w-12 h-12 mx-auto text-gray-400 dark:text-gray-500 mb-4" />
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Sin conexión</h1>
      <p className="text-gray-600 dark:text-gray-400 mb-6">
        Esta sección necesita wifi o datos móviles. Conectate para seguir usándola.
      </p>
      {user?.rol === 'admin' && (
        <>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">El servicio de auxilio sí funciona sin señal.</p>
          <button onClick={() => navigate('/auxilio')} className="btn btn-primary min-h-[44px]">Abrir auxilio</button>
        </>
      )}
    </div>
  );
};

const ContenidoConConexion = () => {
  const enLinea = useEnLinea();
  const { pathname } = useLocation();
  const esAuxilio = pathname === '/auxilio' || pathname.startsWith('/auxilio/');
  if (!enLinea && !esAuxilio) return <SinConexion />;
  return <Outlet />;
};

export default ContenidoConConexion;
