import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { normalizarCondiciones, CLAUSULA_PAGOS_WERT } from '../utils/condicionesDefault';

const NO_IMAGE_PLACEHOLDER = "data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22500%22%20height%3D%22350%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Crect%20width%3D%22100%25%22%20height%3D%22100%25%22%20fill%3D%22%23202B3C%22%2F%3E%3Ctext%20x%3D%2250%25%22%20y%3D%2250%25%22%20fill%3D%22%23F4EFE6%22%20dy%3D%22.3em%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2218%22%3ESin%20Imagen%3C%2Ftext%3E%3C%2Fsvg%3E";
const WHATSAPP_CENTRAL_WERT = '529613233913';
const WHATSAPP_FORMATEADO = '961 323 3913';

export default function DetalleProducto() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [equipo, setEquipo] = useState(null);
  const [propietarioId, setPropietarioId] = useState(null);
  const [proveedor, setProveedor] = useState({
    nombre_empresa: 'Arrendador Protegido Wert',
    verificado: false,
    municipio_base: 'Tuxtla Guti\u00E9rrez, Chiapas'
  });
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);

  const [indiceActivo, setIndiceActivo] = useState(0);

  const [modalidad, setModalidad] = useState('dia');
  const [horasRenta, setHorasRenta] = useState(1);
  const [mesesRenta, setMesesRenta] = useState(1);
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [horaInicioServicio] = useState('08:00');

  const [nuevaPregunta, setNuevaPregunta] = useState('');
  const [preguntas, setPreguntas] = useState([
    { texto: '\u00BFEl precio incluye combustible o va por mi cuenta?', respuesta: 'Depende de la modalidad elegida (Hora, D\u00EDa o Mes). Consulta el punto 3 de Derechos y Obligaciones en esta misma ficha.' },
    { texto: '\u00BFC\u00F3mo se coordina la entrega y el contacto con el due\u00F1o?', respuesta: 'Por seguridad anti-extorsi\u00F3n, los datos directos y ubicaci\u00F3n de patio se liberan \u00FAnicamente tras validar identidad (KYC) y confirmar la reserva en custodia SPEI.' }
  ]);

  const colors = {
    bg: '#202B3C',
    card: '#2A374A',
    cardLight: '#324158',
    cardInner: '#1A2332',
    textMain: '#F4EFE6',
    textSecondary: '#C5D1E0',
    accent: '#E58A3C',
    inputBg: '#1A2332',
    inputBorder: '#3F4E65',
    goldBg: '#3B3216',
    goldBorder: '#C89D3C',
    goldText: '#F7D070',
    warnBg: '#382818',
    warnBorder: '#8A531C',
    warnText: '#F8B667'
  };

  useEffect(() => {
    let montado = true;

    async function obtenerProductoYProveedor() {
      try {
        setLoading(true);
        setErrorCarga(null);
        setIndiceActivo(0);

        const { data: productoData, error: prodError } = await supabase
          .from('productos')
          .select('*')
          .eq('id', id)
          .maybeSingle();

        if (prodError) throw prodError;
        if (!productoData) throw new Error('El equipo solicitado no existe o fue retirado del cat\u00E1logo.');

        if (!montado) return;
        setEquipo(productoData);

        const idDueno = productoData.id_arrendador;
        setPropietarioId(idDueno || null);

        if (idDueno) {
          const { data: perfilData, error: perfilError } = await supabase
            .from('vista_proveedores_publica')
            .select('nombre_empresa, verificado, municipio_base')
            .eq('usuario_id', idDueno)
            .maybeSingle();

          if (!perfilError && perfilData && montado) {
            setProveedor({
              nombre_empresa: perfilData.nombre_empresa || 'Arrendador Afiliado',
              verificado: Boolean(perfilData.verificado),
              municipio_base: perfilData.municipio_base || 'Tuxtla Guti\u00E9rrez, Chiapas'
            });
          }
        }
      } catch (err) {
        if (montado) {
          console.error("Error al cargar ficha:", err);
          setErrorCarga(err.message || "Fallo de conexi\u00F3n al cargar el activo.");
        }
      } finally {
        if (montado) setLoading(false);
      }
    }

    obtenerProductoYProveedor();

    return () => {
      montado = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div style={{ padding: '80px 20px', textAlign: 'center', color: colors.textMain, backgroundColor: colors.bg, minHeight: '100vh', fontFamily: 'Arial, sans-serif' }}>
        <p style={{ fontSize: '18px' }}>{"\u23F3"} Verificando ficha t\u00E9cnica, galer\u00EDa y condiciones legales...</p>
      </div>
    );
  }

  if (errorCarga || !equipo) {
    return (
      <div style={{ padding: '80px 20px', textAlign: 'center', color: colors.textMain, backgroundColor: colors.bg, minHeight: '100vh', fontFamily: 'Arial, sans-serif' }}>
        <h2 style={{ color: colors.accent, fontSize: '24px' }}>Equipo No Localizado</h2>
        <p style={{ color: colors.textSecondary, margin: '15px 0 25px 0' }}>{errorCarga}</p>
        <button
          onClick={() => navigate('/')}
          style={{ minHeight: '48px', backgroundColor: colors.accent, color: '#1A2332', padding: '0 24px', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '15px', cursor: 'pointer' }}
        >
          Volver al Cat\u00E1logo Principal
        </button>
      </div>
    );
  }

  const fotosCrudas = Array.isArray(equipo.galeria_urls) && equipo.galeria_urls.length > 0
    ? equipo.galeria_urls
    : equipo.foto_url ? [equipo.foto_url] : [];

  const fotosLimpias = fotosCrudas.filter(Boolean);
  const itemsMedia = fotosLimpias.map((url, idx) => ({
    tipo: 'imagen',
    url,
    etiqueta: `Foto ${idx + 1}`
  }));

  if (equipo.video_url) {
    itemsMedia.push({
      tipo: 'video',
      url: equipo.video_url,
      etiqueta: 'Video'
    });
  }

  if (itemsMedia.length === 0) {
    itemsMedia.push({
      tipo: 'imagen',
      url: NO_IMAGE_PLACEHOLDER,
      etiqueta: 'Sin imagen'
    });
  }

  const indiceSeguro = indiceActivo < itemsMedia.length ? indiceActivo : 0;
  const mediaActual = itemsMedia[indiceSeguro];

  const irAnterior = () => setIndiceActivo((prev) => (prev - 1 + itemsMedia.length) % itemsMedia.length);
  const irSiguiente = () => setIndiceActivo((prev) => (prev + 1) % itemsMedia.length);

  const precioHora = Number(equipo.precio_hora || 0);
  const precioDia = Number(equipo.precio_dia || 0);
  const precioMes = Number(equipo.precio_mes || 0);
  const preciosDisponibles = { hora: precioHora, dia: precioDia, mes: precioMes };

  let unidadesCalculadas = 1;
  if (modalidad === 'hora') {
    unidadesCalculadas = Math.max(1, Number(horasRenta) || 1);
  } else if (modalidad === 'mes') {
    unidadesCalculadas = Math.max(1, Number(mesesRenta) || 1);
  } else if (fechaInicio && fechaFin) {
    const inicio = new Date(fechaInicio);
    const fin = new Date(fechaFin);
    const dias = Math.ceil((fin.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24));
    unidadesCalculadas = dias > 0 ? dias : 1;
  }

  const precioUnitario = preciosDisponibles[modalidad] || precioDia;
  const costoRentaTotal = precioUnitario * unidadesCalculadas;

  const periodoTexto = modalidad === 'hora'
    ? `${horasRenta} hr(s) el ${fechaInicio || 'Fecha pendiente'} a las ${horaInicioServicio}`
    : modalidad === 'mes'
    ? `${mesesRenta} mes(es) desde el ${fechaInicio || 'Fecha pendiente'}`
    : `${unidadesCalculadas} d\u00EDa(s) [${fechaInicio || 'Inicio'} al ${fechaFin || 'Fin'}]`;

  const zonaOperativaPublica = proveedor.municipio_base || 'Tuxtla Guti\u00E9rrez, Chiapas';

  // Condiciones legales dinámicas sincronizadas con la modalidad seleccionada (hora / dia / mes)
  const condicionesEquipo = normalizarCondiciones(equipo.condiciones_renta);
  const reglaActiva = condicionesEquipo[modalidad] || condicionesEquipo.dia;
  const etiquetaModalidad = modalidad === 'hora' ? 'Renta por Hora' : modalidad === 'mes' ? 'Renta por Mes' : 'Renta por D\u00EDa';

  const iniciarRentaSegura = () => {
    navigate('/checkout/flete', {
      state: {
        productoId: equipo.id,
        proveedorId: propietarioId,
        nombreEquipo: equipo.nombre,
        empresa: proveedor.nombre_empresa || 'Proveedor Industrias Wert',
        costoRenta: costoRentaTotal,
        detallesTiempo: periodoTexto,
        municipio: zonaOperativaPublica
      }
    });
  };

  const generarMensajeWhatsApp = () => {
    const texto = `Hola Central Industrias Wert, solicito validaci\u00F3n de disponibilidad para el siguiente equipo:\n\n` +
      `\uD83C\uDD94 *Folio Activo:* #${equipo.id}\n` +
      `\uD83D\uDE9C *Equipo:* ${equipo.nombre}\n` +
      `\uD83D\uDCCD *Zona Base:* ${zonaOperativaPublica}\n` +
      `\u23F1\uFE0F *Modalidad / Periodo:* ${etiquetaModalidad} - ${periodoTexto}\n` +
      `\uD83D\uDCB0 *Subtotal Cotizado:* $${costoRentaTotal.toLocaleString('es-MX')} MXN\n\n` +
      `Deseo iniciar el filtro de validaci\u00F3n para confirmar disponibilidad.`;

    return `https://wa.me/${WHATSAPP_CENTRAL_WERT}?text=${encodeURIComponent(texto)}`;
  };

  const manejarPregunta = (e) => {
    e.preventDefault();
    if (!nuevaPregunta.trim()) return;
    setPreguntas(prev => [
      { texto: nuevaPregunta.trim(), respuesta: 'Consulta recibida por Central Wert. Validaremos el dato t\u00E9cnico directamente con el propietario manteniendo su privacidad.' },
      ...prev
    ]);
    setNuevaPregunta('');
  };

  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', color: colors.textMain, fontFamily: 'Arial, sans-serif', padding: '30px 16px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '1240px', margin: '0 auto' }}>

        {/* BREADCRUMB */}
        <div style={{ fontSize: '14px', color: colors.textSecondary, marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Link to="/" style={{ color: colors.accent, textDecoration: 'none', fontWeight: 'bold' }}>Inicio</Link>
          <span>/</span>
          <span>Cat\u00E1logo</span>
          <span>/</span>
          <span style={{ color: colors.textMain }}>{equipo.nombre}</span>
        </div>

        {/* ALERTA PREVENTIVA / SELLO OFICIAL PRINCIPAL */}
        <div style={{ marginBottom: '24px' }}>
          {proveedor.verificado ? (
            <div style={{ backgroundColor: colors.goldBg, border: `2px solid ${colors.goldBorder}`, borderRadius: '8px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
              <span style={{ fontSize: '28px' }}>{"\uD83D\uDEE1\uFE0F"}</span>
              <div>
                <h3 style={{ margin: 0, color: colors.goldText, fontSize: '16px', fontWeight: 'bold' }}>
                  Proveedor Verificado y Resguardado por Industrias Wert
                </h3>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: colors.textMain, lineHeight: '1.4' }}>
                  Activo respaldado por <strong>{proveedor.nombre_empresa}</strong>. Titularidad y condiciones auditadas bajo protocolo de confidencialidad y custodia SPEI.
                </p>
              </div>
            </div>
          ) : (
            <div style={{ backgroundColor: colors.warnBg, border: `2px solid ${colors.warnBorder}`, borderRadius: '8px', padding: '16px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <span style={{ fontSize: '24px' }}>{"\uD83D\uDD12"}</span>
                <h3 style={{ margin: 0, color: colors.warnText, fontSize: '15px', fontWeight: 'bold' }}>
                  Operaci\u00F3n con Privacidad Protegida y Custodia Intermedia
                </h3>
              </div>
              <p style={{ margin: '0 0 10px 0', fontSize: '13px', color: colors.textSecondary, lineHeight: '1.4' }}>
                Para seguridad del propietario, el tel\u00E9fono directo y la ubicaci\u00F3n exacta del patio permanecen cifrados hasta que el solicitante acredite identidad (KYC) y formalice la orden de renta.
              </p>
              <div style={{ backgroundColor: colors.cardInner, padding: '10px 14px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}`, fontSize: '12px', color: colors.textSecondary, lineHeight: '1.4' }}>
                {"\u2696\uFE0F"} <strong>Cl\u00E1usula de Deslinde Legal:</strong> Industrias Wert funge estrictamente como plataforma tecnol\u00F3gica de intermediaci\u00F3n y custodia. No asume responsabilidad civil, mercantil ni penal, solidaria o subsidiaria, por vicios ocultos de maquinaria o siniestros en obra.
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '28px', alignItems: 'start' }}>

          {/* GALERÍA VERTICAL ESTILO MERCADO LIBRE */}
          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
            {itemsMedia.length > 1 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '380px', overflowY: 'auto', paddingRight: '2px', flexShrink: 0 }}>
                {itemsMedia.map((item, idx) => {
                  const activa = idx === indiceSeguro;
                  return (
                    <button
                      key={item.url + idx}
                      type="button"
                      onMouseEnter={() => setIndiceActivo(idx)}
                      onClick={() => setIndiceActivo(idx)}
                      title={item.etiqueta}
                      style={{
                        width: '56px',
                        height: '56px',
                        padding: 0,
                        borderRadius: '6px',
                        overflow: 'hidden',
                        border: activa ? `2px solid ${colors.accent}` : `1px solid ${colors.inputBorder}`,
                        backgroundColor: colors.cardInner,
                        cursor: 'pointer',
                        position: 'relative',
                        flexShrink: 0,
                        boxShadow: activa ? '0 0 0 2px rgba(229, 138, 60, 0.25)' : 'none'
                      }}
                    >
                      {item.tipo === 'video' ? (
                        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: colors.accent, fontSize: '18px' }}>
                          <span>{"\u25B6\uFE0F"}</span>
                          <span style={{ fontSize: '9px', color: colors.textSecondary, marginTop: '2px' }}>VIDEO</span>
                        </div>
                      ) : (
                        <img
                          src={item.url}
                          alt={item.etiqueta}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = NO_IMAGE_PLACEHOLDER;
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div style={{ flex: 1, height: '380px', backgroundColor: colors.card, borderRadius: '8px', border: `1px solid ${colors.inputBorder}`, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
              {mediaActual.tipo === 'video' ? (
                <video src={mediaActual.url} controls style={{ width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#000' }} />
              ) : (
                <img
                  src={mediaActual.url}
                  alt={`${equipo.nombre} - ${mediaActual.etiqueta}`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = NO_IMAGE_PLACEHOLDER;
                  }}
                />
              )}

              {itemsMedia.length > 1 && (
                <>
                  <span style={{
                    position: 'absolute',
                    top: '10px',
                    right: '10px',
                    backgroundColor: 'rgba(26, 35, 50, 0.85)',
                    color: colors.textMain,
                    fontSize: '12px',
                    fontWeight: 'bold',
                    padding: '4px 10px',
                    borderRadius: '12px',
                    border: `1px solid ${colors.inputBorder}`
                  }}>
                    {indiceSeguro + 1} / {itemsMedia.length}
                  </span>

                  <button type="button" onClick={irAnterior} aria-label="Foto anterior" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', width: '36px', height: '36px', borderRadius: '50%', border: `1px solid ${colors.inputBorder}`, backgroundColor: 'rgba(26, 35, 50, 0.85)', color: colors.textMain, fontSize: '18px', fontWeight: 'bold', cursor: 'pointer' }}>
                    {"\u2039"}
                  </button>

                  <button type="button" onClick={irSiguiente} aria-label="Foto siguiente" style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', width: '36px', height: '36px', borderRadius: '50%', border: `1px solid ${colors.inputBorder}`, backgroundColor: 'rgba(26, 35, 50, 0.85)', color: colors.textMain, fontSize: '18px', fontWeight: 'bold', cursor: 'pointer' }}>
                    {"\u203A"}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* ESPECIFICACIONES TÉCNICAS */}
          <div>
            <h1 style={{ margin: '0 0 10px 0', fontSize: '24px', fontWeight: 'bold', color: colors.textMain }}>
              {equipo.nombre}
            </h1>

            <div style={{ backgroundColor: colors.card, padding: '16px', borderRadius: '8px', border: `1px solid ${colors.inputBorder}`, marginBottom: '18px' }}>
              <h3 style={{ margin: '0 0 6px 0', color: colors.accent, fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {"\uD83D\uDCCD"} Zona de Cobertura y Hor\u00F3metro
              </h3>
              <p style={{ margin: 0, fontSize: '14px', color: colors.textSecondary, lineHeight: '1.5' }}>
                Zona operativa: <strong style={{ color: colors.textMain }}>{zonaOperativaPublica}</strong>.<br />
                Patio exacto: <strong style={{ color: colors.goldText }}>{"\uD83D\uDD12"} Ubicaci\u00F3n exacta protegida hasta confirmar renta</strong>.<br />
                Hor\u00F3metro reportado: <strong style={{ color: colors.textMain }}>{equipo.horometro ? `${Number(equipo.horometro).toLocaleString('es-MX')} hrs` : 'No especificado'}</strong>.
              </p>
            </div>

            <h3 style={{ margin: '0 0 10px 0', color: colors.textMain, fontSize: '16px' }}>Ficha T\u00E9cnica de Maquinaria:</h3>
            <table style={{ width: '100%', fontSize: '14px', borderCollapse: 'collapse' }}>
              <tbody>
                <tr style={{ borderBottom: `1px solid ${colors.cardLight}` }}>
                  <td style={{ padding: '10px 0', color: colors.textSecondary, width: '160px' }}>Peso Operativo:</td>
                  <td style={{ padding: '10px 0', fontWeight: 'bold', color: colors.textMain }}>
                    {equipo.peso_kg ? `${Number(equipo.peso_kg).toLocaleString('es-MX')} Kg` : 'A consultar'}
                  </td>
                </tr>
                <tr style={{ borderBottom: `1px solid ${colors.cardLight}` }}>
                  <td style={{ padding: '10px 0', color: colors.textSecondary }}>Dimensiones para Flete:</td>
                  <td style={{ padding: '10px 0', fontWeight: 'bold', color: colors.textMain }}>
                    {equipo.largo_metros || 0}m \u00D7 {equipo.ancho_metros || 0}m \u00D7 {equipo.alto_metros || 0}m
                  </td>
                </tr>
                <tr style={{ borderBottom: `1px solid ${colors.cardLight}` }}>
                  <td style={{ padding: '10px 0', color: colors.textSecondary }}>Arrendador:</td>
                  <td style={{ padding: '10px 0', fontWeight: 'bold', color: colors.textMain }}>
                    {proveedor.nombre_empresa} ({zonaOperativaPublica})
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={{ marginTop: '18px', backgroundColor: colors.cardInner, padding: '14px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}` }}>
              <h4 style={{ margin: '0 0 6px 0', fontSize: '13px', color: colors.accent, textTransform: 'uppercase' }}>
                {"\uD83D\uDCCB"} Protocolo de Salida de Patio
              </h4>
              <p style={{ margin: 0, fontSize: '13px', color: colors.textSecondary, lineHeight: '1.4' }}>
                Ning\u00FAn equipo abandona patio sin validaci\u00F3n documental previa del solicitante (INE, comprobante de domicilio y ubicaci\u00F3n de obra) y confirmaci\u00F3n de pago en custodia SPEI.
              </p>
            </div>
          </div>

          {/* CALCULADORA DE COSTOS Y RESERVA */}
          <div style={{ backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, borderRadius: '10px', padding: '22px' }}>
            <label style={{ fontSize: '13px', color: colors.textSecondary, display: 'block', marginBottom: '10px', fontWeight: 'bold', textTransform: 'uppercase' }}>
              Modalidad de Cotizaci\u00F3n:
            </label>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '18px' }}>
              {[
                { key: 'hora', label: '\u23F1\uFE0F Por Hora' },
                { key: 'dia', label: '\uD83D\uDCC5 Por D\u00EDa' },
                { key: 'mes', label: '\uD83D\uDDD3\uFE0F Por Mes' }
              ].map(m => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => { setModalidad(m.key); setFechaInicio(''); setFechaFin(''); }}
                  style={{
                    flex: 1,
                    minHeight: '48px',
                    fontSize: '13px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: modalidad === m.key ? colors.accent : colors.inputBg,
                    color: modalidad === m.key ? '#1A2332' : colors.textMain,
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <p style={{ margin: 0, fontSize: '13px', color: colors.textSecondary }}>Tarifa base ({modalidad}):</p>
            <p style={{ margin: '4px 0 16px 0', fontSize: '24px', fontWeight: 'bold', color: colors.accent }}>
              ${precioUnitario.toLocaleString('es-MX')} <span style={{ fontSize: '14px', color: colors.textMain, fontWeight: 'normal' }}>MXN</span>
            </p>

            {modalidad === 'hora' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '13px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>Horas de Renta Estimadas:</label>
                  <input type="number" min="1" value={horasRenta} onChange={e => setHorasRenta(Math.max(1, parseInt(e.target.value) || 1))} style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '13px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>Fecha Requerida:</label>
                  <input type="date" value={fechaInicio} onChange={e => setFechaInicio(e.target.value)} style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box' }} />
                </div>
              </div>
            )}

            {modalidad === 'dia' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '13px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>Fecha de Entrada a Obra:</label>
                  <input type="date" value={fechaInicio} onChange={e => setFechaInicio(e.target.value)} style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '13px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>Fecha de T\u00E9rmino:</label>
                  <input type="date" min={fechaInicio || undefined} value={fechaFin} onChange={e => setFechaFin(e.target.value)} style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box' }} />
                </div>
              </div>
            )}

            {modalidad === 'mes' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '13px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>Meses de Renta:</label>
                  <input type="number" min="1" value={mesesRenta} onChange={e => setMesesRenta(Math.max(1, parseInt(e.target.value) || 1))} style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: '13px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>Fecha Estimada de Llegada:</label>
                  <input type="date" value={fechaInicio} onChange={e => setFechaInicio(e.target.value)} style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box' }} />
                </div>
              </div>
            )}

            <div style={{ backgroundColor: colors.inputBg, padding: '14px', borderRadius: '6px', margin: '20px 0', border: `1px solid ${colors.inputBorder}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: colors.textSecondary, fontSize: '14px' }}>Subtotal Cotizado:</span>
                <span style={{ fontWeight: 'bold', color: colors.accent, fontSize: '18px' }}>
                  ${costoRentaTotal.toLocaleString('es-MX')} MXN
                </span>
              </div>
              <p style={{ margin: '6px 0 0 0', fontSize: '11px', color: colors.textSecondary }}>* Aplican las reglas de {etiquetaModalidad} mostradas abajo.</p>
            </div>

            <button
              type="button"
              onClick={iniciarRentaSegura}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                width: '100%',
                minHeight: '48px',
                backgroundColor: colors.accent,
                color: '#1A2332',
                border: 'none',
                borderRadius: '6px',
                fontWeight: 'bold',
                fontSize: '15px',
                cursor: 'pointer',
                marginBottom: '10px',
                boxSizing: 'border-box'
              }}
            >
              {"\uD83D\uDD12"} Rentar con Custodia WERT (Garant\u00EDa SPEI) {"\u2192"}
            </button>

            <a
              href={generarMensajeWhatsApp()}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                width: '100%',
                minHeight: '44px',
                backgroundColor: 'transparent',
                color: colors.textSecondary,
                border: `1px solid ${colors.inputBorder}`,
                textDecoration: 'none',
                borderRadius: '6px',
                fontWeight: 'normal',
                fontSize: '13px',
                boxSizing: 'border-box'
              }}
            >
              {"\uD83D\uDCAC"} Soporte y Disponibilidad Wert ({WHATSAPP_FORMATEADO})
            </a>
          </div>
        </div>

        {/* SECCIÓN COMPLETA DE DERECHOS Y OBLIGACIONES SINCRONIZADA CON EL PLAZO ELEGIDO */}
        <div style={{ marginTop: '36px', backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, borderRadius: '10px', padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
            <div>
              <h2 style={{ margin: 0, color: colors.textMain, fontSize: '19px', fontWeight: 'bold' }}>
                {"\u2696\uFE0F"} Derechos y Obligaciones del Contrato ({etiquetaModalidad})
              </h2>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: colors.textSecondary }}>
                Las condiciones se ajustan autom\u00E1ticamente seg\u00FAn el plazo seleccionado (Hora, D\u00EDa o Mes) y forman parte de la orden de renta en M\u00E9xico.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              {[
                { key: 'hora', label: 'Por Hora' },
                { key: 'dia', label: 'Por D\u00EDa' },
                { key: 'mes', label: 'Por Mes' }
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setModalidad(m.key)}
                  style={{
                    minHeight: '36px',
                    padding: '0 14px',
                    borderRadius: '6px',
                    border: modalidad === m.key ? 'none' : `1px solid ${colors.inputBorder}`,
                    backgroundColor: modalidad === m.key ? colors.accent : colors.inputBg,
                    color: modalidad === m.key ? '#1A2332' : colors.textMain,
                    fontWeight: 'bold',
                    fontSize: '12px',
                    cursor: 'pointer'
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '14px' }}>
            <div style={{ backgroundColor: colors.cardInner, padding: '14px', borderRadius: '8px', border: `1px solid ${colors.inputBorder}` }}>
              <h4 style={{ margin: '0 0 6px 0', color: colors.accent, fontSize: '14px' }}>1. Mantenimiento y Reparaciones</h4>
              <p style={{ margin: 0, fontSize: '13px', color: colors.textSecondary, lineHeight: '1.45' }}>{reglaActiva.mantenimiento}</p>
            </div>

            <div style={{ backgroundColor: colors.cardInner, padding: '14px', borderRadius: '8px', border: `1px solid ${colors.inputBorder}` }}>
              <h4 style={{ margin: '0 0 6px 0', color: colors.accent, fontSize: '14px' }}>2. Transporte, Maniobras y Devoluci\u00F3n</h4>
              <p style={{ margin: 0, fontSize: '13px', color: colors.textSecondary, lineHeight: '1.45' }}>{reglaActiva.transporte}</p>
            </div>

            <div style={{ backgroundColor: colors.cardInner, padding: '14px', borderRadius: '8px', border: `1px solid ${colors.inputBorder}` }}>
              <h4 style={{ margin: '0 0 6px 0', color: colors.accent, fontSize: '14px' }}>3. Operaci\u00F3n, Combustible y Consumibles</h4>
              <p style={{ margin: 0, fontSize: '13px', color: colors.textSecondary, lineHeight: '1.45' }}>{reglaActiva.operacion_combustible}</p>
            </div>

            <div style={{ backgroundColor: colors.cardInner, padding: '14px', borderRadius: '8px', border: `1px solid ${colors.inputBorder}` }}>
              <h4 style={{ margin: '0 0 6px 0', color: colors.accent, fontSize: '14px' }}>4. Seguros, Robo y Da\u00F1os a Terceros</h4>
              <p style={{ margin: 0, fontSize: '13px', color: colors.textSecondary, lineHeight: '1.45' }}>{reglaActiva.seguros_resguardo}</p>
            </div>

            <div style={{ backgroundColor: colors.cardInner, padding: '14px', borderRadius: '8px', border: `1px solid ${colors.inputBorder}` }}>
              <h4 style={{ margin: '0 0 6px 0', color: colors.accent, fontSize: '14px' }}>5. Equipo de Reemplazo y Subarrendamiento</h4>
              <p style={{ margin: 0, fontSize: '13px', color: colors.textSecondary, lineHeight: '1.45' }}>{reglaActiva.reemplazo_subarriendo}</p>
            </div>

            <div style={{ backgroundColor: colors.goldBg, padding: '14px', borderRadius: '8px', border: `1px solid ${colors.goldBorder}` }}>
              <h4 style={{ margin: '0 0 6px 0', color: colors.goldText, fontSize: '14px' }}>6. Pagos, Dep\u00F3sitos y Facturaci\u00F3n (Industrias Wert)</h4>
              <p style={{ margin: 0, fontSize: '13px', color: colors.textMain, lineHeight: '1.45' }}>{CLAUSULA_PAGOS_WERT}</p>
            </div>
          </div>

          {reglaActiva.notas_extra && reglaActiva.notas_extra.trim() !== '' && (
            <div style={{ marginTop: '14px', backgroundColor: colors.cardInner, padding: '12px 14px', borderRadius: '6px', borderLeft: `4px solid ${colors.accent}`, fontSize: '13px', color: colors.textMain }}>
              <strong>Nota espec\u00EDfica del arrendador ({etiquetaModalidad}):</strong> {reglaActiva.notas_extra}
            </div>
          )}
        </div>

        <hr style={{ border: `0.5px solid ${colors.inputBorder}`, margin: '45px 0' }} />

        {/* PREGUNTAS FRECUENTES */}
        <div style={{ maxWidth: '850px' }}>
          <h2 style={{ color: colors.textMain, margin: '0 0 16px 0', fontSize: '18px' }}>
            {"\uD83D\uDCAC"} Preguntas T\u00E9cnicas y Soporte en Obra
          </h2>

          <form onSubmit={manejarPregunta} style={{ display: 'flex', gap: '10px', marginBottom: '25px', flexWrap: 'wrap' }}>
            <input type="text" placeholder="Pregunta sobre mantenimiento, arrastre, seguros..." value={nuevaPregunta} onChange={e => setNuevaPregunta(e.target.value)} style={{ flex: 1, minWidth: '260px', minHeight: '48px', padding: '10px 14px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}`, backgroundColor: colors.inputBg, color: colors.textMain, fontSize: '14px', boxSizing: 'border-box' }} />
            <button type="submit" style={{ minHeight: '48px', padding: '0 24px', backgroundColor: colors.cardLight, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px' }}>
              Enviar Pregunta
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {preguntas.map((p, index) => (
              <div key={index} style={{ backgroundColor: colors.card, padding: '16px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}` }}>
                <p style={{ margin: '0 0 6px 0', color: colors.textMain, fontWeight: 'bold', fontSize: '14px' }}>
                  {"\u2753"} {p.texto}
                </p>
                <p style={{ margin: 0, color: colors.textSecondary, fontSize: '13px', lineHeight: '1.4' }}>
                  {"\u21B3"} {p.respuesta}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}