import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { useCarrito } from '../context/CarritoContext';

const CAPACIDAD_PICKUP_KG = 1200;

export default function CarritoObra() {
  const { items, agregarItem, eliminarItem, vaciarCarrito, subtotalGeneral } = useCarrito();
  const [sugerencias, setSugerencias] = useState([]);
  const navigate = useNavigate();

  const colors = {
    bg: '#202B3C',
    card: '#2A374A',
    cardInner: '#1A2332',
    textMain: '#F4EFE6',
    textSecondary: '#C5D1E0',
    accent: '#E58A3C',
    inputBorder: '#3F4E65',
    greenBg: '#1F3D2B',
    greenBorder: '#2E6343'
  };

  // Agrupar items por establecimiento (proveedorId) para optimizar flete compartido
  const gruposPorProveedor = items.reduce((acc, item) => {
    const pid = item.proveedorId || 'general';
    if (!acc[pid]) {
      acc[pid] = {
        proveedorId: pid,
        empresa: item.empresa || 'Establecimiento Afiliado Wert',
        municipio: item.municipio || 'Tuxtla Guti\u00E9rrez, Chiapas',
        productos: [],
        pesoTotalKg: 0,
        subtotalGrupo: 0,
        requiereEntregaObra: false
      };
    }
    acc[pid].productos.push(item);
    acc[pid].pesoTotalKg += (Number(item.pesoKg) || 0) * (Number(item.cantidad) || 1);
    acc[pid].subtotalGrupo += Number(item.subtotal) || 0;
    if (item.modoEntrega !== 'retiro_tienda') {
      acc[pid].requiereEntregaObra = true;
    }
    return acc;
  }, {});

  const listaGrupos = Object.values(gruposPorProveedor);

  // Buscar productos del mismo establecimiento que no estén aún en el carrito para aprovechar el flete
  useEffect(() => {
    async function cargarSugerenciasMismoLocal() {
      const idsProveedores = [...new Set(items.map((i) => i.proveedorId).filter(Boolean))];
      if (idsProveedores.length === 0) {
        setSugerencias([]);
        return;
      }

      const idsYaEnCarrito = new Set(items.map((i) => i.productoId));

      const { data, error } = await supabase
        .from('productos')
        .select('id, id_arrendador, nombre, tipo_operacion, categoria_obra, unidad_venta, precio_dia, peso_kg, foto_url')
        .in('id_arrendador', idsProveedores)
        .or('pausado.is.null,pausado.eq.false')
        .or('activo.is.null,activo.eq.true')
        .limit(12);

      if (!error && data) {
        const filtrados = data.filter((p) => !idsYaEnCarrito.has(p.id)).slice(0, 4);
        setSugerencias(filtrados);
      }
    }

    cargarSugerenciasMismoLocal();
  }, [items]);

  const agregarSugerenciaRapida = (prod) => {
    const esVenta = prod.tipo_operacion === 'venta';
    const precio = Number(prod.precio_dia || 0);
    const grupoExistente = gruposPorProveedor[prod.id_arrendador];
    agregarItem({
      productoId: prod.id,
      proveedorId: prod.id_arrendador,
      nombreEquipo: prod.nombre,
      empresa: grupoExistente?.empresa || 'Mismo Establecimiento',
      municipio: grupoExistente?.municipio || 'Tuxtla Guti\u00E9rrez, Chiapas',
      tipoOperacion: prod.tipo_operacion || 'renta',
      unidadVenta: prod.unidad_venta || 'dia',
      modalidad: esVenta ? (prod.unidad_venta || 'unidad') : 'dia',
      cantidad: 1,
      precioUnitario: precio,
      subtotal: precio,
      pesoKg: Number(prod.peso_kg) || 25,
      modoEntrega: 'obra',
      detallesTiempo: esVenta ? `1 ${prod.unidad_venta || 'unidad'}` : '1 d\u00EDa de renta'
    });
  };

  const continuarACheckoutConsolidado = () => {
    if (items.length === 0) return;
    const resumenNombres = items.map((i) => `${i.cantidad}x ${i.nombreEquipo}`).join(' + ');
    const primerGrupo = listaGrupos[0];

    navigate('/checkout/flete', {
      state: {
        productoId: items[0].productoId,
        proveedorId: primerGrupo?.proveedorId || null,
        nombreEquipo: resumenNombres,
        empresa: primerGrupo?.empresa || 'Pedido Consolidado Wert',
        costoRenta: subtotalGeneral,
        detallesTiempo: items.map((i) => `${i.nombreEquipo}: ${i.detallesTiempo}`).join(' | '),
        municipio: primerGrupo?.municipio || 'Tuxtla Guti\u00E9rrez, Chiapas',
        carritoItems: items
      }
    });
  };

  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '90vh', color: colors.textMain, fontFamily: 'Arial, sans-serif', padding: '30px 16px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '1040px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '22px' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 'bold' }}>{"\uD83D\uDED2"} Carrito de Obra y Log\u00EDstica Compartida</h1>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: colors.textSecondary }}>
              Combina equipo menor, maquinaria y materiales del mismo establecimiento para aprovechar un solo viaje de flete.
            </p>
          </div>
          <Link to="/" style={{ color: colors.accent, textDecoration: 'none', fontWeight: 'bold', fontSize: '14px' }}>
            {"\u2190"} Seguir agregando al carrito
          </Link>
        </div>

        {items.length === 0 ? (
          <div style={{ backgroundColor: colors.card, border: `1px dashed ${colors.inputBorder}`, borderRadius: '10px', padding: '50px 20px', textAlign: 'center' }}>
            <p style={{ fontSize: '18px', margin: '0 0 8px 0' }}>Tu carrito de obra est\u00E1 vac\u00EDo</p>
            <p style={{ fontSize: '14px', color: colors.textSecondary, margin: '0 0 20px 0' }}>
              Agrega rotomartillos, bailarinas, maquinaria o materiales de construcci\u00F3n para cotizar en una sola orden.
            </p>
            <Link to="/" style={{ display: 'inline-block', backgroundColor: colors.accent, color: '#1A2332', padding: '12px 24px', borderRadius: '6px', fontWeight: 'bold', textDecoration: 'none' }}>
              Explorar Cat\u00E1logo
            </Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', alignItems: 'start' }}>
            {/* Columna izquierda: Grupos por Establecimiento */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {listaGrupos.map((grupo) => {
                const cabeEnPickup = grupo.pesoTotalKg <= CAPACIDAD_PICKUP_KG;
                const pesoLibre = Math.max(0, CAPACIDAD_PICKUP_KG - grupo.pesoTotalKg);

                return (
                  <div key={grupo.proveedorId} style={{ backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, borderRadius: '10px', padding: '18px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderBottom: `1px solid ${colors.inputBorder}`, paddingBottom: '10px', marginBottom: '12px' }}>
                      <div>
                        <span style={{ fontSize: '12px', color: colors.accent, fontWeight: 'bold', textTransform: 'uppercase' }}>
                          Establecimiento / Proveedor
                        </span>
                        <h3 style={{ margin: '2px 0 0 0', fontSize: '16px' }}>{grupo.empresa}</h3>
                      </div>
                      <span style={{ fontSize: '12px', backgroundColor: colors.cardInner, padding: '4px 10px', borderRadius: '12px', border: `1px solid ${colors.inputBorder}` }}>
                        Peso acumulado: <strong>{grupo.pesoTotalKg.toLocaleString('es-MX')} kg</strong>
                      </span>
                    </div>

                    {/* Barra inteligente de aprovechamiento de flete */}
                    {grupo.requiereEntregaObra && (
                      <div style={{ backgroundColor: cabeEnPickup ? colors.greenBg : colors.cardInner, border: `1px solid ${cabeEnPickup ? colors.greenBorder : colors.inputBorder}`, borderRadius: '6px', padding: '10px 12px', marginBottom: '14px', fontSize: '12px' }}>
                        {cabeEnPickup ? (
                          <span>
                            {"\uD83D\uDE9A"} <strong>Flete Ligero (Pickup / Estaquitas):</strong> Todav\u00EDa tienes <strong>{pesoLibre.toLocaleString('es-MX')} kg libres</strong> de capacidad en este mismo viaje sin pagar otro flete.
                          </span>
                        ) : (
                          <span>
                            {"\uD83D\uDE9B"} <strong>Unidad Pesada / Volteo:</strong> Por el peso total ({grupo.pesoTotalKg.toLocaleString('es-MX')} kg), este env\u00EDo se asignar\u00E1 a volteo o cama baja.
                          </span>
                        )}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {grupo.productos.map((item) => (
                        <div key={item.clave} style={{ backgroundColor: colors.cardInner, padding: '12px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                          <div>
                            <p style={{ margin: '0 0 4px 0', fontWeight: 'bold', fontSize: '14px' }}>{item.nombreEquipo}</p>
                            <p style={{ margin: 0, fontSize: '12px', color: colors.textSecondary }}>
                              {item.detallesTiempo} • {item.modoEntrega === 'retiro_tienda' ? '\uD83C\uDFEA Retiro con C\u00F3digo en Tienda/Banco' : '\uD83D\uDE9A Entrega en Obra'}
                            </p>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p style={{ margin: '0 0 4px 0', fontWeight: 'bold', color: colors.accent, fontSize: '15px' }}>
                              ${Number(item.subtotal || 0).toLocaleString('es-MX')} MXN
                            </p>
                            <button type="button" onClick={() => eliminarItem(item.clave)} style={{ background: 'none', border: 'none', color: '#FF7B7B', fontSize: '12px', cursor: 'pointer', padding: 0 }}>
                              Quitar
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Sugerencias del mismo establecimiento para aprovechar flete */}
              {sugerencias.length > 0 && (
                <div style={{ backgroundColor: colors.cardInner, border: `1px solid ${colors.accent}`, borderRadius: '10px', padding: '18px' }}>
                  <h3 style={{ margin: '0 0 6px 0', color: colors.accent, fontSize: '15px' }}>
                    {"\u26A1"} Aprovecha este mismo flete — Agrega m\u00E1s del mismo local
                  </h3>
                  <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: colors.textSecondary }}>
                    Estos equipos o materiales est\u00E1n en el mismo establecimiento y pueden viajar juntos:
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                    {sugerencias.map((sug) => (
                      <div key={sug.id} style={{ backgroundColor: colors.card, padding: '10px', borderRadius: '6px', border: `1px solid ${colors.inputBorder}`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                        <div>
                          <p style={{ margin: '0 0 4px 0', fontSize: '13px', fontWeight: 'bold' }}>{sug.nombre}</p>
                          <span style={{ fontSize: '12px', color: colors.accent, fontWeight: 'bold' }}>
                            ${Number(sug.precio_dia || 0).toLocaleString('es-MX')} MXN / {sug.unidad_venta || 'd\u00EDa'}
                          </span>
                        </div>
                        <button type="button" onClick={() => agregarSugerenciaRapida(sug)} style={{ minHeight: '34px', backgroundColor: colors.accent, color: '#1A2332', border: 'none', borderRadius: '4px', fontWeight: 'bold', fontSize: '12px', cursor: 'pointer' }}>
                          + Sumar al viaje
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Columna derecha: Resumen de pago consolidado */}
            <div style={{ backgroundColor: colors.card, border: `1px solid ${colors.inputBorder}`, borderRadius: '10px', padding: '22px' }}>
              <h3 style={{ margin: '0 0 14px 0', fontSize: '17px' }}>Resumen de Orden Consolidada</h3>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '14px', color: colors.textSecondary }}>
                <span>Establecimientos involucrados:</span>
                <strong style={{ color: colors.textMain }}>{listaGrupos.length}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '14px', fontSize: '14px', color: colors.textSecondary }}>
                <span>Subtotal Equipos / Materiales:</span>
                <strong style={{ color: colors.accent, fontSize: '18px' }}>${subtotalGeneral.toLocaleString('es-MX')} MXN</strong>
              </div>
              <p style={{ fontSize: '12px', color: colors.textSecondary, lineHeight: '1.4', margin: '0 0 16px 0' }}>
                En el siguiente paso confirmar\u00E1s si recoges en tienda/banco con c\u00F3digo o si env\u00EDas flete ligero/volteo a tu obra con tiempo estimado de llegada.
              </p>
              <button type="button" onClick={continuarACheckoutConsolidado} style={{ width: '100%', minHeight: '48px', backgroundColor: colors.accent, color: '#1A2332', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '15px', cursor: 'pointer', marginBottom: '10px' }}>
                {"\uD83D\uDD12"} Continuar a Log\u00EDstica y Pago SPEI {"\u2192"}
              </button>
              <button type="button" onClick={vaciarCarrito} style={{ width: '100%', minHeight: '38px', backgroundColor: 'transparent', color: colors.textSecondary, border: `1px solid ${colors.inputBorder}`, borderRadius: '6px', fontSize: '13px', cursor: 'pointer' }}>
                Vaciar Carrito
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}