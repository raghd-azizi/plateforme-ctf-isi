/*
 * Comportements communs côté navigateur.
 * (Pas de JavaScript « inline » : la politique de sécurité CSP l'interdit.)
 */
(function () {
  'use strict';

  // Confirmation avant les actions sensibles : <form data-confirm="Message">
  document.querySelectorAll('form[data-confirm]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      if (!window.confirm(form.getAttribute('data-confirm'))) e.preventDefault();
    });
  });

  // Empêche le double envoi d'un formulaire (double clic)
  document.querySelectorAll('form[method="post"]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      if (e.defaultPrevented) return;
      var bouton = form.querySelector('button[type="submit"]');
      if (bouton) setTimeout(function () { bouton.disabled = true; }, 0);
    });
  });

  // Actualisation automatique (classement en direct, suivi organisateur) :
  // <p data-actualiser="30"> ; pas de rechargement si l'utilisateur saisit du texte.
  var bloc = document.querySelector('[data-actualiser]');
  if (bloc) {
    var secondes = parseInt(bloc.getAttribute('data-actualiser'), 10) || 30;
    setInterval(function () {
      var actif = document.activeElement;
      var saisieEnCours = actif && /^(INPUT|TEXTAREA|SELECT)$/.test(actif.tagName);
      var champsRemplis = Array.prototype.some.call(
        document.querySelectorAll('textarea, input[type="text"], input:not([type])'),
        function (c) { return c.value.trim() !== ''; }
      );
      if (!saisieEnCours && !champsRemplis) window.location.reload();
    }, secondes * 1000);
  }
})();
