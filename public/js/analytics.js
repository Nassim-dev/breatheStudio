/**
 * Bootstrap Google Analytics 4 (gtag.js).
 *
 * L'ID de mesure est injecté côté serveur dans <meta name="ga-id">.
 * On garde ce code dans un fichier externe (et non en inline) pour rester
 * compatible avec la Content-Security-Policy (`script-src 'self'`).
 */
(function () {
  'use strict';

  var meta = document.querySelector('meta[name="ga-id"]');
  if (!meta || !meta.content) return;

  var id = meta.content;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };

  window.gtag('js', new Date());
  window.gtag('config', id, {
    // Respecte un minimum la vie privée : on anonymise l'IP.
    anonymize_ip: true
  });
})();
