/* Boutons − et + (en haut à droite) : grandeur du texte et des boîtes, commune à toutes les pages et mémorisée. */
(function () {
  'use strict';
  var CRANS = [0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.6], CLE = 'simfp.taille';
  function lire() { try { var v = Number(localStorage.getItem(CLE)); return CRANS.indexOf(v) >= 0 ? v : 1; } catch (e) { return 1; } }
  var t = lire();
  function afficher() {
    document.querySelectorAll('[data-taille="0"]').forEach(function (b) { b.textContent = Math.round(t * 100) + ' %'; });
    document.querySelectorAll('[data-taille="-1"]').forEach(function (b) { b.disabled = t === CRANS[0]; });
    document.querySelectorAll('[data-taille="1"]').forEach(function (b) { b.disabled = t === CRANS[CRANS.length - 1]; });
  }
  function mesurer() {
    // La largeur utile diminue quand tout grossit : la page passe alors à sa disposition étroite.
    document.documentElement.toggleAttribute('data-etroit', window.innerWidth / t < 1280);
    document.documentElement.toggleAttribute('data-serre', window.innerWidth / t < 1000);
  }
  function appliquer() {
    document.documentElement.style.setProperty('--taille', String(t));
    mesurer(); afficher();
  }
  window.simfpTaille = function () { return t; };
  window.simfpTailleAfficher = afficher;
  appliquer();
  window.addEventListener('resize', mesurer);
  document.addEventListener('DOMContentLoaded', afficher);
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-taille]');
    if (!b) return;
    var d = Number(b.dataset.taille);
    t = d ? CRANS[Math.max(0, Math.min(CRANS.length - 1, CRANS.indexOf(t) + d))] : 1;
    try { localStorage.setItem(CLE, String(t)); } catch (err) { /* stockage indisponible */ }
    appliquer();
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('simfp-taille'));
  });
})();
