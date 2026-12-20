import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { toPng } from 'html-to-image';

export interface ExportReceiptResult {
  method: 'native_share' | 'web_share' | 'download';
  fileName: string;
}

export async function exportReceiptImage(
  element: HTMLElement,
  backgroundColor: string,
  shareSummary: string
): Promise<ExportReceiptResult> {
  const dataUrl = await toPng(element, {
    backgroundColor,
    pixelRatio: 2,
    cacheBust: true,
  });

  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `MercadoDeluxe_${stamp}.png`;

  if (Capacitor.isNativePlatform()) {
    const base64Data = dataUrl.split(',')[1];
    if (!base64Data) {
      throw new Error('No se pudo codificar la imagen');
    }

    const writeResult = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
      recursive: true,
    });

    await Share.share({
      title: 'Lista de Mercado — MercadoDeluxe',
      text: shareSummary,
      url: writeResult.uri,
      dialogTitle: 'Compartir recibo de mercado',
    });

    return { method: 'native_share', fileName };
  }

  // En PWA / navegador móvil moderno intenta Web Share API con archivo PNG
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Lista de Mercado — MercadoDeluxe',
          text: shareSummary,
          files: [file],
        });
        return { method: 'web_share', fileName };
      }
    } catch (err) {
      // Si el usuario cancela el diálogo nativo de compartir, no forzamos descarga
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { method: 'web_share', fileName };
      }
    }
  }

  // Fallback universal en escritorio/navegador: descarga directa PNG
  const link = document.createElement('a');
  link.download = fileName;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  link.remove();

  return { method: 'download', fileName };
}

export async function shareOrCopyWhatsAppText(text: string): Promise<'shared' | 'copied'> {
  if (Capacitor.isNativePlatform()) {
    await Share.share({
      title: 'Lista de Mercado — MercadoDeluxe',
      text,
      dialogTitle: 'Enviar lista por WhatsApp o mensaje',
    });
    return 'shared';
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return 'copied';
  }

  // Fallback clásico de copiado
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  return 'copied';
}
