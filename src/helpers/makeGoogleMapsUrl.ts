import {GeoPoint} from '@layer';
import {exterayondSettings} from '@stores/exterayondSettings';
import {resolveMapCoordinates} from '@lib/exterayondGeo';

/** Builds an external map URL for a geo point using Google Maps or OpenStreetMap (`MAP-01`). */
export function makeMapUrl(geo: GeoPoint.geoPoint, useOpenStreetMap: boolean, fixCoordinateDrift = false): string {
  const {lat, long} = resolveMapCoordinates(geo, fixCoordinateDrift);
  if(useOpenStreetMap) {
    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${long}#map=16/${lat}/${long}`;
  }
  return 'https://maps.google.com/maps?q=' + lat + ',' + long;
}

export default function makeGoogleMapsUrl(geo: GeoPoint.geoPoint) {
  return makeMapUrl(geo, exterayondSettings.useOSMDroidMap, exterayondSettings.OEMapFixCoordinateDrift);
}
