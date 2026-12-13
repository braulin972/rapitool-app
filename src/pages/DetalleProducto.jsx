import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { normalizarCondiciones, CLAUSULA_PAGOS_WERT } from '../utils/condicionesDefault';
import { useCarrito } from '../context/CarritoContext';

const NO_IMAGE_PLACEHOLDER = "data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22500%22%20height%3D%22350%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Crect%20width%3D%22100%25%22%20height%3D%22100%25%22%20fill%3D%22%23202B3C%22%2F%3E%3Ctext%20x%3D%2250%25%22%20y%3D%2250%25%22%20fill%3D%22%23F4EFE6%22%20dy%3D%22.3em%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2218%22%3ESin%20Imagen%3C%2Ftext%3E%3C%2Fsvg%3E";
const WHATSAPP_CENTRAL_WERT = '529613233913';
const WHATSAPP_FORMATEADO = '961 323 3913';

export default function DetalleProducto() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { agregarItem } = useCarrito();

  const [equipo, setEquipo] = useState(null);
  const [propietarioId, setPropietarioId] = useState(null);
  const [proveedor, setProveedor] = useState({
    nombre_empresa: 'Establecimiento Protegido Wert',
    verificado: false,
    municipio_base: 'Tuxtla Guti\u00E9rrez, Chiapas'
  });
  const [otrosDelMismoLocal, setOtrosDelMismoLocal] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);
  const [avisoCarrito, setAvisoCarrito] = useState(false);

  const [indiceActivo, setIndiceActivo] = useState(0);

  // Estados para Renta
  const [modalidad, setModalidad] = useState('dia');
  const [horasRenta, setHorasRenta] = useState(1);
  const [mesesRenta, setMesesRenta] = useState(1);
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');

  // Estados para Materiales / Venta y Modo de Entrega
  const [cantidadMaterial, setCantidadMaterial] = useState(1);
  const [modoEntrega, setModoEntrega] = useState('obra'); // 'obra' | 'retiro_tienda'

  const [nuevaPregunta, setNuevaPregunta] = useState('');
  const [preguntas, setPreguntas] = useState([
    { texto: '\u00BFC\u00F3mo funciona el retiro con c\u00F3digo en banco o ferreter\u00EDa?', respuesta: 'Al confirmar tu pedido recibes un PIN de 6 d\u00EDgitos. Al llegar al establecimiento lo muestras al encargado, quien toma foto de evidencia y libera tu carga al instante.' },
    { texto: '\u00BFPuedo combinar varios equipos o materiales en un solo flete?', respuesta: 'S\u00ED. Agr\u00E9galos a tu Carrito de Obra; si pertenecen al mismo local y caben en la misma unidad, viajan juntos en un solo flete.' }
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
    warnText: '#F8B667',
    greenBg: '#1F3D2B',
    greenBorder: '#2E6343'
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
        if (!productoData) throw new Error('El art\u00EDculo solicitado no existe o fue retirado del cat\u00E1logo.');

        if (!montado) return;
        setEquipo(productoData);

        const idDueno = productoData.id_arrendador;
        setPropietarioId(idDueno || null);

        if (idDueno) {
          const [perfilRes, otrosRes] = await Promise.all([
            supabase
              .from('vista_proveedores_publica')
              .select('nombre_empresa, verificado, municipio_base')
              .eq('usuario_id', idDueno)
              .maybeSingle(),
            supabase
              .from('productos')
              .select('id, nombre, tipo_operacion, unidad_venta, precio_dia, peso_kg, foto_url')
              .eq('id_arrendador', idDueno)
              .neq('id', productoData.id)
              .or('pausado.is.null,pausado.eq.false')
              .or('activo.is.null,activo.eq.true')
              .limit(4)
          ]);

          if (!perfilRes.error && perfilRes.data && montado) {
            setProveedor({
              nombre_empresa: perfilRes.data.nombre_empresa || 'Establecimiento Afiliado',
              verificado: Boolean(perfilRes.data.verificado),
              municipio_base: perfilRes.data.municipio_base || 'Tuxtla Guti\u00E9rrez, Chiapas'
            });
          }

          if (!otrosRes.error && otrosRes.data && montado) {
            setOtrosDelMismoLocal(otrosRes.data);
          }
        }
      } catch (err) {
        if (montado) {
          console.error('Error al cargar ficha:', err);
          setErrorCarga(err.message || 'Fallo de conexi\u00F3n al cargar el activo.');
        }
      } finally {
        if (montado) setLoading(false);
      }
    }

    obtenerProductoYProveedor();
    return () => { montado = false; };
  }, [id]);

  if (loading) {
    return (
      <div style={{ padding: '80px 20px', textAlign: 'center', color: colors.textMain, backgroundColor: colors.bg, minHeight: '100vh', fontFamily: 'Arial, sans-serif' }}>
        <p style={{ fontSize: '18px' }}>{"\u23F3"} Cargando ficha t\u00E9cnica y galer\u00EDa...</p>
      </div>
    );
  }

  if (errorCarga || !equipo) {
    return (
      <div style={{ padding: '80px 20px', textAlign: 'center', color: colors.textMain, backgroundColor: colors.bg, minHeight: '100vh', fontFamily: 'Arial, sans-serif' }}>
        <h2 style={{ color: colors.accent, fontSize: '24px' }}>Art\u00EDculo No Localizado</h2>
        <p style={{ color: colors.textSecondary, margin: '15px 0 25px 0' }}>{errorCarga}</p>
        <button onClick={() => navigate('/')} style={{ minHeight: '48px', backgroundColor: colors.accent, color: '#1A2332', padding: '0 24px', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '15px', cursor: 'pointer' }}>
          Volver al Cat\u00E1logo Principal
        </button>
      </div>
    );
  }

  const esMaterialVenta = equipo.tipo_operacion === 'venta';

  const fotosCrudas = Array.isArray(equipo.galeria_urls) && equipo.galeria_urls.length > 0
    ? equipo.galeria_urls
    : equipo.foto_url ? [equipo.foto_url] : [];

  const fotosLimpias = fotosCrudas.filter(Boolean);
  const itemsMedia = fotosLimpias.map((url, idx) => ({ tipo: 'imagen', url, etiqueta: `Foto ${idx + 1}` }));
  if (equipo.video_url) itemsMedia.push({ tipo: 'video', url: equipo.video_url, etiqueta: 'Video' });
  if (itemsMedia.length === 0) itemsMedia.push({ tipo: 'imagen', url: NO_IMAGE_PLACEHOLDER, etiqueta: 'Sin imagen' });

  const indiceSeguro = indiceActivo < itemsMedia.length ? indiceActivo : 0;
  const mediaActual = itemsMedia[indiceSeguro];

  const precioHora = Number(equipo.precio_hora || 0);
  const precioDia = Number(equipo.precio_dia || 0);
  const precioMes = Number(equipo.precio_mes || 0);
  const preciosDisponibles = { hora: precioHora, dia: precioDia, mes: precioMes };

  let unidadesCalculadas = 1;
  if (esMaterialVenta) {
    unidadesCalculadas = Math.max(1, Number(cantidadMaterial) || 1);
  } else if (modalidad === 'hora') {
    unidadesCalculadas = Math.max(1, Number(horasRenta) || 1);
  } else if (modalidad === 'mes') {
    unidadesCalculadas = Math.max(1, Number(mesesRenta) || 1);
  } else if (fechaInicio && fechaFin) {
    const inicio = new Date(fechaInicio);
    const fin = new Date(fechaFin);
    const dias = Math.ceil((fin.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24));
    unidadesCalculadas = dias > 0 ? dias : 1;
  }

  const precioUnitario = esMaterialVenta ? precioDia : (preciosDisponibles[modalidad] || precioDia);
  const costoRentaTotal = precioUnitario * unidadesCalculadas;
  const unidadEtiqueta = esMaterialVenta ? (equipo.unidad_venta || 'unidad') : modalidad;

  const periodoTexto = esMaterialVenta
    ? `${unidadesCalculadas} ${equipo.unidad_venta || 'unidad(es)'}`
    : modalidad === 'hora'
    ? `${horasRenta} hr(s) el ${fechaInicio || 'Fecha pendiente'}`
    : modalidad === 'mes'
    ? `${mesesRenta} mes(es) desde ${fechaInicio || 'Fecha pendiente'}`
    : `${unidadesCalculadas} d\u00EDa(s) [${fechaInicio || 'Inicio'} al ${fechaFin || 'Fin'}]`;

  const zonaOperativaPublica = proveedor.municipio_base || 'Tuxtla Guti\u00E9rrez, Chiapas';
  const condicionesEquipo = normalizarCondiciones(equipo.condiciones_renta);
  const reglaActiva = condicionesEquipo[modalidad] || condicionesEquipo.dia;
  const etiquetaModalidad = modalidad === 'hora' ? 'Renta por Hora' : modalidad === 'mes' ? 'Renta por Mes' : 'Renta por D\u00EDa';

  const construirPayloadItem = () => ({
    productoId: equipo.id,
    proveedorId: propietarioId,
    nombreEquipo: equipo.nombre,
    empresa: proveedor.nombre_empresa || 'Establecimiento Industrias Wert',
    municipio: zonaOperativaPublica,
    tipoOperacion: equipo.tipo_operacion || 'renta',
    categoriaObra: equipo.categoria_obra || '',
    claseFlete: equipo.clase_flete || 'ligero_pickup',
    unidadVenta: unidadEtiqueta,
    modalidad: esMaterialVenta ? unidadEtiqueta : modalidad,
    cantidad: unidadesCalculadas,
    precioUnitario,
    subtotal: costoRentaTotal,
    pesoKg: Number(equipo.peso_kg) || 25,
    modoEntrega,
    detallesTiempo: periodoTexto
  });

  const handleAgregarAlCarrito = () => {
    agregarItem(construirPayloadItem());
    setAvisoCarrito(true);
    setTimeout(() => setAvisoCarrito(false), 3000);
  };

  const iniciarOrdenDirecta = () => {
    const item = construirPayloadItem();
    navigate('/checkout/flete', {
      state: {
        productoId: equipo.id,
        proveedorId: propietarioId,
        nombreEquipo: equipo.nombre,
        empresa: item.empresa,
        costoRenta: costoRentaTotal,
        detallesTiempo: periodoTexto,
        municipio: zonaOperativaPublica,
        claseFleteSugerida: equipo.clase_flete || 'ligero_pickup',
        modoEntregaInicial: modoEntrega,
        carritoItems: [item]
      }
    });
  };

  const agregarComplementoRapido = (prod) => {
    const esV = prod.tipo_operacion === 'venta';
    const pUnit = Number(prod.precio_dia || 0);
    agregarItem({
      productoId: prod.id,
      proveedorId: propietarioId,
      nombreEquipo: prod.nombre,
      empresa: proveedor.nombre_empresa || 'Mismo Establecimiento',
      municipio: zonaOperativaPublica,
      tipoOperacion: prod.tipo_operacion || 'renta',
      unidadVenta: prod.unidad_venta || 'dia',
      modalidad: esV ? (prod.unidad_venta || 'unidad') : 'dia',
      cantidad: 1,
      precioUnitario: pUnit,
      subtotal: pUnit,
      pesoKg: Number(prod.peso_kg) || 25,
      modoEntrega,
      detallesTiempo: esV ? `1 ${prod.unidad_venta || 'unidad'}` : '1 d\u00EDa de renta'
    });
    setAvisoCarrito(true);
    setTimeout(() => setAvisoCarrito(false), 3000);
  };

  const generarMensajeWhatsApp = () => {
    const texto = `Hola Central Industrias Wert, solicito validaci\u00F3n para:\n\n` +
      `\uD83C\uDD94 *Folio:* #${equipo.id}\n` +
      `\uD83D\uDE9C *Art\u00EDculo:* ${equipo.nombre}\n` +
      `\uD83D\uDCCD *Zona:* ${zonaOperativaPublica}\n` +
      `\u23F1\uFE0F *Cantidad/Plazo:* ${periodoTexto}\n` +
      `\uD83D\uDCB0 *Subtotal:* $${costoRentaTotal.toLocaleString('es-MX')} MXN`;
    return `https://wa.me/${WHATSAPP_CENTRAL_WERT}?text=${encodeURIComponent(texto)}`;
  };

  const manejarPregunta = (e) => {
    e.preventDefault();
    if (!nuevaPregunta.trim()) return;
    setPreguntas((prev) => [
      { texto: nuevaPregunta.trim(), respuesta: 'Consulta recibida por Central Wert. Validaremos el dato con el establecimiento y te responderemos a la brevedad.' },
      ...prev
    ]);
    setNuevaPregunta('');
  };

  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', color: colors.textMain, fontFamily: 'Arial, sans-serif', padding: '30px 16px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
        <div style={{ fontSize: '14px', color: colors.textSecondary, marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Link to="/" style={{ color: colors.accent, textDecoration: 'none', fontWeight: 'bold' }}>Inicio</Link>
          <span>/</span>
          <span>{equipo.categoria_obra || 'Cat\u00E1logo'}</span>
          <span>/</span>
          <span style={{ color: colors.textMain }}>{equipo.nombre}</span>
        </div>

        {/* Banner de Privacidad / Ubicación según tipo de operación */}
        <div style={{ marginBottom: '22px' }}>
          {esMaterialVenta ? (
            <div style={{ backgroundColor: colors.greenBg, border: `1px solid ${colors.greenBorder}`, borderRadius: '8px', padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '24px' }}>{"\uD83C\uDFEA"}</span>
              <div>
                <h3 style={{ margin: 0, color: '#7EE787', fontSize: '15px', fontWeight: 'bold' }}>
                  Banco / Casa de Materiales con Ubicaci\u00F3n P\u00FAblica y Retiro por C\u00F3digo
                </h3>
                <p style={{ margin: '3px 0 0 0', fontSize: '13px', color: colors.textMain }}>
                  Puedes recoger directo con tu cami\u00F3n mostrando tu c\u00F3digo de 6 d\u00EDgitos en <strong>{equipo.ubicacion_almacen || zonaOperativaPublica}</strong>, o pedir entrega en obra con nuestra red privada de volteos y pickups.
                </p>
              </div>
            </div>
          ) : (
            <div style={{ backgroundColor: colors.warnBg, border: `1px solid ${colors.warnBorder}`, borderRadius: '8px', padding: '14px 18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                <span style={{ fontSize: '22px' }}>{"\uD83D\uDD12"}</span>
                <h3 style={{ margin: 0, color: colors.warnText, fontSize: '15px', fontWeight: 'bold' }}>
                  Operaci\u00F3n con Privacidad Protegida y Custodia Intermedia
                </h3>
              </div>
              <p style={{ margin: 0, fontSize: '13px', color: colors.textSecondary, lineHeight: '1.4' }}>
                Para seguridad del propietario, el tel\u00E9fono directo y la ubicaci\u00F3n exacta del patio permanecen cifrados hasta confirmar la orden.
              </p>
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
                      style={{
                        width: '56px',
                        height: '56px',
                        padding: 0,
                        borderRadius: '6px',
                        overflow: 'hidden',
                        border: activa ? `2px solid ${colors.accent}` : `1px solid ${colors.inputBorder}`,
                        backgroundColor: colors.cardInner,
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                    >
                      <img src={item.url} alt={item.etiqueta} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = NO_IMAGE_PLACEHOLDER; }} />
                    </button>
                  );
                })}
              </div>
            )}

            <div style={{ flex: 1, height: '380px', backgroundColor: colors.card, borderRadius: '8px', border: `1px solid ${colors.inputBorder}`, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
              <img src={mediaActual.url} alt={equipo.nombre} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = NO_IMAGE_PLACEHOLDER; }} />
              {itemsMedia.length > 1 && (
                <span style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: 'rgba(26, 35, 50, 0.85)', color: colors.textMain, fontSize: '12px', fontWeight: 'bold', padding: '4px 10px', borderRadius: '12px' }}>
                  {indiceSeguro + 1} / {itemsMedia.length}
                </span>
              )}
            </div>
          </div>

          {/* FICHA TÉCNICA */}
          <div>
            <span style={{ display: 'inline-block', backgroundColor: colors.cardInner, color: colors.accent, fontSize: '12px', fontWeight: 'bold', padding: '4px 10px', borderRadius: '4px', border: `1px solid ${colors.inputBorder}`, marginBottom: '8px' }}>
              {equipo.categoria_obra || 'Equipo de Obra'}
            </span>
            <h1 style={{ margin: '0 0 12px 0', fontSize: '24px', fontWeight: 'bold', color: colors.textMain }}>
              {equipo.nombre}
            </h1>

            <div style={{ backgroundColor: colors.card, padding: '16px', borderRadius: '8px', border: `1px solid ${colors.inputBorder}`, marginBottom: '18px' }}>
              <h3 style={{ margin: '0 0 6px 0', color: colors.accent, fontSize: '13px', textTransform: 'uppercase' }}>
                {"\uD83D\uDCCD"} Ubicaci\u00F3n y Disponibilidad
              </h3>
              <p style={{ margin: 0, fontSize: '14px', color: colors.textSecondary, lineHeight: '1.5' }}>
                {esMaterialVenta ? (
                  <>
                    Direcci\u00F3n p\u00FAblica de carga: <strong style={{ color: colors.textMain }}>{equipo.ubicacion_almacen || zonaOperativaPublica}</strong>.<br />
                    Establecimiento: <strong style={{ color: colors.textMain }}>{proveedor.nombre_empresa}</strong>.
                  </>
                ) : (
                  <>
                    Zona operativa: <strong style={{ color: colors.textMain }}>{zonaOperativaPublica}</strong>.<br />
                    Patio exacto: <strong style={{ color: colors.goldText }}>{"\uD83D\uDD12"} Protegido hasta confirmar orden</strong>.<br />
                    Hor\u00F3metro: <strong style={{ color: colors.textMain }}>{equipo.horometro ? `${Number(equipo.horometro).toLocaleString('es-MX')} hrs` : 'N/A (Equipo menor)'}</strong>.
                  </>
                )}
              </p>
            </div>

            <table style={{ width: '100%', fontSize: '14px', borderCollapse: 'collapse' }}>
              <tbody>
                <tr style={{ borderBottom: `1px solid ${colors.cardLight}` }}>
                  <td style={{ padding: '10px 0', color: colors.textSecondary, width: '165px' }}>Peso Aproximado:</td>
                  <td style={{ padding: '10px 0', fontWeight: 'bold', color: colors.textMain }}>
                    {equipo.peso_kg ? `${Number(equipo.peso_kg).toLocaleString('es-MX')} Kg` : 'A consultar'}
                  </td>
                </tr>
                <tr style={{ borderBottom: `1px solid ${colors.cardLight}` }}>
                  <td style={{ padding: '10px 0', color: colors.textSecondary }}>Log\u00EDstica Compatible:</td>
                  <td style={{ padding: '10px 0', fontWeight: 'bold', color: '#7EE787' }}>
                    {equipo.clase_flete === 'ligero_pickup'
                      ? '\uD83D\uDE9A Flete Ligero (Pickup / Estaquitas)'
                      : equipo.clase_flete === 'volteo'
                      ? '\uD83D\uDE9B Volteo 7 m\u00B3 / 14 m\u00B3 o Retiro en Banco'
                      : '\uD83D\uDE9C Cama Baja / Plataforma'}
                  </td>
                </tr>
                <tr style={{ borderBottom: `1px solid ${colors.cardLight}` }}>
                  <td style={{ padding: '10px 0', color: colors.textSecondary }}>Proveedor:</td>
                  <td style={{ padding: '10px 0', fontWeight: 'bold', color: colors.textMain }}>
                    {proveedor.nombre_empresa}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* CALCULADORA + CARRITO + MODALIDAD DE ENTREGA */}
          <div style={{ backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, borderRadius: '10px', padding: '22px' }}>
            {!esMaterialVenta ? (
              <>
                <label style={{ fontSize: '12px', color: colors.textSecondary, display: 'block', marginBottom: '8px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                  Modalidad de Renta:
                </label>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                  {[
                    { key: 'hora', label: 'Por Hora' },
                    { key: 'dia', label: 'Por D\u00EDa' },
                    { key: 'mes', label: 'Por Mes' }
                  ].map((m) => (
                    <button key={m.key} type="button" onClick={() => { setModalidad(m.key); setFechaInicio(''); setFechaFin(''); }} style={{ flex: 1, minHeight: '42px', fontSize: '13px', borderRadius: '6px', border: 'none', backgroundColor: modalidad === m.key ? colors.accent : colors.inputBg, color: modalidad === m.key ? '#1A2332' : colors.textMain, fontWeight: 'bold', cursor: 'pointer' }}>
                      {m.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div style={{ marginBottom: '14px' }}>
                <label style={{ fontSize: '12px', color: colors.textSecondary, display: 'block', marginBottom: '6px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                  Cantidad ({equipo.unidad_venta || 'unidades'}):
                </label>
                <input type="number" min="1" value={cantidadMaterial} onChange={(e) => setCantidadMaterial(Math.max(1, parseInt(e.target.value, 10) || 1))} style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '6px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, fontSize: '16px', boxSizing: 'border-box' }} />
              </div>
            )}

            <p style={{ margin: 0, fontSize: '13px', color: colors.textSecondary }}>Precio unitario ({unidadEtiqueta}):</p>
            <p style={{ margin: '4px 0 14px 0', fontSize: '24px', fontWeight: 'bold', color: colors.accent }}>
              ${precioUnitario.toLocaleString('es-MX')} <span style={{ fontSize: '13px', color: colors.textMain, fontWeight: 'normal' }}>MXN</span>
            </p>

            {!esMaterialVenta && modalidad === 'hora' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
                <input type="number" min="1" placeholder="Horas" value={horasRenta} onChange={(e) => setHorasRenta(Math.max(1, parseInt(e.target.value, 10) || 1))} style={{ width: '100%', minHeight: '42px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box' }} />
                <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} style={{ width: '100%', minHeight: '42px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box' }} />
              </div>
            )}

            {!esMaterialVenta && modalidad === 'dia' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
                <div>
                  <span style={{ fontSize: '12px', color: colors.textSecondary }}>Entrada a obra:</span>
                  <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} style={{ width: '100%', minHeight: '42px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box', marginTop: '4px' }} />
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: colors.textSecondary }}>Fecha de t\u00E9rmino:</span>
                  <input type="date" min={fechaInicio || undefined} value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} style={{ width: '100%', minHeight: '42px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box', marginTop: '4px' }} />
                </div>
              </div>
            )}

            {!esMaterialVenta && modalidad === 'mes' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
                <input type="number" min="1" placeholder="Meses" value={mesesRenta} onChange={(e) => setMesesRenta(Math.max(1, parseInt(e.target.value, 10) || 1))} style={{ width: '100%', minHeight: '42px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box' }} />
                <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} style={{ width: '100%', minHeight: '42px', padding: '8px 12px', borderRadius: '4px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, boxSizing: 'border-box' }} />
              </div>
            )}

            {/* Selector de Modalidad de Recepción */}
            <div style={{ marginBottom: '14px' }}>
              <label style={{ fontSize: '12px', color: colors.textSecondary, display: 'block', marginBottom: '6px', fontWeight: 'bold' }}>
                \u00BFC\u00F3mo recibir\u00E1s tu pedido?
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button type="button" onClick={() => setModoEntrega('obra')} style={{ minHeight: '42px', padding: '6px', borderRadius: '6px', border: modoEntrega === 'obra' ? `2px solid ${colors.accent}` : `1px solid ${colors.inputBorder}`, backgroundColor: colors.inputBg, color: colors.textMain, fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}>
                  {"\uD83D\uDE9A"} Entrega en Obra
                </button>
                <button type="button" onClick={() => setModoEntrega('retiro_tienda')} style={{ minHeight: '42px', padding: '6px', borderRadius: '6px', border: modoEntrega === 'retiro_tienda' ? `2px solid ${colors.accent}` : `1px solid ${colors.inputBorder}`, backgroundColor: colors.inputBg, color: colors.textMain, fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}>
                  {"\uD83C\uDFEA"} Retiro con C\u00F3digo
                </button>
              </div>
            </div>

            <div style={{ backgroundColor: colors.inputBg, padding: '14px', borderRadius: '6px', margin: '16px 0', border: `1px solid ${colors.inputBorder}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: colors.textSecondary, fontSize: '14px' }}>Subtotal:</span>
                <span style={{ fontWeight: 'bold', color: colors.accent, fontSize: '19px' }}>
                  ${costoRentaTotal.toLocaleString('es-MX')} MXN
                </span>
              </div>
              {costoRentaTotal <= 3000 && (
                <p style={{ margin: '6px 0 0 0', fontSize: '11px', color: '#7EE787' }}>
                  {"\uD83D\uDCB5"} Elegible para pago en Efectivo contra entrega/retiro o Transferencia SPEI.
                </p>
              )}
            </div>

            {avisoCarrito && (
              <div style={{ backgroundColor: colors.greenBg, border: `1px solid ${colors.greenBorder}`, color: '#FFF', padding: '10px', borderRadius: '6px', fontSize: '12px', marginBottom: '10px', textAlign: 'center' }}>
                {"\u2705"} Agregado al Carrito de Obra. <Link to="/carrito" style={{ color: colors.goldText, fontWeight: 'bold' }}>Ver Carrito {"\u2192"}</Link>
              </div>
            )}

            <button type="button" onClick={handleAgregarAlCarrito} style={{ width: '100%', minHeight: '46px', backgroundColor: colors.cardLight, color: colors.textMain, border: `1px solid ${colors.accent}`, borderRadius: '6px', fontWeight: 'bold', fontSize: '14px', cursor: 'pointer', marginBottom: '10px' }}>
              {"\uD83D\uDED2"} Agregar al Carrito (Aprovechar Flete)
            </button>

            <button type="button" onClick={iniciarOrdenDirecta} style={{ width: '100%', minHeight: '48px', backgroundColor: colors.accent, color: '#1A2332', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '15px', cursor: 'pointer', marginBottom: '10px' }}>
              {"\u26A1"} Continuar con Esta Orden {"\u2192"}
            </button>

            <a href={generarMensajeWhatsApp()} target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', width: '100%', minHeight: '40px', backgroundColor: 'transparent', color: colors.textSecondary, border: `1px solid ${colors.inputBorder}`, textDecoration: 'none', borderRadius: '6px', fontSize: '12px', boxSizing: 'border-box' }}>
              {"\uD83D\uDCAC"} Soporte Oficial Wert ({WHATSAPP_FORMATEADO})
            </a>
          </div>
        </div>

        {/* MOTOR CROSS-SELL: APROVECHA EL MISMO FLETE DEL MISMO ESTABLECIMIENTO */}
        {otrosDelMismoLocal.length > 0 && (
          <div style={{ marginTop: '30px', backgroundColor: colors.cardInner, border: `1px solid ${colors.accent}`, borderRadius: '10px', padding: '20px' }}>
            <h3 style={{ margin: '0 0 6px 0', color: colors.accent, fontSize: '16px' }}>
              {"\uD83D\uDE9A"} Aprovecha este mismo flete — Otros art\u00EDculos en {proveedor.nombre_empresa}
            </h3>
            <p style={{ margin: '0 0 14px 0', fontSize: '13px', color: colors.textSecondary }}>
              S\u00FAmalos a tu carrito para enviarlos juntos desde el mismo establecimiento sin pagar doble traslado:
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
              {otrosDelMismoLocal.map((otro) => (
                <div key={otro.id} style={{ backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, borderRadius: '8px', padding: '12px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                  <div>
                    <Link to={`/producto/${otro.id}`} style={{ color: colors.textMain, fontWeight: 'bold', fontSize: '14px', textDecoration: 'none', display: 'block', marginBottom: '4px' }}>
                      {otro.nombre}
                    </Link>
                    <span style={{ color: colors.accent, fontWeight: 'bold', fontSize: '13px' }}>
                      ${Number(otro.precio_dia || 0).toLocaleString('es-MX')} MXN / {otro.tipo_operacion === 'venta' ? (otro.unidad_venta || 'unidad') : 'd\u00EDa'}
                    </span>
                  </div>
                  <button type="button" onClick={() => agregarComplementoRapido(otro)} style={{ minHeight: '36px', backgroundColor: colors.accent, color: '#1A2332', border: 'none', borderRadius: '5px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}>
                    + Agregar al Carrito
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* DERECHOS Y OBLIGACIONES (Para Renta de Equipo) */}
        {!esMaterialVenta && (
          <div style={{ marginTop: '32px', backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, borderRadius: '10px', padding: '22px' }}>
            <h2 style={{ margin: '0 0 14px 0', color: colors.textMain, fontSize: '18px', fontWeight: 'bold' }}>
              {"\u2696\uFE0F"} Derechos y Obligaciones ({etiquetaModalidad})
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
              <div style={{ backgroundColor: colors.cardInner, padding: '12px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}` }}>
                <h4 style={{ margin: '0 0 4px 0', color: colors.accent, fontSize: '13px' }}>1. Mantenimiento y Fallas</h4>
                <p style={{ margin: 0, fontSize: '12px', color: colors.textSecondary }}>{reglaActiva.mantenimiento}</p>
              </div>
              <div style={{ backgroundColor: colors.cardInner, padding: '12px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}` }}>
                <h4 style={{ margin: '0 0 4px 0', color: colors.accent, fontSize: '13px' }}>2. Transporte y Devoluci\u00F3n</h4>
                <p style={{ margin: 0, fontSize: '12px', color: colors.textSecondary }}>{reglaActiva.transporte}</p>
              </div>
              <div style={{ backgroundColor: colors.cardInner, padding: '12px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}` }}>
                <h4 style={{ margin: '0 0 4px 0', color: colors.accent, fontSize: '13px' }}>3. Operador y Combustible</h4>
                <p style={{ margin: 0, fontSize: '12px', color: colors.textSecondary }}>{reglaActiva.operacion_combustible}</p>
              </div>
              <div style={{ backgroundColor: colors.cardInner, padding: '12px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}` }}>
                <h4 style={{ margin: '0 0 4px 0', color: colors.accent, fontSize: '13px' }}>4. Seguros y Resguardo</h4>
                <p style={{ margin: 0, fontSize: '12px', color: colors.textSecondary }}>{reglaActiva.seguros_resguardo}</p>
              </div>
              <div style={{ backgroundColor: colors.cardInner, padding: '12px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}` }}>
                <h4 style={{ margin: '0 0 4px 0', color: colors.accent, fontSize: '13px' }}>5. Reemplazo y Subarriendo</h4>
                <p style={{ margin: 0, fontSize: '12px', color: colors.textSecondary }}>{reglaActiva.reemplazo_subarriendo}</p>
              </div>
              <div style={{ backgroundColor: colors.goldBg, padding: '12px', borderRadius: '6px', border: `1px solid ${colors.goldBorder}` }}>
                <h4 style={{ margin: '0 0 4px 0', color: colors.goldText, fontSize: '13px' }}>6. Pagos y Custodia (Industrias Wert)</h4>
                <p style={{ margin: 0, fontSize: '12px', color: colors.textMain }}>{CLAUSULA_PAGOS_WERT}</p>
              </div>
            </div>
          </div>
        )}

        <hr style={{ border: `0.5px solid ${colors.inputBorder}`, margin: '40px 0' }} />

        {/* PREGUNTAS TÉCNICAS */}
        <div style={{ maxWidth: '850px' }}>
          <h2 style={{ color: colors.textMain, margin: '0 0 14px 0', fontSize: '18px' }}>
            {"\uD83D\uDCAC"} Preguntas y Soporte en Obra
          </h2>
          <form onSubmit={manejarPregunta} style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
            <input type="text" placeholder="Escribe tu consulta sobre disponibilidad, entrega o retiro..." value={nuevaPregunta} onChange={(e) => setNuevaPregunta(e.target.value)} style={{ flex: 1, minWidth: '250px', minHeight: '44px', padding: '10px 14px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}`, backgroundColor: colors.inputBg, color: colors.textMain, fontSize: '14px', boxSizing: 'border-box' }} />
            <button type="submit" style={{ minHeight: '44px', padding: '0 22px', backgroundColor: colors.cardLight, color: colors.textMain, border: `1px solid ${colors.inputBorder}`, borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px' }}>
              Enviar
            </button>
          </form>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {preguntas.map((p, index) => (
              <div key={index} style={{ backgroundColor: colors.card, padding: '14px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}` }}>
                <p style={{ margin: '0 0 4px 0', color: colors.textMain, fontWeight: 'bold', fontSize: '14px' }}>{"\u2753"} {p.texto}</p>
                <p style={{ margin: 0, color: colors.textSecondary, fontSize: '13px' }}>{"\u21B3"} {p.respuesta}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}