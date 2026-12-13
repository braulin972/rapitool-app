import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { CONDICIONES_DEFAULT, CLAUSULA_PAGOS_WERT } from '../utils/condicionesDefault';

import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const CENTRO_CHIAPAS = [16.7528, -93.1152];
const MAX_FOTOS = 8;

const CATEGORIAS_EQUIPO = [
  'Equipo Menor y Herramienta',
  'Terracer\u00EDas y Excavaci\u00F3n',
  'Demolici\u00F3n y Trituraci\u00F3n',
  'Compactaci\u00F3n y Pavimentaci\u00F3n',
  'Accesorios y Aditamentos',
  'Energ\u00EDa e Iluminaci\u00F3n'
];

function ControladorCentro({ posicion }) {
  const map = useMap();
  useEffect(() => {
    if (posicion) {
      map.setView(posicion, map.getZoom(), { animate: true });
    }
  }, [posicion, map]);
  return null;
}

export default function AgregarRenta() {
  const [categoriaObra, setCategoriaObra] = useState('Equipo Menor y Herramienta');
  const [tipo, setTipo] = useState('');
  const [marca, setMarca] = useState('');
  const [modelo, setModelo] = useState('');
  const [horometro, setHorometro] = useState('');
  const [imagenesSeleccionadas, setImagenesSeleccionadas] = useState([]);

  const [precioHora, setPrecioHora] = useState('');
  const [precioDia, setPrecioDia] = useState('');
  const [precioMes, setPrecioMes] = useState('');

  const [pesoKg, setPesoKg] = useState('');
  const [largoMetros, setLargoMetros] = useState('');
  const [anchoMetros, setAnchoMetros] = useState('');
  const [altoMetros, setAltoMetros] = useState('');

  const [direccion, setDireccion] = useState('Tuxtla Guti\u00E9rrez, Chiapas');
  const [posicion, setPosicion] = useState(CENTRO_CHIAPAS);

  const [tabCondicion, setTabCondicion] = useState('dia');
  const [condiciones, setCondiciones] = useState(() => JSON.parse(JSON.stringify(CONDICIONES_DEFAULT)));

  const [loading, setLoading] = useState(false);
  const [validandoPerfil, setValidandoPerfil] = useState(true);
  const [errorFeedback, setErrorFeedback] = useState(null);
  const [userId, setUserId] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    let montado = true;
    async function verificarSesionYEmpresa() {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error || !user) {
          if (montado) navigate('/registro-general?redirect=/agregar/renta');
          return;
        }

        const { data: perfil } = await supabase
          .from('perfiles_proveedores')
          .select('id')
          .eq('usuario_id', user.id)
          .maybeSingle();

        if (!perfil) {
          if (montado) navigate('/registro-negocio?redirect=/agregar/renta');
          return;
        }

        if (montado) setUserId(user.id);
      } finally {
        if (montado) setValidandoPerfil(false);
      }
    }
    verificarSesionYEmpresa();
    return () => { montado = false; };
  }, [navigate]);

  useEffect(() => {
    return () => {
      imagenesSeleccionadas.forEach((item) => URL.revokeObjectURL(item.preview));
    };
  }, [imagenesSeleccionadas]);

  function MonitorClickMapa() {
    useMapEvents({
      click(e) {
        const { lat, lng } = e.latlng;
        setPosicion([lat, lng]);
        setDireccion(`Zona de resguardo (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
      },
    });
    return null;
  }

  const actualizarCampoCondicion = (campo, valor) => {
    setCondiciones((prev) => ({
      ...prev,
      [tabCondicion]: {
        ...prev[tabCondicion],
        [campo]: valor
      }
    }));
  };

  const manejarSeleccionArchivos = (e) => {
    const archivos = Array.from(e.target.files || []);
    if (!archivos.length) return;
    setErrorFeedback(null);
    const espaciosDisponibles = MAX_FOTOS - imagenesSeleccionadas.length;
    if (espaciosDisponibles <= 0) {
      setErrorFeedback(`M\u00E1ximo ${MAX_FOTOS} fotograf\u00EDas por equipo.`);
      return;
    }

    const validos = [];
    for (const file of archivos.slice(0, espaciosDisponibles)) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorFeedback(`La imagen "${file.name}" supera los 5 MB permitidos.`);
        continue;
      }
      validos.push({ file, preview: URL.createObjectURL(file) });
    }
    setImagenesSeleccionadas((prev) => [...prev, ...validos]);
    e.target.value = '';
  };

  const eliminarFoto = (idx) => {
    setImagenesSeleccionadas((prev) => {
      const copia = [...prev];
      if (copia[idx]) URL.revokeObjectURL(copia[idx].preview);
      copia.splice(idx, 1);
      return copia;
    });
  };

  const moverAPortada = (idx) => {
    if (idx === 0) return;
    setImagenesSeleccionadas((prev) => {
      const copia = [...prev];
      const [elegida] = copia.splice(idx, 1);
      copia.unshift(elegida);
      return copia;
    });
  };

  const handleSubirMaquinaria = async (e) => {
    e.preventDefault();
    if (!userId) return;

    setErrorFeedback(null);
    setLoading(true);

    try {
      const urlsSubidas = [];
      if (imagenesSeleccionadas.length > 0) {
        const loteTimestamp = Date.now();
        for (let i = 0; i < imagenesSeleccionadas.length; i++) {
          const item = imagenesSeleccionadas[i];
          const fileExt = item.file.name.split('.').pop().toLowerCase() || 'jpg';
          const cleanFileName = `${userId}/${loteTimestamp}_${i}.${fileExt}`;

          const { error: uploadError } = await supabase.storage
            .from('imagenes-maquinaria')
            .upload(cleanFileName, item.file, { cacheControl: '3600', upsert: false });

          if (uploadError) {
            throw new Error(`No se pudo subir la foto #${i + 1} (${uploadError.message}).`);
          }

          const { data: publicUrlData } = supabase.storage
            .from('imagenes-maquinaria')
            .getPublicUrl(cleanFileName);

          if (publicUrlData?.publicUrl) urlsSubidas.push(publicUrlData.publicUrl);
        }
      }

      const pesoNum = parseInt(pesoKg, 10) || 0;
      const claseFlete = pesoNum <= 1200 ? 'ligero_pickup' : 'cama_baja';

      const { error } = await supabase
        .from('productos')
        .insert([
          {
            id_arrendador: userId,
            nombre: `${tipo} ${marca.trim()} ${modelo.trim()}`.trim(),
            tipo_operacion: 'renta',
            categoria_obra: categoriaObra,
            unidad_venta: 'dia',
            clase_flete: claseFlete,
            precio_hora: parseFloat(precioHora) || 0,
            precio_dia: parseFloat(precioDia) || 0,
            precio_mes: parseFloat(precioMes) || 0,
            peso_kg: pesoNum,
            largo_metros: parseFloat(largoMetros) || 0,
            ancho_metros: parseFloat(anchoMetros) || 0,
            alto_metros: parseFloat(altoMetros) || 0,
            ubicacion_almacen: direccion.trim(),
            foto_url: urlsSubidas[0] || null,
            galeria_urls: urlsSubidas,
            condiciones_renta: condiciones,
            horometro: parseFloat(horometro) || 0,
            pausado: false,
            activo: true,
            disponible: true,
            disponibilidad: true
          }
        ]);

      if (error) throw error;
      navigate('/inventario/rentas');
    } catch (err) {
      console.error('Error al dar de alta equipo:', err);
      setErrorFeedback(err.message || 'No fue posible registrar el equipo.');
    } finally {
      setLoading(false);
    }
  };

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
    goldBg: '#3B3216',
    goldBorder: '#C89D3C',
    goldText: '#F7D070'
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

  if (validandoPerfil) {
    return (
      <div style={{ minHeight: '85vh', backgroundColor: colors.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.textMain, fontFamily: 'Arial, sans-serif' }}>
        <p style={{ fontSize: '18px' }}>Verificando perfil de empresa...</p>
      </div>
    );
  }

  const condActual = condiciones[tabCondicion];

  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', padding: '30px 16px', fontFamily: 'Arial, sans-serif', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '720px', margin: '0 auto', backgroundColor: colors.card, padding: '30px 24px', borderRadius: '10px', border: `1px solid ${colors.inputBorder}`, boxShadow: '0 8px 24px rgba(0,0,0,0.3)' }}>
        <h1 style={{ color: colors.textMain, fontSize: '22px', margin: '0 0 6px 0', textAlign: 'center', fontWeight: 'bold' }}>
          {"\uD83D\uDE9C"} Alta de Equipo Pesado, Equipo Menor o Accesorio
        </h1>
        <p style={{ color: colors.textSecondary, fontSize: '14px', textAlign: 'center', margin: '0 0 24px 0', lineHeight: '1.4' }}>
          Clasifica tu equipo para que los clientes puedan combinarlo en su carrito y aprovechar un mismo flete.
        </p>

        {errorFeedback && (
          <div style={{ backgroundColor: colors.errorBg, border: `1px solid ${colors.errorBorder}`, color: colors.textMain, padding: '12px', borderRadius: '6px', fontSize: '14px', marginBottom: '20px' }}>
            {"\u26A0\uFE0F"} {errorFeedback}
          </div>
        )}

        <form onSubmit={handleSubirMaquinaria} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
            <div>
              <label style={labelStyle}>Categor\u00EDa Operativa:</label>
              <select style={inputStyle} value={categoriaObra} onChange={(e) => setCategoriaObra(e.target.value)} required>
                {CATEGORIAS_EQUIPO.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>Tipo de Equipo / Herramienta:</label>
              <input
                style={inputStyle}
                type="text"
                list="sugerencias-equipo"
                placeholder="Ej. Rotomartillo, Bailarina, Excavadora, Martillo Hidr\u00E1ulico"
                value={tipo}
                onChange={(e) => setTipo(e.target.value)}
                required
              />
              <datalist id="sugerencias-equipo">
                <option value="Rotomartillo Demoledor" />
                <option value="Bailarina / Apisonador" />
                <option value="Revolvedora de Concreto" />
                <option value="Vibrador de Concreto" />
                <option value="Generador / Planta de Luz" />
                <option value="Excavadora" />
                <option value="Retroexcavadora" />
                <option value="Vibrocompactador" />
                <option value="Martillo Hidr\u00E1ulico (Accesorio)" />
                <option value="Cuchar\u00F3n / Bote de Zanjeo" />
              </datalist>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
            <div>
              <label style={labelStyle}>Marca:</label>
              <input style={inputStyle} type="text" placeholder="Ej. Bosch, Hilti, Wacker, Caterpillar" value={marca} onChange={(e) => setMarca(e.target.value)} required />
            </div>
            <div>
              <label style={labelStyle}>Modelo / Capacidad:</label>
              <input style={inputStyle} type="text" placeholder="Ej. GSH 16-30, BS60-4As, 320D, 416E" value={modelo} onChange={(e) => setModelo(e.target.value)} required />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
            <div>
              <label style={labelStyle}>Hor\u00F3metro Actual (hrs):</label>
              <input style={inputStyle} type="number" step="0.1" placeholder="Ej. 0 para equipo menor o 4250" value={horometro} onChange={(e) => setHorometro(e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Peso Aproximado (Kg) *:</label>
              <input style={inputStyle} type="number" placeholder="Ej. 18 (rotomartillo) o 21000 (excavadora)" value={pesoKg} onChange={(e) => setPesoKg(e.target.value)} required />
              <span style={{ fontSize: '11px', color: colors.textSecondary }}>
                {Number(pesoKg || 0) <= 1200 ? '\uD83D\uDE9A Clasificado autom\u00E1ticamente para Flete Ligero (Pickup/Estaquitas)' : '\uD83D\uDE9B Clasificado para Cama Baja / Lowboy'}
              </span>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>
                {"\uD83D\uDCF8"} Galer\u00EDa de Fotograf\u00EDas (Hasta {MAX_FOTOS} fotos):
              </label>
              <span style={{ fontSize: '12px', color: colors.accent, fontWeight: 'bold' }}>
                {imagenesSeleccionadas.length} / {MAX_FOTOS} seleccionadas
              </span>
            </div>
            <input type="file" accept="image/*" multiple onChange={manejarSeleccionArchivos} style={{ width: '100%', padding: '12px', borderRadius: '6px', border: `1px dashed ${colors.inputBorder}`, backgroundColor: colors.inputBg, color: colors.textSecondary, fontSize: '14px', cursor: 'pointer', boxSizing: 'border-box' }} />

            {imagenesSeleccionadas.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '10px', marginTop: '12px' }}>
                {imagenesSeleccionadas.map((item, idx) => (
                  <div key={item.preview} style={{ position: 'relative', backgroundColor: colors.inputBg, borderRadius: '6px', border: idx === 0 ? `2px solid ${colors.accent}` : `1px solid ${colors.inputBorder}`, overflow: 'hidden' }}>
                    <img src={item.preview} alt={`Vista ${idx + 1}`} style={{ width: '100%', height: '95px', objectFit: 'cover', display: 'block' }} />
                    {idx === 0 ? (
                      <span style={{ position: 'absolute', top: '4px', left: '4px', backgroundColor: colors.accent, color: '#1A2332', fontSize: '10px', fontWeight: 'bold', padding: '2px 6px', borderRadius: '4px' }}>PORTADA</span>
                    ) : (
                      <button type="button" onClick={() => moverAPortada(idx)} style={{ position: 'absolute', top: '4px', left: '4px', backgroundColor: 'rgba(26, 35, 50, 0.88)', color: colors.textMain, fontSize: '10px', border: `1px solid ${colors.inputBorder}`, padding: '2px 6px', borderRadius: '4px', cursor: 'pointer' }}>Hacer portada</button>
                    )}
                    <button type="button" onClick={() => eliminarFoto(idx)} style={{ position: 'absolute', top: '4px', right: '4px', width: '22px', height: '22px', borderRadius: '50%', border: 'none', backgroundColor: 'rgba(180, 40, 40, 0.9)', color: '#FFF', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}>\u00D7</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label style={labelStyle}>Dimensiones (Largo \u00D7 Ancho \u00D7 Alto en metros - opcional):</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
              <input style={inputStyle} type="number" step="0.01" placeholder="Largo (m)" value={largoMetros} onChange={(e) => setLargoMetros(e.target.value)} />
              <input style={inputStyle} type="number" step="0.01" placeholder="Ancho (m)" value={anchoMetros} onChange={(e) => setAnchoMetros(e.target.value)} />
              <input style={inputStyle} type="number" step="0.01" placeholder="Alto (m)" value={altoMetros} onChange={(e) => setAltoMetros(e.target.value)} />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Ubicaci\u00F3n de Resguardo / Local:</label>
            <input style={inputStyle} type="text" placeholder="Ej. Tuxtla Guti\u00E9rrez, Chiapa de Corzo" value={direccion} onChange={(e) => setDireccion(e.target.value)} required />
            <div style={{ width: '100%', height: '160px', borderRadius: '6px', overflow: 'hidden', border: `1px solid ${colors.inputBorder}`, marginTop: '8px' }}>
              <MapContainer center={posicion} zoom={13} style={{ width: '100%', height: '100%' }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <ControladorCentro posicion={posicion} />
                <Marker position={posicion} />
                <MonitorClickMapa />
              </MapContainer>
            </div>
          </div>

          <div>
            <label style={labelStyle}>Tarifas de Renta ($ MXN):</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <div>
                <span style={{ fontSize: '12px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>Tarifa Hora:</span>
                <input style={inputStyle} type="number" placeholder="Ej. 150" value={precioHora} onChange={(e) => setPrecioHora(e.target.value)} />
              </div>
              <div>
                <span style={{ fontSize: '12px', color: colors.accent, display: 'block', marginBottom: '4px', fontWeight: 'bold' }}>Tarifa D\u00EDa *:</span>
                <input style={inputStyle} type="number" required placeholder="Ej. 450" value={precioDia} onChange={(e) => setPrecioDia(e.target.value)} />
              </div>
              <div>
                <span style={{ fontSize: '12px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>Tarifa Mes:</span>
                <input style={inputStyle} type="number" placeholder="Ej. 8500" value={precioMes} onChange={(e) => setPrecioMes(e.target.value)} />
              </div>
            </div>
          </div>

          <div style={{ backgroundColor: colors.cardInner, border: `1px solid ${colors.inputBorder}`, borderRadius: '8px', padding: '16px' }}>
            <h3 style={{ margin: '0 0 8px 0', color: colors.accent, fontSize: '14px', fontWeight: 'bold' }}>
              {"\u2696\uFE0F"} Derechos y Obligaciones por Modalidad
            </h3>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              {[
                { key: 'hora', label: 'Por Hora' },
                { key: 'dia', label: 'Por D\u00EDa' },
                { key: 'mes', label: 'Por Mes' }
              ].map((t) => (
                <button key={t.key} type="button" onClick={() => setTabCondicion(t.key)} style={{ flex: 1, minHeight: '36px', borderRadius: '6px', border: tabCondicion === t.key ? 'none' : `1px solid ${colors.inputBorder}`, backgroundColor: tabCondicion === t.key ? colors.accent : colors.card, color: tabCondicion === t.key ? '#1A2332' : colors.textMain, fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}>
                  {t.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <textarea rows="2" style={{ ...inputStyle, minHeight: '50px' }} value={condActual.mantenimiento} onChange={(e) => actualizarCampoCondicion('mantenimiento', e.target.value)} />
              <textarea rows="2" style={{ ...inputStyle, minHeight: '50px' }} value={condActual.transporte} onChange={(e) => actualizarCampoCondicion('transporte', e.target.value)} />
              <textarea rows="2" style={{ ...inputStyle, minHeight: '50px' }} value={condActual.operacion_combustible} onChange={(e) => actualizarCampoCondicion('operacion_combustible', e.target.value)} />
              <textarea rows="2" style={{ ...inputStyle, minHeight: '50px' }} value={condActual.seguros_resguardo} onChange={(e) => actualizarCampoCondicion('seguros_resguardo', e.target.value)} />
              <textarea rows="2" style={{ ...inputStyle, minHeight: '50px' }} value={condActual.reemplazo_subarriendo} onChange={(e) => actualizarCampoCondicion('reemplazo_subarriendo', e.target.value)} />
              <div style={{ backgroundColor: colors.goldBg, border: `1px solid ${colors.goldBorder}`, borderRadius: '6px', padding: '8px 10px', fontSize: '11px', color: colors.textMain }}>
                <strong style={{ color: colors.goldText }}>6. Pagos y Custodia Wert:</strong> {CLAUSULA_PAGOS_WERT}
              </div>
            </div>
          </div>

          <button type="submit" disabled={loading} style={{ width: '100%', minHeight: '48px', backgroundColor: colors.accent, color: '#1A2332', border: 'none', borderRadius: '6px', cursor: loading ? 'not-allowed' : 'pointer', fontWeight: 'bold', fontSize: '16px' }}>
            {loading ? '\u23F3 Guardando en cat\u00E1logo...' : '\uD83D\uDE9C Publicar Equipo en Cat\u00E1logo'}
          </button>
        </form>
      </div>
    </div>
  );
}