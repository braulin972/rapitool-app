import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';

export default function InventarioBancos() {
  const [materiales, setMateriales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [procesandoId, setProcesandoId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const navigate = useNavigate();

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

  useEffect(() => {
    cargarMateriales();
  }, []);

  const cargarMateriales = async () => {
    try {
      setLoading(true);
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;

      if (!session?.user) {
        navigate('/registro-general?redirect=/inventario/bancos');
        return;
      }

      const { data, error } = await supabase
        .from('productos')
        .select('*')
        .eq('id_arrendador', session.user.id)
        .eq('tipo_operacion', 'venta')
        .order('id', { ascending: false });

      if (error) throw error;
      setMateriales(data || []);
    } catch (err) {
      console.error('Error al cargar materiales:', err);
      setFeedback({ tipo: 'error', texto: 'No se pudo recuperar tu inventario de materiales.' });
    } finally {
      setLoading(false);
    }
  };

  const togglePausa = async (id, estadoActual) => {
    try {
      setProcesandoId(id);
      const { error } = await supabase
        .from('productos')
        .update({ pausado: !estadoActual })
        .eq('id', id);

      if (error) throw error;

      setMateriales((prev) => prev.map((m) => (m.id === id ? { ...m, pausado: !estadoActual } : m)));
      setFeedback({
        tipo: 'exito',
        texto: estadoActual ? 'Material reactivado en el cat\u00E1logo.' : 'Material pausado temporalmente.'
      });
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      setFeedback({ tipo: 'error', texto: 'Error al cambiar visibilidad: ' + err.message });
    } finally {
      setProcesandoId(null);
    }
  };

  const eliminarMaterial = async (id, nombre) => {
    if (!window.confirm(`\u00BFDeseas eliminar definitivamente "${nombre}"?`)) return;
    try {
      setProcesandoId(id);
      const { error } = await supabase.from('productos').delete().eq('id', id);
      if (error) throw error;
      setMateriales((prev) => prev.filter((m) => m.id !== id));
      setFeedback({ tipo: 'exito', texto: `"${nombre}" fue eliminado del cat\u00E1logo.` });
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      setFeedback({ tipo: 'error', texto: 'Error al eliminar: ' + err.message });
    } finally {
      setProcesandoId(null);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: colors.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.textMain, fontFamily: 'Arial, sans-serif' }}>
        <p style={{ fontSize: '18px' }}>{"\u23F3"} Cargando inventario de materiales...</p>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: colors.bg, padding: '30px 16px', boxSizing: 'border-box', fontFamily: 'Arial, sans-serif', color: colors.textMain }}>
      <div style={{ maxWidth: '960px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', borderBottom: `1px solid ${colors.inputBorder}`, paddingBottom: '18px', marginBottom: '25px' }}>
          <div>
            <h1 style={{ fontSize: '24px', margin: '0 0 6px 0', fontWeight: 'bold', color: colors.textMain }}>
              {"\uD83E\uDDF1"} Mis Materiales y Bancos Publicados
            </h1>
            <p style={{ margin: 0, fontSize: '14px', color: colors.textSecondary }}>
              Administra tus precios de grava, arena, cementos, blocks y ferreter\u00EDa en Chiapas
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button onClick={() => navigate('/mis-movimientos')} style={{ minHeight: '44px', padding: '0 16px', backgroundColor: colors.inputBg, color: colors.textMain, border: `1px solid ${colors.accent}`, borderRadius: '6px', fontWeight: 'bold', fontSize: '13px', cursor: 'pointer' }}>
              {"\uD83D\uDD11"} Validar C\u00F3digos de Retiro
            </button>
            <button onClick={() => navigate('/agregar/banco')} style={{ minHeight: '44px', padding: '0 18px', backgroundColor: colors.accent, color: '#1A2332', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '14px', cursor: 'pointer' }}>
              {"\u2795"} Publicar Material
            </button>
          </div>
        </div>

        {feedback && (
          <div style={{ backgroundColor: feedback.tipo === 'error' ? colors.errorBg : colors.exitoBg, border: `1px solid ${feedback.tipo === 'error' ? colors.errorBorder : colors.exitoBorder}`, color: colors.textMain, padding: '12px 16px', borderRadius: '6px', fontSize: '14px', marginBottom: '20px' }}>
            {feedback.texto}
          </div>
        )}

        {materiales.length === 0 ? (
          <div style={{ backgroundColor: colors.card, padding: '50px 20px', borderRadius: '10px', textAlign: 'center', border: `1px dashed ${colors.inputBorder}` }}>
            <p style={{ fontSize: '18px', margin: '0 0 10px 0' }}>A\u00FAn no tienes materiales publicados.</p>
            <p style={{ fontSize: '14px', color: colors.textSecondary, margin: '0 0 24px 0' }}>Publica agregados de banco, cemento, varilla o ferreter\u00EDa para venta directa o con flete.</p>
            <button onClick={() => navigate('/agregar/banco')} style={{ backgroundColor: colors.accent, color: '#1A2332', padding: '12px 24px', borderRadius: '6px', border: 'none', fontWeight: 'bold', cursor: 'pointer', fontSize: '15px' }}>
              Publicar Mi Primer Material
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {materiales.map((mat) => (
              <div key={mat.id} style={{ backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, borderRadius: '10px', padding: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', opacity: mat.pausado ? 0.75 : 1 }}>
                <div style={{ flex: 1, minWidth: '260px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                    <h3 style={{ fontSize: '17px', margin: 0, fontWeight: 'bold' }}>{mat.nombre}</h3>
                    {mat.pausado && (
                      <span style={{ backgroundColor: '#D97724', color: '#1A2332', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}>
                        Pausado
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: '13px', color: colors.textSecondary, margin: '4px 0' }}>
                    {"\uD83D\uDCCD"} <strong>Ubicaci\u00F3n p\u00FAblica:</strong> {mat.ubicacion_almacen || 'Tuxtla Guti\u00E9rrez'}
                  </p>
                  <p style={{ fontSize: '16px', color: colors.accent, fontWeight: 'bold', margin: '6px 0 0 0' }}>
                    ${Number(mat.precio_dia || 0).toLocaleString('es-MX')} MXN <span style={{ fontSize: '13px', color: colors.textSecondary, fontWeight: 'normal' }}>por {mat.unidad_venta || 'unidad'}</span>
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button onClick={() => togglePausa(mat.id, mat.pausado)} disabled={procesandoId === mat.id} style={{ minHeight: '42px', padding: '0 14px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}`, cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', backgroundColor: mat.pausado ? colors.inputBg : '#1F3D2B', color: mat.pausado ? colors.textSecondary : '#A3E6B8' }}>
                    {mat.pausado ? 'Activar' : 'Pausar'}
                  </button>
                  <button onClick={() => eliminarMaterial(mat.id, mat.nombre)} disabled={procesandoId === mat.id} style={{ minHeight: '42px', padding: '0 14px', borderRadius: '6px', border: '1px solid #77333B', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', backgroundColor: '#442226', color: '#FFB3BA' }}>
                    Dar de Baja
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}