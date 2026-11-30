import { useCallback, useEffect, useState } from 'react';
import { comprobantesService } from '../services/apiServices';

const EXTENSIONES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };

// Muestra el archivo de un comprobante (imagen o PDF). El archivo se pide al servidor solo al
// abrirlo y se muestra desde el navegador, así funciona también con PDF grandes.
const ComprobanteArchivo = ({ comprobanteId }) => {
  const [estado, setEstado] = useState('cargando');
  const [archivo, setArchivo] = useState(null);

  const cargar = useCallback(async () => {
    setEstado('cargando');
    setArchivo(null);
    try {
      const blob = await comprobantesService.getArchivo(comprobanteId);
      setArchivo({ url: URL.createObjectURL(blob), tipo: blob.type });
      setEstado('listo');
    } catch (error) {
      console.error('Error al cargar el archivo del comprobante:', error);
      setEstado('error');
    }
  }, [comprobanteId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (!archivo?.url) return undefined;
    return () => URL.revokeObjectURL(archivo.url);
  }, [archivo]);

  if (estado === 'cargando') {
    return (
      <div className="flex items-center justify-center gap-3 py-10 text-sm text-gray-600 dark:text-gray-400">
        <div className="w-5 h-5 border-2 border-gray-300 border-t-primary-600 rounded-full animate-spin"></div>
        Cargando archivo...
      </div>
    );
  }

  if (estado === 'error' || !archivo) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-red-600 dark:text-red-400 mb-3">No se pudo cargar el archivo del comprobante.</p>
        <button type="button" onClick={cargar} className="btn btn-secondary text-sm">
          Reintentar
        </button>
      </div>
    );
  }

  const esImagen = archivo.tipo.startsWith('image/');
  const esPdf = archivo.tipo === 'application/pdf';
  const nombre = `comprobante-${comprobanteId}.${EXTENSIONES[archivo.tipo] || 'bin'}`;

  return (
    <div>
      {esImagen && <img src={archivo.url} alt="Comprobante" className="max-w-full h-auto rounded" />}
      {esPdf && <iframe src={archivo.url} className="w-full h-64 md:h-96 rounded" title="Comprobante PDF" />}
      {!esImagen && !esPdf && (
        <p className="text-sm text-gray-600 dark:text-gray-400 py-6 text-center">
          Este archivo no se puede mostrar en pantalla. Descárgalo para verlo.
        </p>
      )}
      <div className="flex flex-col sm:flex-row gap-2 mt-3">
        {(esImagen || esPdf) && (
          <a
            href={archivo.url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary text-sm text-center flex-1"
          >
            Abrir en una pestaña nueva
          </a>
        )}
        <a href={archivo.url} download={nombre} className="btn btn-secondary text-sm text-center flex-1">
          Descargar
        </a>
      </div>
    </div>
  );
};

export default ComprobanteArchivo;
