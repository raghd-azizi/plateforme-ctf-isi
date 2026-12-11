/*
 * Graphiques Chart.js. Les données sont lues dans les attributs data-*
 * des <canvas> (générés par les vues EJS), sans script « inline ».
 */
(function () {
  'use strict';
  if (typeof Chart === 'undefined') return;

  function lire(canvas, nom) {
    try { return JSON.parse(canvas.getAttribute('data-' + nom) || '[]'); } catch (e) { return []; }
  }

  var VERT = '#19c37d';
  var BLEU = '#1d3557';

  document.querySelectorAll('canvas[data-graphique]').forEach(function (canvas) {
    var type = canvas.getAttribute('data-graphique');

    if (type === 'classement') {
      new Chart(canvas, {
        type: 'bar',
        data: { labels: lire(canvas, 'labels'), datasets: [{ label: 'Points', data: lire(canvas, 'valeurs'), backgroundColor: VERT }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false } } },
      });
    }

    if (type === 'jours') {
      new Chart(canvas, {
        type: 'line',
        data: {
          labels: lire(canvas, 'labels'),
          datasets: [
            { label: 'Soumissions', data: lire(canvas, 'total'), borderColor: BLEU, backgroundColor: BLEU, tension: 0.3 },
            { label: 'Correctes', data: lire(canvas, 'correctes'), borderColor: VERT, backgroundColor: VERT, tension: 0.3 },
          ],
        },
        options: { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
      });
    }

    if (type === 'categories') {
      new Chart(canvas, {
        type: 'bar',
        data: {
          labels: lire(canvas, 'labels'),
          datasets: [
            { label: 'Défis', data: lire(canvas, 'defis'), backgroundColor: BLEU },
            { label: 'Résolutions', data: lire(canvas, 'resolutions'), backgroundColor: VERT },
          ],
        },
        options: { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
      });
    }
  });
})();
