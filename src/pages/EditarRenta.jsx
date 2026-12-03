import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { normalizarCondiciones, CLAUSULA_PAGOS_WERT } from '../utils/condicionesDefault';

const MAX_FOTOS = 8;

export default function EditarRenta() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [mensajeFeedback, setMensajeFeedback] = useState(null);

  const [nombre, setNombre] = useState('');
  const [precioHora, setPrecioHora] = useState('');
  const [precioDia, setPrecioDia] = useState('');
  const [precioMes, setPrecioMes] = useState('');
  const [horometro, setHorometro] = useState('');
  const [pesoKg, setPesoKg] = useState('');
  const [ubicacion, setUbicacion] = useState('');

  const [urlsExistentes, setUrlsExistentes] = useState([]);
  const [nuevasFotos, setNuevasFotos] = useState([]);

  const [tabCondicion, setTabCondicion] = useState('dia');
  const [condiciones, setCondiciones] = useState(() => normalizarCondiciones(null));

  const colors = {
    bg: '#202B3C',
    card: '#2A374A',
    cardInner: '#1A2332',
    textMain: '#F4EFE6',
    textSecondary: '#C5D1E0',
    accent: '#E58A3C',
    inputBg: '#1A2332',
    inputBorder: '#3F4E65',
    errorBg: '#442226',
    errorBorder: '#77333B',
    exitoBg: '#1F3D2B',
    exitoBorder: '#2E6343',
    goldBg: '#3B3216',
    goldBorder: '#C89D3C',
    goldText: '#F7D070'
  };

  useEffect(() => {
    let montado = true;
    async function obtenerProducto() {
      try {
        setLoading(true);
        const { data: { user }, error: authErr } = await supabase.auth.getUser();
        if (authErr || !user) {
          if (montado) navigate('/registro-general?redirect=/inventario/rentas');
          return;
        }
        if (montado) setUserId(user.id);

        const { data, error } = await supabase
          .from('productos')
          .select('id, id_arrendador, nombre, precio_hora, precio_dia, precio_mes, horometro, peso_kg, ubicacion_almacen, foto_url, galeria_urls, condiciones_renta')
          .eq('id', id)
          .eq('id_arrendador', user.id)
          .maybeSingle();

        if (error) throw error;
        if (!data) throw new Error('Equipo no encontrado o no tienes permisos para editarlo.');

        if (montado) {
          setNombre(data.nombre || '');
          setPrecioHora(data.precio_hora ?? '');
          setPrecioDia(data.precio_dia ?? '');
          setPrecioMes(data.precio_mes ?? '');
          setHorometro(data.horometro ?? '');
          setPesoKg(data.peso_kg ?? '');
          setUbicacion(data.ubicacion_almacen || '');

          const lista = Array.isArray(data.galeria_urls) && data.galeria_urls.length > 0
            ? data.galeria_urls
            : data.foto_url ? [data.foto_url] : [];
          setUrlsExistentes(lista);
          setCondiciones(normalizarCondiciones(data.condiciones_renta));
        }
      } catch (error) {
        console.error('Error al cargar equipo:', error);
        if (montado) navigate('/inventario/rentas');
      } finally {
        if (montado) setLoading(false);
      }
    }
    obtenerProducto();
    return () => { montado = false; };
  }, [id, navigate]);

  const actualizarCampoCondicion = (campo, valor) => {
    setCondiciones((prev) => ({
      ...prev,
      [tabCondicion]: {
        ...prev[tabCondicion],
        [campo]: valor
      }
    }));
  };

  const agregarNuevasFotos = (e) => {
    const archivos = Array.from(e.target.files || []);
    if (!archivos.length) return;
    const totalActual = urlsExistentes.length + nuevasFotos.length;
    const disponibles = MAX_FOTOS - totalActual;
    if (disponibles <= 0) {
      setMensajeFeedback({ tipo: 'error', texto: `M\u00E1ximo ${MAX_FOTOS} fotos por equipo.` });
      return;
    }

    const validas = archivos.slice(0, disponibles)
      .filter((f) => f.size <= 5 * 1024 * 1024)
      .map((file) => ({ file, preview: URL.createObjectURL(file) }));

    setNuevasFotos((prev) => [...prev, ...validas]);
    e.target.value = '';
  };

  const quitarExistente = (idx) => {
    setUrlsExistentes((prev) => prev.filter((_, i) => i !== idx));
  };

  const hacerPortadaExistente = (idx) => {
    if (idx === 0) return;
    setUrlsExistentes((prev) => {
      const copia = [...prev];
      const [elegida] = copia.splice(idx, 1);
      copia.unshift(elegida);
      return copia;
    });
  };

  const quitarNueva = (idx) => {
    setNuevasFotos((prev) => {
      const copia = [...prev];
      if (copia[idx]) URL.revokeObjectURL(copia[idx].preview);
      copia.splice(idx, 1);
      return copia;
    });
  };

  const handleGuardarCambios = async (e) => {
    e.preventDefault();
    if (!userId) return;

    setSubmitting(true);
    setMensajeFeedback(null);

    try {
      const urlsRecienSubidas = [];
      const loteTs = Date.now();

      for (let i = 0; i < nuevasFotos.length; i++) {
        const item = nuevasFotos[i];
        const ext = item.file.name.split('.').pop().toLowerCase() || 'jpg';
        const path = `${userId}/${loteTs}_edit_${i}.${ext}`;

        const { error: upErr } = await supabase.storage
          .from('imagenes-maquinaria')
          .upload(path, item.file, { cacheControl: '3600', upsert: false });

        if (upErr) throw new Error(`Error al subir foto nueva #${i + 1}: ${upErr.message}`);

        const { data: pubData } = supabase.storage
          .from('imagenes-maquinaria')
          .getPublicUrl(path);

        if (pubData?.publicUrl) urlsRecienSubidas.push(pubData.publicUrl);
      }

      const galeriaFinal = [...urlsExistentes, ...urlsRecienSubidas];
      const portadaFinal = galeriaFinal[0] || null;

      const { data, error, status } = await supabase
        .from('productos')
        .update({
          nombre: nombre.trim(),
          precio_hora: parseFloat(precioHora) || 0,
          precio_dia: parseFloat(precioDia) || 0,
          precio_mes: parseFloat(precioMes) || 0,
          horometro: parseFloat(horometro) || 0,
          peso_kg: parseInt(pesoKg, 10) || 0,
          ubicacion_almacen: ubicacion.trim(),
          foto_url: portadaFinal,
          galeria_urls: galeriaFinal,
          condiciones_renta: condiciones
        })
        .eq('id', id)
        .eq('id_arrendador', userId)
        .select('id');

      if (error) throw error;

      if (!data || data.length === 0) {
        console.warn(`Estado ${status}: Fila bloqueada por Row Level Security.`);
        setMensajeFeedback({
          tipo: 'error',
          texto: 'No se aplicaron los cambios. Verifica que eres el arrendador propietario de este activo.'
        });
        return;
      }

      setMensajeFeedback({ tipo: 'exito', texto: '\u2705 Especificaciones, galer\u00EDa y condiciones actualizadas.' });
      setTimeout(() => navigate('/inventario/rentas'), 1000);
    } catch (error) {
      console.error('Error al actualizar:', error);
      setMensajeFeedback({ tipo: 'error', texto: error.message || 'Error al guardar los cambios en la base de datos.' });
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    width: '100%',
    minHeight: '44px',
    padding: '8px 12px',
    backgroundColor: colors.inputBg,
    border: `1px solid ${colors.inputBorder}`,
    borderRadius: '6px',
    color: colors.textMain,
    fontSize: '14px',
    boxSizing: 'border-box',
    outline: 'none'
  };

  const labelStyle = {
    display: 'block',
    fontWeight: 'bold',
    fontSize: '14px',
    color: colors.textMain,
    marginBottom: '6px'
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: colors.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.textMain, fontFamily: 'Arial, sans-serif' }}>
        <p style={{ fontSize: '18px' }}>{"\u23F3"} Cargando datos de maquinaria...</p>
      </div>
    );
  }

  const condActual = condiciones[tabCondicion];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: colors.bg, padding: '30px 16px', fontFamily: 'Arial, sans-serif', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '720px', margin: '0 auto', backgroundColor: colors.card, padding: '30px 24px', borderRadius: '10px', border: `1px solid ${colors.inputBorder}`, boxShadow: '0 8px 24px rgba(0,0,0,0.3)' }}>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
          <h1 style={{ color: colors.textMain, fontSize: '22px', margin: 0, fontWeight: 'bold' }}>
            {"\u270F\uFE0F"} Editar Equipo en Renta
          </h1>
          <Link to="/inventario/rentas" style={{ color: colors.accent, textDecoration: 'none', fontSize: '14px', fontWeight: 'bold' }}>
            {"\u2190"} Volver a Mi Inventario
          </Link>
        </div>

        {mensajeFeedback && (
          <div style={{
            backgroundColor: mensajeFeedback.tipo === 'exito' ? colors.exitoBg : colors.errorBg,
            border: `1px solid ${mensajeFeedback.tipo === 'exito' ? colors.exitoBorder : colors.errorBorder}`,
            color: colors.textMain,
            padding: '12px',
            borderRadius: '6px',
            fontSize: '14px',
            marginBottom: '18px'
          }}>
            {mensajeFeedback.texto}
          </div>
        )}

        <form onSubmit={handleGuardarCambios} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={labelStyle}>Nombre / Modelo del Equipo:</label>
            <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} style={inputStyle} required />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div>
              <label style={labelStyle}>Hor\u00F3metro Actual (hrs):</label>
              <input type="number" step="0.1" value={horometro} onChange={(e) => setHorometro(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Peso Operativo (Kg):</label>
              <input type="number" value={pesoKg} onChange={(e) => setPesoKg(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Patio Base / Ubicaci\u00F3n de Almac\u00E9n:</label>
            <input type="text" value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} style={inputStyle} />
          </div>

          {/* GESTIÓN DE GALERÍA */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>{"\uD83D\uDCF8"} Galer\u00EDa de Fotos ({urlsExistentes.length + nuevasFotos.length} / {MAX_FOTOS}):</label>
            </div>

            {(urlsExistentes.length > 0 || nuevasFotos.length > 0) && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(125px, 1fr))', gap: '10px', marginBottom: '12px' }}>
                {urlsExistentes.map((url, idx) => (
                  <div key={url + idx} style={{ position: 'relative', borderRadius: '6px', overflow: 'hidden', border: idx === 0 ? `2px solid ${colors.accent}` : `1px solid ${colors.inputBorder}`, backgroundColor: colors.inputBg }}>
                    <img src={url} alt={`Foto ${idx + 1}`} style={{ width: '100%', height: '90px', objectFit: 'cover', display: 'block' }} />
                    {idx === 0 ? (
                      <span style={{ position: 'absolute', top: '4px', left: '4px', backgroundColor: colors.accent, color: '#1A2332', fontSize: '10px', fontWeight: 'bold', padding: '2px 6px', borderRadius: '4px' }}>
                        PORTADA
                      </span>
                    ) : (
                      <button type="button" onClick={() => hacerPortadaExistente(idx)} style={{ position: 'absolute', top: '4px', left: '4px', backgroundColor: 'rgba(26,35,50,0.88)', color: colors.textMain, fontSize: '10px', border: `1px solid ${colors.inputBorder}`, padding: '2px 6px', borderRadius: '4px', cursor: 'pointer' }}>
                        Portada
                      </button>
                    )}
                    <button type="button" onClick={() => quitarExistente(idx)} style={{ position: 'absolute', top: '4px', right: '4px', width: '22px', height: '22px', borderRadius: '50%', border: 'none', backgroundColor: 'rgba(180,40,40,0.9)', color: '#FFF', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}>
                      \u00D7
                    </button>
                  </div>
                ))}

                {nuevasFotos.map((item, idx) => (
                  <div key={item.preview} style={{ position: 'relative', borderRadius: '6px', overflow: 'hidden', border: `1px dashed ${colors.accent}`, backgroundColor: colors.inputBg }}>
                    <img src={item.preview} alt={`Nueva ${idx + 1}`} style={{ width: '100%', height: '90px', objectFit: 'cover', display: 'block' }} />
                    <span style={{ position: 'absolute', bottom: '4px', left: '4px', backgroundColor: '#1E8E3E', color: '#FFF', fontSize: '10px', fontWeight: 'bold', padding: '1px 5px', borderRadius: '3px' }}>
                      NUEVA
                    </span>
                    <button type="button" onClick={() => quitarNueva(idx)} style={{ position: 'absolute', top: '4px', right: '4px', width: '22px', height: '22px', borderRadius: '50%', border: 'none', backgroundColor: 'rgba(180,40,40,0.9)', color: '#FFF', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}>
                      \u00D7
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              type="file"
              accept="image/*"
              multiple
              onChange={agregarNuevasFotos}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '6px',
                border: `1px dashed ${colors.inputBorder}`,
                backgroundColor: colors.inputBg,
                color: colors.textSecondary,
                fontSize: '13px',
                cursor: 'pointer',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <div>
            <label style={labelStyle}>Esquema de Precios Actualizado:</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <div>
                <span style={{ fontSize: '12px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>Tarifa Hora ($ MXN):</span>
                <input type="number" value={precioHora} onChange={(e) => setPrecioHora(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <span style={{ fontSize: '12px', color: colors.accent, display: 'block', marginBottom: '4px', fontWeight: 'bold' }}>Tarifa D\u00EDa ($ MXN) *:</span>
                <input type="number" value={precioDia} onChange={(e) => setPrecioDia(e.target.value)} style={inputStyle} required />
              </div>
              <div>
                <span style={{ fontSize: '12px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>Tarifa Mes ($ MXN):</span>
                <input type="number" value={precioMes} onChange={(e) => setPrecioMes(e.target.value)} style={inputStyle} />
              </div>
            </div>
          </div>

          {/* EDICIÓN DE DERECHOS Y OBLIGACIONES POR PLAZO */}
          <div style={{ backgroundColor: colors.cardInner, border: `1px solid ${colors.inputBorder}`, borderRadius: '8px', padding: '18px' }}>
            <h3 style={{ margin: '0 0 6px 0', color: colors.accent, fontSize: '15px', fontWeight: 'bold' }}>
              {"\u2696\uFE0F"} Derechos y Obligaciones por Modalidad de Renta
            </h3>
            <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: colors.textSecondary }}>
              Selecciona el plazo para revisar o editar las obligaciones espec\u00EDficas de este equipo:
            </p>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
              {[
                { key: 'hora', label: '\u23F1\uFE0F Por Hora' },
                { key: 'dia', label: '\uD83D\uDCC5 Por D\u00EDa' },
                { key: 'mes', label: '\uD83D\uDDD3\uFE0F Por Mes' }
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTabCondicion(t.key)}
                  style={{
                    flex: 1,
                    minHeight: '40px',
                    borderRadius: '6px',
                    border: tabCondicion === t.key ? 'none' : `1px solid ${colors.inputBorder}`,
                    backgroundColor: tabCondicion === t.key ? colors.accent : colors.card,
                    color: tabCondicion === t.key ? '#1A2332' : colors.textMain,
                    fontWeight: 'bold',
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <span style={{ fontSize: '12px', fontWeight: 'bold', color: colors.textMain, display: 'block', marginBottom: '4px' }}>
                  1. Mantenimiento, cuidado diario y da\u00F1os por mal uso:
                </span>
                <textarea rows="2" style={{ ...inputStyle, minHeight: '56px', resize: 'vertical' }} value={condActual.mantenimiento} onChange={(e) => actualizarCampoCondicion('mantenimiento', e.target.value)} />
              </div>

              <div>
                <span style={{ fontSize: '12px', fontWeight: 'bold', color: colors.textMain, display: 'block', marginBottom: '4px' }}>
                  2. Transporte, maniobras y condiciones de devoluci\u00F3n:
                </span>
                <textarea rows="2" style={{ ...inputStyle, minHeight: '56px', resize: 'vertical' }} value={condActual.transporte} onChange={(e) => actualizarCampoCondicion('transporte', e.target.value)} />
              </div>

              <div>
                <span style={{ fontSize: '12px', fontWeight: 'bold', color: colors.textMain, display: 'block', marginBottom: '4px' }}>
                  3. Operador, combustible y consumibles:
                </span>
                <textarea rows="2" style={{ ...inputStyle, minHeight: '56px', resize: 'vertical' }} value={condActual.operacion_combustible} onChange={(e) => actualizarCampoCondicion('operacion_combustible', e.target.value)} />
              </div>

              <div>
                <span style={{ fontSize: '12px', fontWeight: 'bold', color: colors.textMain, display: 'block', marginBottom: '4px' }}>
                  4. Seguros, robo, resguardo y da\u00F1os a terceros:
                </span>
                <textarea rows="2" style={{ ...inputStyle, minHeight: '56px', resize: 'vertical' }} value={condActual.seguros_resguardo} onChange={(e) => actualizarCampoCondicion('seguros_resguardo', e.target.value)} />
              </div>

              <div>
                <span style={{ fontSize: '12px', fontWeight: 'bold', color: colors.textMain, display: 'block', marginBottom: '4px' }}>
                  5. Equipo de reemplazo y prohibici\u00F3n de subarrendamiento:
                </span>
                <textarea rows="2" style={{ ...inputStyle, minHeight: '56px', resize: 'vertical' }} value={condActual.reemplazo_subarriendo} onChange={(e) => actualizarCampoCondicion('reemplazo_subarriendo', e.target.value)} />
              </div>

              <div>
                <span style={{ fontSize: '12px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>
                  Cl\u00E1usula o nota adicional para esta modalidad (opcional):
                </span>
                <input type="text" placeholder="Ej. M\u00EDnimo 4 horas por salida, o incluye kit de herramientas..." style={inputStyle} value={condActual.notas_extra || ''} onChange={(e) => actualizarCampoCondicion('notas_extra', e.target.value)} />
              </div>

              <div style={{ backgroundColor: colors.goldBg, border: `1px solid ${colors.goldBorder}`, borderRadius: '6px', padding: '10px 12px', marginTop: '4px' }}>
                <span style={{ fontSize: '12px', fontWeight: 'bold', color: colors.goldText, display: 'block', marginBottom: '3px' }}>
                  6. Pagos, Dep\u00F3sitos en Custodia y Facturaci\u00F3n (Respaldo Industrias Wert):
                </span>
                <p style={{ margin: 0, fontSize: '12px', color: colors.textMain, lineHeight: '1.4' }}>
                  {CLAUSULA_PAGOS_WERT}
                </p>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', marginTop: '10px' }}>
            <button
              type="submit"
              disabled={submitting}
              style={{
                flex: 2,
                minHeight: '48px',
                backgroundColor: colors.accent,
                color: '#1A2332',
                border: 'none',
                borderRadius: '6px',
                cursor: submitting ? 'not-allowed' : 'pointer',
                fontWeight: 'bold',
                fontSize: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              {submitting ? '\u23F3 Guardando...' : '\uD83D\uDCBE Guardar Modificaciones'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/inventario/rentas')}
              style={{
                flex: 1,
                minHeight: '48px',
                backgroundColor: 'transparent',
                color: colors.textSecondary,
                border: `1px solid ${colors.inputBorder}`,
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '15px',
                fontWeight: 'bold'
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}