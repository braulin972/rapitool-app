import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate, Link } from 'react-router-dom';

const MAX_FOTOS = 6;

export default function AgregarBanco() {
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [userId, setUserId] = useState(null);
  const [imagenesSeleccionadas, setImagenesSeleccionadas] = useState([]);

  const [formData, setFormData] = useState({
    nombre_establecimiento: '',
    subtipo_material: 'Agregados (Grava / Arena / Revestimiento)',
    nombre_producto: '',
    unidad_venta: 'm3',
    precio_unitario: '',
    peso_por_unidad_kg: '1500',
    municipio: 'Tuxtla Guti\u00E9rrez',
    ubicacion_publica: '',
    stock_disponible: '100'
  });

  const navigate = useNavigate();

  useEffect(() => {
    async function verificarSesion() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        navigate('/registro-general?redirect=/agregar/banco');
        return;
      }
      setUserId(session.user.id);

      const { data: perfil } = await supabase
        .from('perfiles_proveedores')
        .select('nombre_empresa, municipio_base')
        .eq('usuario_id', session.user.id)
        .maybeSingle();

      if (perfil) {
        setFormData((prev) => ({
          ...prev,
          nombre_establecimiento: perfil.nombre_empresa || prev.nombre_establecimiento,
          municipio: perfil.municipio_base || prev.municipio
        }));
      }
    }
    verificarSesion();
  }, [navigate]);

  const manejarFotos = (e) => {
    const archivos = Array.from(e.target.files || []);
    const disponibles = MAX_FOTOS - imagenesSeleccionadas.length;
    const validos = archivos
      .slice(0, disponibles)
      .filter((f) => f.size <= 5 * 1024 * 1024)
      .map((file) => ({ file, preview: URL.createObjectURL(file) }));
    setImagenesSeleccionadas((prev) => [...prev, ...validos]);
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!userId) return;

    setFeedback(null);
    setLoading(true);

    try {
      const urlsSubidas = [];
      const ts = Date.now();
      for (let i = 0; i < imagenesSeleccionadas.length; i++) {
        const item = imagenesSeleccionadas[i];
        const ext = item.file.name.split('.').pop().toLowerCase() || 'jpg';
        const path = `${userId}/mat_${ts}_${i}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('imagenes-maquinaria')
          .upload(path, item.file, { cacheControl: '3600', upsert: false });
        if (!upErr) {
          const { data: pub } = supabase.storage.from('imagenes-maquinaria').getPublicUrl(path);
          if (pub?.publicUrl) urlsSubidas.push(pub.publicUrl);
        }
      }

      const pesoUnidad = parseInt(formData.peso_por_unidad_kg, 10) || 50;
      const esGranel = formData.unidad_venta === 'm3' || formData.unidad_venta === 'viaje_7m3' || formData.unidad_venta === 'viaje_14m3';
      const claseFlete = esGranel ? 'volteo' : pesoUnidad <= 1200 ? 'ligero_pickup' : 'cama_baja';

      const tituloCompleto = `${formData.nombre_producto.trim()} (${formData.nombre_establecimiento.trim()})`;
      const precioNum = parseFloat(formData.precio_unitario) || 0;

      const { error } = await supabase.from('productos').insert([
        {
          id_arrendador: userId,
          nombre: tituloCompleto,
          tipo_operacion: 'venta',
          categoria_obra: 'Materiales de Construcci\u00F3n',
          unidad_venta: formData.unidad_venta,
          clase_flete: claseFlete,
          precio_dia: precioNum,
          precio_hora: precioNum,
          precio_mes: precioNum,
          peso_kg: pesoUnidad,
          ubicacion_almacen: `${formData.municipio.trim()} - ${formData.ubicacion_publica.trim()}`,
          foto_url: urlsSubidas[0] || null,
          galeria_urls: urlsSubidas,
          stock_disponible: parseInt(formData.stock_disponible, 10) || 100,
          pausado: false,
          activo: true,
          disponible: true,
          disponibilidad: true
        }
      ]);

      if (error) throw error;

      setFeedback({ tipo: 'exito', texto: '\u2705 Material publicado. Ya aparece en el cat\u00E1logo p\u00FAblico y en el carrito de obra.' });
      setTimeout(() => navigate('/'), 1200);
    } catch (err) {
      console.error('Error al registrar material:', err);
      setFeedback({ tipo: 'error', texto: err.message || 'Error al guardar el material.' });
    } finally {
      setLoading(false);
    }
  };

  const colors = {
    bg: '#202B3C',
    card: '#2A374A',
    textMain: '#F4EFE6',
    textSecondary: '#C5D1E0',
    accent: '#E58A3C',
    inputBg: '#1A2332',
    inputBorder: '#3F4E65',
    errorBg: '#442226',
    errorBorder: '#77333B',
    exitoBg: '#1F3D2B',
    exitoBorder: '#2E6343'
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
    fontSize: '14px',
    fontWeight: 'bold',
    color: colors.textMain,
    marginBottom: '6px'
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: colors.bg, padding: '30px 16px', boxSizing: 'border-box', fontFamily: 'Arial, sans-serif' }}>
      <div style={{ maxWidth: '680px', margin: '0 auto', backgroundColor: colors.card, padding: '30px 24px', borderRadius: '10px', border: `1px solid ${colors.inputBorder}`, boxShadow: '0 8px 24px rgba(0,0,0,0.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <h1 style={{ fontSize: '21px', color: colors.textMain, margin: 0, fontWeight: 'bold' }}>
            {"\uD83E\uDDF1"} Publicar Material de Construcci\u00F3n o Banco
          </h1>
          <Link to="/" style={{ color: colors.accent, textDecoration: 'none', fontSize: '14px', fontWeight: 'bold' }}>
            {"\u2190"} Volver al Cat\u00E1logo
          </Link>
        </div>

        <p style={{ color: colors.textSecondary, fontSize: '13px', margin: '0 0 20px 0', lineHeight: '1.4' }}>
          Soporta venta por retiro en banco/tienda (validado con c\u00F3digo de 6 d\u00EDgitos y foto) y entrega en obra mediante nuestra red de volteos o pickups afiliados.
        </p>

        {feedback && (
          <div style={{ backgroundColor: feedback.tipo === 'exito' ? colors.exitoBg : colors.errorBg, border: `1px solid ${feedback.tipo === 'exito' ? colors.exitoBorder : colors.errorBorder}`, color: colors.textMain, padding: '12px', borderRadius: '6px', fontSize: '14px', marginBottom: '16px' }}>
            {feedback.texto}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div>
            <label style={labelStyle}>Nombre del Banco, Ferreter\u00EDa o Casa de Materiales:</label>
            <input type="text" required placeholder="Ej. Banco San Jos\u00E9 / Materiales del Sur" value={formData.nombre_establecimiento} onChange={(e) => setFormData({ ...formData, nombre_establecimiento: e.target.value })} style={inputStyle} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div>
              <label style={labelStyle}>L\u00EDnea de Material:</label>
              <select style={inputStyle} value={formData.subtipo_material} onChange={(e) => setFormData({ ...formData, subtipo_material: e.target.value })}>
                <option value="Agregados (Grava / Arena / Revestimiento)">Agregados (Grava / Arena / Revestimiento)</option>
                <option value="Cementos, Morteros y Cal">Cementos, Morteros y Cal</option>
                <option value="Aceros, Varilla y Armex">Aceros, Varilla y Armex</option>
                <option value="Block, Tabique y Prefabricados">Block, Tabique y Prefabricados</option>
                <option value="Plomer\u00EDa, El\u00E9ctrico y Ferreter\u00EDa">Plomer\u00EDa, El\u00E9ctrico y Ferreter\u00EDa</option>
              </select>
            </div>

            <div>
              <label style={labelStyle}>Nombre Espec\u00EDfico del Material *:</label>
              <input type="text" required placeholder="Ej. Grava Triturada 3/4, Cemento Cruz Azul 50kg" value={formData.nombre_producto} onChange={(e) => setFormData({ ...formData, nombre_producto: e.target.value })} style={inputStyle} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Unidad de Venta:</label>
              <select style={inputStyle} value={formData.unidad_venta} onChange={(e) => setFormData({ ...formData, unidad_venta: e.target.value })}>
                <option value="m3">Metro C\u00FAbico (m\u00B3)</option>
                <option value="viaje_7m3">Viaje Volteo 7 m\u00B3</option>
                <option value="viaje_14m3">Viaje Volteo 14 m\u00B3</option>
                <option value="bulto">Bulto / Saco</option>
                <option value="pieza">Pieza / Tramo</option>
                <option value="tonelada">Tonelada</option>
              </select>
            </div>

            <div>
              <label style={labelStyle}>Precio Unitario ($ MXN) *:</label>
              <input type="number" step="0.01" required placeholder="Ej. 380" value={formData.precio_unitario} onChange={(e) => setFormData({ ...formData, precio_unitario: e.target.value })} style={inputStyle} />
            </div>

            <div>
              <label style={labelStyle}>Peso por Unidad (Kg):</label>
              <input type="number" placeholder="Ej. 1500 (m3 grava) o 50 (bulto)" value={formData.peso_por_unidad_kg} onChange={(e) => setFormData({ ...formData, peso_por_unidad_kg: e.target.value })} style={inputStyle} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div>
              <label style={labelStyle}>Municipio:</label>
              <input type="text" required value={formData.municipio} onChange={(e) => setFormData({ ...formData, municipio: e.target.value })} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Direcci\u00F3n P\u00FAblica del Banco / Tienda (para retiros):</label>
              <input type="text" required placeholder="Ej. Km 6.5 Carr. Tuxtla - Chiapa de Corzo" value={formData.ubicacion_publica} onChange={(e) => setFormData({ ...formData, ubicacion_publica: e.target.value })} style={inputStyle} />
            </div>
          </div>

          <div>
            <label style={labelStyle}>{"\uD83D\uDCF8"} Fotograf\u00EDas del Material / Banco (Hasta {MAX_FOTOS}):</label>
            <input type="file" accept="image/*" multiple onChange={manejarFotos} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: `1px dashed ${colors.inputBorder}`, backgroundColor: colors.inputBg, color: colors.textSecondary, fontSize: '13px', cursor: 'pointer', boxSizing: 'border-box' }} />
            {imagenesSeleccionadas.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                {imagenesSeleccionadas.map((it, idx) => (
                  <img key={it.preview} src={it.preview} alt={`Mat ${idx + 1}`} style={{ width: '74px', height: '74px', objectFit: 'cover', borderRadius: '6px', border: `1px solid ${colors.accent}` }} />
                ))}
              </div>
            )}
          </div>

          <button type="submit" disabled={loading} style={{ width: '100%', minHeight: '48px', backgroundColor: colors.accent, color: '#1A2332', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer', fontSize: '16px', marginTop: '8px' }}>
            {loading ? '\u23F3 Publicando material...' : '\uD83E\uDDF1 Publicar Material en Cat\u00E1logo'}
          </button>
        </form>
      </div>
    </div>
  );
}