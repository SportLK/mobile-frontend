import { Alert, Linking, Platform } from 'react-native';

export interface CoordinatesLike {
  latitude?: number | string | null;
  longitude?: number | string | null;
}

export function parseCoordinates(
  source?: CoordinatesLike | null,
): { lat: number; lng: number } | null {
  if (!source) return null;
  const lat = Number(source.latitude);
  const lng = Number(source.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return null;
  return { lat, lng };
}

export function formatCoordinates(source?: CoordinatesLike | null): string | null {
  const coords = parseCoordinates(source);
  if (!coords) return null;
  return `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
}

export function getGoogleMapsUrl(
  source?: CoordinatesLike | null,
  fallbackQuery?: string | null,
): string | null {
  const coords = parseCoordinates(source);
  if (coords) {
    return `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
  }
  const q = fallbackQuery?.trim();
  if (q) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  }
  return null;
}

export async function openVenueInMaps(
  source?: CoordinatesLike | null,
  fallbackQuery?: string | null,
): Promise<void> {
  const url = getGoogleMapsUrl(source, fallbackQuery);
  if (!url) {
    Alert.alert('Map Unavailable', 'No GPS coordinates or address are set for this location.');
    return;
  }

  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    } else {
      await Linking.openURL(url);
    }
  } catch {
    Alert.alert('Map Error', 'Could not open map application on this device.');
  }
}
