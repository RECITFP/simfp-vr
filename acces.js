/* SimFP VR · Entrée du site : tuile Enseignant (éditeurs, Classe en direct, suivi) ou tuile Élève (simulations sans édition).
 * L'espace enseignant est fermé par un mot de passe commun à tous les enseignants RÉCIT FP. Seule son empreinte est publiée
 * (acces-enseignant.json : PBKDF2-SHA-256, 600 000 tours) : le mot de passe lui-même n'est nulle part.
 * Le site n'a pas de serveur : c'est une porte, pas un coffre. Les données sensibles restent protégées à part
 * (base de suivi chiffrée, scénarios à mot de passe).
 * Un poste (casque, ordinateur du labo) peut être verrouillé en mode Élève : le mot de passe est demandé pour en sortir.
 * Chargé dans le <head> des pages enseignant : index.html (éditeur 3D), scenarios.html (sauf ?jouer et paquets), classe.html. */
(function () {
  'use strict';
  var CLE = 'simfp.acces', POSTE = 'simfp.posteEleve', JOURS = 30;
  var page = (document.currentScript && document.currentScript.getAttribute('data-page')) || 'editeur';
  var params = new URLSearchParams(location.search);
  if (page === 'scenarios' && (params.has('jouer') || window.SIMFP_PAQUET)) return; // page élève du 360°
  function lire(k, s) { try { return (s ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } }
  function ecrire(k, v, s) { try { if (v == null) (s ? sessionStorage : localStorage).removeItem(k); else (s ? sessionStorage : localStorage).setItem(k, v); } catch (e) { /* rien */ } }
  function ouvert() {
    if (lire(POSTE) === '1') return false;
    if (lire(CLE, true) === '1') return true;
    var j = Number(lire(CLE)); return j > Date.now();
  }
  var enc = new TextEncoder();
  function b64(u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
  function deb64(t) { var s = atob(t), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function pbkdf2(mdp, sel, tours) {
    return crypto.subtle.importKey('raw', enc.encode(String(mdp).normalize('NFC')), 'PBKDF2', false, ['deriveBits'])
      .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: sel, iterations: tours, hash: 'SHA-256' }, k, 256); })
      .then(function (b) { return new Uint8Array(b); });
  }
  function empreinte(mdp, sel, tours) { return pbkdf2(mdp, sel, tours).then(b64); }
  var reglage = fetch('./acces-enseignant.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  function verifier(mdp) {
    return reglage.then(function (c) { if (!c) return true; return empreinte(mdp, deb64(c.sel), c.tours).then(function (e) { return e === c.empreinte; }); });
  }

  /* Teacher token for the class relay (SIMFP-003). The relay checks the teacher role itself: it keeps only
     SHA-256 of this token (secret JETON_PROF). Same formula as relais/jeton-relais.mjs (jetonDe):
     PBKDF2-SHA-256(password, "simfp-relais|" + salt of acces-enseignant.json, 100 000 rounds), hex.
     Kept like the access itself: 30 days on this computer, or for this tab only. */
  var JETON = 'simfp.jetonProf';
  function jetonDe(mdp, c) {
    var pre = enc.encode('simfp-relais|'), sel = deb64(c.sel), tout = new Uint8Array(pre.length + sel.length);
    tout.set(pre); tout.set(sel, pre.length);
    return pbkdf2(mdp, tout, 100000).then(function (b) { var h = ''; for (var i = 0; i < b.length; i++) h += (b[i] < 16 ? '0' : '') + b[i].toString(16); return h; });
  }
  function garderJeton(mdp) {
    return reglage.then(function (c) {
      if (!c || !mdp) return '';
      return jetonDe(mdp, c).then(function (j) {
        var longtemps = Number(lire(CLE)) > Date.now();
        ecrire(JETON, longtemps ? j : null); ecrire(JETON, longtemps ? null : j, true);
        return j;
      });
    }).catch(function () { return ''; });
  }
  function oublierJeton() { ecrire(JETON, null); ecrire(JETON, null, true); }
  var demande = null;
  /** The token, or the password asked once in a small window when it is missing (or was refused). */
  function jetonProf() {
    var j = lire(JETON, true) || lire(JETON);
    if (j) return Promise.resolve(j);
    return reglage.then(function (c) {
      if (!c) return ''; // common password not installed: the relay does not check either
      if (demande) return demande;
      demande = new Promise(function (ok) {
        var fond = document.createElement('div');
        fond.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,"Segoe UI",system-ui,sans-serif';
        var boite = document.createElement('form');
        boite.style.cssText = 'background:var(--panel,#fff);color:var(--ink,#14202b);border-radius:16px;padding:22px;width:min(420px,100%);display:grid;gap:10px;box-shadow:0 10px 40px rgba(0,0,0,.3)';
        var titre = document.createElement('b'); titre.textContent = '🧑‍🏫 Mot de passe des enseignants RÉCIT FP';
        var texte = document.createElement('p'); texte.style.margin = '0'; texte.textContent = 'Le relais de la classe le demande une fois pour vous reconnaître comme enseignant. Les casques des élèves n’en ont pas besoin.';
        var champ = document.createElement('input'); champ.type = 'password'; champ.autocomplete = 'current-password'; champ.required = true;
        champ.style.cssText = 'font:inherit;padding:10px 12px;border:1px solid var(--line,#d8dee4);border-radius:10px';
        var err = document.createElement('p'); err.style.cssText = 'margin:0;min-height:1.2em;color:var(--error,#b42318)'; err.setAttribute('role', 'alert');
        var b = document.createElement('button'); b.type = 'submit'; b.textContent = 'Valider';
        b.style.cssText = 'font:inherit;cursor:pointer;border:0;border-radius:10px;padding:9px 16px;background:var(--accent,#0f6cbd);color:#fff;font-weight:600;justify-self:start';
        [titre, texte, champ, err, b].forEach(function (e) { boite.appendChild(e); });
        fond.appendChild(boite); document.body.appendChild(fond); champ.focus();
        boite.addEventListener('submit', function (e) {
          e.preventDefault(); err.textContent = ''; b.disabled = true;
          verifier(champ.value).then(function (bon) {
            if (!bon) { b.disabled = false; err.textContent = 'Mot de passe incorrect.'; champ.select(); return; }
            garderJeton(champ.value).then(function (jt) { fond.remove(); demande = null; ok(jt); });
          });
        });
      });
      return demande;
    });
  }
  window.SimfpAcces = { jetonProf: jetonProf, oublierJeton: oublierJeton };

  // « 🏠 Accueil » leads to ./?accueil : the two tiles, while staying connected (the Enseignant tile then opens directly)
  var connecte = ouvert(), voirAccueil = page === 'editeur' && params.has('accueil');
  if (connecte && !voirAccueil) { document.addEventListener('DOMContentLoaded', puce); return; }

  document.documentElement.classList.add('acces-ferme');
  var css = document.createElement('style');
  css.textContent =
    'html.acces-ferme body > *:not(#acces){display:none !important}' +
    '#acces{position:fixed;inset:0;z-index:99999;overflow:auto;background:var(--bg,#f4f6f8);color:var(--ink,#14202b);font-family:-apple-system,"Segoe UI",system-ui,sans-serif;display:flex;align-items:flex-start;justify-content:center;padding:6vh 16px}' +
    '#acces .ac-boite{width:min(860px,100%);display:grid;gap:18px}' +
    '#acces .ac-tete{display:flex;align-items:center;gap:14px}#acces .ac-tete img{height:46px}#acces h1{margin:0;font-size:1.7em}#acces .ac-sous{margin:2px 0 0;color:var(--muted,#5b6b78)}' +
    '#acces .ac-tuiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}' +
    '#acces .ac-tuile{all:unset;box-sizing:border-box;cursor:pointer;background:var(--panel,#fff);border:1px solid var(--line,#d8dee4);border-radius:18px;padding:26px 22px;display:grid;gap:8px;box-shadow:0 2px 10px rgba(0,0,0,.06);transition:transform .12s,box-shadow .12s}' +
    '#acces .ac-tuile:hover,#acces .ac-tuile:focus-visible{transform:translateY(-2px);box-shadow:0 8px 24px rgba(0,0,0,.12);outline:2px solid var(--accent,#0f6cbd)}' +
    '#acces .ac-icone{font-size:2.6em;line-height:1}#acces .ac-tuile b{font-size:1.35em}#acces .ac-tuile span{color:var(--muted,#5b6b78);font-size:.95em}' +
    '#acces .ac-panneau{background:var(--panel,#fff);border:1px solid var(--line,#d8dee4);border-radius:18px;padding:22px;display:grid;gap:12px}' +
    '#acces h2{margin:0;font-size:1.25em}#acces label{display:grid;gap:4px;font-size:.95em}#acces .ac-case{display:flex;gap:8px;align-items:center}#acces .ac-case input{width:auto}' +
    '#acces input[type=password]{font:inherit;padding:10px 12px;border:1px solid var(--line,#d8dee4);border-radius:10px;background:var(--bg,#f4f6f8);color:inherit}' +
    '#acces .ac-ligne{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '#acces .ac-b{font:inherit;cursor:pointer;border:1px solid var(--line,#d8dee4);background:var(--panel,#fff);color:inherit;border-radius:10px;padding:9px 16px}' +
    '#acces .ac-p{background:var(--accent,#0f6cbd);border-color:var(--accent,#0f6cbd);color:var(--accent-ink,#fff);font-weight:600}' +
    '#acces .ac-lien{all:unset;cursor:pointer;color:var(--accent,#0f6cbd);text-decoration:underline}' +
    '#acces .ac-err{color:var(--error,#b42318);min-height:1.2em;margin:0}#acces .ac-muet{color:var(--muted,#5b6b78);font-size:.9em;margin:0}' +
    '#acces .ac-liste{display:grid;gap:8px}#acces .ac-liste a{display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit;border:1px solid var(--line,#d8dee4);border-radius:12px;padding:10px 12px;background:var(--bg,#f4f6f8)}' +
    '#acces .ac-liste a:hover{outline:2px solid var(--accent,#0f6cbd)}#acces .ac-liste img{width:72px;height:40px;object-fit:cover;border-radius:6px}';
  document.head.appendChild(css);

  function entrer(retenir, mdp) {
    ecrire(POSTE, null);
    if (retenir) ecrire(CLE, String(Date.now() + JOURS * 864e5)); else { ecrire(CLE, null); ecrire(CLE, '1', true); }
    garderJeton(mdp).then(function () { location.reload(); });
  }
  function el(tag, attrs, enfants) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); });
    (enfants || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  var racine, contenu;
  function vider() { while (contenu.firstChild) contenu.removeChild(contenu.firstChild); }

  function accueil() {
    vider();
    var poste = lire(POSTE) === '1';
    if (poste) return eleve();
    contenu.appendChild(el('div', { 'class': 'ac-tuiles' }, [
      el('button', { 'class': 'ac-tuile', type: 'button', onclick: eleve }, [el('div', { 'class': 'ac-icone', text: '🎓' }), el('b', { text: 'Élève' }), el('span', { text: 'Faire les simulations 3D et les scénarios 360°. Aucune modification possible.' })]),
      el('button', { 'class': 'ac-tuile', type: 'button', onclick: function () { if (connecte) location.href = './'; else enseignant(false); } }, [el('div', { 'class': 'ac-icone', text: '🧑‍🏫' }), el('b', { text: 'Enseignant' }), el('span', { text: connecte ? 'Vous êtes connecté sur cet ordinateur : un clic ouvre l’espace enseignant.' : 'Créer et modifier les scénarios, Classe en direct, suivi des élèves. Mot de passe RÉCIT FP.' })])
    ]));
    if (connecte) contenu.appendChild(el('p', { 'class': 'ac-muet' }, ['🔓 Espace enseignant ouvert sur cet ordinateur' + (Number(lire(CLE)) > Date.now() ? ' jusqu’au ' + new Date(Number(lire(CLE))).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' }) : '') + '. ',
      el('button', { 'class': 'ac-lien', type: 'button', text: 'Se déconnecter', onclick: function () { ecrire(CLE, null); ecrire(CLE, null, true); oublierJeton(); location.href = './'; } })]));
  }

  function eleve() {
    vider();
    var poste = lire(POSTE) === '1';
    var liste = el('div', { 'class': 'ac-liste' }, [el('p', { 'class': 'ac-muet', text: 'Chargement…' })]);
    contenu.appendChild(el('div', { 'class': 'ac-panneau' }, [
      el('h2', { text: '🎓 Espace élève' }),
      el('a', { href: './casque.html', 'class': 'ac-b ac-p', style: 'text-decoration:none;justify-self:start;padding:12px 20px;border-radius:12px;font-size:1.1em' }, ['🥽 Simulation 3D : choisir une mise en situation']),
      el('p', { 'class': 'ac-muet', text: 'Fonctionne dans le casque (Meta Quest) et à l’ordinateur. Au départ, tu entres ton prénom et, si ton enseignant te l’a donné, ton code de suivi de 3 lettres.' }),
      el('h2', { text: '📷 Scénarios 360°' }), liste,
      el('div', { 'class': 'ac-ligne' }, [
        poste ? el('span', { 'class': 'ac-muet', text: '🔒 Ce poste est réservé aux élèves.' }) : el('button', { 'class': 'ac-lien', type: 'button', text: '← Retour', onclick: accueil }),
        el('button', { 'class': 'ac-lien', type: 'button', text: poste ? 'Enseignant : déverrouiller ce poste' : 'Je suis enseignant', onclick: function () { enseignant(poste); } })
      ])
    ]));
    fetch('./bibliotheque-360/index.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (l) {
      while (liste.firstChild) liste.removeChild(liste.firstChild);
      if (!l.length) { liste.appendChild(el('p', { 'class': 'ac-muet', text: 'Aucun scénario 360° partagé pour l’instant. Ton enseignant peut t’envoyer un lien.' })); return; }
      l.forEach(function (x) {
        liste.appendChild(el('a', { href: './scenarios.html?jouer=' + encodeURIComponent('biblio:' + x.fichier) }, [
          x.vignette ? el('img', { src: './bibliotheque-360/' + x.vignette, alt: '' }) : el('span', { 'class': 'ac-icone', text: '📷', style: 'font-size:1.6em' }),
          el('div', {}, [el('b', { text: x.titre || x.fichier }), x.programme ? el('div', { 'class': 'ac-muet', text: x.programme }) : null])
        ]));
      });
    });
  }

  function enseignant(depuisPoste) {
    vider();
    var mdp = el('input', { type: 'password', autocomplete: 'current-password', required: 'required' });
    var retenir = el('input', { type: 'checkbox' });
    var err = el('p', { 'class': 'ac-err', role: 'alert' });
    var ok = el('button', { 'class': 'ac-b ac-p', type: 'submit', text: 'Entrer' });
    var verrou = el('button', { 'class': 'ac-b', type: 'button', text: '🔒 Verrouiller ce poste en mode Élève' });
    var form = el('form', { 'class': 'ac-panneau', autocomplete: 'on' }, [
      el('h2', { text: '🧑‍🏫 Espace enseignant' }),
      el('label', {}, ['Mot de passe des enseignants RÉCIT FP', mdp]),
      el('label', { 'class': 'ac-case' }, [retenir, 'Rester connecté sur cet ordinateur (' + JOURS + ' jours) : seulement sur votre ordinateur à vous']),
      err,
      el('div', { 'class': 'ac-ligne' }, [ok, depuisPoste ? null : verrou, el('button', { 'class': 'ac-lien', type: 'button', text: '← Retour', onclick: depuisPoste ? eleve : accueil })]),
      el('p', { 'class': 'ac-muet', text: '« Verrouiller ce poste » : pour un casque ou un ordinateur du labo. Ce navigateur n’ouvrira plus que l’espace élève; le mot de passe sera demandé pour en sortir.' })
    ]);
    function controle() {
      err.textContent = ''; ok.disabled = verrou.disabled = true;
      return verifier(mdp.value).then(function (bon) { ok.disabled = verrou.disabled = false; if (!bon) { err.textContent = 'Mot de passe incorrect.'; mdp.select(); } return bon; });
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); controle().then(function (bon) { if (bon) entrer(retenir.checked, mdp.value); }); });
    verrou.addEventListener('click', function () {
      if (!mdp.value) { err.textContent = 'Entrez le mot de passe pour verrouiller ce poste.'; mdp.focus(); return; }
      controle().then(function (bon) { if (!bon) return; ecrire(CLE, null); ecrire(CLE, null, true); oublierJeton(); ecrire(POSTE, '1'); location.href = './'; });
    });
    contenu.appendChild(form);
    reglage.then(function (c) {
      if (c) return;
      // Not installed yet: let the teacher in, and offer to create the shared password file
      form.insertBefore(el('p', { 'class': 'ac-muet', style: 'color:var(--warn,#a15c00)', text: '⚠️ Le mot de passe commun n’est pas encore installé sur le site : n’importe quel mot de passe ouvre l’espace enseignant.' }), err);
      form.appendChild(el('button', { 'class': 'ac-lien', type: 'button', text: 'Créer le fichier du mot de passe commun (responsable RÉCIT FP)', onclick: creerFichier }));
    });
    mdp.focus();
  }

  function creerFichier() {
    vider();
    var m1 = el('input', { type: 'password', autocomplete: 'new-password' }), m2 = el('input', { type: 'password', autocomplete: 'new-password' });
    var err = el('p', { 'class': 'ac-err', role: 'alert' });
    contenu.appendChild(el('div', { 'class': 'ac-panneau' }, [
      el('h2', { text: 'Mot de passe commun des enseignants' }),
      el('p', { 'class': 'ac-muet', text: 'Choisissez le mot de passe que tous les enseignants RÉCIT FP utiliseront (12 caractères et plus). Le fichier acces-enseignant.json téléchargé contient seulement son empreinte : envoyez-le pour qu’il soit publié avec le site.' }),
      el('label', {}, ['Mot de passe commun', m1]), el('label', {}, ['Le même, encore une fois', m2]), err,
      el('div', { 'class': 'ac-ligne' }, [
        el('button', { 'class': 'ac-b ac-p', type: 'button', text: 'Télécharger acces-enseignant.json', onclick: function () {
          if (m1.value.length < 12) { err.textContent = '12 caractères ou plus.'; return; }
          if (m1.value !== m2.value) { err.textContent = 'Les deux mots de passe ne sont pas pareils.'; return; }
          var sel = crypto.getRandomValues(new Uint8Array(16)), tours = 600000;
          empreinte(m1.value, sel, tours).then(function (e) {
            var json = JSON.stringify({ format: 'simfp-acces-enseignant', v: 1, derivation: 'PBKDF2-SHA-256', tours: tours, sel: b64(sel), empreinte: e, cree: new Date().toISOString().slice(0, 10) }, null, 2);
            var a = el('a', { href: URL.createObjectURL(new Blob([json], { type: 'application/json' })), download: 'acces-enseignant.json' });
            document.body.appendChild(a); a.click(); a.remove();
            err.style.color = 'var(--ok,#1e7a46)'; err.textContent = '✓ Fichier téléchargé. Une fois publié, ce mot de passe ouvrira l’espace enseignant.';
          });
        } }),
        el('button', { 'class': 'ac-lien', type: 'button', text: '← Retour', onclick: function () { enseignant(false); } })
      ])
    ]));
  }

  document.addEventListener('DOMContentLoaded', function () {
    racine = el('div', { id: 'acces' }, [el('div', { 'class': 'ac-boite' }, [
      el('div', { 'class': 'ac-tete' }, [el('img', { src: './recit-fp.png', alt: 'RÉCIT FP' }), el('div', {}, [el('h1', { text: 'SimFP VR' }), el('p', { 'class': 'ac-sous', text: 'Simulations en réalité virtuelle pour la formation professionnelle' })])]),
      contenu = el('div', {})
    ])]);
    document.body.appendChild(racine);
    if (page === 'editeur' || lire(POSTE) === '1') accueil(); else enseignant(false);
  });

  /* Teacher area open: a « 🏠 Accueil » button in the tools bar (3D / 360° / Classe) leads back to the two tiles.
     The editor is drawn by React after loading: wait for its bar. Without a bar, a small floating button. */
  function puce() {
    function quitter(e) { if (e) e.preventDefault(); location.href = './?accueil'; }
    function poser() {
      var nav = document.querySelector('.topbar nav.app-switch');
      if (!nav) return false;
      if (nav.querySelector('.acces-accueil')) return true;
      var a = document.createElement('a');
      a.href = './?accueil'; a.className = 'acces-accueil'; a.textContent = '🏠 Accueil';
      a.title = 'Revenir à l’accueil (Élève / Enseignant). Pour fermer l’espace enseignant : « Se déconnecter » sur l’accueil.';
      a.addEventListener('click', quitter);
      nav.insertBefore(a, nav.firstChild);
      return true;
    }
    // React draws (and redraws) its bar after loading: the button is put back each time
    poser();
    new MutationObserver(poser).observe(document.body, { childList: true, subtree: true });
    var n = 0, t = setInterval(function () {
      if (document.querySelector('.topbar nav.app-switch')) { clearInterval(t); return; }
      if (++n === 20) {
        clearInterval(t);
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = '🏠 Accueil'; b.title = 'Revenir à l’accueil (Élève / Enseignant)';
        b.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:9999;font:13px -apple-system,"Segoe UI",system-ui,sans-serif;padding:6px 12px;border-radius:999px;border:1px solid var(--line,#d8dee4);background:var(--panel,#fff);color:var(--ink,#14202b);cursor:pointer';
        b.onclick = quitter; document.body.appendChild(b);
      }
    }, 500);
  }
})();
