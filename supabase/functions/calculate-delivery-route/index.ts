// Calculates the delivery route from the store to the customer with the Google Routes API.
// Each call spends Google credit, so the database must first
// authorize it (public.autorizar_calculo_de_rota): logged-in customer, a store that
// delivers, a destination inside the city area and a limit of calculations per hour.
// The origin is the store's coordinate saved in the database, never the site's.

type Coordinates = {
  lat: number;
  lng: number;
};

type RoutePayload = {
  business_id?: unknown;
  destination?: unknown;
};

const ALLOWED_ORIGINS = [
  "https://acheiaqui.app.br",
  "https://www.acheiaqui.app.br",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

// PR previews on Cloudflare Pages
const PREVIEW_ORIGIN = /^https:\/\/[a-z0-9-]+\.acheiaqui\.pages\.dev$/;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// What the database answers when it refuses, and the status the function returns
const REFUSALS: Record<string, number> = {
  "login required": 401,
  "delivery not available": 404,
  "destination outside city": 422,
  "route rate limit exceeded": 429,
};

function corsHeaders(request: Request) {
  const origin = request.headers.get("Origin") ?? "";
  const allowed =
    ALLOWED_ORIGINS.includes(origin) || PREVIEW_ORIGIN.test(origin);

  return {
    "Access-Control-Allow-Origin": allowed ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function isCoordinate(value: unknown): value is Coordinates {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Coordinates;
  return (
    Number.isFinite(candidate.lat) &&
    Number.isFinite(candidate.lng) &&
    candidate.lat >= -90 &&
    candidate.lat <= 90 &&
    candidate.lng >= -180 &&
    candidate.lng <= 180
  );
}

/** Asks the database, with the caller's login, for the route's authorized origin */
async function authorizeRoute(
  request: Request,
  businessId: string,
  destination: Coordinates,
): Promise<{ origin: Coordinates } | { refusal: string; status: number }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const authorization = request.headers.get("Authorization");
  const apikey = request.headers.get("apikey");

  if (!supabaseUrl || !authorization || !apikey) {
    return { refusal: "login required", status: 401 };
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/autorizar_calculo_de_rota`,
    {
      method: "POST",
      headers: {
        Authorization: authorization,
        apikey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        business_id_param: businessId,
        destino_lat: destination.lat,
        destino_lng: destination.lng,
      }),
    },
  );

  const body = await response.json().catch(() => null);

  if (response.ok && isCoordinate(body)) {
    return { origin: body };
  }

  const message = typeof body?.message === "string" ? body.message : "";
  if (message in REFUSALS) {
    return { refusal: message, status: REFUSALS[message] };
  }

  // Missing or expired token, or just the public key: the database does not even run
  if (response.status === 401 || response.status === 403) {
    return { refusal: "login required", status: 401 };
  }

  console.error("autorizar_calculo_de_rota falhou", response.status, body);
  return { refusal: "route authorization failed", status: 502 };
}

Deno.serve(async (request) => {
  const cors = corsHeaders(request);
  const jsonResponse = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  if (request.method === "OPTIONS") {
    return new Response(null, { headers: cors });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "method not allowed" }, 405);
  }

  const apiKey = Deno.env.get("GOOGLE_MAPS_BACKEND_KEY");
  if (!apiKey) {
    return jsonResponse({ error: "missing google maps backend key" }, 500);
  }

  let payload: RoutePayload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "invalid json payload" }, 400);
  }

  const businessId = payload?.business_id;
  if (
    typeof businessId !== "string" ||
    !UUID.test(businessId) ||
    !isCoordinate(payload.destination)
  ) {
    return jsonResponse({ error: "invalid payload" }, 400);
  }

  const destination = payload.destination;
  const authorization = await authorizeRoute(request, businessId, destination);
  if ("refusal" in authorization) {
    return jsonResponse({ error: authorization.refusal }, authorization.status);
  }

  const { origin } = authorization;

  const googleResponse = await fetch(
    "https://routes.googleapis.com/directions/v2:computeRoutes",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "routes.distanceMeters,routes.duration",
      },
      body: JSON.stringify({
        origin: {
          location: {
            latLng: { latitude: origin.lat, longitude: origin.lng },
          },
        },
        destination: {
          location: {
            latLng: { latitude: destination.lat, longitude: destination.lng },
          },
        },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_UNAWARE",
        computeAlternativeRoutes: false,
        languageCode: "pt-BR",
        units: "METRIC",
      }),
    },
  );

  if (!googleResponse.ok) {
    return jsonResponse({ error: "route calculation failed" }, 502);
  }

  const googleData = await googleResponse.json();
  const route = googleData.routes?.[0];
  const distanceMeters = route?.distanceMeters;

  if (!Number.isFinite(distanceMeters)) {
    return jsonResponse({ error: "route not found" }, 404);
  }

  const duration =
    typeof route.duration === "string" ? route.duration : null;
  const durationSeconds = duration
    ? Number(duration.replace("s", ""))
    : null;

  return jsonResponse({
    distance_meters: distanceMeters,
    distance_km: Math.round((distanceMeters / 1000) * 100) / 100,
    duration,
    duration_seconds: Number.isFinite(durationSeconds)
      ? durationSeconds
      : null,
  });
});
