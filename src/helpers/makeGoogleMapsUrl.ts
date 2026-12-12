import {GeoPoint} from '@layer';
import {exterayondSettings} from '@stores/exterayondSettings';

/** Builds an external map URL for a geo point using Google Maps or OpenStreetMap (`MAP-01`). */
export function makeMapUrl(geo: GeoPoint.geoPoint, useOpenStreetMap: boolean): string {
  if(useOpenStreetMap) {
    return `https://www.openstreetmap.org/?mlat=${geo.lat}&mlon=${geo.long}#map=16/${geo.lat}/${geo.long}`;
  }
  return 'https://maps.google.com/maps?q=' + geo.lat + ',' + geo.long;
}

export default function makeGoogleMapsUrl(geo: GeoPoint.geoPoint) {
  return makeMapUrl(geo, exterayondSettings.useOSMDroidMap);
}
