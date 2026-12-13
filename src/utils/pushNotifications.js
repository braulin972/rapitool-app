import { supabase } from '../supabaseClient';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch (err) {
    console.error('Error registrando Service Worker:', err);
    return null;
  }
}

export async function activarNotificacionesPush(userId) {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return { ok: false, mensaje: 'Este navegador no soporta notificaciones Push.' };
  }

  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') {
    return { ok: false, mensaje: 'Permiso denegado. Habilita las notificaciones en la configuración de tu navegador.' };
  }

  const reg = await registrarServiceWorker();
  if (!reg) {
    return { ok: false, mensaje: 'No se pudo inicializar el servicio en segundo plano.' };
  }

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    // Modo local/Realtime activo aunque aún no se configure VITE_VAPID_PUBLIC_KEY en Vercel
    return {
      ok: true,
      modo: 'local',
      mensaje: 'Alertas activadas en este dispositivo. (Configura VITE_VAPID_PUBLIC_KEY para envío en segundo plano cerrado).'
    };
  }

  try {
    let suscripcion = await reg.pushManager.getSubscription();
    if (!suscripcion) {
      suscripcion = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
      });
    }

    const subJson = suscripcion.toJSON();
    const { error } = await supabase
      .from('push_suscripciones')
      .upsert(
        {
          usuario_id: userId,
          endpoint: subJson.endpoint,
          p256dh: subJson.keys?.p256dh || '',
          auth: subJson.keys?.auth || '',
          user_agent: navigator.userAgent.slice(0, 220)
        },
        { onConflict: 'endpoint' }
      );

    if (error) throw error;

    return { ok: true, modo: 'push', mensaje: 'Notificaciones Push vinculadas a tu cuenta y celular.' };
  } catch (err) {
    console.error('Error suscribiendo Web Push:', err);
    return { ok: false, mensaje: err.message || 'No se pudo guardar la suscripción Push.' };
  }
}

export function mostrarAlertaLocal(titulo, mensaje, url = '/notificaciones') {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then((reg) => {
      reg.showNotification(titulo, {
        body: mensaje,
        icon: '/icon-192.svg',
        badge: '/icon-192.svg',
        data: { url }
      });
    });
  }
}