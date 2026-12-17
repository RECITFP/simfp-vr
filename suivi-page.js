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
  function pret() { etat('✓ Prête à recevoir les résultats des casques (même code de classe que 📡 Classe en direct)' + (recus ? ' · ' + recus + ' reçu(s) pendant cette séance' : ''), true); }
  var generation = 0;
  function refuse() {
    if (window.SimfpAcces) window.SimfpAcces.oublierJeton();
    essais = 0;
    etat('Le relais demande le mot de passe des enseignants…', false);
  }
  function connecter() {
    var base = C.adresseRelais(PARAMS, location);
    if (!base) { etat('Le relais de la classe n’est pas configuré sur ce site.', false); return; }
    // Teacher token (SIMFP-003): the relay checks the teacher role; offered in the protocol header, not in the address
    var tour = ++generation;
    var jeton = window.SimfpAcces ? window.SimfpAcces.jetonProf() : Promise.resolve('');
    jeton.catch(function () { return ''; }).then(function (j) {
      if (tour !== generation) return; // a newer connection was asked meanwhile
      var w;
      try { w = j ? new WebSocket(base + '/salle/' + code + '?role=prof', ['simfp-prof', j]) : new WebSocket(base + '/salle/' + code + '?role=prof'); } catch (e) { etat('Connexion impossible.', false); return; }
      ws = w;
      w.onopen = function () { essais = 0; pret(); envoyer({ type: 'suivi?' }); };
      w.onmessage = function (ev) {
        var d; try { d = JSON.parse(ev.data); } catch (e) { return; }
        if (d.type === 'refuse') return refuse();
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
    });
  }
  function changerCode(nouveau, memoriser) {
    if (nouveau === code && ws) return;
    code = nouveau;
    if (memoriser) try { localStorage.setItem('simfp.salleProf', code); sessionStorage.setItem('simfp.salleProf', code); } catch (e) { /* rien */ }
    if ($('#code')) $('#code').textContent = code;
    var ancien = ws; ws = null; if (ancien) try { ancien.close(); } catch (e) { /* rien */ }
    connecter();
  }
  // Base unlocked or file opened: the headsets send the results they kept
  if (S) S.surOuverture(function () { envoyer({ type: 'suivi?' }); });
  // Code changed in the Classe en direct tab: follow it
  window.addEventListener('storage', function (e) { if (e.key === 'simfp.salleProf' && C.codeSalleValide(e.newValue || '')) changerCode(e.newValue, false); });
  document.addEventListener('DOMContentLoaded', function () {
    var depart = lireCode();
    changerCode(C.codeSalleValide(depart) ? depart : C.nouveauCodeSalle(), true);
  });
})();
