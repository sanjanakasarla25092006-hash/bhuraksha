export const BASEMAPS = [
  {
    key: 'satellite',
    label: 'Satellite',
    url: 'https://mt{s}.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}',
    subdomains: ['0', '1', '2', '3'],
    maxZoom: 20,
    attribution: '© Google Hybrid Satellite'
  },
  {
    key: 'standard',
    label: 'Standard',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: ['a', 'b', 'c'],
    maxZoom: 19,
    attribution: '© OpenStreetMap contributors'
  },
  {
    key: 'terrain',
    label: 'Terrain',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    subdomains: ['a', 'b', 'c'],
    maxZoom: 17,
    attribution: '© OpenStreetMap contributors, © OpenTopoMap'
  }
];

export const MAP_PREVIEWS = {
  standard: 'https://mts0.google.com/vt/lyrs=m&hl=en&x=0&y=0&z=0',
  satellite: 'https://mts0.google.com/vt/lyrs=s&hl=en&x=0&y=0&z=0',
  terrain: 'https://mts0.google.com/vt/lyrs=p&hl=en&x=0&y=0&z=0'
};
