export interface GeocodedAddress {
  calle: string;
  colonia: string;
}

interface NominatimAddress {
  road?: string;
  pedestrian?: string;
  footway?: string;
  path?: string;
  house_number?: string;
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  residential?: string;
  city_district?: string;
  hamlet?: string;
  village?: string;
  town?: string;
  municipality?: string;
}

interface NominatimResponse {
  address?: NominatimAddress;
}

const cache = new Map<string, GeocodedAddress>();

function cacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

function cleanColoniaName(raw: string): string {
  return raw.trim().replace(/^colonia\s+/i, '').trim();
}

export async function reverseGeocodeEnsenada(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<GeocodedAddress | null> {
  const key = cacheKey(lat, lng);
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    String(lat)
  )}&lon=${encodeURIComponent(String(lng))}&zoom=18&addressdetails=1&accept-language=es`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Reverse geocoding HTTP ${response.status}`);
  }

  const data = (await response.json()) as NominatimResponse;
  const addr = data.address;
  if (!addr) return null;

  const rawColonia =
    addr.suburb ||
    addr.neighbourhood ||
    addr.quarter ||
    addr.residential ||
    addr.city_district ||
    addr.hamlet ||
    addr.village ||
    addr.town ||
    '';

  const road = addr.road || addr.pedestrian || addr.footway || addr.path || '';
  const calle = road ? (addr.house_number ? `${road} ${addr.house_number}` : road).trim() : '';
  const colonia = rawColonia ? cleanColoniaName(rawColonia) : '';

  const result: GeocodedAddress = { calle, colonia };
  if (result.calle || result.colonia) {
    cache.set(key, result);
    return result;
  }
  return null;
}
