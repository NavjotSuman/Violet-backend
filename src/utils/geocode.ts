import axios from 'axios';

export interface GeocodeResult {
  city: string;
  country: string;
}

// Pulls city + country from a Google Maps address_components array
const extractFromComponents = (
  components: Array<{ long_name: string; short_name: string; types: string[] }>,
): GeocodeResult => {
  let city    = '';
  let country = '';

  for (const c of components) {
    // City — try locality first, fall back to administrative_area_level_2
    if (!city && c.types.includes('locality'))
      city = c.long_name;
    if (!city && c.types.includes('administrative_area_level_2'))
      city = c.long_name;

    if (c.types.includes('country'))
      country = c.long_name;
  }

  return { city: city || 'Unknown', country: country || 'Unknown' };
};

export const geocodeCoords = async (
  lat: number,
  lng: number,
): Promise<GeocodeResult> => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    console.warn('[Geocode] GOOGLE_MAPS_API_KEY not set — using placeholder city.');
    return { city: 'Unknown', country: 'Unknown' };
  }

  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`;

  const { data } = await axios.get(url);

  if (data.status !== 'OK' || !data.results?.length) {
    console.warn(`[Geocode] API returned status: ${data.status}`);
    return { city: 'Unknown', country: 'Unknown' };
  }

  // First result has the most specific address
  return extractFromComponents(data.results[0].address_components);
};
