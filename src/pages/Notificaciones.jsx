import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate, Link } from 'react-router-dom';
import { activarNotificacionesPush, mostrarAlertaLocal } from '../utils/pushNotifications';

export default function Notificaciones() {
  const [lista, setLista] = useState([]);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [permisoPush, setPermisoPush] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [activandoPush, setActivandoPush] = useState(false);
  const navigate = useNavigate();

  const colors = {
    bg: '#202B3C',
    card: '#2A374A',
    cardRead: '#1E2735',
    cardInner: '#1A2332',
    textMain: '#F4EFE6',
    textSecondary: '#C5D1E0',
    accent: '#E58A3C',
    inputBorder: '#3F4E65',
    unreadBorder: '#E58A3C',
    readBorder: '#324158',
    greenBg: '#1F3D2B',
    greenBorder: '#2E6343'
  };

  useEffect(() => {
    let canalRealtime = null;

    async function inicializar() {
      try {
        setLoading(true);
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;

        if (!session?.user) {
          navigate('/registro-general?redirect=/notificaciones');
          return;
        }

        const uid = session.user.id;
        setUserId(uid);
        await obtenerNotificaciones(uid);

        // Escucha en tiempo real cualquier nueva notificación para este usuario
        canalRealtime = supabase
          .channel(`notificaciones-${uid}`)
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'notificaciones',
              filter: `usuario_id=eq.${uid}`
            },
            (payload) => {
              const nueva = payload.new;
              if (nueva) {
                setLista((prev) => [nueva, ...prev]);
                mostrarAlertaLocal(
                  nueva.titulo || 'Nuevo aviso Industrias Wert',
                  nueva.mensaje || 'Revisa tu bandeja operativa.',
                  '/notificaciones'
                );
              }
            }
          )
          .subscribe();
      } catch (err) {
        console.error('Error al inicializar notificaciones:', err);
      } finally {
        setLoading(false);
      }
    }

    inicializar();

    return () => {
      if (canalRealtime) supabase.removeChannel(canalRealtime);
    };
  }, [navigate]);

  const obtenerNotificaciones = async (uid) => {
    const { data, error } = await supabase
      .from('notificaciones')
      .select('*')
      .eq('usuario_id', uid)
      .order('id', { ascending: false });

    if (!error && data) {
      setLista(data);
    }
  };

  const manejarActivarPush = async () => {
    if (!userId) return;
    setActivandoPush(true);
    setFeedback(null);
    const res = await activarNotificacionesPush(userId);
    if (typeof Notification !== 'undefined') {
      setPermisoPush(Notification.permission);
    }
    setFeedback(res.mensaje);
    setActivandoPush(false);
    setTimeout(() => setFeedback(null), 5000);
  };

  const marcarComoLeida = async (id) => {
    setLista(prev => prev.map(n => n.id === id ? { ...n, leido: true } : n));

    const { error } = await supabase
      .from('notificaciones')
      .update({ leido: true })
      .eq('id', id);

    if (error) {
      console.error('Error al actualizar notificación:', error);
      setFeedback('No se pudo marcar la notificación como leída en el servidor.');
      setTimeout(() => setFeedback(null), 3000);
    }
  };

  const marcarTodasComoLeidas = async () => {
    const noLeidasIds = lista.filter(n => !n.leido).map(n => n.id);
    if (noLeidasIds.length === 0) return;

    setLista(prev => prev.map(n => ({ ...n, leido: true })));

    const { error } = await supabase
      .from('notificaciones')
      .update({ leido: true })
      .in('id', noLeidasIds);

    if (error) {
      console.error('Error al marcar todas:', error);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '85vh', backgroundColor: colors.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.textMain, fontFamily: 'Arial, sans-serif' }}>
        <p style={{ fontSize: '18px' }}>{"\u23F3"} Sincronizando centro de avisos...</p>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '85vh', color: colors.textMain, fontFamily: 'Arial, sans-serif', padding: '30px 16px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '680px', margin: '0 auto' }}>

        {/* CABECERA */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', borderBottom: `1px solid ${colors.inputBorder}`, paddingBottom: '16px', marginBottom: '20px' }}>
          <div>
            <h1 style={{ fontSize: '22px', margin: '0 0 4px 0', fontWeight: 'bold', color: colors.textMain }}>
              {"\uD83D\uDD14"} Alertas y Confirmaciones
            </h1>
            <p style={{ margin: 0, fontSize: '13px', color: colors.textSecondary }}>
              Avisos operativos sobre rentas, equipo menor, fletes y materiales
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {lista.some(n => !n.leido) && (
              <button
                onClick={marcarTodasComoLeidas}
                style={{
                  minHeight: '40px',
                  padding: '0 14px',
                  backgroundColor: 'transparent',
                  border: `1px solid ${colors.inputBorder}`,
                  borderRadius: '6px',
                  color: colors.textSecondary,
                  fontSize: '13px',
                  cursor: 'pointer',
                  fontWeight: 'bold'
                }}
              >
                Marcar todas le\u00EDdas
              </button>
            )}

            <Link
              to="/"
              style={{
                minHeight: '40px',
                padding: '0 14px',
                backgroundColor: colors.card,
                border: `1px solid ${colors.inputBorder}`,
                borderRadius: '6px',
                color: colors.textMain,
                fontSize: '13px',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                fontWeight: 'bold'
              }}
            >
              {"\u2190"} Volver al Cat\u00E1logo
            </Link>
          </div>
        </div>

        {/* TARJETA DE ACTIVACIÓN PUSH / APP MÓVIL */}
        <div style={{
          backgroundColor: permisoPush === 'granted' ? colors.greenBg : colors.cardInner,
          border: `1px solid ${permisoPush === 'granted' ? colors.greenBorder : colors.accent}`,
          borderRadius: '8px',
          padding: '16px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div style={{ flex: 1, minWidth: '240px' }}>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', color: colors.textMain }}>
              {permisoPush === 'granted'
                ? '\u2705 Alertas Directas Activadas en este Dispositivo'
                : '\uD83D\uDCF2 Recibe Notificaciones Directas en tu Celular'}
            </h3>
            <p style={{ margin: 0, fontSize: '12px', color: colors.textSecondary, lineHeight: '1.4' }}>
              {permisoPush === 'granted'
                ? 'Te avisaremos al instante cuando entre un pedido, pago SPEI o solicitud de retiro sin tener que revisar diario. Tip: instala la app desde el menú de tu navegador ("Agregar a pantalla de inicio").'
                : 'Activa las notificaciones para enterarte al momento cuando un cliente rente tu equipo o compre material.'}
            </p>
          </div>

          <button
            type="button"
            onClick={manejarActivarPush}
            disabled={activandoPush}
            style={{
              minHeight: '44px',
              padding: '0 16px',
              backgroundColor: permisoPush === 'granted' ? colors.card : colors.accent,
              color: permisoPush === 'granted' ? colors.textMain : '#1A2332',
              border: permisoPush === 'granted' ? `1px solid ${colors.inputBorder}` : 'none',
              borderRadius: '6px',
              fontWeight: 'bold',
              fontSize: '13px',
              cursor: activandoPush ? 'not-allowed' : 'pointer'
            }}
          >
            {activandoPush
              ? 'Vinculando...'
              : permisoPush === 'granted'
              ? '\uD83D\uDD04 Re-sincronizar Push'
              : '\uD83D\uDD14 Activar Alertas Push'}
          </button>
        </div>

        {feedback && (
          <div style={{ backgroundColor: colors.cardInner, border: `1px solid ${colors.accent}`, color: colors.textMain, padding: '12px', borderRadius: '6px', fontSize: '13px', marginBottom: '16px' }}>
            {feedback}
          </div>
        )}

        {/* LISTADO DE AVISOS */}
        {lista.length === 0 ? (
          <div style={{ backgroundColor: colors.card, padding: '40px 20px', borderRadius: '10px', textAlign: 'center', border: `1px dashed ${colors.inputBorder}`, marginTop: '20px' }}>
            <p style={{ fontSize: '16px', color: colors.textMain, margin: '0 0 6px 0' }}>Bandeja limpia</p>
            <p style={{ fontSize: '13px', color: colors.textSecondary, margin: 0 }}>No tienes notificaciones pendientes ni confirmaciones en cola.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {lista.map((n) => {
              const fechaTexto = n.created_at || n.creado_at;
              return (
                <div
                  key={n.id}
                  style={{
                    backgroundColor: n.leido ? colors.cardRead : colors.card,
                    border: `1px solid ${n.leido ? colors.readBorder : colors.inputBorder}`,
                    borderLeft: `5px solid ${n.leido ? colors.readBorder : colors.unreadBorder}`,
                    borderRadius: '8px',
                    padding: '16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '14px',
                    boxShadow: n.leido ? 'none' : '0 4px 12px rgba(0,0,0,0.15)'
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <h3 style={{ margin: '0 0 4px 0', color: n.leido ? colors.textSecondary : colors.textMain, fontSize: '16px', fontWeight: 'bold' }}>
                      {n.titulo || 'Aviso de Operaci\u00F3n'}
                    </h3>
                    <p style={{ margin: '0 0 6px 0', color: colors.textSecondary, fontSize: '14px', lineHeight: '1.4' }}>
                      {n.mensaje}
                    </p>
                    {fechaTexto && (
                      <span style={{ color: '#8898AA', fontSize: '12px' }}>
                        {"\uD83D\uDD52"} {new Date(fechaTexto).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                    )}
                  </div>

                  {!n.leido && (
                    <button
                      onClick={() => marcarComoLeida(n.id)}
                      style={{
                        minHeight: '44px',
                        padding: '0 14px',
                        backgroundColor: colors.accent,
                        color: '#1A2332',
                        border: 'none',
                        borderRadius: '6px',
                        fontSize: '13px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      {"\u2714"} Le\u00EDda
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}