import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate, Link } from 'react-router-dom';

export default function MisMovimientos() {
  const [vistaRol, setVistaRol] = useState('cliente'); // 'cliente' | 'arrendador' | 'fletero'
  const [ordenes, setOrdenes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiadoId, setCopiadoId] = useState(null);
  const [pinInput, setPinInput] = useState({});
  const [fotosEvidencia, setFotosEvidencia] = useState({});
  const [verificandoId, setVerificandoId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const navigate = useNavigate();

  const clabeBancaria = import.meta.env.VITE_CLABE_CUSTODIA || '646180157042891035';
  const bancoConcentrador = import.meta.env.VITE_BANCO_CUSTODIA || 'STP / Sistema de Custodia';
  const titularConcentrador = import.meta.env.VITE_TITULAR_CUSTODIA || 'Industrias Wert Operaciones S.A.P.I.';

  const colors = {
    bg: '#202B3C',
    card: '#2A374A',
    cardInner: '#1A2332',
    textMain: '#F4EFE6',
    textSecondary: '#C5D1E0',
    accent: '#E58A3C',
    inputBg: '#1A2332',
    inputBorder: '#3F4E65',
    statusPending: '#D97724',
    statusActive: '#2E7D32',
    statusDone: '#1976D2',
    goldText: '#F7D070',
    successBg: '#1F3D2B',
    successBorder: '#2E6343',
    errorBg: '#442226',
    errorBorder: '#77333B'
  };

  const sincronizarOrdenes = useCallback(async () => {
    try {
      setLoading(true);
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;

      if (!session?.user) {
        navigate('/registro-general?redirect=/mis-movimientos');
        return;
      }

      const uid = session.user.id;
      let query = supabase.from('ordenes_servicio').select('*');

      if (vistaRol === 'cliente') {
        query = query.eq('cliente_id', uid);
      } else if (vistaRol === 'arrendador') {
        query = query.eq('proveedor_id', uid);
      } else {
        query = query.in('tipo_flete', ['plataforma', 'ligero_pickup']);
      }

      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw error;
      setOrdenes(data || []);
    } catch (err) {
      console.error('Error al sincronizar ordenes:', err);
    } finally {
      setLoading(false);
    }
  }, [vistaRol, navigate]);

  useEffect(() => {
    sincronizarOrdenes();
  }, [sincronizarOrdenes]);

  const copiarPortapapeles = async (texto, idEtiqueta) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoId(idEtiqueta);
      setTimeout(() => setCopiadoId(null), 2500);
    } catch {
      setCopiadoId(idEtiqueta);
      setTimeout(() => setCopiadoId(null), 2500);
    }
  };

  const traducirEstado = (estado) => {
    const est = (estado || '').toLowerCase();
    if (est.includes('efectivo')) {
      return { label: '\uD83D\uDCB5 Confirmada (Efectivo en Sitio)', color: '#7EE787' };
    }
    switch (est) {
      case 'pendiente':
      case 'pendiente_spei':
      case 'pendiente_confirmacion':
        return { label: '\u23F3 Esperando Validaci\u00F3n SPEI', color: colors.statusPending };
      case 'en_custodia_wert':
        return { label: '\uD83D\uDD12 Fondos en Custodia Wert', color: '#34D399' };
      case 'en_camino':
        return { label: '\uD83D\uDE9A En Traslado a Obra', color: colors.accent };
      case 'en_obra':
        return { label: '\uD83D\uDFE2 Equipo en Operaci\u00F3n', color: colors.statusActive };
      case 'completada':
      case 'finalizado':
        return { label: '\u2705 Validada y Entregada con Foto', color: colors.statusDone };
      default:
        return { label: estado || 'Procesando', color: colors.textSecondary };
    }
  };

  const seleccionarFotoEvidencia = (ordenId, file) => {
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setFeedback({ tipo: 'error', texto: 'La fotograf\u00EDa supera el l\u00EDmite de 6 MB.' });
      return;
    }
    setFotosEvidencia((prev) => ({ ...prev, [ordenId]: file }));
  };

  // Validación del Código de 6 dígitos + Reporte Fotográfico Obligatorio (Banco / Tienda / Obra)
  const handleValidarConFoto = async (orden) => {
    const pinIngresado = (pinInput[orden.id] || '').trim();
    const partes = (orden.codigo_entrega_final || '').split('|');
    const pinReal = partes[1]?.replace('PIN:', '').trim();
    const archivoFoto = fotosEvidencia[orden.id];

    if (!pinIngresado) {
      setFeedback({ tipo: 'error', texto: 'Ingresa el c\u00F3digo de 6 d\u00EDgitos que muestra el cliente o chofer.' });
      return;
    }

    if (pinReal && pinIngresado !== pinReal) {
      setFeedback({ tipo: 'error', texto: 'C\u00F3digo incorrecto. Verifica los 6 d\u00EDgitos con el cliente antes de entregar.' });
      return;
    }

    if (!archivoFoto) {
      setFeedback({ tipo: 'error', texto: 'Toma o adjunta la fotograf\u00EDa de evidencia de carga/entrega para liberar el pago.' });
      return;
    }

    setVerificandoId(orden.id);
    setFeedback(null);

    try {
      const ext = archivoFoto.name.split('.').pop().toLowerCase() || 'jpg';
      const rutaStorage = `evidencias/orden_${orden.id}_${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('imagenes-maquinaria')
        .upload(rutaStorage, archivoFoto, { cacheControl: '3600', upsert: false });

      if (uploadErr) {
        throw new Error(`No se pudo subir la foto de evidencia: ${uploadErr.message}`);
      }

      const { data: pubData } = supabase.storage
        .from('imagenes-maquinaria')
        .getPublicUrl(rutaStorage);

      const urlEvidencia = pubData?.publicUrl || null;
      const ahoraIso = new Date().toISOString();

      const { error: upOrdenErr } = await supabase
        .from('ordenes_servicio')
        .update({
          pin_verificado: true,
          estado: 'Completada',
          evidencia_entrega_url: urlEvidencia,
          updated_at: ahoraIso
        })
        .eq('id', orden.id);

      if (upOrdenErr) throw upOrdenErr;

      // Notificar al cliente que su código fue validado con reporte fotográfico
      if (orden.cliente_id) {
        await supabase.from('notificaciones').insert({
          usuario_id: orden.cliente_id,
          titulo: `\u2705 Entrega / Retiro Validado (Orden #${orden.id})`,
          mensaje: `Tu c\u00F3digo fue verificado con reporte fotogr\u00E1fico para: ${orden.equipo_nombre}.`,
          leido: false
        });
      }

      setFeedback({ tipo: 'exito', texto: '\u2705 C\u00F3digo validado y reporte fotogr\u00E1fico guardado. Pago liberado y tiempo registrado.' });
      sincronizarOrdenes();
    } catch (err) {
      setFeedback({ tipo: 'error', texto: err.message || 'Error al validar la entrega.' });
    } finally {
      setVerificandoId(null);
    }
  };

  const ordenPendienteReciente = vistaRol === 'cliente'
    ? ordenes.find((o) => (o.estado || '').toLowerCase() === 'pendiente')
    : null;

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: colors.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.textMain, fontFamily: 'Arial, sans-serif' }}>
        <p style={{ fontSize: '18px' }}>{"\u23F3"} Cargando centro de operaciones y c\u00F3digos...</p>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: colors.bg, padding: '30px 16px', boxSizing: 'border-box', fontFamily: 'Arial, sans-serif', color: colors.textMain }}>
      <div style={{ maxWidth: '880px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <h1 style={{ fontSize: '24px', margin: '0 0 6px 0', fontWeight: 'bold', color: colors.textMain }}>
            {"\uD83D\uDCCA"} Centro de Operaciones, C\u00F3digos y Custodia
          </h1>
          <p style={{ fontSize: '14px', color: colors.textSecondary, margin: 0 }}>
            Control de rentas, retiros en banco/tienda con c\u00F3digo, reportes fotogr\u00E1ficos y fletes
          </p>
        </div>

        {feedback && (
          <div style={{
            backgroundColor: feedback.tipo === 'exito' ? colors.successBg : colors.errorBg,
            border: `1px solid ${feedback.tipo === 'exito' ? colors.successBorder : colors.errorBorder}`,
            color: colors.textMain,
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '14px',
            marginBottom: '18px'
          }}>
            {feedback.texto}
          </div>
        )}

        {/* BANNER SPEI PENDIENTE PARA CLIENTE */}
        {ordenPendienteReciente && (
          <div style={{ backgroundColor: colors.card, border: `2px solid ${colors.accent}`, borderRadius: '10px', padding: '18px', marginBottom: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
              <div>
                <span style={{ backgroundColor: '#D97724', color: '#1A2332', fontSize: '11px', fontWeight: 'bold', padding: '3px 8px', borderRadius: '4px' }}>
                  TRANSFERENCIA SPEI PENDIENTE
                </span>
                <h2 style={{ fontSize: '17px', margin: '6px 0 0 0', color: colors.textMain }}>
                  {ordenPendienteReciente.equipo_nombre}
                </h2>
              </div>
              <strong style={{ fontSize: '20px', color: colors.accent }}>
                ${Number(ordenPendienteReciente.monto_total || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
              </strong>
            </div>

            <div style={{ backgroundColor: colors.cardInner, padding: '12px', borderRadius: '8px', border: `1px solid ${colors.inputBorder}`, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
              <div>
                <span style={{ fontSize: '11px', color: colors.textSecondary, display: 'block' }}>CLABE Concentradora Wert:</span>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '4px' }}>
                  <span style={{ fontFamily: 'monospace', fontWeight: 'bold', fontSize: '15px' }}>{clabeBancaria}</span>
                  <button type="button" onClick={() => copiarPortapapeles(clabeBancaria, 'banner-clabe')} style={{ padding: '4px 10px', fontSize: '11px', backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, color: colors.textMain, borderRadius: '4px', cursor: 'pointer' }}>
                    {copiadoId === 'banner-clabe' ? '\u2713 Copiado' : 'Copiar'}
                  </button>
                </div>
                <span style={{ fontSize: '11px', color: colors.textSecondary }}>{bancoConcentrador} • {titularConcentrador}</span>
              </div>

              <div>
                <span style={{ fontSize: '11px', color: '#F8B667', display: 'block', fontWeight: 'bold' }}>Referencia / Folio:</span>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '4px' }}>
                  <span style={{ fontFamily: 'monospace', fontWeight: 'bold', fontSize: '15px', color: colors.accent }}>
                    {(ordenPendienteReciente.codigo_entrega_final || '').split('|')[0]?.trim()}
                  </span>
                  <button type="button" onClick={() => copiarPortapapeles((ordenPendienteReciente.codigo_entrega_final || '').split('|')[0]?.trim(), 'banner-folio')} style={{ padding: '4px 10px', fontSize: '11px', backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, color: colors.textMain, borderRadius: '4px', cursor: 'pointer' }}>
                    {copiadoId === 'banner-folio' ? '\u2713 Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PESTAÑAS DE ROL */}
        <div style={{ display: 'flex', backgroundColor: colors.card, padding: '6px', borderRadius: '8px', marginBottom: '22px', border: `1px solid ${colors.inputBorder}`, gap: '6px' }}>
          {[
            { id: 'cliente', label: '\uD83D\uDC64 Mis Compras / Rentas' },
            { id: 'arrendador', label: '\uD83C\uDFEA Validar C\u00F3digos (Banco / Local)' },
            { id: 'fletero', label: '\uD83D\uDE9A Log\u00EDstica / Fletes' }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setVistaRol(t.id)}
              style={{
                flex: 1,
                minHeight: '44px',
                backgroundColor: vistaRol === t.id ? colors.accent : 'transparent',
                color: vistaRol === t.id ? '#1A2332' : colors.textSecondary,
                border: 'none',
                borderRadius: '6px',
                fontWeight: 'bold',
                fontSize: '13px',
                cursor: 'pointer'
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {ordenes.length === 0 ? (
          <div style={{ backgroundColor: colors.card, padding: '40px 20px', borderRadius: '10px', textAlign: 'center', border: `1px dashed ${colors.inputBorder}` }}>
            <p style={{ fontSize: '16px', margin: '0 0 12px 0' }}>No hay movimientos registrados en esta secci\u00F3n.</p>
            <Link to="/" style={{ display: 'inline-block', backgroundColor: colors.accent, color: '#1A2332', padding: '10px 20px', borderRadius: '6px', textDecoration: 'none', fontWeight: 'bold', fontSize: '14px' }}>
              Ir al Cat\u00E1logo
            </Link>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {ordenes.map((ord) => {
              const est = traducirEstado(ord.estado);
              const partesCodigo = (ord.codigo_entrega_final || '').split('|');
              const folioRastreo = partesCodigo[0]?.trim() || `WRT-ORD-${ord.id}`;
              const pin = partesCodigo[1]?.replace('PIN:', '').trim();
              const esPendientePago = (ord.estado || '').toLowerCase() === 'pendiente';
              const esEfectivo = (ord.estado || '').toLowerCase().includes('efectivo') || (ord.equipo_nombre || '').includes('[EFECTIVO]');
              const puedeValidarProveedor = vistaRol === 'arrendador' && !ord.pin_verificado && (ord.estado === 'en_custodia_wert' || esEfectivo || ord.estado === 'Pendiente');
              const montoTotalMostrar = Number(ord.monto_total || 0);

              return (
                <div key={ord.id} style={{ backgroundColor: colors.card, borderRadius: '10px', border: `1px solid ${colors.inputBorder}`, padding: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                    <div>
                      <span style={{ fontSize: '12px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>
                        Orden #{ord.id} • {folioRastreo} • {ord.created_at ? new Date(ord.created_at).toLocaleDateString('es-MX', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Reciente'}
                      </span>
                      <h3 style={{ fontSize: '18px', margin: 0, color: colors.textMain, fontWeight: 'bold' }}>
                        {ord.equipo_nombre}
                      </h3>
                    </div>

                    <span style={{ backgroundColor: colors.inputBg, border: `1px solid ${colors.inputBorder}`, color: est.color, padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold' }}>
                      {est.label}
                    </span>
                  </div>

                  <div style={{ fontSize: '14px', color: colors.textSecondary, marginBottom: '12px', lineHeight: '1.6' }}>
                    <p style={{ margin: '2px 0' }}>
                      {"\uD83D\uDCCD"} <strong>Modalidad:</strong> {ord.tipo_flete === 'retiro_codigo' ? 'Retiro en Banco / Tienda con C\u00F3digo' : `${ord.municipio_entrega || 'Obra'} (${ord.tipo_flete === 'ligero_pickup' ? 'Flete Ligero Pickup' : 'Volteo / Plataforma'})`}
                    </p>
                    {vistaRol === 'arrendador' && (
                      <p style={{ margin: '2px 0' }}>{"\uD83D\uDC64"} <strong>Solicitante:</strong> {ord.cliente_nombre}</p>
                    )}

                    {/* Código de 6 dígitos visible para el Cliente / Dueño de Camión */}
                    {vistaRol === 'cliente' && pin && (
                      <div style={{ marginTop: '8px', backgroundColor: colors.cardInner, border: `1px solid ${colors.accent}`, borderRadius: '6px', padding: '10px 14px', display: 'inline-block' }}>
                        <span style={{ fontSize: '12px', color: colors.textSecondary, display: 'block' }}>
                          {"\uD83D\uDD11"} Muestra este c\u00F3digo al despachador del banco/tienda o fletero:
                        </span>
                        <strong style={{ fontFamily: 'monospace', fontSize: '22px', color: colors.goldText, letterSpacing: '3px' }}>
                          {pin}
                        </strong>
                      </div>
                    )}
                  </div>

                  <div style={{ backgroundColor: colors.inputBg, padding: '12px 14px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}`, fontSize: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: colors.textSecondary }}>
                        {vistaRol === 'arrendador' ? 'Neto a recibir:' : 'Total de la orden:'}
                      </span>
                      <span style={{ fontWeight: 'bold', color: colors.accent, fontSize: '17px' }}>
                        ${(vistaRol === 'arrendador' ? Number(ord.monto_neto_proveedor || montoTotalMostrar) : montoTotalMostrar).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                      </span>
                    </div>
                  </div>

                  {/* VALIDADOR DE CÓDIGO + REPORTE FOTOGRÁFICO PARA BANCO / TIENDA / ARRENDADOR */}
                  {puedeValidarProveedor && (
                    <div style={{ marginTop: '14px', padding: '16px', backgroundColor: colors.cardInner, borderRadius: '8px', border: `1px dashed ${colors.accent}` }}>
                      <span style={{ fontSize: '13px', color: colors.goldText, fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>
                        {"\uD83D\uDCF8"} Validar Retiro / Entrega con C\u00F3digo y Evidencia Fotogr\u00E1fica
                      </span>
                      <p style={{ fontSize: '12px', color: colors.textSecondary, margin: '0 0 12px 0' }}>
                        Pide el c\u00F3digo de 6 d\u00EDgitos al chofer o cliente y toma una foto de la carga/equipo para liberar el pago en autom\u00E1tico:
                      </p>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="C\u00F3digo 6 d\u00EDgitos"
                          value={pinInput[ord.id] || ''}
                          onChange={(e) => setPinInput({ ...pinInput, [ord.id]: e.target.value })}
                          style={{ width: '150px', minHeight: '42px', padding: '8px', backgroundColor: colors.bg, border: `1px solid ${colors.inputBorder}`, borderRadius: '6px', color: colors.textMain, textAlign: 'center', fontFamily: 'monospace', fontWeight: 'bold', fontSize: '16px' }}
                        />

                        <label style={{ minHeight: '42px', padding: '0 14px', backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, borderRadius: '6px', color: colors.textMain, fontSize: '13px', fontWeight: 'bold', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          {"\uD83D\uDCF7"} {fotosEvidencia[ord.id] ? 'Foto lista \u2713' : 'Tomar / Subir Foto'}
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => seleccionarFotoEvidencia(ord.id, e.target.files?.[0])}
                            style={{ display: 'none' }}
                          />
                        </label>

                        <button
                          type="button"
                          disabled={verificandoId === orden.id}
                          onClick={() => handleValidarConFoto(ord)}
                          style={{ minHeight: '42px', backgroundColor: '#10B981', color: '#0A1914', border: 'none', padding: '0 18px', borderRadius: '6px', fontWeight: 'bold', fontSize: '13px', cursor: 'pointer' }}
                        >
                          {verificandoId === ord.id ? '\u23F3 Validando...' : '\u2705 Validar C\u00F3digo y Liberar Pago'}
                        </button>
                      </div>
                    </div>
                  )}

                  {ord.pin_verificado && (
                    <div style={{ marginTop: '12px', padding: '10px 12px', backgroundColor: colors.successBg, border: `1px solid ${colors.successBorder}`, borderRadius: '6px', fontSize: '12px', color: '#6EE7B7', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <span>{"\u2705"} C\u00F3digo verificado y reporte fotogr\u00E1fico registrado.</span>
                      {ord.evidencia_entrega_url && (
                        <a href={ord.evidencia_entrega_url} target="_blank" rel="noopener noreferrer" style={{ color: colors.goldText, fontWeight: 'bold' }}>
                          Ver Foto de Evidencia {"\u2192"}
                        </a>
                      )}
                    </div>
                  )}

                  {esPendientePago && !esEfectivo && vistaRol === 'cliente' && (
                    <div style={{ marginTop: '12px', fontSize: '12px', color: colors.textSecondary }}>
                      Referencia SPEI: <strong style={{ color: colors.accent }}>{folioRastreo}</strong> • CLABE: <strong>{clabeBancaria}</strong>
                    </div>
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