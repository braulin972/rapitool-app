import { useState, useEffect } from 'react';
import { Routes, Route, Link, useSearchParams } from 'react-router-dom';
import { supabase } from './supabaseClient';
import { CarritoProvider } from './context/CarritoContext';

import Navbar from './components/Navbar';
import RegistroGeneral from './pages/RegistroGeneral';
import RegistroNegocio from './pages/RegistroNegocio';
import Notificaciones from './pages/Notificaciones';
import AgregarRenta from './pages/AgregarRenta';
import InventarioRentas from './pages/InventarioRentas';
import EditarRenta from './pages/EditarRenta';
import DetalleProducto from './pages/DetalleProducto';
import CarritoObra from './pages/CarritoObra';

import AgregarFlete from './pages/AgregarFlete';
import AgregarBanco from './pages/AgregarBanco';
import InventarioFletes from './pages/InventarioFletes';
import InventarioBancos from './pages/InventarioBancos';

import MiPerfil from './pages/MiPerfil';
import MisMovimientos from './pages/MisMovimientos';

import CheckoutFlete from './pages/CheckoutFlete';
import CheckoutPago from './pages/CheckoutPago';
import AdminWert from './pages/AdminWert';

const NO_IMAGE_PLACEHOLDER = "data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22300%22%20height%3D%22200%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Crect%20width%3D%22100%25%22%20height%3D%22100%25%22%20fill%3D%22%23222%22%2F%3E%3Ctext%20x%3D%2250%25%22%20y%3D%2250%25%22%20fill%3D%22%23666%22%20dy%3D%22.3em%22%20text-anchor%3D%22middle%22%20font-family%3D%22sans-serif%22%20font-size%3D%2216%22%3ESin%20Imagen%3C%2Ftext%3E%3C%2Fsvg%3E";

const FILTROS_CATEGORIA = [
  { id: '', label: 'Todos' },
  { id: 'Equipo Menor y Herramienta', label: '\uD83D\uDD28 Equipo Menor' },
  { id: 'Terracer\u00EDas y Excavaci\u00F3n', label: '\uD83D\uDE9C Terracer\u00EDas' },
  { id: 'Demolici\u00F3n y Trituraci\u00F3n', label: '\u2692\uFE0F Demolici\u00F3n' },
  { id: 'Compactaci\u00F3n y Pavimentaci\u00F3n', label: '\uD83D\uDEE3\uFE0F Compactaci\u00F3n' },
  { id: 'Accesorios y Aditamentos', label: '\uD83D\uDD27 Accesorios' },
  { id: 'Materiales de Construcci\u00F3n', label: '\uD83E\uDDF1 Materiales y Bancos' }
];

