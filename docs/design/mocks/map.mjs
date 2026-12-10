import { get, readJson, status } from './common.mjs';

const styles = {
  wood: { stroke: false, fillColor: '#DAE8DC', fillOpacity: .64 },
  boundary: { color: '#9CA9BE', weight: 1, dashArray: '5 5', opacity: .8 },
  water: { color: '#9ECFE4', weight: 1.8, opacity: .85 },
  road: { color: '#C6CFDB', weight: 1.4, opacity: .92 },
  mainRoad: { color: '#9DAAC0', weight: 2.2, opacity: .97 }
};

export async function createMap() {
  const message = get('map-status');
  try {
    const basemap = await readJson('./sibiu-basemap.geojson');
    const map = L.map('map', { scrollWheelZoom: false, minZoom: 8, maxZoom: 15 }).setView([45.92, 24.28], 9);
    L.geoJSON(basemap, {
      style: feature => styles[feature.properties.style] ?? {},
      interactive: false,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    const minorLabels = L.layerGroup();
    for (const place of basemap.places) {
      const label = document.createElement('span');
      label.textContent = place.name;
      const marker = L.marker([place.coordinates[1], place.coordinates[0]], {
        interactive: false, keyboard: false, zIndexOffset: -600,
        icon: L.divIcon({ className: 'map-place' + (place.major ? ' major' : ''),
          html: label, iconSize: [92, 18], iconAnchor: [46, -8] })
      });
      marker.addTo(place.major ? map : minorLabels);
    }
    const updateLabels = () => {
      if (map.getZoom() >= 11) minorLabels.addTo(map);
      else minorLabels.remove();
    };
    map.on('zoomend', updateLabels);
    L.control.scale({ imperial: false }).addTo(map);
    message.remove();
    return map;
  } catch {
    status(message, 'Harta locală nu este disponibilă.', true);
    return null;
  }
}

export function addPin(layer, coord, name, open) {
  const label = document.createElement('span');
  label.textContent = name;
  const marker = L.marker(coord, {
    title: name, riseOnHover: true,
    icon: L.divIcon({ className: 'school-pin', iconSize: [14, 14] })
  }).bindTooltip(label).addTo(layer);
  const element = marker.getElement();
  element.setAttribute('aria-label', name);
  if (open) {
    marker.on('click', open);
    element.addEventListener('keydown', event => {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      open();
    });
  }
  return marker;
}
