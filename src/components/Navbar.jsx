import { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';
import { useCarrito } from '../context/CarritoContext';

export default function Navbar() {
  const [user, setUser] = useState(null);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [subInventarioAbierto, setSubInventarioAbierto] = useState(false);
  const [conteoNoLeidas, setConteoNoLeidas] = useState(0);
  const [busqueda, setBusqueda] = useState('');

  const { totalItems } = useCarrito();
  const menuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleClickAfuera(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuAbierto(false);
      }
    }
    document.addEventListener('mousedown', handleClickAfuera);
    return () => document.removeEventListener('mousedown', handleClickAfuera);
  }, []);

  useEffect(() => {
    let canalNotificaciones = null;

    async function sincronizarSesion(usuarioActual) {
      setUser(usuarioActual);
      if (usuarioActual) {
        cargarConteoNotificaciones(usuarioActual.id);
        if (!canalNotificaciones) {
          canalNotificaciones = suscribirNotificaciones(usuarioActual.id);
        }
      } else {
        setConteoNoLeidas(0);
        setMenuAbierto(false);
        if (canalNotificaciones) {
          supabase.removeChannel(canalNotificaciones);
          canalNotificaciones = null;
        }
      }
    }

    supabase.auth.getUser().then(({ data: { user: activeUser } }) => {
      sincronizarSesion(activeUser ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      sincronizarSesion(session?.user ?? null);
    });

    return () => {
      subscription.unsubscribe();
      if (canalNotificaciones) {
        supabase.removeChannel(canalNotificaciones);
      }
    };
  }, []);

  const cargarConteoNotificaciones = async (userId) => {
    try {
      const { count, error } = await supabase
        .from('notificaciones')
        .select('*', { count: 'exact', head: true })
        .eq('usuario_id', userId)
        .eq('leido', false);
      if (!error && count !== null) setConteoNoLeidas(count);
    } catch (err) {
      console.error('Error al cargar notificaciones:', err);
    }
  };

  const suscribirNotificaciones = (userId) => {
    try {
      const topicName = `notificaciones-reales-${userId}`;
      const canalExistente = supabase.getChannels().find((c) => c.topic === `realtime:${topicName}`);
      if (canalExistente) supabase.removeChannel(canalExistente);

      return supabase
        .channel(topicName)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notificaciones',
            filter: `usuario_id=eq.${userId}`
          },
          () => {
            cargarConteoNotificaciones(userId);
          }
        )
        .subscribe();
    } catch {
      return null;
    }
  };

  const handleProfileClick = () => {
    if (!user) {
      navigate('/registro-general');
    } else {
      setMenuAbierto((prev) => !prev);
    }
  };

  const handleAgregarClick = async (rutaExito) => {
    setMenuAbierto(false);
    if (!user) {
      navigate(`/registro-general?redirect=${encodeURIComponent(rutaExito)}`);
      return;
    }
    const { data } = await supabase
      .from('perfiles_proveedores')
      .select('id')
      .eq('usuario_id', user.id)
      .maybeSingle();

    if (data) {
      navigate(rutaExito);
    } else {
      navigate(`/registro-negocio?redirect=${encodeURIComponent(rutaExito)}`);
    }
  };

  const handleCerrarSesion = async () => {
    await supabase.auth.signOut();
    setMenuAbierto(false);
    navigate('/');
  };

  const handleBuscar = (e) => {
    e.preventDefault();
    if (!busqueda.trim()) {
      navigate('/');
      return;
    }
    navigate(`/?q=${encodeURIComponent(busqueda.trim())}`);
  };

  return (
    <header style={{ fontFamily: 'Arial, sans-serif' }}>
      <div style={{ backgroundColor: '#111', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', borderBottom: '1px solid #222', position: 'relative', zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <strong
            style={{ color: '#FFF', fontSize: '18px', cursor: 'pointer', letterSpacing: '1px', textTransform: 'uppercase' }}
            onClick={() => navigate('/')}
          >
            INDUSTRIAS WERT<span style={{ color: '#FAD02C' }}>.</span>
          </strong>
        </div>

        <form onSubmit={handleBuscar} style={{ flex: 1, minWidth: '220px', maxWidth: '500px', display: 'flex', gap: '8px' }}>
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar rotomartillo, retroexcavadora, grava, cemento..."
            style={{ width: '100%', padding: '7px 12px', borderRadius: '4px', border: '1px solid #333', backgroundColor: '#222', color: '#FFF', fontSize: '14px', outline: 'none' }}
          />
          <button type="submit" style={{ backgroundColor: '#FAD02C', color: '#000', border: 'none', padding: '7px 14px', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}>
            Buscar
          </button>
        </form>

        <div style={{ display: 'flex', alignItems: 'center', gap: '18px', position: 'relative' }} ref={menuRef}>
          {/* Carrito de Obra */}
          <div
            onClick={() => navigate('/carrito')}
            style={{ position: 'relative', cursor: 'pointer', fontSize: '19px', userSelect: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
            title="Carrito de Obra (Aprovecha tu flete)"
          >
            <span>{"\uD83D\uDED2"}</span>
            {totalItems > 0 && (
              <span style={{ position: 'absolute', top: '-6px', right: '-10px', backgroundColor: '#E58A3C', color: '#1A2332', borderRadius: '50%', padding: '2px 6px', fontSize: '11px', fontWeight: 'bold', lineHeight: '1' }}>
                {totalItems}
              </span>
            )}
          </div>

          {/* Notificaciones */}
          <div
            onClick={() => (user ? navigate('/notificaciones') : navigate('/registro-general'))}
            style={{ position: 'relative', cursor: 'pointer', fontSize: '18px', userSelect: 'none' }}
            title="Notificaciones"
          >
            {"\uD83D\uDD14"}
            {conteoNoLeidas > 0 && (
              <span style={{ position: 'absolute', top: '-6px', right: '-8px', backgroundColor: '#FF3B30', color: '#FFF', borderRadius: '50%', padding: '2px 6px', fontSize: '10px', fontWeight: 'bold', lineHeight: '1' }}>
                {conteoNoLeidas}
              </span>
            )}
          </div>

          {/* Perfil */}
          <div
            onClick={handleProfileClick}
            style={{ backgroundColor: '#0056b3', color: '#FFF', borderRadius: '50%', width: '32px', height: '32px', fontSize: '14px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', userSelect: 'none' }}
          >
            {user?.email ? user.email[0].toUpperCase() : '\uD83D\uDC64'}
          </div>

          {menuAbierto && user && (
            <div style={{ position: 'absolute', top: '45px', right: '0', backgroundColor: '#FFFFFF', borderRadius: '6px', boxShadow: '0 6px 18px rgba(0,0,0,0.28)', padding: '12px', width: '250px', display: 'flex', flexDirection: 'column', gap: '4px', zIndex: 101, border: '1px solid #ddd' }}>
              <div style={{ color: '#333', fontSize: '11px', borderBottom: '1px solid #eee', paddingBottom: '6px', marginBottom: '6px', wordBreak: 'break-all' }}>
                {"\uD83D\uDC64"} {user.email}
              </div>

              <button onClick={() => { setMenuAbierto(false); navigate('/mi-perfil'); }} style={{ background: 'none', border: 'none', textAlign: 'left', padding: '6px 8px', fontSize: '13px', color: '#333', cursor: 'pointer', borderRadius: '4px' }}>
                {"\u2699\uFE0F"} Mi Perfil
              </button>

              <button onClick={() => { setMenuAbierto(false); navigate('/mis-movimientos'); }} style={{ background: 'none', border: 'none', textAlign: 'left', padding: '6px 8px', fontSize: '13px', color: '#333', cursor: 'pointer', borderRadius: '4px' }}>
                {"\uD83D\uDCE6"} Mis Movimientos y Códigos
              </button>

              <div>
                <button
                  onClick={() => setSubInventarioAbierto((prev) => !prev)}
                  style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left', padding: '6px 8px', fontSize: '13px', color: '#333', cursor: 'pointer', borderRadius: '4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span>{"\uD83D\uDDC2\uFE0F"} Mi Inventario</span>
                  <span>{subInventarioAbierto ? '\u25B2' : '\u25BC'}</span>
                </button>

                {subInventarioAbierto && (
                  <div style={{ backgroundColor: '#f9f9f9', borderRadius: '4px', paddingLeft: '15px', display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px' }}>
                    <button onClick={() => { setMenuAbierto(false); navigate('/inventario/rentas'); }} style={{ background: 'none', border: 'none', textAlign: 'left', padding: '5px', fontSize: '12px', color: '#555', cursor: 'pointer' }}>• Equipo Pesado y Menor</button>
                    <button onClick={() => { setMenuAbierto(false); navigate('/inventario/fletes'); }} style={{ background: 'none', border: 'none', textAlign: 'left', padding: '5px', fontSize: '12px', color: '#555', cursor: 'pointer' }}>• Fletes y Unidades</button>
                    <button onClick={() => { setMenuAbierto(false); navigate('/inventario/bancos'); }} style={{ background: 'none', border: 'none', textAlign: 'left', padding: '5px', fontSize: '12px', color: '#555', cursor: 'pointer' }}>• Materiales y Bancos</button>
                  </div>
                )}
              </div>

              <div style={{ borderTop: '1px solid #eee', margin: '6px 0' }}></div>

              <button onClick={() => handleAgregarClick('/agregar/renta')} style={{ background: 'none', border: 'none', textAlign: 'left', padding: '6px 8px', fontSize: '13px', color: '#0056b3', cursor: 'pointer', fontWeight: 'bold' }}>
                {"\u2795"} Publicar Equipo (Pesado / Menor)
              </button>

              <button onClick={() => handleAgregarClick('/agregar/banco')} style={{ background: 'none', border: 'none', textAlign: 'left', padding: '6px 8px', fontSize: '13px', color: '#0056b3', cursor: 'pointer', fontWeight: 'bold' }}>
                {"\uD83E\uDDF1"} Publicar Material / Banco
              </button>

              <button onClick={() => handleAgregarClick('/agregar/flete')} style={{ background: 'none', border: 'none', textAlign: 'left', padding: '6px 8px', fontSize: '13px', color: '#0056b3', cursor: 'pointer', fontWeight: 'bold' }}>
                {"\uD83D\uDE9B"} Registrar Unidad de Flete
              </button>

              <button onClick={handleCerrarSesion} style={{ background: 'none', border: 'none', textAlign: 'left', padding: '6px 8px', fontSize: '13px', color: '#cc0000', cursor: 'pointer', fontWeight: 'bold', borderTop: '1px solid #eee', marginTop: '6px', paddingTop: '10px' }}>
                {"\uD83D\uDEAA"} Cerrar Sesi\u00F3n
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sub-barra de categorías públicas */}
      <nav style={{ backgroundColor: '#161616', padding: '9px 20px', display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '13px', borderBottom: '1px solid #222', color: '#CCC' }}>
        <span style={{ color: '#FAD02C', fontWeight: 'bold', cursor: 'pointer' }} onClick={() => navigate('/')}>
          {"\uD83C\uDFD7\uFE0F"} Todo el Cat\u00E1logo
        </span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/?cat=Equipo%20Menor%20y%20Herramienta')}>
          {"\uD83D\uDD28"} Equipo Menor (Rotomartillos / Bailarinas)
        </span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/?cat=Terracer%C3%ADas%20y%20Excavaci%C3%B3n')}>
          {"\uD83D\uDE9C"} Maquinaria Pesada
        </span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/?cat=Accesorios%20y%20Aditamentos')}>
          {"\uD83D\uDD27"} Accesorios
        </span>
        <span style={{ cursor: 'pointer' }} onClick={() => navigate('/?cat=Materiales%20de%20Construcci%C3%B3n')}>
          {"\uD83E\uDDF1"} Materiales y Bancos
        </span>
      </nav>
    </header>
  );
}