const publicStyles = {
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(275px, 1fr))', gap: '22px', maxWidth: '1160px', margin: '26px auto 0 auto', padding: '0 20px' },
  card: { backgroundColor: '#141B26', border: '1px solid #2A374A', borderRadius: '8px', overflow: 'hidden', display: 'flex', flexDirection: 'column', textDecoration: 'none', color: 'inherit', minHeight: '385px' },
  imgContainer: { width: '100%', height: '180px', backgroundColor: '#222', overflow: 'hidden', position: 'relative' },
  img: { width: '100%', height: '100%', objectFit: 'cover' },
  content: { padding: '15px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, justifyContent: 'space-between' },
  title: { fontSize: '16px', fontWeight: 'bold', margin: '0 0 6px 0', color: '#F4EFE6', textAlign: 'left', display: '-webkit-box', WebKitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
  price: { fontSize: '15px', color: '#E58A3C', fontWeight: 'bold', textAlign: 'left', display: 'block' },
  btnRent: { width: '100%', padding: '11px 0', backgroundColor: '#E58A3C', color: '#1A2332', border: 'none', borderRadius: '5px', fontWeight: 'bold', cursor: 'pointer', textAlign: 'center', fontSize: '14px', marginTop: 'auto' }
};

export default function App() {
  const [equipos, setEquipos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const terminoBusqueda = (searchParams.get('q') || '').trim();
  const categoriaFiltro = (searchParams.get('cat') || '').trim();
  const ubicacionObra = 'Tuxtla Guti\u00E9rrez y Chiapas';

  useEffect(() => {
    let activo = true;
    async function cargarDatosBase() {
      try {
        setLoading(true);
        setErrorCarga(null);

        let query = supabase
          .from('productos')
          .select('id, nombre, precio_dia, foto_url, pausado, activo, tipo_operacion, categoria_obra, unidad_venta, clase_flete')
          .or('pausado.is.null,pausado.eq.false')
          .or('activo.is.null,activo.eq.true')
          .order('id', { ascending: false })
          .limit(40);

        if (terminoBusqueda) {
          query = query.ilike('nombre', `%${terminoBusqueda}%`);
        }

        if (categoriaFiltro) {
          query = query.eq('categoria_obra', categoriaFiltro);
        }

        const { data, error } = await query;

        if (error) throw error;
        if (activo) setEquipos(data || []);
      } catch (err) {
        console.error('Error al consultar productos:', err.message || err);
        if (activo) setErrorCarga('No se pudo cargar el cat\u00E1logo. Intenta nuevamente m\u00E1s tarde.');
      } finally {
        if (activo) setLoading(false);
      }
    }
    cargarDatosBase();
    return () => { activo = false; };
  }, [terminoBusqueda, categoriaFiltro]);

  const seleccionarCategoria = (catId) => {
    const nuevos = new URLSearchParams(searchParams);
    if (catId) {
      nuevos.set('cat', catId);
    } else {
      nuevos.delete('cat');
    }
    setSearchParams(nuevos);
  };

  return (
    <CarritoProvider>
      <div style={{ backgroundColor: '#0E141D', minHeight: '100vh', color: '#F4EFE6', display: 'flex', flexDirection: 'column', fontFamily: 'Arial, sans-serif' }}>
        <Navbar />

        <main style={{ flex: 1 }}>
          <Routes>
            <Route path="/editar/renta/:id" element={<EditarRenta />} />
            <Route path="/producto/:id" element={<DetalleProducto />} />
            <Route path="/agregar/renta" element={<AgregarRenta />} />
            <Route path="/inventario/rentas" element={<InventarioRentas />} />
            <Route path="/carrito" element={<CarritoObra />} />

            <Route path="/registro-general" element={<RegistroGeneral />} />
            <Route path="/registro-negocio" element={<RegistroNegocio />} />
            <Route path="/notificaciones" element={<Notificaciones />} />

            <Route path="/agregar/flete" element={<AgregarFlete />} />
            <Route path="/inventario/fletes" element={<InventarioFletes />} />
            <Route path="/agregar/banco" element={<AgregarBanco />} />
            <Route path="/inventario/bancos" element={<InventarioBancos />} />

            <Route path="/mi-perfil" element={<MiPerfil />} />
            <Route path="/mis-movimientos" element={<MisMovimientos />} />

            <Route path="/checkout/flete" element={<CheckoutFlete />} />
            <Route path="/checkout/pago" element={<CheckoutPago />} />
            <Route path="/admin-wert" element={<AdminWert />} />

            <Route
              path="/"
              element={
                <div style={{ padding: '32px 0 50px 0', textAlign: 'center' }}>
                  <h2 style={{ fontSize: '24px', fontWeight: 'bold', margin: '0 0 6px 0' }}>
                    Maquinaria, Equipo Menor y Materiales de Construcci\u00F3n
                  </h2>
                  <p style={{ color: '#C5D1E0', margin: '0 0 18px 0', fontSize: '14px' }}>
                    {"\uD83D\uDCCD"} Zona de cobertura: <span style={{ color: '#FAD02C', fontWeight: 'bold' }}>{ubicacionObra}</span> • Combina art\u00EDculos del mismo local y ahorra en flete
                  </p>

                  {/* Píldoras de filtro por categoría */}
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap', maxWidth: '1100px', margin: '0 auto', padding: '0 16px' }}>
                    {FILTROS_CATEGORIA.map((f) => {
                      const activo = categoriaFiltro === f.id;
                      return (
                        <button
                          key={f.id || 'todos'}
                          type="button"
                          onClick={() => seleccionarCategoria(f.id)}
                          style={{
                            padding: '8px 14px',
                            borderRadius: '20px',
                            border: activo ? 'none' : '1px solid #3F4E65',
                            backgroundColor: activo ? '#E58A3C' : '#1A2332',
                            color: activo ? '#1A2332' : '#F4EFE6',
                            fontWeight: 'bold',
                            fontSize: '13px',
                            cursor: 'pointer'
                          }}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  {terminoBusqueda && (
                    <p style={{ color: '#C5D1E0', marginTop: '14px', fontSize: '14px' }}>
                      Filtrando por: <strong>"{terminoBusqueda}"</strong> \u2014 <Link to="/" style={{ color: '#FAD02C' }}>Ver todo</Link>
                    </p>
                  )}

                  {loading ? (
                    <p style={{ color: '#888', marginTop: '35px' }}>Cargando cat\u00E1logo...</p>
                  ) : errorCarga ? (
                    <p style={{ color: '#FF5555', marginTop: '35px' }}>{errorCarga}</p>
                  ) : equipos.length === 0 ? (
                    <p style={{ color: '#8898AA', marginTop: '40px' }}>No hay equipos o materiales disponibles en esta categor\u00EDa por el momento.</p>
                  ) : (
                    <div style={publicStyles.grid}>
                      {equipos.map((equipo) => {
                        const esVenta = equipo.tipo_operacion === 'venta';
                        const etiquetaUnidad = esVenta ? (equipo.unidad_venta || 'unidad') : 'd\u00EDa';
                        return (
                          <Link to={`/producto/${equipo.id}`} key={equipo.id} style={publicStyles.card}>
                            <div style={publicStyles.imgContainer}>
                              <img
                                src={equipo.foto_url || NO_IMAGE_PLACEHOLDER}
                                alt={equipo.nombre || 'Activo'}
                                style={publicStyles.img}
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = NO_IMAGE_PLACEHOLDER;
                                }}
                              />
                              <span style={{
                                position: 'absolute',
                                top: '8px',
                                left: '8px',
                                backgroundColor: esVenta ? '#1E8E3E' : '#1A2332',
                                color: '#FFF',
                                fontSize: '11px',
                                fontWeight: 'bold',
                                padding: '3px 8px',
                                borderRadius: '4px',
                                border: '1px solid rgba(255,255,255,0.15)'
                              }}>
                                {esVenta ? '\uD83E\uDDF1 MATERIAL' : (equipo.categoria_obra || 'RENTA')}
                              </span>
                            </div>
                            <div style={publicStyles.content}>
                              <div>
                                <h4 style={publicStyles.title}>{equipo.nombre}</h4>
                                <span style={publicStyles.price}>
                                  ${Number(equipo.precio_dia || 0).toLocaleString('es-MX')} MXN / {etiquetaUnidad}
                                </span>
                                {equipo.clase_flete === 'ligero_pickup' && (
                                  <span style={{ display: 'block', fontSize: '11px', color: '#7EE787', marginTop: '4px', textAlign: 'left' }}>
                                    {"\uD83D\uDE9A"} Apto para Flete Ligero (Pickup)
                                  </span>
                                )}
                              </div>
                              <div style={publicStyles.btnRent}>
                                {esVenta ? '\uD83D\uDED2 Ver Material y Cotizar' : '\u26A1 Ver Detalles y Rentar'}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              }
            />

            <Route
              path="*"
              element={
                <div style={{ textAlign: 'center', padding: '80px 20px' }}>
                  <h2 style={{ fontSize: '32px', color: '#FAD02C' }}>404</h2>
                  <p style={{ color: '#AAA', margin: '15px 0' }}>La p\u00E1gina que buscas no existe o fue movida.</p>
                  <Link to="/" style={{ color: '#000', backgroundColor: '#FAD02C', padding: '10px 20px', borderRadius: '4px', textDecoration: 'none', fontWeight: 'bold' }}>
                    Volver al Inicio
                  </Link>
                </div>
              }
            />
          </Routes>
        </main>
      </div>
    </CarritoProvider>
  );
}