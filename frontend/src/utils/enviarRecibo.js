import { useCallback, useState } from 'react';
import { recibosService } from '../services/apiServices';
import { crearPdfRecibo } from './reciboPdf';
import { datosEmpresa } from './empresa';
import { mensajeRecibo, telefonoWhatsApp } from './reciboEnvio';

const descargarArchivo = (archivo) => {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.name;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

// Pide los datos del recibo al servidor y arma el PDF.
const prepararRecibo = async (pagoId) => {
  const recibo = await recibosService.obtener(pagoId);
  const { doc, fileName } = crearPdfRecibo(recibo, datosEmpresa());
  const archivo = new File([doc.output('blob')], fileName, { type: 'application/pdf' });
  return { recibo, doc, fileName, archivo };
};

const mensajeDeError = (error) =>
  error?.response?.data?.error || error?.message || 'No se pudo preparar el recibo';

// Hook con las dos acciones: descargar el recibo y enviarlo por WhatsApp.
export const useRecibos = (showToast) => {
  const [generando, setGenerando] = useState(false);

  // Descarga el PDF en este dispositivo.
  const descargar = useCallback(async (pagoId) => {
    setGenerando(true);
    try {
      const { archivo } = await prepararRecibo(pagoId);
      descargarArchivo(archivo);
      return true;
    } catch (error) {
      showToast(mensajeDeError(error), 'error');
      return false;
    } finally {
      setGenerando(false);
    }
  }, [showToast]);

  // Envía el PDF por WhatsApp: en el celular lo adjunta con el menú de compartir; si no se puede, lo
  // descarga y abre el chat del cliente para adjuntarlo. Devuelve 'compartido', 'descargado' o 'cancelado'.
  const enviarPorWhatsApp = useCallback(async (pagoId, cliente) => {
    setGenerando(true);
    try {
      const { recibo, archivo } = await prepararRecibo(pagoId);
      const texto = mensajeRecibo(cliente?.nombre, recibo.datos);

      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        try {
          await navigator.share({ files: [archivo], title: 'Recibo de pago', text: texto });
          showToast('Recibo listo para enviar', 'success');
          return 'compartido';
        } catch (error) {
          if (error?.name === 'AbortError') return 'cancelado';
        }
      }

      descargarArchivo(archivo);
      const telefono = telefonoWhatsApp(cliente?.telefono);
      if (telefono) {
        window.open(`https://wa.me/598${telefono}?text=${encodeURIComponent(texto)}`, '_blank');
        showToast('El recibo se descargó. Adjúntalo en el chat de WhatsApp que se abrió.', 'success');
      } else {
        showToast('El recibo se descargó. El cliente no tiene teléfono cargado para abrir WhatsApp.', 'success');
      }
      return 'descargado';
    } catch (error) {
      showToast(mensajeDeError(error), 'error');
      return 'error';
    } finally {
      setGenerando(false);
    }
  }, [showToast]);

  return { descargar, enviarPorWhatsApp, generando };
};
