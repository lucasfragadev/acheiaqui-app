import { useState, useEffect } from 'react';

const FAVORITOS_KEY = 'comercios_favoritos';

export function useFavoritos() {
  const [favoritos, setFavoritos] = useState<string[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem(FAVORITOS_KEY);
    if (saved) {
      setFavoritos(JSON.parse(saved));
    }
  }, []);

  const isFavorito = (comercioId: string) => favoritos.includes(comercioId);

  const toggleFavorito = (comercioId: string) => {
    setFavoritos((prev) => {
      const updated = isFavorito(comercioId)
        ? prev.filter((id) => id !== comercioId)
        : [...prev, comercioId];
      localStorage.setItem(FAVORITOS_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  return { favoritos, isFavorito, toggleFavorito };
}