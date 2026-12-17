import { useEffect, useRef, memo } from 'react';
import L from 'leaflet';
import type { Offer, City } from '../../types';
import { ICON_SIZE, ICON_ANCHOR } from '../../const';
import 'leaflet/dist/leaflet.css';

const DEFAULT_ICON = L.icon({
  iconUrl: '/img/pin.svg',
  iconSize: ICON_SIZE,
  iconAnchor: ICON_ANCHOR,
});

const ACTIVE_ICON = L.icon({
  iconUrl: '/img/pin-active.svg',
  iconSize: ICON_SIZE,
  iconAnchor: ICON_ANCHOR,
});

type MapProps = {
  offers: Offer[];
  city: City;
  selectedOfferId: string | null;
  className?: string;
};

function Map({ offers, city, selectedOfferId, className = 'cities__map' }: MapProps): JSX.Element {
  const mapContainerReference = useRef<HTMLDivElement>(null);
  const mapInstanceReference = useRef<L.Map | null>(null);
  const markerReferences = useRef<Record<string, L.Marker>>({});

  useEffect(() => {
    if (mapContainerReference.current !== null && mapInstanceReference.current === null) {
      mapContainerReference.current.innerHTML = '';

      const map = L.map(mapContainerReference.current, {
        center: [city.location.latitude, city.location.longitude],
        zoom: city.location.zoom,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      mapInstanceReference.current = map;
    }

    return () => {
      if (mapInstanceReference.current) {
        mapInstanceReference.current.remove();
        mapInstanceReference.current = null;
        markerReferences.current = {};
      }
    };
  }, [city]);

  useEffect(() => {
    const map = mapInstanceReference.current;
    if (!map) {
      return;
    }

    offers.forEach((offer) => {
      if (!markerReferences.current[offer.id]) {
        const marker = L.marker(
          [offer.location.latitude, offer.location.longitude],
          { icon: DEFAULT_ICON }
        ).addTo(map);

        markerReferences.current[offer.id] = marker;
      }
    });
  }, [offers]);

  useEffect(() => {
    Object.entries(markerReferences.current).forEach(([offerId, marker]) => {
      if (offerId === selectedOfferId) {
        marker.setIcon(ACTIVE_ICON);
        marker.setZIndexOffset(1000);
      } else {
        marker.setIcon(DEFAULT_ICON);
        marker.setZIndexOffset(0);
      }
    });
  }, [selectedOfferId]);

  return <div className={`map ${className}`} ref={mapContainerReference} style={{ height: '100%' }} />;
}

const MemoizedMap = memo(Map);
export default MemoizedMap;
