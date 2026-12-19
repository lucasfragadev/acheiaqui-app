import { MapPin, Navigation } from "lucide-react";
import { useState } from "react";
import {
  getUserLocation,
  calculateDistance,
  type Location,
} from "../lib/location";
import type { Comercio } from "../types/database";

type GeolocationErrorLike = {
  code?: number;
};

interface NearbySectionProps {
  comercios: Comercio[];
  onSelectComercio: (comercio: Comercio) => void;
}

export function NearbySection({
  comercios,
  onSelectComercio,
}: NearbySectionProps) {
  const [userLocation, setUserLocation] = useState<Location | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRequestLocation = async () => {
    try {
      setLoading(true);
      setError("");
      const location = await getUserLocation();
      setUserLocation(location);
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? (err as GeolocationErrorLike).code
          : undefined;

      if (code === 1) {
        setError(
          "Permissão negada. Clique no 🔒 cadeado na barra do navegador e permita a localização.",
        );
      } else if (code === 2) {
        setError("Localização indisponível. Verifique se o GPS está ativo.");
      } else if (code === 3) {
        setError("Tempo esgotado. Tente novamente.");
      } else {
        setError("Geolocalização não suportada neste navegador.");
      }
    } finally {
      setLoading(false);
    }
  };

  const nearby = userLocation
    ? comercios
        .filter((c) => c.latitude && c.longitude)
        .map((c) => ({
          comercio: c,
          distance: calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            c.latitude!,
            c.longitude!,
          ),
        }))
        .filter((item) => item.distance <= 5)
        .sort((a, b) => a.distance - b.distance)
    : [];

  if (!userLocation) {
    return (
      <div className="bg-gradient-to-br from-gold-base/10 to-gold-highlight/5 border border-gold-subtle/30 p-6 rounded-xl text-center">
        <Navigation className="w-8 h-8 text-gold-base mx-auto mb-3" />
        <h3 className="font-semibold text-content-primary mb-2">
          Encontre comércios próximos
        </h3>
        <p className="text-sm text-content-subtitle mb-4">
          Ative sua localização para descobrir lojas e serviços perto de você
        </p>
        <button
          onClick={handleRequestLocation}
          disabled={loading}
          className="w-full bg-gold-gradient text-brand-shadow py-2.5 rounded-lg font-medium hover:shadow-gold transition-all disabled:bg-brand-shadow/60 disabled:text-content-muted"
        >
          {loading ? "Obtendo localização..." : "Usar Minha Localização"}
        </button>
        {error && (
          <p className="text-sm text-status-closed mt-3 bg-status-closed/10 border border-status-closed/30 rounded-lg p-2">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-content-primary">Próximos de você</h3>
        <button
          onClick={handleRequestLocation}
          className="text-xs text-gold-base hover:text-gold-highlight transition-colors"
        >
          Atualizar
        </button>
      </div>

      {nearby.length === 0 ? (
        <div className="bg-brand-shadow/50 backdrop-blur-sm p-6 rounded-xl text-center border border-gold-subtle/30">
          <MapPin className="w-8 h-8 text-gold-deep/40 mx-auto mb-2" />
          <p className="text-sm text-content-subtitle">
            Nenhum comércio encontrado nos próximos 5 km
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {nearby.map(({ comercio, distance }) => (
            <button
              key={comercio.id}
              onClick={() => onSelectComercio(comercio)}
              className="w-full bg-brand-shadow/60 backdrop-blur-sm p-4 rounded-xl border border-gold-subtle/30 hover:border-gold-base hover:shadow-gold transition-all text-left"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-content-primary line-clamp-1">
                    {comercio.nome}
                  </h4>
                  <p className="text-xs text-content-muted mt-1">
                    {comercio.categoria}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-gold-base">
                    {distance} km
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
