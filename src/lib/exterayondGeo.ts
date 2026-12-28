import type {GeoPoint} from '@layer';

/**
 * Geo utilities for `MAP-02..04`:
 * - WGS-84 <-> GCJ-02 coordinate drift correction (for mainland China maps)
 * - Static map preview provider selection (`0` Telegram, `1` Yandex, `2` Off)
 */

const KRASOVSKY_A = 6378245.0;
const KRASOVSKY_EE = 0.00669342162296594323;

export interface LatLon {
  lat: number;
  long: number;
}

export function isInChinaBounds(lat: number, lon: number): boolean {
  return lon >= 72.004 && lon <= 137.8347 && lat >= 0.8293 && lat <= 55.8271;
}

function transformLat(x: number, y: number): number {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin((y / 3.0) * Math.PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * Math.PI) + 320.0 * Math.sin((y * Math.PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transformLon(x: number, y: number): number {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin((x / 3.0) * Math.PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * Math.PI) + 300.0 * Math.sin((x / 30.0) * Math.PI)) * 2.0) / 3.0;
  return ret;
}

function computeGcjOffset(lat: number, lon: number): {dLat: number; dLon: number} {
  let dLat = transformLat(lon - 105.0, lat - 35.0);
  let dLon = transformLon(lon - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * Math.PI;
  let magic = Math.sin(radLat);
  magic = 1 - KRASOVSKY_EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((KRASOVSKY_A * (1 - KRASOVSKY_EE)) / (magic * sqrtMagic)) * Math.PI);
  dLon = (dLon * 180.0) / ((KRASOVSKY_A / sqrtMagic) * Math.cos(radLat) * Math.PI);
  return {dLat, dLon};
}

/** Converts WGS-84 coordinates to GCJ-02 (leaves points outside China unchanged). */
export function wgs84ToGcj02(lat: number, long: number): LatLon {
  if(!isInChinaBounds(lat, long)) return {lat, long};
  const {dLat, dLon} = computeGcjOffset(lat, long);
  return {lat: lat + dLat, long: long + dLon};
}

/** Converts GCJ-02 coordinates to WGS-84 (leaves points outside China unchanged). */
export function gcj02ToWgs84(lat: number, long: number): LatLon {
  if(!isInChinaBounds(lat, long)) return {lat, long};
  const {dLat, dLon} = computeGcjOffset(lat, long);
  return {lat: lat - dLat, long: long - dLon};
}

/**
 * Applies WGS-84 -> GCJ-02 correction when `fixDrift` is enabled so points
 * inside mainland China align properly on GCJ-02 map providers.
 */
export function resolveMapCoordinates(geo: Pick<GeoPoint.geoPoint, 'lat' | 'long'>, fixDrift: boolean): LatLon {
  if(!fixDrift) {
    return {lat: geo.lat, long: geo.long};
  }
  return wgs84ToGcj02(geo.lat, geo.long);
}

/**
 * Builds a static map preview URL for external preview providers.
 * Returns `null` for `provider === 0` (use Telegram's stock WebFileLocation)
 * or `'off'` when `provider === 2` (disable map preview image).
 */
export function buildStaticMapPreviewUrl(
  geo: Pick<GeoPoint.geoPoint, 'lat' | 'long'>,
  width: number,
  height: number,
  zoom: number,
  provider: number,
  fixDrift: boolean
): string | 'off' | null {
  if(provider === 2) {
    return 'off';
  }
  if(provider !== 1) {
    return null;
  }

  const coords = resolveMapCoordinates(geo, fixDrift);
  const w = Math.min(650, Math.max(120, Math.round(width)));
  const h = Math.min(450, Math.max(100, Math.round(height)));
  const z = Math.min(17, Math.max(1, Math.round(zoom)));
  const ll = `${coords.long.toFixed(6)},${coords.lat.toFixed(6)}`;
  return `https://static-maps.yandex.ru/1.x/?ll=${encodeURIComponent(ll)}&z=${z}&l=map&size=${w},${h}&pt=${encodeURIComponent(ll)},pm2rdm`;
}
