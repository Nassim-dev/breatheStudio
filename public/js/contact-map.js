(function () {
  'use strict';

  if (typeof L === 'undefined') return;
  const el = document.getElementById('contact-map');
  if (!el) return;

  const COORDS = [48.8520, 2.3635];

  const map = L.map(el, {
    center: COORDS,
    zoom: 15,
    zoomControl: false,
    attributionControl: false,
    scrollWheelZoom: false,
    dragging: !L.Browser.mobile,
    tap: false
  });

  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: 19,
    crossOrigin: true
  }).addTo(map);

  L.control.attribution({
    prefix: false,
    position: 'bottomright'
  }).addAttribution('© OpenStreetMap · CARTO').addTo(map);

  const pin = L.divIcon({
    className: 'breathe-pin',
    html:
      '<svg viewBox="0 0 32 44" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path d="M16 1.5a12.5 12.5 0 0 1 12.5 12.5c0 9.2-12.5 27.5-12.5 27.5S3.5 23.2 3.5 14A12.5 12.5 0 0 1 16 1.5z" ' +
      'fill="#3a2a1c" stroke="#f7f2e8" stroke-width="1.5"/>' +
      '<circle cx="16" cy="14" r="4.2" fill="#f7f2e8"/></svg>',
    iconSize: [32, 44],
    iconAnchor: [16, 42],
    popupAnchor: [0, -36]
  });

  L.marker(COORDS, { icon: pin, keyboard: false })
    .addTo(map)
    .bindPopup('<strong>Breathe Studio</strong><br />21 Bd Henri IV, 75004 Paris', {
      closeButton: false,
      className: 'breathe-popup'
    });

  el.addEventListener('click', function once() {
    map.scrollWheelZoom.enable();
    el.removeEventListener('click', once);
  });
})();
