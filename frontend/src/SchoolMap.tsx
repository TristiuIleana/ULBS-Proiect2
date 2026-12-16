import L from 'leaflet';
import type { FeatureCollection } from 'geojson';
import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import type { Geocode, School } from './api';
import { Status } from './ui';
import basemapUrl from './sibiu-basemap.geojson?url';

type MapData = FeatureCollection & {
  places: Array<{ name: string; coordinates: [number, number]; major: boolean }>;
};

const styles: Record<string, L.PathOptions> = {
  wood: { stroke: false, fillColor: '#DAE8DC', fillOpacity: .64 },
  boundary: { color: '#9CA9BE', weight: 1, dashArray: '5 5', opacity: .8 },
  water: { color: '#9ECFE4', weight: 1.8, opacity: .85 },
  road: { color: '#C6CFDB', weight: 1.4, opacity: .92 },
  mainRoad: { color: '#9DAAC0', weight: 2.2, opacity: .97 }
};

function text(textContent: string) {
  const element = document.createElement('span');
  element.textContent = textContent;
  return element;
}

export function SchoolMap({ schools, location, selectedSchoolId, navigate }: {
  schools: School[]; location: Geocode['location']; selectedSchoolId?: string; navigate?: (path: string) => void
}) {
  const container = useRef<HTMLDivElement>(null);
  const renderedMap = useRef<{ map: L.Map; markers: Map<string, L.Marker> } | null>(null);
  const [basemapError, setBasemapError] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    const controller = new AbortController();
    const map = L.map(container.current, {
      scrollWheelZoom: false, minZoom: 8, maxZoom: 15,
      zoomAnimation: Boolean(navigate),
      maxBounds: navigate ? [[45.32, 23.33], [46.37, 25.15]] : undefined
    }).setView([45.92, 24.28], 9);
    const markers = new Map<string, L.Marker>();
    renderedMap.current = { map, markers };
    const points: L.LatLngTuple[] = [];
    for (const school of schools) {
      if (school.latitude === null || school.longitude === null) continue;
      const position: L.LatLngTuple = [school.latitude, school.longitude];
      points.push(position);
      const marker = L.marker(position, {
        title: school.name, riseOnHover: true, keyboard: Boolean(navigate),
        icon: L.divIcon({ className: 'school-pin', iconSize: [12, 12] })
      }).bindTooltip(text(school.name)).addTo(map);
      markers.set(school.id, marker);
      if (!navigate) continue;
      const openSchool = () => navigate('/liceu/' + encodeURIComponent(school.id));
      marker.on('click', openSchool);
      const element = marker.getElement();
      element?.setAttribute('aria-label', school.name);
      element?.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        openSchool();
      });
    }
    if (location) {
      const point: L.LatLngTuple = [location.latitude, location.longitude];
      points.push(point);
      L.circleMarker(point, {
        radius: 7, color: '#166534', fillColor: '#DCFCE7', fillOpacity: 1, weight: 2,
        interactive: false
      }).addTo(map);
    }
    if (points.length) map.fitBounds(points, { padding: [24, 24], maxZoom: 13, animate: false });
    L.control.scale({ imperial: false }).addTo(map);

    async function addBasemap() {
      try {
        const response = await fetch(basemapUrl, { signal: controller.signal });
        if (!response.ok) throw new Error('Local basemap unavailable');
        const data = await response.json() as MapData;
        if (controller.signal.aborted) return;
        L.geoJSON(data, {
          style: feature => styles[feature?.properties?.style] ?? {},
          interactive: false,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).addTo(map).bringToBack();
        const minorLabels = L.layerGroup();
        for (const place of data.places) {
          const label = L.marker([place.coordinates[1], place.coordinates[0]], {
            keyboard: false, interactive: false, zIndexOffset: -600,
            icon: L.divIcon({
              className: 'map-place' + (place.major ? ' major' : ''),
              html: text(place.name), iconSize: [92, 18], iconAnchor: [46, -8]
            })
          });
          if (place.major) label.addTo(map);
          else minorLabels.addLayer(label);
        }
        function updateLabels() {
          if (map.getZoom() >= 11) minorLabels.addTo(map);
          else minorLabels.remove();
        }
        map.on('zoomend', updateLabels);
        updateLabels();
        setBasemapError(false);
      } catch {
        if (!controller.signal.aborted) setBasemapError(true);
      }
    }
    void addBasemap();
    return () => {
      controller.abort();
      renderedMap.current = null;
      map.remove();
    };
  }, [schools, location, navigate]);

  useEffect(() => {
    const current = renderedMap.current;
    if (!current || !selectedSchoolId) return;
    const marker = current.markers.get(selectedSchoolId);
    if (!marker) return;
    const icon = marker.getElement();
    icon?.setAttribute('aria-current', 'true');
    marker.setZIndexOffset(1000);
    current.map.panInside(marker.getLatLng(), { padding: [24, 24], animate: false });
    marker.openTooltip();
    return () => {
      icon?.removeAttribute('aria-current');
      marker.setZIndexOffset(0);
      marker.closeTooltip();
    };
  }, [schools, location, navigate, selectedSchoolId]);

  return <>
    <div id="map" ref={container} aria-label="Hartă cu liceele din județul Sibiu" />
    <Status error={basemapError}>{basemapError ? 'Fundalul hărții nu este disponibil. Marcajele liceelor rămân accesibile.' : ''}</Status>
  </>;
}
