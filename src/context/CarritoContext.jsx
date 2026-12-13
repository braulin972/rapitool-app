import { createContext, useContext, useState, useEffect } from 'react';

const CarritoContext = createContext(null);
const STORAGE_KEY = 'wert_carrito_obra_v1';

export function CarritoProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY);
      return guardado ? JSON.parse(guardado) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      console.error('Error guardando carrito:', err);
    }
  }, [items]);

  const agregarItem = (nuevoItem) => {
    setItems((prev) => {
      const claveUnica = `${nuevoItem.productoId}_${nuevoItem.modalidad}_${nuevoItem.modoEntrega || 'obra'}`;
      const existenteIdx = prev.findIndex((i) => i.clave === claveUnica);
      if (existenteIdx >= 0) {
        const copia = [...prev];
        const actual = copia[existenteIdx];
        const nuevaCantidad = (actual.cantidad || 1) + (nuevoItem.cantidad || 1);
        copia[existenteIdx] = {
          ...actual,
          cantidad: nuevaCantidad,
          subtotal: actual.precioUnitario * nuevaCantidad
        };
        return copia;
      }
      return [...prev, { ...nuevoItem, clave: claveUnica }];
    });
  };

  const eliminarItem = (clave) => {
    setItems((prev) => prev.filter((i) => i.clave !== clave));
  };

  const vaciarCarrito = () => {
    setItems([]);
  };

  const totalItems = items.reduce((acc, it) => acc + (Number(it.cantidad) || 1), 0);
  const subtotalGeneral = items.reduce((acc, it) => acc + (Number(it.subtotal) || 0), 0);

  return (
    <CarritoContext.Provider value={{ items, agregarItem, eliminarItem, vaciarCarrito, totalItems, subtotalGeneral }}>
      {children}
    </CarritoContext.Provider>
  );
}

export function useCarrito() {
  const ctx = useContext(CarritoContext);
  if (!ctx) {
    throw new Error('useCarrito debe usarse dentro de CarritoProvider');
  }
  return ctx;
}