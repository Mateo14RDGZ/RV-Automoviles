import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import AvisosCelular from '../components/auxilio/AvisosCelular';

// Configuración de la app. No figura en el menú: se abre con Shift + C (solo administrador).
const Configuracion = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  return (
    <div className="ios ios-embed max-w-2xl space-y-5">
      <div>
        <button onClick={() => navigate(-1)} className="min-h-[44px] -ml-2 px-2 inline-flex items-center gap-1.5 text-sm text-primary-700 dark:text-primary-400">
          <ArrowLeft className="w-4 h-4" /> Volver
        </button>
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">Configuración</h1>
        <p className="text-sm md:text-base text-gray-600 dark:text-gray-400 mt-1">Ajustes de la app en este dispositivo.</p>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Notificaciones</h2>
        <AvisosCelular showToast={showToast} />
        <p className="text-sm text-gray-500 dark:text-gray-400 px-1">
          Cada dispositivo se activa por separado: hacelo en el celular y en la computadora donde quieras recibir los avisos.
        </p>
      </section>
    </div>
  );
};

export default Configuracion;
