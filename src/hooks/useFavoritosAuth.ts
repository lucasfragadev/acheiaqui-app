import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";

export function useFavoritosAuth() {
  const { usuario, isAuthenticated } = useAuth();
  const [favoritos, setFavoritos] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const FAVORITOS_LOCAL_KEY = "comercios_favoritos_local";

  const loadFavoritosFromLocal = useCallback(() => {
    const saved = localStorage.getItem(FAVORITOS_LOCAL_KEY);
    if (saved) {
      try {
        setFavoritos(JSON.parse(saved));
      } catch {
        setFavoritos([]);
      }
    }
  }, []);

  const fetchFavoritosFromDB = useCallback(async () => {
    if (!usuario) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("favoritos")
        .select("comercio_id")
        .eq("usuario_id", usuario.id);

      if (error) {
        console.error("Erro ao carregar favoritos:", error);
        loadFavoritosFromLocal();
        return;
      }

      const favoritosIds = data?.map((item) => item.comercio_id) || [];
      setFavoritos(favoritosIds);
    } catch (error) {
      console.error("Erro ao carregar favoritos:", error);
      loadFavoritosFromLocal();
    } finally {
      setLoading(false);
    }
  }, [usuario, loadFavoritosFromLocal]);

  const migrarFavoritosLocais = useCallback(async () => {
    if (!isAuthenticated || !usuario) return;

    const favoritosLocais = localStorage.getItem(FAVORITOS_LOCAL_KEY);
    if (!favoritosLocais) return;

    try {
      const favoritosIds = JSON.parse(favoritosLocais);
      if (favoritosIds.length === 0) return;

      for (const comercioId of favoritosIds) {
        try {
          await supabase.from("favoritos").insert({
            usuario_id: usuario.id,
            comercio_id: comercioId,
          });
        } catch {
          // Ignore duplicates or stale local favorites during migration.
        }
      }

      localStorage.removeItem(FAVORITOS_LOCAL_KEY);
      fetchFavoritosFromDB();
    } catch (error) {
      console.error("Erro ao migrar favoritos:", error);
    }
  }, [isAuthenticated, usuario, fetchFavoritosFromDB]);

  useEffect(() => {
    const syncFavoritos = async () => {
      if (isAuthenticated && usuario) {
        await migrarFavoritosLocais();
        await fetchFavoritosFromDB();
      } else {
        loadFavoritosFromLocal();
      }
    };
    syncFavoritos();
  }, [
    isAuthenticated,
    usuario,
    migrarFavoritosLocais,
    fetchFavoritosFromDB,
    loadFavoritosFromLocal,
  ]);

  const saveFavoritosToLocal = (newFavoritos: string[]) => {
    localStorage.setItem(FAVORITOS_LOCAL_KEY, JSON.stringify(newFavoritos));
  };

  const isFavorito = (comercioId: string) => favoritos.includes(comercioId);

  const toggleFavorito = async (comercioId: string) => {
    const isCurrentlyFavorito = isFavorito(comercioId);
    if (isAuthenticated && usuario) {
      try {
        if (isCurrentlyFavorito) {
          const { error } = await supabase.from("favoritos").delete().match({
            usuario_id: usuario.id,
            comercio_id: comercioId,
          });

          if (error) {
            console.error("Erro ao remover favorito:", error);
            return;
          }
        } else {
          const { error } = await supabase.from("favoritos").insert({
            usuario_id: usuario.id,
            comercio_id: comercioId,
          });
          if (error) {
            console.error("Erro ao adicionar favorito:", error);
            return;
          }
        }

        setFavoritos((prev) =>
          isCurrentlyFavorito
            ? prev.filter((id) => id !== comercioId)
            : [...prev, comercioId],
        );
      } catch (error) {
        console.error("Erro geral ao salvar favorito:", error);
      }
    } else {
      toggleFavoritoLocal(comercioId);
    }
  };

  const toggleFavoritoLocal = (comercioId: string) => {
    setFavoritos((prev) => {
      const updated = isFavorito(comercioId)
        ? prev.filter((id) => id !== comercioId)
        : [...prev, comercioId];

      saveFavoritosToLocal(updated);
      return updated;
    });
  };

  return {
    favoritos,
    isFavorito,
    toggleFavorito,
    loading,
    isAuthenticated,
  };
}
