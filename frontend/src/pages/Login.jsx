import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEnLinea } from '../utils/conexion';
import { Car, Lock, Mail, ArrowRight, Sparkles, ShieldCheck, CreditCard, IdCard, Eye, EyeOff } from 'lucide-react';

const Login = () => {
  const [loginMode, setLoginMode] = useState(''); // '' | 'admin' | 'cliente'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cedula, setCedula] = useState('');
  const [passwordCliente, setPasswordCliente] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [focusedInput, setFocusedInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordCliente, setShowPasswordCliente] = useState(false);
  const { login, loginCliente } = useAuth();
  const enLinea = useEnLinea();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (loginMode === 'admin') {
        // Login de admin o empleado con email y password
        const result = await login(email, password);
        if (result && result.token && result.user) {
          navigate('/', { replace: true });
        } else {
          setError('Error al iniciar sesión: respuesta inválida del servidor');
          setLoading(false);
        }
      } else {
        // Login de cliente con cédula y contraseña
        const result = await loginCliente(cedula, passwordCliente, rememberMe);
        if (result && result.token && result.user) {
          navigate('/', { replace: true });
        } else {
          setError('Error al iniciar sesión: respuesta inválida del servidor');
          setLoading(false);
        }
      }
    } catch (err) {
      const errorMessage = err?.message || err?.response?.data?.error || err?.error || err?.data?.error || 'Error al iniciar sesión';
      setError(errorMessage);
      setLoading(false);
    }
  };

  const resetForm = () => {
    setLoginMode('');
    setError('');
    setEmail('');
    setPassword('');
    setCedula('');
    setPasswordCliente('');
    setRememberMe(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 relative animate-fadeIn dark:bg-gray-900">
      <div className="max-w-md w-full animate-zoomIn">
        {/* Logo y título */}
        <div className="text-center mb-8 animate-fadeInUp" style={{animationDelay: '0.1s'}}>
          <div className="flex flex-col items-center justify-center mb-4">
            <div className="relative">
              <div className="text-7xl font-extrabold tracking-tight relative">
                <span className="bg-gradient-to-br from-gray-700 via-gray-500 to-gray-700 bg-clip-text text-transparent drop-shadow-2xl dark:from-gray-100 dark:via-gray-300 dark:to-gray-100" style={{textShadow: '0 4px 10px rgba(0,0,0,0.1)'}}>
                  RV
                </span>
              </div>
              <div className="absolute -bottom-1 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-blue-400 to-transparent opacity-50 blur-sm"></div>
            </div>
            <div className="text-2xl font-light text-gray-600 tracking-widest mt-3 uppercase dark:text-gray-400" style={{letterSpacing: '0.3em'}}>
              Automóviles
            </div>
            <div className="flex items-center gap-2 mt-3">
              <div className="w-12 h-px bg-gradient-to-r from-transparent via-gray-400 to-gray-400"></div>
              <div className="w-2 h-2 rounded-full bg-gray-400"></div>
              <div className="w-12 h-px bg-gradient-to-l from-transparent via-gray-400 to-gray-400"></div>
            </div>
          </div>
          <h1 className="text-lg font-medium text-gray-600 mt-4 tracking-wide dark:text-gray-400">
            Sistema de Gestión
          </h1>
        </div>

        {/* Formulario de login minimalista */}
        <div className="bg-white rounded-xl shadow-lg p-8 border border-gray-200 animate-fadeInUp dark:bg-gray-800 dark:border-gray-700" style={{animationDelay: '0.2s'}}>
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm dark:bg-red-900/20 dark:border-red-800 dark:text-red-300">
              {error}
            </div>
          )}

          {!enLinea && (
            <div role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 px-4 py-3 text-sm">
              Sin conexión: necesitás wifi o datos móviles para iniciar sesión.
            </div>
          )}
          {!loginMode ? (
            /* Selección de tipo de usuario */
            <div className="space-y-3">
              <h2 className="text-xl font-semibold text-gray-800 text-center mb-6 dark:text-white">¿Cómo deseas ingresar?</h2>
              
              <button
                type="button"
                onClick={() => setLoginMode('admin')}
                className="w-full flex items-center justify-center gap-3 bg-blue-400 hover:bg-blue-500 text-white py-4 px-6 rounded-lg font-medium text-base transition-all duration-200"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>Personal Administrativo</span>
              </button>

              <button
                type="button"
                onClick={() => setLoginMode('cliente')}
                className="w-full flex items-center justify-center gap-3 bg-gray-600 hover:bg-gray-700 text-white py-4 px-6 rounded-lg font-medium text-base transition-all duration-200 dark:bg-gray-700 dark:hover:bg-gray-600"
              >
                <CreditCard className="w-5 h-5" />
                <span>Soy Cliente (Ver mis cuotas)</span>
              </button>

              <p className="text-gray-500 text-xs text-center mt-4 dark:text-gray-400">
                Los clientes solo pueden acceder si tienen pagos pendientes
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Botón para volver */}
              <button
                type="button"
                onClick={resetForm}
                className="text-gray-600 hover:text-gray-800 text-sm flex items-center gap-2 transition-all duration-200 dark:text-gray-400 dark:hover:text-white"
              >
                <ArrowRight className="w-4 h-4 rotate-180" />
                <span>Volver</span>
              </button>

              <h3 className="text-lg font-semibold text-gray-800 text-center dark:text-white">
                {loginMode === 'admin' ? (
                  <span className="flex items-center justify-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-blue-400" />
                    Acceso Administrativo
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <CreditCard className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                    Acceso Cliente
                  </span>
                )}
              </h3>

              {loginMode === 'admin' ? (
                /* Formulario para admin o empleado */
                <>
                  <div className="space-y-2">
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Correo Electrónico
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-500"
                        placeholder="correo@ejemplo.com"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Contraseña
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pl-11 pr-12 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-500"
                        placeholder="••••••••"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none dark:hover:text-gray-300"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>
                </>
              ) : loginMode === 'cliente' ? (
                /* Formulario para cliente */
                <>
                  {/* Info para clientes */}
                  <div className="mb-4 p-4 bg-gray-50 border border-gray-200 rounded-lg dark:bg-gray-700/50 dark:border-gray-600">
                    <h4 className="text-sm font-semibold text-gray-800 mb-2 flex items-center gap-2 dark:text-white">
                      <Sparkles className="w-4 h-4" />
                      Información de Acceso
                    </h4>
                    <p className="text-xs text-gray-700 dark:text-gray-300">
                      Inicia sesión con tu número de cédula y contraseña.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="cedula" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Número de Cédula
                    </label>
                    <div className="relative">
                      <IdCard className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        id="cedula"
                        type="text"
                        value={cedula}
                        onChange={(e) => {
                          const value = e.target.value.replace(/\D/g, '');
                          if (value.length <= 8) {
                            setCedula(value);
                          }
                        }}
                        className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-500"
                        placeholder="12345678"
                        maxLength="8"
                        pattern="[0-9]{8}"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="passwordCliente" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Contraseña
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        id="passwordCliente"
                        type={showPasswordCliente ? "text" : "password"}
                        value={passwordCliente}
                        onChange={(e) => setPasswordCliente(e.target.value)}
                        className="w-full pl-11 pr-12 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-400 focus:border-transparent transition-all dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-500"
                        placeholder="••••••••"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswordCliente(!showPasswordCliente)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none dark:hover:text-gray-300"
                      >
                        {showPasswordCliente ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {/* Checkbox Mantener sesión iniciada */}
                  <div className="flex items-center">
                    <input
                      id="remember-me"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 text-blue-400 focus:ring-blue-400 border-gray-300 rounded"
                    />
                    <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                      Mantener sesión iniciada
                    </label>
                  </div>
                </>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-400 hover:bg-blue-500 text-white py-3 px-6 rounded-lg font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                    Iniciando sesión...
                  </span>
                ) : (
                  'Iniciar Sesión'
                )}
              </button>
            </form>
          )}
        </div>

        {/* Crédito del desarrollador */}
        <div className="text-center mt-6 animate-fadeInUp" style={{animationDelay: '0.3s'}}>
          <a
            href="https://www.mateordgz.dev"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Visitar el sitio de MR14"
            className="text-sm text-gray-500 hover:text-blue-400 transition-colors duration-200 inline-flex flex-col items-center gap-0.5 dark:text-gray-400"
          >
            <span className="whitespace-nowrap inline-flex items-baseline gap-2 tracking-[0.12em]">
              <span>Desarrollado por</span>
              <span className="text-xl font-bold italic tracking-[0.04em]" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>MR14</span>
            </span>
            <span className="text-[10px] md:text-xs text-gray-400 font-normal">v 1.14</span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default Login;
