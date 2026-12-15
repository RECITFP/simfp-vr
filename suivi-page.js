/* SimFP VR · Page « Suivi de la compétence » : reçoit les résultats des casques par le relais de la classe.
 * Même code de classe que 📡 Classe en direct (gardé dans ce navigateur, simfp.salleProf) : les deux pages peuvent être
 * ouvertes en même temps, dans deux onglets. Un résultat n'est confirmé au casque (« recu ») qu'une fois inscrit
 * dans la base ou le fichier de suivi; sinon le casque le garde et le renvoie plus tard. */
(function () {
  'use strict';
  var C = window.ScenariosCore, S = window.SuiviCompetence;
  var PARAMS = new URLSearchParams(location.search);
  var ws = null, essais = 0, code = '', recus = 0;
  function $(s) { return document.querySelector(s); }
  function lireCode() { try { return localStorage.getItem('simfp.salleProf') || sessionStorage.getItem('simfp.salleProf') || ''; } catch (e) { return ''; } }
  function etat(texte, ok) { var e = $('#connexion'); e.textContent = texte; e.className = 'etat-connexion ' + (ok ? 'ok' : 'ko'); }
  function envoyer(d) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(d)); }
  function pret() { etat('✓ Prête à recevoir les résultats' + (recus ? ' · ' + recus + ' reçu(s) pendant cette séance' : ''), true); }
  function connecter() {
    var base = C.adresseRelais(PARAMS, location);
    if (!base) { etat('Le relais de la classe n’est pas configuré sur ce site.', false); return; }
    var w;
    try { w = new WebSocket(base + '/salle/' + code + '?role=prof'); } catch (e) { etat('Connexion impossible.', false); return; }
    ws = w;
    w.onopen = function () { essais = 0; pret(); envoyer({ type: 'suivi?' }); };
    w.onmessage = function (ev) {
      var d; try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (d.type === 'resultat' && d.de) {
        if (S && S.recevoir(d)) { envoyer({ type: 'recu', id: d.id, a: d.de }); recus++; pret(); }
      }
    };
    w.onclose = function () {
      if (ws !== w) return;
      ws = null; essais++;
      etat('Connexion perdue : nouvel essai…', false);
      setTimeout(function () { if (!ws) connecter(); }, Math.min(15000, 1000 * essais));
    };
  }
  function changerCode(nouveau, memoriser) {
    if (nouveau === code && ws) return;
    code = nouveau;
    if (memoriser) try { localStorage.setItem('simfp.salleProf', code); sessionStorage.setItem('simfp.salleProf', code); } catch (e) { /* rien */ }
    $('#code').textContent = code;
    var ancien = ws; ws = null; if (ancien) try { ancien.close(); } catch (e) { /* rien */ }
    connecter();
  }
  // Base unlocked or file opened: the headsets send the results they kept
  if (S) S.surOuverture(function () { envoyer({ type: 'suivi?' }); });
  // Code changed in the Classe en direct tab: follow it
  window.addEventListener('storage', function (e) { if (e.key === 'simfp.salleProf' && C.codeSalleValide(e.newValue || '')) changerCode(e.newValue, false); });
  document.addEventListener('DOMContentLoaded', function () {
    $('#b-nouveau-code').addEventListener('click', function () { if (confirm('Changer de code ? Les casques connectés devront entrer le nouveau code (aussi dans Classe en direct).')) changerCode(C.nouveauCodeSalle(), true); });
    $('#b-copier').addEventListener('click', function () { if (navigator.clipboard) navigator.clipboard.writeText(code).catch(function () {}); });
    var depart = lireCode();
    changerCode(C.codeSalleValide(depart) ? depart : C.nouveauCodeSalle(), true);
  });
})();
