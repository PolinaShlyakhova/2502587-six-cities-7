import { useEffect, useRef, memo } from 'react';
import L from 'leaflet';
import type { Offer, City } from '../../types';
import { MarkerGeometry } from '../../const';
import 'leaflet/dist/leaflet.css';

const TileLayer = {
  Url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
  Attribution: '&copy; OpenStreetMap contributors',
  MaxZoom: 19,
} as const;

const ACTIVE_MARKER_Z_INDEX_OFFSET = 1000;

const markerIconOptions = {
  iconSize: L.point(...MarkerGeometry.Size),
  iconAnchor: L.point(...MarkerGeometry.Anchor),
};

const MarkerIcon = {
  Default: L.icon({ ...markerIconOptions, iconUrl: '/img/pin.svg' }),
  Active: L.icon({ ...markerIconOptions, iconUrl: '/img/pin-active.svg' }),
} as const;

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

      L.tileLayer(TileLayer.Url, {
        attribution: TileLayer.Attribution,
        maxZoom: TileLayer.MaxZoom,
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
          { icon: MarkerIcon.Default }
        ).addTo(map);

        markerReferences.current[offer.id] = marker;
      }
    });
  }, [offers]);

  useEffect(() => {
    Object.entries(markerReferences.current).forEach(([offerId, marker]) => {
      if (offerId === selectedOfferId) {
        marker.setIcon(MarkerIcon.Active);
        marker.setZIndexOffset(ACTIVE_MARKER_Z_INDEX_OFFSET);
      } else {
        marker.setIcon(MarkerIcon.Default);
        marker.setZIndexOffset(0);
      }
    });
  }, [selectedOfferId]);

  return <div className={`map ${className}`} ref={mapContainerReference} style={{ height: '100%' }} />;
}

const MemoizedMap = memo(Map);
export default MemoizedMap;
