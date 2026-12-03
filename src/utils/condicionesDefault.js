export const CONDICIONES_DEFAULT = {
  hora: {
    mantenimiento: 'Arrendador cubre mantenimiento y fallas mec\u00E1nicas normales. Cliente responde por da\u00F1os por mal uso o negligencia.',
    transporte: 'Traslado local incluido o cotizado en orden; entrega y recepci\u00F3n inmediata en sitio.',
    operacion_combustible: 'Incluye operador del arrendador y combustible para las horas contratadas.',
    seguros_resguardo: 'Cliente garantiza acceso seguro en obra y responde por da\u00F1os a terceros por indicaciones de maniobra.',
    reemplazo_subarriendo: 'Uso exclusivo en la obra registrada. Prohibido subarrendar o trasladar sin autorizaci\u00F3n escrita.',
    notas_extra: ''
  },
  dia: {
    mantenimiento: 'Arrendador asume mantenimiento preventivo y fallas t\u00E9cnicas; Cliente realiza revisi\u00F3n diaria de fluidos/limpieza y cubre da\u00F1os por negligencia.',
    transporte: 'Flete y maniobras de carga/descarga a cargo del Cliente (cotizado en paso siguiente). Devoluci\u00F3n limpia.',
    operacion_combustible: 'Operador certificado y combustible (di\u00E9sel/gasolina) a cargo del Cliente, salvo acuerdo distinto.',
    seguros_resguardo: 'Cliente asume resguardo nocturno en obra, robo, p\u00E9rdida y deducibles durante el periodo de posesi\u00F3n.',
    reemplazo_subarriendo: 'Reemplazo por falla sujeto a disponibilidad. Prohibido subarrendar o cambiar de frente de obra sin aviso escrito.',
    notas_extra: ''
  },
  mes: {
    mantenimiento: 'Mantenimiento preventivo programado por Arrendador (con acceso en obra); cuidado diario, engrase y da\u00F1os por mal uso a cargo del Cliente.',
    transporte: 'Flete ida y vuelta + maniobras por cuenta del Cliente. Entrega y devoluci\u00F3n con acta de hor\u00F3metro e inspecci\u00F3n.',
    operacion_combustible: 'Operador certificado, combustible y consumibles diarios por cuenta del Cliente.',
    seguros_resguardo: 'Cliente obligado a vigilancia 24/7 en obra, p\u00F3liza/responsabilidad civil y cobertura contra robo o da\u00F1os.',
    reemplazo_subarriendo: 'Equipo sustituto aplicable seg\u00FAn disponibilidad en patio. Estrictamente prohibido el subarrendamiento a terceros.',
    notas_extra: ''
  }
};

export const CLAUSULA_PAGOS_WERT =
  'Gestionado 100% por Industrias Wert: custodia SPEI de dep\u00F3sito y renta, liberaci\u00F3n al arrendador contra entrega conforme, recargos por mora/extensi\u00F3n de plazo y emisi\u00F3n/gesti\u00F3n de comprobantes fiscales (CFDI).';

export function normalizarCondiciones(raw) {
  const base = JSON.parse(JSON.stringify(CONDICIONES_DEFAULT));
  if (!raw || typeof raw !== 'object') return base;
  for (const mod of ['hora', 'dia', 'mes']) {
    if (raw[mod] && typeof raw[mod] === 'object') {
      base[mod] = { ...base[mod], ...raw[mod] };
    }
  }
  return base;
}