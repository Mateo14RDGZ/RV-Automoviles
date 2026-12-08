import { useEffect, useState } from 'react';
import { clientesService } from '../services/apiServices';
import { Users, Plus, Search, Edit2, Trash2, Phone, Mail, MapPin, MessageCircle, Copy, ExternalLink, IdCard } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';
import { SkeletonTable } from '../components/SkeletonLoader';
import { EmptyClientes, EmptySearch } from '../components/EmptyStateIllustrated';
import { DetalleAuto, DetalleCliente } from '../components/DetallesRegistro';

const Clientes = () => {
  const { showToast } = useToast();
  const [clientes, setClientes] = useState([]);
  // Detalle completo (se abre al tocar un cliente, o uno de sus autos)
  const [clienteDetalle, setClienteDetalle] = useState(null);
  const [clienteDetalleId, setClienteDetalleId] = useState(null);
  const [autoDetalleId, setAutoDetalleId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCliente, setEditingCliente] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, clienteId: null });
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [newClientCredentials, setNewClientCredentials] = useState(null);
  const [enviandoCredencialesId, setEnviandoCredencialesId] = useState(null);
  const [formData, setFormData] = useState({
    nombre: '',
    cedula: '',
    telefono: '',
    direccion: '',
    email: '',
  });

  useEffect(() => {
    loadClientes();
  }, []);

  const loadClientes = async () => {
    try {
      const data = await clientesService.getAll();
      setClientes(data);
    } catch (error) {
      console.error('Error al cargar clientes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    try {
      setLoading(true);
      const data = await clientesService.getAll({ buscar: searchTerm });
      setClientes(data);
    } catch (error) {
      console.error('Error en búsqueda:', error);
    } finally {
      setLoading(false);
    }
  };

  // Filtrado local en tiempo real
  const filteredClientes = clientes.filter(cliente => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return (
      cliente.nombre.toLowerCase().includes(searchLower) ||
      cliente.cedula.toLowerCase().includes(searchLower) ||
      cliente.telefono.toLowerCase().includes(searchLower) ||
      (cliente.email && cliente.email.toLowerCase().includes(searchLower))
    );
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      console.log('📝 Enviando datos del cliente:', formData);
      
      if (editingCliente) {
        await clientesService.update(editingCliente.id, formData);
        showToast('Cliente actualizado exitosamente', 'success');
        setShowModal(false);
        resetForm();
        loadClientes();
      } else {
        const response = await clientesService.create(formData);
        console.log('✅ Cliente creado:', response);
        
        // Guardar credenciales para mostrar en el modal obligatorio
        setNewClientCredentials({
          nombre: formData.nombre,
          telefono: formData.telefono,
          cedula: formData.cedula,
          password: response.passwordTemporal,
        });
        
        showToast('Cliente creado exitosamente', 'success');
        setShowModal(false);
        resetForm();
        loadClientes();
        
        // Mostrar modal obligatorio para enviar credenciales por WhatsApp
        setShowCredentialsModal(true);
      }
    } catch (error) {
      console.error('❌ Error al guardar cliente:', error);
      showToast(error.response?.data?.error || error.message || 'Error al guardar el cliente', 'error');
    }
  };

  const handleSendWhatsApp = () => {
    if (!newClientCredentials) return;
    
    // Limpiar el número de teléfono (quitar espacios, guiones, etc.)
    let telefono = newClientCredentials.telefono.replace(/[^0-9]/g, '');
    
    // Si el número empieza con 0, quitarlo (ej: 0998765432 → 998765432)
    if (telefono.startsWith('0')) {
      telefono = telefono.substring(1);
    }
    
    const urlWeb = window.location.origin;
    
    const mensaje = `Usuario (Cédula): ${newClientCredentials.cedula}\nContraseña: ${newClientCredentials.password}\nLink: ${urlWeb}`;

    const mensajeEncoded = encodeURIComponent(mensaje);
    // Formatear para WhatsApp con código de país de Uruguay (598)
    const whatsappUrl = `https://wa.me/598${telefono}?text=${mensajeEncoded}`;
    
    window.open(whatsappUrl, '_blank');
    setShowCredentialsModal(false);
    setNewClientCredentials(null);
    showToast('Credenciales enviadas por WhatsApp', 'success');
  };

  const handleCopyCredentials = () => {
    if (!newClientCredentials) return;
    
    const urlWeb = window.location.origin;
    const texto = `Usuario (Cédula): ${newClientCredentials.cedula}\nContraseña: ${newClientCredentials.password}\nLink: ${urlWeb}`;
    
    navigator.clipboard.writeText(texto).then(() => {
      showToast('📋 Credenciales copiadas al portapapeles', 'success');
    });
  };

  const tieneFinanciacionEnProgreso = (cliente) => {
    return cliente.autos && cliente.autos.some(a => a.estado === 'financiado');
  };

  const handleEnviarCredenciales = async (cliente) => {
    if (!tieneFinanciacionEnProgreso(cliente)) return;
    setEnviandoCredencialesId(cliente.id);
    try {
      const creds = await clientesService.getCredencialesParaEnvio(cliente.id);
      let telefono = (creds.telefono || '').replace(/[^0-9]/g, '');
      if (telefono.startsWith('0')) telefono = telefono.substring(1);
      const urlWeb = window.location.origin;
      const mensaje = `*RV AUTOMÓVILES - Acceso al portal*\n\nUsuario (Cédula): ${creds.cedula}\nContraseña: ${creds.passwordTemporal}\nLink: ${urlWeb}`;
      const url = `https://wa.me/598${telefono}?text=${encodeURIComponent(mensaje)}`;
      window.open(url, '_blank');
      showToast('Abriendo WhatsApp para enviar credenciales', 'success');
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Error al obtener credenciales';
      showToast(msg, 'error');
    } finally {
      setEnviandoCredencialesId(null);
    }
  };

  const handleDelete = async (id) => {
    setConfirmDialog({ isOpen: true, clienteId: id });
  };

  const confirmDelete = async () => {
    try {
      await clientesService.delete(confirmDialog.clienteId);
      showToast('Cliente eliminado exitosamente', 'success');
      loadClientes();
    } catch (error) {
      showToast(error.response?.data?.error || 'Error al eliminar el cliente', 'error');
    }
  };

  const handleEdit = (cliente) => {
    setEditingCliente(cliente);
    setFormData({
      nombre: cliente.nombre,
      cedula: cliente.cedula,
      telefono: cliente.telefono,
      direccion: cliente.direccion || '',
      email: cliente.email || '',
    });
    setShowModal(true);
  };

  const resetForm = () => {
    setEditingCliente(null);
    setFormData({
      nombre: '',
      cedula: '',
      telefono: '',
      direccion: '',
      email: '',
    });
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3 md:gap-4 animate-fadeInUp" style={{animationDelay: '0.1s'}}>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">Gestión de Clientes</h1>
          <p className="text-sm md:text-base text-gray-600 dark:text-gray-400 mt-1">Administra la información de tus clientes</p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowModal(true);
          }}
          className="btn btn-primary flex items-center justify-center gap-2 w-full md:w-auto py-2.5 md:py-2"
        >
          <Plus className="w-5 h-5" />
          <span className="text-sm md:text-base">Nuevo Cliente</span>
        </button>
      </div>

      {/* Búsqueda */}
      <div className="card animate-fadeInUp p-4 md:p-6" style={{animationDelay: '0.2s'}}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 w-4 h-4 md:w-5 md:h-5" />
          <input
            type="text"
            placeholder="Buscar por nombre, cédula..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input pl-9 md:pl-10 text-sm md:text-base"
          />
        </div>
      </div>

      {/* Grid de clientes */}
      {loading ? (
        <SkeletonTable rows={6} />
      ) : filteredClientes.length === 0 ? (
        searchTerm ? (
          <EmptySearch />
        ) : (
          <EmptyClientes onAdd={() => {
            resetForm();
            setShowModal(true);
          }} />
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6 px-2 md:px-0">
          {filteredClientes.map((cliente, index) => (
            <div key={cliente.id} onClick={() => setClienteDetalle(cliente)} className="card p-4 md:p-6 hover:shadow-xl hover-lift transition-all duration-300 animate-fadeInUp cursor-pointer" style={{animationDelay: `${0.1 * (index % 6)}s`}}>
              <div className="flex items-start justify-between mb-3 md:mb-4">
                <div className="flex items-center gap-2.5 md:gap-3">
                  <div className="w-10 h-10 md:w-12 md:h-12 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center flex-shrink-0">
                    <Users className="w-5 h-5 md:w-6 md:h-6 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm md:text-base text-gray-900 dark:text-white truncate">{cliente.nombre}</h3>
                    <p className="text-xs md:text-sm text-gray-600 dark:text-gray-400">CI: {cliente.cedula}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 md:space-y-2 mb-3 md:mb-4">
                <div className="flex items-center gap-2 text-xs md:text-sm text-gray-600 dark:text-gray-400">
                  <Phone className="w-3.5 h-3.5 md:w-4 md:h-4 flex-shrink-0" />
                  <span className="truncate">{cliente.telefono}</span>
                </div>
                {cliente.email && (
                  <div className="flex items-center gap-2 text-xs md:text-sm text-gray-600 dark:text-gray-400">
                    <Mail className="w-3.5 h-3.5 md:w-4 md:h-4 flex-shrink-0" />
                    <span className="truncate">{cliente.email}</span>
                  </div>
                )}
                {cliente.direccion && (
                  <div className="flex items-start gap-2 text-xs md:text-sm text-gray-600 dark:text-gray-400">
                    <MapPin className="w-3.5 h-3.5 md:w-4 md:h-4 flex-shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{cliente.direccion}</span>
                  </div>
                )}
              </div>

              {cliente.autos && cliente.autos.length > 0 && (
                <div className="mb-3 md:mb-4 pb-3 md:pb-4 border-t border-gray-200 dark:border-gray-700 pt-3 md:pt-4">
                  <p className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 mb-2">Autos asociados:</p>
                  <div className="space-y-1">
                    {cliente.autos.map((auto) => (
                      <div
                        key={auto.id}
                        role="button"
                        tabIndex={0}
                        onClick={(e) => { e.stopPropagation(); setAutoDetalleId(auto.id); }}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setAutoDetalleId(auto.id); } }}
                        className="flex items-center justify-between text-[10px] md:text-xs rounded px-1 -mx-1 py-1 hover:bg-gray-100 dark:hover:bg-gray-700/50"
                      >
                        <span className="text-gray-700 dark:text-gray-300 truncate flex-1">
                          {auto.marca} {auto.modelo}
                        </span>
                        <span className={`badge badge-${auto.estado === 'disponible' ? 'success' : (auto.estado === 'vendido' || auto.estado === 'pagado') ? 'info' : 'warning'} text-[10px] px-1.5 py-0.5 ml-2 flex-shrink-0`}>
                          {auto.estado === 'pagado' ? 'Vendido' : auto.estado}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-3 md:pt-4 border-t border-gray-200 dark:border-gray-700" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => handleEdit(cliente)}
                  className="flex-1 min-w-0 btn btn-secondary text-xs md:text-sm py-2 flex items-center justify-center gap-1.5"
                >
                  <Edit2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
                  Editar
                </button>
                {tieneFinanciacionEnProgreso(cliente) && (
                  <button
                    onClick={() => handleEnviarCredenciales(cliente)}
                    disabled={enviandoCredencialesId === cliente.id}
                    title="Enviar credenciales por WhatsApp (solo con financiación en progreso)"
                    className="flex-1 min-w-0 btn btn-primary text-xs md:text-sm py-2 flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5 md:w-4 md:h-4" />
                    {enviandoCredencialesId === cliente.id ? '...' : 'Enviar credenciales'}
                  </button>
                )}
                <button
                  onClick={() => handleDelete(cliente.id)}
                  className="flex-1 min-w-0 btn btn-danger text-xs md:text-sm py-2 flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detalle completo del cliente y de sus autos */}
      <DetalleCliente
        cliente={clienteDetalle}
        id={clienteDetalleId}
        onClose={() => { setClienteDetalle(null); setClienteDetalleId(null); }}
        onEditar={clienteDetalleId ? undefined : (c) => { setClienteDetalle(null); handleEdit(c); }}
        onVerAuto={(id) => { setClienteDetalle(null); setClienteDetalleId(null); setAutoDetalleId(id); }}
      />
      <DetalleAuto
        id={autoDetalleId}
        onClose={() => setAutoDetalleId(null)}
        onVerCliente={(id) => { setAutoDetalleId(null); setClienteDetalle(null); setClienteDetalleId(id); }}
      />

      {/* Modal de formulario */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-black/50 dark:bg-black/70 flex items-start md:items-center justify-center p-2 md:p-4 min-h-screen">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-2xl w-full my-4 md:my-0 max-h-[calc(100vh-2rem)] overflow-y-auto border border-gray-300 dark:border-gray-700">
            <div className="p-4 md:p-6">
              <h2 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white mb-4 md:mb-6">
                {editingCliente ? 'Editar Cliente' : 'Nuevo Cliente'}
              </h2>
              
              <form onSubmit={handleSubmit} className="space-y-3 md:space-y-4">
                <div>
                  <label className="block text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 md:mb-2">
                    Nombre Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                    className="input text-sm md:text-base"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
                  <div>
                    <label className="block text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 md:mb-2">
                      Cédula *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.cedula}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, '');
                        if (value.length <= 8) {
                          setFormData({ ...formData, cedula: value });
                        }
                      }}
                      maxLength="8"
                      pattern="[0-9]{8}"
                      placeholder="Ej: 12345678"
                      className="input text-sm md:text-base"
                    />
                  </div>

                  <div>
                    <label className="block text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 md:mb-2">
                      Teléfono *
                    </label>
                    <input
                      type="tel"
                      required
                      value={formData.telefono}
                      onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                      className="input text-sm md:text-base"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 md:mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="input text-sm md:text-base"
                    placeholder="correo@ejemplo.com"
                  />
                  <p className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Si proporcionas email, se creará usuario. Login con cédula de 8 dígitos.
                  </p>
                </div>

                <div>
                  <label className="block text-xs md:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5 md:mb-2">
                    Dirección
                  </label>
                  <textarea
                    rows={3}
                    value={formData.direccion}
                    onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                    className="input text-sm md:text-base"
                  />
                </div>

                <div className="flex gap-2 md:gap-3 pt-3 md:pt-4">
                  <button type="submit" className="btn btn-primary flex-1 text-sm md:text-base py-2.5">
                    {editingCliente ? 'Actualizar' : 'Crear'} Cliente
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      resetForm();
                    }}
                    className="btn btn-secondary flex-1 text-sm md:text-base py-2.5"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal obligatorio para enviar credenciales por WhatsApp */}
      {showCredentialsModal && newClientCredentials && (
        <div className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-black/75 flex items-center justify-center p-4 min-h-screen">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-lg w-full border-4 border-green-500 shadow-2xl">
            <div className="p-6">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4">
                  <MessageCircle className="w-8 h-8 text-green-600 dark:text-green-400" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  ¡Cliente Creado Exitosamente!
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  Ahora debes enviar las credenciales al cliente por WhatsApp
                </p>
              </div>

              {/* Credenciales generadas */}
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-6 space-y-3">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-3">
                  Credenciales Generadas:
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <Users className="w-4 h-4 text-gray-500 mt-0.5" />
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Cliente:</span>
                      <span className="ml-2 font-medium text-gray-900 dark:text-white">
                        {newClientCredentials.nombre}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Phone className="w-4 h-4 text-gray-500 mt-0.5" />
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Teléfono:</span>
                      <span className="ml-2 font-medium text-gray-900 dark:text-white">
                        {newClientCredentials.telefono}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <IdCard className="w-4 h-4 text-gray-500 mt-0.5" />
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Usuario (Cédula):</span>
                      <span className="ml-2 font-medium text-gray-900 dark:text-white">
                        {newClientCredentials.cedula}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <svg className="w-4 h-4 text-gray-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    <div>
                      <span className="text-gray-600 dark:text-gray-400">Contraseña:</span>
                      <span className="ml-2 font-mono font-bold text-green-600 dark:text-green-400 text-base">
                        {newClientCredentials.password}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Advertencia */}
              <div className="bg-yellow-50 dark:bg-yellow-900/30 border-l-4 border-yellow-400 p-4 mb-6">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-yellow-700 dark:text-yellow-200 font-medium">
                      ⚠️ Importante: Estas credenciales solo se muestran una vez. 
                      Asegúrate de enviarlas al cliente antes de cerrar esta ventana.
                    </p>
                  </div>
                </div>
              </div>

              {/* Botones de acción */}
              <div className="space-y-3">
                <button
                  onClick={handleSendWhatsApp}
                  className="w-full flex items-center justify-center gap-3 bg-green-600 hover:bg-green-700 text-white py-4 px-6 rounded-lg font-semibold text-base transition-all duration-200 shadow-lg hover:shadow-xl"
                >
                  <MessageCircle className="w-5 h-5" />
                  Enviar Credenciales por WhatsApp
                  <ExternalLink className="w-4 h-4" />
                </button>

                <button
                  onClick={handleCopyCredentials}
                  className="w-full flex items-center justify-center gap-2 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-white py-3 px-6 rounded-lg font-medium text-sm transition-all duration-200"
                >
                  <Copy className="w-4 h-4" />
                  Copiar Credenciales
                </button>

                <button
                  onClick={() => {
                    setShowCredentialsModal(false);
                    setNewClientCredentials(null);
                  }}
                  className="w-full flex items-center justify-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 py-2 text-sm transition-colors"
                >
                  Cerrar sin enviar credenciales
                </button>
              </div>

              <p className="text-xs text-center text-gray-500 dark:text-gray-400 mt-4">
                El modal se cerrará automáticamente al enviar por WhatsApp
              </p>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        onClose={() => setConfirmDialog({ isOpen: false, clienteId: null })}
        onConfirm={confirmDelete}
        title="Eliminar Cliente"
        message="¿Está seguro de que desea eliminar este cliente? Esta acción no se puede deshacer."
        confirmText="Eliminar"
        cancelText="Cancelar"
        type="danger"
      />
    </div>
  );
};

export default Clientes;
