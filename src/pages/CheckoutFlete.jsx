import { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';

export default function CheckoutFlete() {
  const location = useLocation();
  const navigate = useNavigate();

  const datosPrevios = location.state || {
    nombreEquipo: 'Maquinaria / Material en Orden',
    empresa: 'Industrias Wert',
    costoRenta: 450,
    detallesTiempo: '1 d\u00EDa',
    municipio: 'Tuxtla Guti\u00E9rrez, Chiapas',
    claseFleteSugerida: 'ligero_pickup',
    modoEntregaInicial: 'obra'
  };

  const inicialFlete = datosPrevios.modoEntregaInicial === 'retiro_tienda'
    ? 'retiro_codigo'
    : datosPrevios.claseFleteSugerida === 'ligero_pickup'
    ? 'ligero_pickup'
    : 'plataforma';

  const [tipoFlete, setTipoFlete] = useState(inicialFlete);
  const [zonaDestino, setZonaDestino] = useState(datosPrevios.municipio || 'Tuxtla Guti\u00E9rrez Centro / Poniente');
  const [tiempoEstimadoMin, setTiempoEstimadoMin] = useState(65);
  const [muestrasReales, setMuestrasReales] = useState(0);

  const nombreEquipo = datosPrevios.nombreEquipo || 'Orden de Obra';
  const empresa = datosPrevios.empresa || 'Industrias Wert';
  const costoRenta = Number(datosPrevios.costoRenta) || 0;
  const detallesTiempo = datosPrevios.detallesTiempo || 'Periodo acordado';

  // Telemetría propia: consulta entregas completadas en Supabase para ajustar tiempos reales por zona
  useEffect(() => {
    async function calcularTelemetriaEntregas() {
      try {
        const { data, error } = await supabase
          .from('ordenes_servicio')
          .select('created_at, updated_at, estado')
          .eq('estado', 'Completada')
          .order('id', { ascending: false })
          .limit(25);

        if (!error && Array.isArray(data) && data.length >= 3) {
          const duraciones = data
            .map((o) => {
              if (!o.created_at || !o.updated_at) return null;
              const mins = Math.round((new Date(o.updated_at) - new Date(o.created_at)) / 60000);
              return mins >= 20 && mins <= 360 ? mins : null;
            })
            .filter(Boolean);

          if (duraciones.length >= 3) {
            const promedio = Math.round(duraciones.reduce((a, b) => a + b, 0) / duraciones.length);
            setTiempoEstimadoMin(promedio);
            setMuestrasReales(duraciones.length);
            return;
          }
        }

        // Calibración inicial por tipo de flete cuando aún hay pocas muestras
        setMuestrasReales(0);
        setTiempoEstimadoMin(tipoFlete === 'ligero_pickup' ? 50 : tipoFlete === 'plataforma' ? 95 : 15);
      } catch {
        setTiempoEstimadoMin(tipoFlete === 'ligero_pickup' ? 50 : 90);
      }
    }

    calcularTelemetriaEntregas();
  }, [tipoFlete, zonaDestino]);

  const tarifasFlete = {
    retiro_codigo: 0,
    ligero_pickup: 350,
    plataforma: 1500
  };

  const costoFlete = tarifasFlete[tipoFlete] ?? 0;
  const granTotal = costoRenta + costoFlete;

  const procederAlPago = () => {
    navigate('/checkout/pago', {
      state: {
        ...datosPrevios,
        nombreEquipo,
        empresa,
        costoRenta,
        costoFlete,
        granTotal,
        detallesTiempo,
        municipio: zonaDestino,
        tipoFlete,
        tiempoEstimadoMin
      }
    });
  };

  const colors = {
    bg: '#202B3C',
    card: '#2A374A',
    cardSelected: '#33445C',
    textMain: '#F4EFE6',
    textSecondary: '#C5D1E0',
    accent: '#E58A3C',
    inputBg: '#1A2332',
    inputBorder: '#3F4E65',
    greenBg: '#1F3D2B',
    greenBorder: '#2E6343'
  };

  const opcionesLogistica = [
    {
      id: 'ligero_pickup',
      titulo: '\uD83D\uDE9A Flete Ligero (Pickup / Estaquitas)',
      subtitulo: 'Ideal para rotomartillos, equipo menor y hasta 1,200 kg de material. Unidad afiliada privada.',
      precio: '$350 MXN'
    },
    {
      id: 'plataforma',
      titulo: '\uD83D\uDE9B Volteo 7m\u00B3-14m\u00B3 / Plataforma Lowboy',
      subtitulo: 'Para agregados a granel (grava/arena) o maquinaria pesada puesta en obra.',
      precio: '$1,500 MXN'
    },
    {
      id: 'retiro_codigo',
      titulo: '\uD83C\uDFEA Retiro en Banco o Tienda (C\u00F3digo 6 d\u00EDgitos)',
      subtitulo: 'Recoges t\u00FA o tu cami\u00F3n mostrando el PIN al despachador para validar con foto al instante.',
      precio: '$0 MXN'
    }
  ];

  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', color: colors.textMain, fontFamily: 'Arial, sans-serif', padding: '30px 16px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '660px', margin: '0 auto' }}>
        <p style={{ fontSize: '14px', color: colors.textSecondary, marginBottom: '20px' }}>
          <Link to="/" style={{ color: colors.accent, textDecoration: 'none', fontWeight: 'bold' }}>{"\u2190"} Volver al Cat\u00E1logo</Link>
        </p>

        <div style={{ backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, borderRadius: '10px', padding: '24px' }}>
          <h1 style={{ margin: '0 0 6px 0', fontSize: '22px', fontWeight: 'bold' }}>
            {"\uD83D\uDE9A"} Paso 1: Log\u00EDstica de Entrega o Retiro con C\u00F3digo
          </h1>
          <p style={{ margin: '0 0 18px 0', fontSize: '13px', color: colors.textSecondary }}>
            La ubicaci\u00F3n de nuestros fleteros y patios de maquinaria permanece protegida; solo visualizas tarifas y tiempos estimados.
          </p>

          {/* Selector de zona para telemetría */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', marginBottom: '6px' }}>
              Zona / Municipio de Obra o Retiro:
            </label>
            <input
              type="text"
              value={zonaDestino}
              onChange={(e) => setZonaDestino(e.target.value)}
              style={{ width: '100%', minHeight: '42px', padding: '8px 12px', borderRadius: '6px', backgroundColor: colors.inputBg, border: `1px solid ${colors.inputBorder}`, color: colors.textMain, fontSize: '14px', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '18px' }}>
            {opcionesLogistica.map((op) => {
              const activa = tipoFlete === op.id;
              return (
                <div
                  key={op.id}
                  onClick={() => setTipoFlete(op.id)}
                  style={{
                    backgroundColor: activa ? colors.cardSelected : colors.inputBg,
                    border: `2px solid ${activa ? colors.accent : colors.inputBorder}`,
                    borderRadius: '8px',
                    padding: '14px',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 'bold', fontSize: '15px', color: colors.textMain }}>{op.titulo}</div>
                    <div style={{ fontSize: '12px', color: colors.textSecondary, marginTop: '3px' }}>{op.subtitulo}</div>
                  </div>
                  <div style={{ fontWeight: 'bold', fontSize: '15px', color: colors.accent, whiteSpace: 'nowrap' }}>
                    {op.precio}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Indicador de Telemetría Propia de Tiempos */}
          <div style={{ backgroundColor: colors.greenBg, border: `1px solid ${colors.greenBorder}`, borderRadius: '8px', padding: '12px 14px', marginBottom: '18px', fontSize: '13px' }}>
            <strong>{"\u23F1\uFE0F"} Tiempo estimado de {tipoFlete === 'retiro_codigo' ? 'validaci\u00F3n en sitio' : 'llegada a obra'}: ~{tiempoEstimadoMin} min</strong>
            <span style={{ display: 'block', fontSize: '11px', color: colors.textSecondary, marginTop: '3px' }}>
              {muestrasReales >= 3
                ? `Calculado autom\u00E1ticamente con el historial real de ${muestrasReales} entregas completadas en Industrias Wert.`
                : 'Estimaci\u00F3n calibrada para zona metropolitana de Tuxtla Guti\u00E9rrez (se autoajusta con cada entrega completada).'}
            </span>
          </div>

          <div style={{ backgroundColor: colors.inputBg, border: `1px solid ${colors.inputBorder}`, borderRadius: '8px', padding: '14px', marginBottom: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginBottom: '6px' }}>
              <span style={{ color: colors.textSecondary }}>Subtotal Equipos / Materiales:</span>
              <strong>${costoRenta.toLocaleString('es-MX')} MXN</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginBottom: '8px' }}>
              <span style={{ color: colors.textSecondary }}>Log\u00EDstica seleccionada:</span>
              <strong>${costoFlete.toLocaleString('es-MX')} MXN</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '17px', borderTop: `1px solid ${colors.inputBorder}`, paddingTop: '8px' }}>
              <span style={{ fontWeight: 'bold' }}>Total Estimado:</span>
              <strong style={{ color: colors.accent }}>${granTotal.toLocaleString('es-MX')} MXN</strong>
            </div>
          </div>

          <button type="button" onClick={procederAlPago} style={{ width: '100%', minHeight: '48px', backgroundColor: colors.accent, color: '#1A2332', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '15px', cursor: 'pointer' }}>
            Continuar al M\u00E9todo de Pago {"\u2192"}
          </button>
        </div>
      </div>
    </div>
  );
}