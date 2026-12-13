import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';

const LIMITE_EFECTIVO_MXN = 3000;

export default function CheckoutPago() {
  const location = useLocation();
  const navigate = useNavigate();

  const datosPrevios = useMemo(() => {
    if (location.state) {
      sessionStorage.setItem('wert_checkout_cache', JSON.stringify(location.state));
      return location.state;
    }
    try {
      const guardado = sessionStorage.getItem('wert_checkout_cache');
      return guardado ? JSON.parse(guardado) : {};
    } catch {
      return {};
    }
  }, [location.state]);

  const nombreEquipo = datosPrevios.nombreEquipo || 'Orden de Obra';
  const empresa = datosPrevios.empresa || 'Establecimiento Afiliado Wert';
  const proveedorId = datosPrevios.proveedorId || null;
  const ordenPadreId = datosPrevios.ordenPadreId || null;
  const esExtension = Boolean(datosPrevios.esExtension);
  const municipioObra = datosPrevios.municipio || 'Tuxtla Guti\u00E9rrez, Chiapas';
  const tipoFlete = datosPrevios.tipoFlete || 'ligero_pickup';
  const costoRenta = Number(datosPrevios.costoRenta) || 0;
  const costoFlete = Number(datosPrevios.costoFlete) || 0;
  const subtotalBase = costoRenta + costoFlete;

  const elegibleEfectivo = subtotalBase > 0 && subtotalBase <= LIMITE_EFECTIVO_MXN && tipoFlete !== 'plataforma';

  const [metodoPago, setMetodoPago] = useState('spei');
  const [user, setUser] = useState(null);
  const [procesando, setProcesando] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [copiadoClabe, setCopiadoClabe] = useState(false);
  const [copiadoReferencia, setCopiadoReferencia] = useState(false);

  const [requiereFactura, setRequiereFactura] = useState(false);
  const [rfcFiscal, setRfcFiscal] = useState('');
  const [razonSocialFiscal, setRazonSocialFiscal] = useState('');
  const [regimenFiscal, setRegimenFiscal] = useState('601');
  const [codigoPostalFiscal, setCodigoPostalFiscal] = useState('');
  const [usoCfdi, setUsoCfdi] = useState('G03');

  const clabeBancaria = '646180157042891035';
  const titularConcentrador = 'Industrias Wert Operaciones S.A.P.I.';
  const bancoConcentrador = 'STP / Sistema de Custodia';

  const [folioRastreo] = useState(() => `WERT-${Math.floor(100000 + Math.random() * 900000)}`);
  const [pinEntrega] = useState(() => `${Math.floor(100000 + Math.random() * 900000)}`);

  const calculoFinanciero = useMemo(() => {
    const subtotalServicio = costoRenta + costoFlete;
    let tarifaFija = 0;
    let porcentajeComision = 0;
    let comisionVariable = 0;

    if (subtotalServicio <= 5000) {
      tarifaFija = esExtension ? 0 : 40.00;
    } else if (subtotalServicio <= 30000) {
      porcentajeComision = ordenPadreId ? 4.50 : 8.50;
      comisionVariable = Math.round((subtotalServicio * (porcentajeComision / 100)) * 100) / 100;
    } else {
      porcentajeComision = 3.50;
      comisionVariable = Math.min(Math.round((subtotalServicio * 0.035) * 100) / 100, 5000.00);
    }

    const comisionTotalWert = tarifaFija + comisionVariable;
    const netoProveedor = subtotalServicio - comisionTotalWert;
    const ivaCalculado = requiereFactura ? Math.round(subtotalServicio * 0.16 * 100) / 100 : 0;
    const totalGarantia = subtotalServicio + ivaCalculado;

    return {
      subtotalServicio,
      tarifaFija,
      porcentajeComision,
      comisionTotalWert,
      netoProveedor,
      ivaCalculado,
      totalGarantia
    };
  }, [costoRenta, costoFlete, esExtension, ordenPadreId, requiereFactura]);

  const colors = {
    bg: '#202B3C',
    card: '#2A374A',
    cardInner: '#1A2332',
    textMain: '#F4EFE6',
    textSecondary: '#C5D1E0',
    accent: '#E58A3C',
    border: '#3F4E65',
    successBg: '#1F3D2B',
    successBorder: '#2E6343',
    errorBg: '#442226',
    errorBorder: '#77333B',
    goldText: '#F7D070'
  };

  useEffect(() => {
    async function verificarAutenticacion() {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) {
        navigate('/registro-general?redirect=/checkout/pago');
        return;
      }
      setUser(authUser);
    }
    verificarAutenticacion();
  }, [navigate]);

  const copiarPortapapeles = async (texto, setEstado) => {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado(true);
      setTimeout(() => setEstado(false), 2500);
    } catch {
      setEstado(true);
      setTimeout(() => setEstado(false), 2500);
    }
  };

  const handleConfirmarOrden = async () => {
    if (!user) {
      setErrorMsg('Debes iniciar sesi\u00F3n para confirmar la orden.');
      return;
    }
    if (!proveedorId) {
      setErrorMsg('No se detect\u00F3 el establecimiento proveedor. Vuelve al cat\u00E1logo.');
      return;
    }
    if (proveedorId === user.id) {
      setErrorMsg('No puedes generar una orden sobre tu propio inventario.');
      return;
    }
    if (requiereFactura && (!rfcFiscal.trim() || !razonSocialFiscal.trim() || !codigoPostalFiscal.trim())) {
      setErrorMsg('Completa los datos fiscales obligatorios para CFDI.');
      return;
    }

    setProcesando(true);
    setErrorMsg(null);

    try {
      const nombreCliente = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Cliente Industrias Wert';
      const telefonoCliente = user.user_metadata?.telefono || user.phone || '9610000000';
      const esEfectivo = metodoPago === 'efectivo' && elegibleEfectivo;

      const { error: ordenError } = await supabase
        .from('ordenes_servicio')
        .insert({
          cliente_id: user.id,
          proveedor_id: proveedorId,
          orden_padre_id: ordenPadreId,
          es_extension: esExtension,
          equipo_nombre: `${nombreEquipo} [${esEfectivo ? 'EFECTIVO' : 'SPEI'}]`,
          municipio_entrega: municipioObra,
          cliente_nombre: nombreCliente,
          cliente_telefono: telefonoCliente,
          tipo_flete: tipoFlete,
          codigo_entrega_final: `${folioRastreo} | PIN:${pinEntrega}`,
          estado: esEfectivo ? 'Confirmada (Efectivo en Sitio)' : 'Pendiente',
          custodia_actual: esEfectivo ? 'Efectivo Contra Entrega' : 'Custodia SPEI Wert',
          monto_total: calculoFinanciero.totalGarantia,
          comision_wert_porcentaje: calculoFinanciero.porcentajeComision,
          monto_comision_wert: calculoFinanciero.comisionTotalWert,
          monto_neto_proveedor: calculoFinanciero.netoProveedor,
          requiere_factura: requiereFactura,
          iva: calculoFinanciero.ivaCalculado,
          rfc_fiscal: requiereFactura ? rfcFiscal.trim().toUpperCase() : null,
          razon_social_fiscal: requiereFactura ? razonSocialFiscal.trim() : null,
          regimen_fiscal: requiereFactura ? regimenFiscal : null,
          cp_fiscal: requiereFactura ? codigoPostalFiscal.trim() : null,
          uso_cfdi: requiereFactura ? usoCfdi : null
        });

      if (ordenError) throw ordenError;

      sessionStorage.removeItem('wert_checkout_cache');

      // Notificación al Cliente + Notificación directa al Proveedor/Banco
      await supabase.from('notificaciones').insert([
        {
          usuario_id: user.id,
          titulo: esEfectivo ? `C\u00F3digo de Retiro/Entrega: ${pinEntrega}` : `Folio SPEI Generado: ${folioRastreo}`,
          mensaje: esEfectivo
            ? `Tu orden (${nombreEquipo}) por $${calculoFinanciero.totalGarantia.toLocaleString('es-MX')} MXN est\u00E1 confirmada en efectivo. Muestra el PIN ${pinEntrega} al recibir o recoger.`
            : `Realiza la transferencia SPEI por $${calculoFinanciero.totalGarantia.toLocaleString('es-MX')} MXN con referencia ${folioRastreo}. Tu PIN de entrega es ${pinEntrega}.`,
          leido: false
        },
        {
          usuario_id: proveedorId,
          titulo: `\uD83D\uDD14 Nueva Orden Recibida (${folioRastreo})`,
          mensaje: `Solicitud de ${nombreEquipo} (${esEfectivo ? 'Pago en efectivo contra entrega' : 'Pago SPEI en proceso'}). C\u00F3digo de validaci\u00F3n de cliente: ${pinEntrega}.`,
          leido: false
        }
      ]);

      navigate('/mis-movimientos');
    } catch (err) {
      console.error('Fallo al formalizar orden:', err);
      setErrorMsg(`No se pudo procesar la orden: ${err.message || 'Error de persistencia.'}`);
      setProcesando(false);
    }
  };

  return (
    <div style={{ backgroundColor: colors.bg, minHeight: '100vh', color: colors.textMain, fontFamily: 'Arial, sans-serif', padding: '30px 16px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: '640px', margin: '0 auto' }}>
        <p style={{ fontSize: '14px', color: colors.textSecondary, marginBottom: '20px' }}>
          <Link to="/checkout/flete" style={{ color: colors.accent, textDecoration: 'none', fontWeight: 'bold' }}>
            {"\u2190"} Cambiar Log\u00EDstica / Flete
          </Link>
        </p>

        <div style={{ backgroundColor: colors.card, border: `1px solid ${colors.border}`, borderRadius: '10px', padding: '24px' }}>
          <h1 style={{ margin: '0 0 6px 0', fontSize: '22px', fontWeight: 'bold' }}>
            {"\uD83D\uDCB3"} Paso 2: M\u00E9todo de Pago y C\u00F3digo de Validaci\u00F3n
          </h1>
          <p style={{ margin: '0 0 18px 0', fontSize: '13px', color: colors.textSecondary }}>
            Al confirmar se generar\u00E1 tu <strong>PIN de 6 d\u00EDgitos ({pinEntrega})</strong> para validar la carga o entrega con evidencia fotogr\u00E1fica.
          </p>

          {errorMsg && (
            <div style={{ backgroundColor: colors.errorBg, border: `1px solid ${colors.errorBorder}`, color: colors.textMain, padding: '12px', borderRadius: '6px', fontSize: '13px', marginBottom: '16px' }}>
              {"\u26A0\uFE0F"} {errorMsg}
            </div>
          )}

          {/* SELECTOR DE 3 MÉTODOS DE PAGO */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: colors.textSecondary, marginBottom: '8px', textTransform: 'uppercase', fontWeight: 'bold' }}>
              Selecciona M\u00E9todo de Pago:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px' }}>
              {/* 1. SPEI */}
              <div
                onClick={() => setMetodoPago('spei')}
                style={{
                  backgroundColor: metodoPago === 'spei' ? colors.cardInner : colors.bg,
                  border: `2px solid ${metodoPago === 'spei' ? colors.accent : colors.border}`,
                  padding: '12px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontWeight: 'bold', fontSize: '14px', color: colors.textMain }}>{"\uD83C\uDFE6"} Transferencia SPEI</div>
                <div style={{ fontSize: '11px', color: '#34D399', marginTop: '3px' }}>Custodia 100% garantizada</div>
              </div>

              {/* 2. EFECTIVO (SOLO PEDIDOS PEQUEÑOS <= $3,000 MXN) */}
              <div
                onClick={() => elegibleEfectivo && setMetodoPago('efectivo')}
                style={{
                  backgroundColor: metodoPago === 'efectivo' ? colors.cardInner : colors.bg,
                  border: elegibleEfectivo
                    ? `2px solid ${metodoPago === 'efectivo' ? colors.accent : colors.border}`
                    : `1px dashed ${colors.border}`,
                  padding: '12px',
                  borderRadius: '8px',
                  cursor: elegibleEfectivo ? 'pointer' : 'not-allowed',
                  opacity: elegibleEfectivo ? 1 : 0.55,
                  textAlign: 'center'
                }}
              >
                <div style={{ fontWeight: 'bold', fontSize: '14px', color: colors.textMain }}>{"\uD83D\uDCB5"} Efectivo en Sitio</div>
                <div style={{ fontSize: '11px', color: elegibleEfectivo ? '#7EE787' : colors.textSecondary, marginTop: '3px' }}>
                  {elegibleEfectivo ? 'Disponible (Orden \u2264 $3,000)' : 'Solo en pedidos \u2264 $3,000'}
                </div>
              </div>

              {/* 3. TARJETA DE CRÉDITO / DÉBITO (FUTURO) */}
              <div
                style={{
                  backgroundColor: colors.bg,
                  border: `1px dashed ${colors.border}`,
                  padding: '12px',
                  borderRadius: '8px',
                  opacity: 0.6,
                  cursor: 'not-allowed',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontWeight: 'bold', fontSize: '14px', color: colors.textSecondary }}>{"\uD83D\uDCB3"} Tarjeta Cr\u00E9dito</div>
                <div style={{ fontSize: '10px', color: colors.goldText, marginTop: '3px', fontWeight: 'bold' }}>
                  {"\u23F3"} PR\u00D3XIMAMENTE
                </div>
              </div>
            </div>
          </div>

          {/* RESUMEN FINANCIERO */}
          <div style={{ backgroundColor: colors.cardInner, padding: '18px', borderRadius: '8px', marginBottom: '20px', border: `1px solid ${colors.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '14px' }}>
              <span style={{ color: colors.textSecondary }}>Concepto:</span>
              <strong style={{ color: colors.textMain, textAlign: 'right', maxWidth: '65%' }}>{nombreEquipo}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '14px' }}>
              <span style={{ color: colors.textSecondary }}>Establecimiento:</span>
              <span>{empresa}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '14px' }}>
              <span style={{ color: colors.textSecondary }}>Subtotal equipo/material:</span>
              <span>${costoRenta.toLocaleString('es-MX')} MXN</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '14px' }}>
              <span style={{ color: colors.textSecondary }}>Flete / Log\u00EDstica:</span>
              <span>${costoFlete.toLocaleString('es-MX')} MXN</span>
            </div>
            {requiereFactura && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '14px' }}>
                <span style={{ color: colors.textSecondary }}>IVA (16%):</span>
                <span>${calculoFinanciero.ivaCalculado.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN</span>
              </div>
            )}
            <hr style={{ border: `0.5px solid ${colors.border}`, margin: '10px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 'bold', fontSize: '15px' }}>Total a Pagar:</span>
              <span style={{ fontWeight: 'bold', color: colors.accent, fontSize: '22px' }}>
                ${calculoFinanciero.totalGarantia.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
              </span>
            </div>
          </div>

          {/* CFDI 4.0 */}
          <div style={{ backgroundColor: colors.cardInner, padding: '14px', borderRadius: '8px', border: `1px solid ${colors.border}`, marginBottom: '18px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>
              <input type="checkbox" checked={requiereFactura} onChange={(e) => setRequiereFactura(e.target.checked)} style={{ width: '17px', height: '17px', accentColor: colors.accent }} />
              Requiere Factura Fiscal (CFDI 4.0) (+16% IVA)
            </label>

            {requiereFactura && (
              <div style={{ marginTop: '12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div style={{ gridColumn: 'span 2' }}>
                  <input type="text" placeholder="Raz\u00F3n Social" value={razonSocialFiscal} onChange={(e) => setRazonSocialFiscal(e.target.value)} style={{ width: '100%', padding: '8px', backgroundColor: colors.bg, border: `1px solid ${colors.border}`, borderRadius: '4px', color: '#FFF', boxSizing: 'border-box', fontSize: '13px' }} />
                </div>
                <input type="text" maxLength={13} placeholder="RFC" value={rfcFiscal} onChange={(e) => setRfcFiscal(e.target.value.toUpperCase())} style={{ width: '100%', padding: '8px', backgroundColor: colors.bg, border: `1px solid ${colors.border}`, borderRadius: '4px', color: '#FFF', boxSizing: 'border-box', fontSize: '13px' }} />
                <input type="text" maxLength={5} placeholder="C\u00F3digo Postal" value={codigoPostalFiscal} onChange={(e) => setCodigoPostalFiscal(e.target.value)} style={{ width: '100%', padding: '8px', backgroundColor: colors.bg, border: `1px solid ${colors.border}`, borderRadius: '4px', color: '#FFF', boxSizing: 'border-box', fontSize: '13px' }} />
                <select value={regimenFiscal} onChange={(e) => setRegimenFiscal(e.target.value)} style={{ width: '100%', padding: '8px', backgroundColor: colors.bg, border: `1px solid ${colors.border}`, borderRadius: '4px', color: '#FFF', fontSize: '12px' }}>
                  <option value="601">601 - Personas Morales</option>
                  <option value="612">612 - Actividad Empresarial</option>
                  <option value="626">626 - RESICO</option>
                </select>
                <select value={usoCfdi} onChange={(e) => setUsoCfdi(e.target.value)} style={{ width: '100%', padding: '8px', backgroundColor: colors.bg, border: `1px solid ${colors.border}`, borderRadius: '4px', color: '#FFF', fontSize: '12px' }}>
                  <option value="G03">G03 - Gastos en general</option>
                  <option value="I08">I08 - Maquinaria y equipo</option>
                </select>
              </div>
            )}
          </div>

          {/* INSTRUCCIONES SEGÚN MÉTODO ELEGIDO */}
          {metodoPago === 'spei' ? (
            <div style={{ padding: '16px', backgroundColor: colors.cardInner, borderRadius: '8px', border: `1px solid ${colors.accent}`, marginBottom: '18px' }}>
              <p style={{ margin: '0 0 10px 0', fontSize: '13px', color: colors.goldText, fontWeight: 'bold', textAlign: 'center' }}>
                {"\uD83C\uDFE6"} Transferencia SPEI en Custodia
              </p>
              <div style={{ marginBottom: '10px' }}>
                <span style={{ fontSize: '11px', color: colors.textSecondary, display: 'block', marginBottom: '4px' }}>CLABE Interbancaria ({bancoConcentrador}):</span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input readOnly value={clabeBancaria} style={{ flex: 1, minHeight: '40px', backgroundColor: colors.bg, border: `1px solid ${colors.border}`, borderRadius: '6px', color: colors.textMain, fontWeight: 'bold', textAlign: 'center', fontFamily: 'monospace' }} />
                  <button type="button" onClick={() => copiarPortapapeles(clabeBancaria, setCopiadoClabe)} style={{ minHeight: '40px', padding: '0 12px', backgroundColor: colors.card, border: `1px solid ${colors.border}`, color: colors.textMain, borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>
                    {copiadoClabe ? '\u2713 Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>
              <div>
                <span style={{ fontSize: '11px', color: colors.accent, display: 'block', marginBottom: '4px', fontWeight: 'bold' }}>Referencia / Concepto:</span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input readOnly value={folioRastreo} style={{ flex: 1, minHeight: '40px', backgroundColor: colors.bg, border: `1px solid ${colors.accent}`, borderRadius: '6px', color: colors.accent, fontWeight: 'bold', textAlign: 'center', fontFamily: 'monospace' }} />
                  <button type="button" onClick={() => copiarPortapapeles(folioRastreo, setCopiadoReferencia)} style={{ minHeight: '40px', padding: '0 12px', backgroundColor: colors.card, border: `1px solid ${colors.border}`, color: colors.textMain, borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>
                    {copiadoReferencia ? '\u2713 Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>
              <p style={{ margin: '10px 0 0 0', fontSize: '11px', color: colors.textSecondary, textAlign: 'center' }}>
                Titular: <strong>{titularConcentrador}</strong>
              </p>
            </div>
          ) : (
            <div style={{ padding: '16px', backgroundColor: colors.successBg, borderRadius: '8px', border: `1px solid ${colors.successBorder}`, marginBottom: '18px' }}>
              <p style={{ margin: '0 0 6px 0', fontSize: '14px', color: '#7EE787', fontWeight: 'bold' }}>
                {"\uD83D\uDCB5"} Pago en Efectivo Contra Entrega / Retiro Autorizado
              </p>
              <p style={{ margin: 0, fontSize: '12px', color: colors.textMain, lineHeight: '1.45' }}>
                Liquidar\u00E1s <strong>${calculoFinanciero.totalGarantia.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN</strong> en efectivo al momento de recibir en obra o recoger en tienda/banco. Deber\u00E1s dictar tu <strong>PIN de 6 d\u00EDgitos ({pinEntrega})</strong> para que el encargado capture la foto de evidencia y cierre la orden.
              </p>
            </div>
          )}

          <button type="button" onClick={handleConfirmarOrden} disabled={procesando} style={{ width: '100%', minHeight: '48px', backgroundColor: colors.accent, color: '#1A2332', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '15px', cursor: procesando ? 'not-allowed' : 'pointer' }}>
            {procesando
              ? '\u23F3 Generando Orden y C\u00F3digo...'
              : metodoPago === 'efectivo'
              ? `\u2705 Confirmar en Efectivo y Obtener PIN (${pinEntrega})`
              : `\u2705 Confirmar con Folio SPEI (${folioRastreo})`}
          </button>
        </div>
      </div>
    </div>
  );
}