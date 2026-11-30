/* TTK4155 eksamensøving – enkel statisk app uten byggesteg.
 * Ruter (hash): #/  #/kapittel/<id>[/<anker>]  #/side/<navn>[/<anker>]  #/formelark
 *               #/plan  #/oppgaver  #/sok/<søkeord>   (#/kapittel/<id>/quiz = kapitteltesten)
 *               #/arena  #/kode  #/eksamen  #/fremdrift   (øvingsdelen i ov.js)
 */
(function () {
  'use strict';

  var KAPITLER = [
    { id: '00-oversikt', tittel: 'Oversikt: pensum, format og strategi' },
    { id: '01-elektronikk-og-strom', tittel: 'Elektronikk og strømforsyning' },
    { id: '02-mikrokontroller-og-c', tittel: 'Mikrokontroller, GPIO og modulær C' },
    { id: '03-minne-og-adressedekoding', tittel: 'Minne, ekstern buss og adressedekoding' },
    { id: '04-avbrudd-timere-pwm', tittel: 'Avbrudd, timere, PWM og scheduling' },
    { id: '05-adc-dac-analog', tittel: 'A/D, D/A og analoge grensesnitt' },
    { id: '06-serielle-busser', tittel: 'Serielle busser: SPI, I2C, UART, RS-485, USB' },
    { id: '07-can', tittel: 'CAN-bus' },
    { id: '08-motorstyring-pid', tittel: 'Motorstyring og PID-regulering' },
    { id: '09-labsystemet', tittel: 'Labsystemet (ping-pong)' },
    { id: '10-nettverk-tradlost-industri', tittel: 'Ethernet, trådløst, IoT og industriformater' }
  ];
  var SIDER = {
    eksamensanalyse: 'Eksamensanalyse',
    ordliste: 'Ordliste',
    kilder: 'Kilder og «ikke lest»',
    formelark: 'Formelark'
  };

  /* ---------- Lagring (localStorage kan mangle eller kaste) ---------- */
  var minne = {};
  var lager = {
    hent: function (nokkel, standard) {
      try {
        var v = window.localStorage.getItem(nokkel);
        return v === null ? standard : JSON.parse(v);
      } catch (e) {
        return Object.prototype.hasOwnProperty.call(minne, nokkel) ? minne[nokkel] : standard;
      }
    },
    sett: function (nokkel, verdi) {
      minne[nokkel] = verdi;
      try { window.localStorage.setItem(nokkel, JSON.stringify(verdi)); } catch (e) { /* bare i minnet */ }
    }
  };
  var N_PLAN = 'ttk4155-plan', N_OPPG = 'ttk4155-oppgaver', N_TEMA = 'ttk4155-tema', N_QUIZ = 'ttk4155-quiz', N_SIST = 'ttk4155-sist';

  /* ---------- Henting med hurtigbuffer ---------- */
  var buffer = {}, ruteNr = 0;
  /* Svar som kommer etter at brukeren har byttet side, forkastes (ellers kan en treg side overskrive en nyere). */
  function hent(sti, somJson) {
    var nr = ruteNr, aldri = function () { return new Promise(function () {}); };
    return hentBuffret(sti, somJson).then(
      function (v) { return nr === ruteNr ? v : aldri(); },
      function (e) { if (nr === ruteNr) throw e; return aldri(); });
  }
  function hentBuffret(sti, somJson) {
    var nokkel = sti + (somJson ? '#json' : '');
    if (!buffer[nokkel]) {
      buffer[nokkel] = fetch(sti, { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('Kunne ikke hente ' + sti + ' (' + r.status + ')');
        return somJson ? r.json() : r.text();
      }).catch(function (e) { delete buffer[nokkel]; throw e; });
    }
    return buffer[nokkel];
  }

  /* ---------- Hjelpere ---------- */
  var $ = function (sel, rot) { return (rot || document).querySelector(sel); };
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function slug(t) {
    return String(t).toLowerCase()
      .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'seksjon';
  }
  // Fargeskala for mestring: lav = mørk lilla/blå, høy = gulgrønn (viridis)
  var SKALA = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]];
  function mestringFarge(andel) {
    var t = Math.max(0, Math.min(1, andel)) * 4, i = Math.min(3, Math.floor(t)), f = t - i;
    var c = SKALA[i].map(function (v, k) { return Math.round(v + (SKALA[i + 1][k] - v) * f); });
    return { bg: 'rgb(' + c.join(',') + ')', fg: andel < 0.55 ? '#fff' : '#1b2a41' };
  }
  function kapittel(id) { for (var i = 0; i < KAPITLER.length; i++) if (KAPITLER[i].id === id) return i; return -1; }
  function iDag() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  var innhold = $('#innhold');
  function vis(html) { innhold.innerHTML = html; }
  function feil(e) {
    var lokal = location.protocol === 'file:';
    vis('<div class="feil"><strong>Noe gikk galt.</strong> ' + esc(e && e.message ? e.message : e) +
      (lokal ? '<br>Siden må serveres over http (f.eks. GitHub Pages eller <code>python3 -m http.server</code> i <code>docs/</code>), ikke åpnes som fil.' : '') +
      '</div>');
  }

  /* ---------- Markdown + matte + kode ---------- */
  function rendreMarkdown(md) {
    // 1) Skjerm kodeblokker, 2) bytt ut $$…$$ med plassholdere, 3) marked, 4) sett inn KaTeX
    var matte = [];
    var deler = md.split(/(```[\s\S]*?```)/g);
    for (var i = 0; i < deler.length; i++) {
      if (deler[i].indexOf('```') === 0) continue;
      deler[i] = deler[i].replace(/\$\$([\s\S]+?)\$\$/g, function (_, tex) {
        matte.push(tex.trim());
        return '\n\n@@MATTE' + (matte.length - 1) + '@@\n\n';
      });
    }
    var html = window.marked ? window.marked.parse(deler.join(''), { gfm: true, mangle: false, headerIds: false })
      : '<pre>' + esc(md) + '</pre>';
    html = html.replace(/(?:<p>)?@@MATTE(\d+)@@(?:<\/p>)?/g, function (_, n) {
      var tex = matte[+n];
      if (window.katex) {
        try { return window.katex.renderToString(tex, { displayMode: true, throwOnError: false }); } catch (e) { /* fall gjennom */ }
      }
      return '<pre>' + esc(tex) + '</pre>';
    });
    html = html.replace(/⚠️ Usikker/g, '<span class="usikker">⚠️ Usikker</span>');
    return html;
  }
  function etterbehandle(rot) {
    if (window.hljs) {
      rot.querySelectorAll('pre code').forEach(function (b) {
        if (!b.className) b.classList.add('language-plaintext');
        try { window.hljs.highlightElement(b); } catch (e) { /* ignorer */ }
      });
    }
    var brukt = {};
    rot.querySelectorAll('h1, h2, h3').forEach(function (h) {
      var s = slug(h.textContent), base = s, n = 2;
      while (brukt[s]) s = base + '-' + (n++);
      brukt[s] = 1; h.id = s;
    });
    rot.querySelectorAll('table').forEach(function (t) { t.setAttribute('tabindex', '0'); });
  }
  function innholdsliste(rot, prefiks) {
    var hs = rot.querySelectorAll('h2, h3');
    if (hs.length < 2) return '';
    var li = Array.prototype.map.call(hs, function (h) {
      return '<li class="' + (h.tagName === 'H3' ? 'niva3' : 'niva2') + '"><a href="' + prefiks + '/' + h.id + '">' + esc(h.textContent) + '</a></li>';
    }).join('');
    return '<details class="toc"><summary>På denne siden</summary><ul>' + li + '</ul></details>';
  }
  function rullTil(anker) {
    if (anker) {
      var el = document.getElementById(anker);
      if (el) {
        el.scrollIntoView();
        // Nettskriftene kan endre høyden på teksten over; bla på nytt når de er lastet
        var nr = ruteNr;
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (nr === ruteNr && document.contains(el)) el.scrollIntoView(); });
        return;
      }
    }
    window.scrollTo(0, 0);
  }

  /* ---------- Sidemeny og navigasjon ---------- */
  function byggSidemeny() {
    $('#kapittelliste').innerHTML = KAPITLER.map(function (k) {
      return '<li><a href="#/kapittel/' + k.id + '" data-id="' + k.id + '"><span class="nr">' + k.id.slice(0, 2) + '</span>' + esc(k.tittel) +
        '<span class="quiz-merke" data-quiz="' + k.id + '"></span></a></li>';
    }).join('');
    oppdaterQuizMerker();
  }
  function oppdaterQuizMerker() {
    var res = lager.hent(N_QUIZ, {});
    document.querySelectorAll('.quiz-merke').forEach(function (m) {
      var r = res[m.getAttribute('data-quiz')];
      m.textContent = r ? r.r + '/' + r.n : '';
      m.title = r ? 'Siste test: ' + r.r + ' av ' + r.n + ' riktige (' + r.dato + ')' : '';
      m.classList.toggle('alt-riktig', !!r && r.r === r.n);
      if (r) m.style.setProperty('--mf', mestringFarge(r.r / r.n).bg); else m.style.removeProperty('--mf');
    });
  }
  function markerAktiv(rute, id) {
    document.querySelectorAll('.hovedmeny a').forEach(function (a) { a.classList.toggle('aktiv', a.getAttribute('data-rute') === rute); });
    document.querySelectorAll('.sidemeny a').forEach(function (a) {
      var h = a.getAttribute('href');
      a.classList.toggle('aktiv', (rute === 'kapittel' && a.getAttribute('data-id') === id) ||
        (rute === 'side' && h === '#/side/' + id) || (rute === 'formelark' && h === '#/formelark') ||
        (!!a.getAttribute('data-rute') && a.getAttribute('data-rute') === rute));
    });
  }

  /* ---------- Sider ---------- */
  function visKapittel(id, anker) {
    var i = kapittel(id);
    if (i < 0) { feil('Fant ikke kapittel «' + id + '».'); return; }
    document.title = KAPITLER[i].tittel + ' – TTK4155';
    return Promise.all([
      hent('content/' + id + '.md'),
      hent('content/quiz.json', true).catch(function () { return {}; })
    ]).then(function (r) {
      var md = r[0], sp = r[1][id] || [];
      var forrige = KAPITLER[i - 1], neste = KAPITLER[i + 1];
      lager.sett(N_SIST, id);
      var tidl = lager.hent(N_QUIZ, {})[id];
      var handling = '<div class="handlinger ikke-utskrift">' +
        (sp.length ? '<a class="knapp knapp-primar til-quiz" href="#/kapittel/' + id + '/quiz">Test deg selv (' + sp.length + ' spørsmål) ↓</a>' : '') +
        (tidl ? '<span class="hand-status"><span class="ministolpe"><span style="width:' + Math.round(100 * tidl.r / tidl.n) + '%;background:' + mestringFarge(tidl.r / tidl.n).bg + '"></span></span>' +
          'Siste test: ' + tidl.r + ' av ' + tidl.n + ' riktige</span>' : (sp.length ? '<span class="hand-status">Testen er ikke tatt ennå</span>' : '')) +
        '</div>';
      vis('<article class="artikkel"><nav class="kapittel-topp smuler" aria-label="Brødsmuler"><a href="#/kapittel/00-oversikt">Kompendium</a><span aria-hidden="true">/</span><span>Kapittel ' + id.slice(0, 2) + ' av ' + String(KAPITLER.length - 1).padStart(2, '0') + '</span></nav>' +
        '<div id="kropp">' + rendreMarkdown(md) + '</div>' +
        (sp.length ? '<section class="quiz ikke-utskrift" id="quiz" aria-labelledby="quiz-tittel"></section>' : '') +
        '<nav class="blaing" aria-label="Forrige og neste kapittel">' +
        (forrige ? '<a class="forrige" href="#/kapittel/' + forrige.id + '"><small>← Forrige</small>' + esc(forrige.tittel) + '</a>' : '<span></span>') +
        (neste ? '<a class="neste" href="#/kapittel/' + neste.id + '"><small>Neste →</small>' + esc(neste.tittel) + '</a>' : '<span></span>') +
        '</nav></article>');
      var kropp = $('#kropp');
      etterbehandle(kropp);
      var h1 = kropp.querySelector('h1');
      var toc = innholdsliste(kropp, '#/kapittel/' + id);
      if (h1) {   // kapittelnummeret i egen farge, som «04 Avbrudd …»
        var m = /^(\d\d)\s+([\s\S]*)$/.exec(h1.textContent);
        if (m) h1.innerHTML = '<span class="h1-nr">' + m[1] + '</span> ' + esc(m[2]);
      }
      var forste = h1 ? h1.nextElementSibling : null, etter = h1;
      if (forste && forste.tagName === 'P' && /^Kilder:/.test(forste.textContent.trim())) { forste.classList.add('kildelinje'); etter = forste; }
      if (etter) etter.insertAdjacentHTML('afterend', handling + toc); else kropp.insertAdjacentHTML('afterbegin', handling + toc);
      if (sp.length) byggQuiz($('#quiz'), id, sp);
      rullTil(anker);
    });
  }

  /* ---------- Kapitteltest ---------- */
  // Svar underveis huskes i minnet, så testen overlever at kapittelet tegnes på nytt (f.eks. via innholdslisten).
  var quizUnderveis = {};
  function stokk(n) {
    var a = [];
    for (var i = 0; i < n; i++) a.push(i);
    for (var j = n - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)), t = a[j]; a[j] = a[k]; a[k] = t; }
    return a;
  }
  function nyQuiz(sp) {
    return { orden: sp.map(function (q) { return stokk(q.v.length); }), svar: {}, lagret: false };
  }
  function byggQuiz(sek, id, sp) {
    var t = quizUnderveis[id];
    if (!t || t.orden.length !== sp.length) t = quizUnderveis[id] = nyQuiz(sp);
    var tidl = lager.hent(N_QUIZ, {})[id];
    var html = '<h2 id="quiz-tittel">Test deg selv</h2>' +
      '<p class="quiz-ingress">' + sp.length + ' spørsmål om dette kapittelet. Velg et svar for å se om det er riktig.' +
      (tidl ? ' Siste resultat: <strong>' + tidl.r + ' av ' + tidl.n + '</strong> (' + esc(tidl.dato) + ').' : '') + '</p><ol class="quiz-liste">';
    sp.forEach(function (q, qi) {
      html += '<li class="sporsmal" data-q="' + qi + '"><p class="sp-tekst">' + esc(q.s) + '</p><div class="valg" role="group" aria-label="Svaralternativer">' +
        t.orden[qi].map(function (vi) {
          return '<button type="button" class="valg-knapp" data-v="' + vi + '">' + esc(q.v[vi]) + '</button>';
        }).join('') + '</div><div class="svar" aria-live="polite"></div></li>';
    });
    html += '</ol><div class="quiz-status" aria-live="polite"></div>';
    sek.innerHTML = html;

    function visSvar(qi) {
      var q = sp[qi], valgt = t.svar[qi], li = sek.querySelector('.sporsmal[data-q="' + qi + '"]');
      var ok = valgt === q.r;
      li.classList.add('besvart', ok ? 'var-riktig' : 'var-feil');
      li.querySelectorAll('.valg-knapp').forEach(function (b) {
        var v = +b.getAttribute('data-v');
        b.setAttribute('aria-disabled', 'true');
        if (v === q.r) b.classList.add('riktig');
        else if (v === valgt) b.classList.add('feil');
        if (v === valgt) b.setAttribute('aria-pressed', 'true');
      });
      li.querySelector('.svar').innerHTML = '<strong>' + (ok ? '✓ Riktig.' : '✗ Feil. Riktig svar: ' + esc(q.v[q.r]) + '.') + '</strong> ' + esc(q.f) +
        ' <a class="les-mer" href="#/kapittel/' + id + '/' + slug(q.a) + '" data-anker="' + slug(q.a) + '">Les mer: ' + esc(q.a) + '</a>';
    }
    function status() {
      var n = sp.length, besvart = 0, riktige = 0;
      sp.forEach(function (q, qi) { if (qi in t.svar) { besvart++; if (t.svar[qi] === q.r) riktige++; } });
      var el = sek.querySelector('.quiz-status');
      el.classList.toggle('ferdig', besvart === n);
      if (besvart < n) { el.innerHTML = besvart + ' av ' + n + ' besvart · ' + riktige + ' riktige'; return; }
      var pst = Math.round(100 * riktige / n);
      if (!t.lagret) {
        var res = lager.hent(N_QUIZ, {});
        res[id] = { r: riktige, n: n, dato: iDag() };
        lager.sett(N_QUIZ, res);
        t.lagret = true;
        oppdaterQuizMerker();
      }
      var neste = KAPITLER[kapittel(id) + 1];
      el.innerHTML = '<div class="quiz-resultat"><strong>Resultat: ' + riktige + ' av ' + n + ' (' + pst + ' %)</strong> ' +
        (riktige === n ? 'Alt riktig!' : pst >= 70 ? 'Bra. Les avsnittene du bommet på, og ta testen igjen senere.' : 'Les kapittelet en gang til, særlig avsnittene du bommet på, og prøv igjen.') +
        '</div><p><button type="button" class="knapp" id="quiz-igjen">Prøv igjen</button>' +
        (neste ? ' <a class="knapp" href="#/kapittel/' + neste.id + '">Neste kapittel →</a>' : '') + '</p>';
      $('#quiz-igjen').addEventListener('click', function () {
        quizUnderveis[id] = nyQuiz(sp);
        byggQuiz(sek, id, sp);
        sek.scrollIntoView();
      });
    }
    Object.keys(t.svar).forEach(function (qi) { visSvar(+qi); });
    status();

    sek.onclick = function (e) {   // onclick (ikke addEventListener), så «Prøv igjen» ikke gir doble lyttere
      var b = e.target.closest ? e.target.closest('.valg-knapp') : null;
      if (b && sek.contains(b)) {
        var qi = +b.closest('.sporsmal').getAttribute('data-q');
        if (qi in t.svar) return;
        t.svar[qi] = +b.getAttribute('data-v');
        visSvar(qi);
        status();
        return;
      }
      var a = e.target.closest ? e.target.closest('a.les-mer') : null;
      if (a) {   // bla til avsnittet uten å tegne siden på nytt
        var maal = document.getElementById(a.getAttribute('data-anker'));
        if (maal) { e.preventDefault(); maal.scrollIntoView(); }
      }
    };
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a.til-quiz') : null;
    var q = a && document.getElementById('quiz');
    if (q) { e.preventDefault(); q.scrollIntoView(); }
  });

  function visSide(navn, anker) {
    if (!SIDER[navn]) { feil('Ukjent side «' + navn + '».'); return; }
    document.title = SIDER[navn] + ' – TTK4155';
    return hent('content/' + navn + '.md').then(function (md) {
      var ekstra = navn === 'formelark'
        ? '<p class="ikke-utskrift"><button class="knapp" onclick="window.print()">Skriv ut formelarket</button></p>' : '';
      vis('<article class="artikkel">' + ekstra + '<div id="kropp">' + rendreMarkdown(md) + '</div></article>');
      var kropp = $('#kropp');
      etterbehandle(kropp);
      if (navn !== 'formelark') {
        var toc = innholdsliste(kropp, '#/side/' + navn);
        var h1 = kropp.querySelector('h1');
        if (toc && h1) h1.insertAdjacentHTML('afterend', toc);
      }
      rullTil(anker);
    });
  }

  function planFremdrift(plan) {
    var ferdig = lager.hent(N_PLAN, {}), tot = 0, ok = 0;
    plan.dager.forEach(function (d) { d.blokker.forEach(function (b) { tot++; if (ferdig[b.id]) ok++; }); });
    return { tot: tot, ok: ok, pst: tot ? Math.round(100 * ok / tot) : 0 };
  }
  function oppgFremdrift(oppg) {
    var st = lager.hent(N_OPPG, {}), lost = 0, usikker = 0;
    oppg.forEach(function (o) { if (st[o.id] === 'lost') lost++; else if (st[o.id] === 'usikker') usikker++; });
    return { tot: oppg.length, lost: lost, usikker: usikker };
  }
  function lenkerForBlokk(b) {
    var l = (b.kapitler || []).map(function (k) {
      var i = kapittel(k);
      return '<a class="chip" href="#/kapittel/' + k + '">K' + k.slice(0, 2) + (i >= 0 ? ' ' + esc(KAPITLER[i].tittel.split(':')[0]) : '') + '</a>';
    });
    (b.oppgaver || []).forEach(function (o) { l.push('<a class="chip" href="#/oppgaver/id/' + encodeURIComponent(o) + '">' + esc(o) + '</a>'); });
    return l.length ? '<div class="lenker">' + l.join('') + '</div>' : '';
  }
  function blokkHtml(b, ferdig) {
    var f = !!ferdig[b.id];
    return '<label class="blokk' + (f ? ' ferdig' : '') + '"><input type="checkbox" data-blokk="' + esc(b.id) + '"' + (f ? ' checked' : '') + '>' +
      '<span><span class="del">' + esc(b.del) + (b.tid ? ' <span class="tid">' + esc(b.tid) + '</span>' : '') + '</span><br>' +
      '<span class="tekst">' + esc(b.tekst) + '</span></span>' + lenkerForBlokk(b) + '</label>';
  }
  function koblePlanBokser(rot, etter) {
    rot.addEventListener('change', function (e) {
      var t = e.target;
      if (!t.matches || !t.matches('input[data-blokk]')) return;
      var ferdig = lager.hent(N_PLAN, {});
      if (t.checked) ferdig[t.getAttribute('data-blokk')] = true; else delete ferdig[t.getAttribute('data-blokk')];
      lager.sett(N_PLAN, ferdig);
      t.closest('.blokk').classList.toggle('ferdig', t.checked);
      if (etter) etter();
    });
  }

  function visHjem() {
    document.title = 'TTK4155 Byggern – eksamensøving';
    return Promise.all([
      hent('content/ovingsplan.json', true), hent('content/oppgaver.json', true),
      hent('content/quiz.json', true).catch(function () { return {}; })
    ]).then(function (r) {
      var plan = r[0], oppg = r[1], quiz = r[2], ferdig = lager.hent(N_PLAN, {});
      var antSp = 0;
      Object.keys(quiz).forEach(function (k) { antSp += quiz[k].length; });
      var dato = iDag(), dag = null;
      plan.dager.forEach(function (d) { if (d.dato === dato) dag = d; });
      var forst = plan.dager[0], sist = plan.dager[plan.dager.length - 1];
      var dagHtml;
      if (dag) {
        dagHtml = '<h2>I dag: ' + esc(dag.navn) + '</h2>' + dag.blokker.map(function (b) { return blokkHtml(b, ferdig); }).join('');
      } else if (dato < forst.dato) {
        dagHtml = '<h2>Planen starter ' + esc(forst.navn) + '</h2>' + forst.blokker.map(function (b) { return blokkHtml(b, ferdig); }).join('');
      } else {
        dagHtml = '<h2>Planperioden er over</h2><p>Siste dag var ' + esc(sist.navn) + '. <a href="#/plan">Se hele planen</a>.</p>';
      }
      var qr = lager.hent(N_QUIZ, {});

      // Mestringskart: én rute per kapittel, farget etter siste kapitteltest
      var ruter = KAPITLER.map(function (k) {
        var x = qr[k.id], navn = '<span class="mk-nr">' + k.id.slice(0, 2) + '</span><span class="mk-navn">' + esc(k.tittel) + '</span>';
        if (!x) return '<a class="mk-rute mk-tom" href="#/kapittel/' + k.id + '" title="' + esc(k.tittel) + ': testen er ikke tatt">' + navn + '<span class="mk-pst">Ikke tatt</span></a>';
        var a = x.r / x.n, f = mestringFarge(a);
        return '<a class="mk-rute" href="#/kapittel/' + k.id + '" style="background:' + f.bg + ';color:' + f.fg + '" title="' + esc(k.tittel) + ': ' + x.r + ' av ' + x.n + ' riktige (' + esc(x.dato) + ')">' +
          navn + '<span class="mk-pst">' + Math.round(100 * a) + ' %</span></a>';
      }).join('');

      // Fortsett å lese
      var sistId = lager.hent(N_SIST, null), si = sistId ? kapittel(sistId) : -1;
      var fortsett = si >= 0
        ? '<p>Du var sist på <strong>' + esc(KAPITLER[si].id.slice(0, 2) + ' ' + KAPITLER[si].tittel) + '</strong>.</p><p><a class="knapp knapp-primar" href="#/kapittel/' + KAPITLER[si].id + '">Fortsett på ' + KAPITLER[si].id.slice(0, 2) + '</a></p>'
        : '<p>Du har ikke åpnet et kapittel ennå. Planen starter med kapittel 04.</p><p><a class="knapp knapp-primar" href="#/kapittel/00-oversikt">Start kompendiet</a></p>';

      // Øv der du er svakest
      var tatt = KAPITLER.filter(function (k) { return qr[k.id] && qr[k.id].r < qr[k.id].n; })
        .sort(function (a, b) { return qr[a.id].r / qr[a.id].n - qr[b.id].r / qr[b.id].n; }).slice(0, 3);
      var svakest = tatt.length
        ? '<ul class="svak-liste">' + tatt.map(function (k) {
            return '<li><a href="#/kapittel/' + k.id + '/quiz">' + k.id.slice(0, 2) + ' ' + esc(k.tittel) + '</a> <span class="dempet">' + Math.round(100 * qr[k.id].r / qr[k.id].n) + ' %</span></li>';
          }).join('') + '</ul>'
        : '<p class="dempet">Ta testen nederst i et kapittel, så dukker kapitlene du er svakest på opp her.</p>';

      vis('<section class="hero"><div class="hero-tekst"><h1 class="side-tittel hero-tittel">TTK4155 Byggern – eksamensøving</h1>' +
        '<p class="ingress">Egne oppsummeringer, øvingsplan, oppgavebank og kapitteltester. Hele pensum i ' + KAPITLER.length + ' kapitler, ' + oppg.length +
        ' eksamensoppgaver fra 2021–2025 og ' + antSp + ' spørsmål i kapitteltestene.</p>' +
        '<p class="knapperad hero-knapper"><a class="knapp knapp-primar" href="#/arena">Øv på oppgaver</a> <a class="knapp" href="#/eksamen">Ta en øvingseksamen</a> <a class="knapp" href="#/kode">Kodearena</a></p></div>' +
        '<ul class="hero-tall"><li id="plan-tekst"></li><li id="oppg-tekst"></li><li id="quiz-tekst"></li></ul></section>' +
        '<section class="kort mestring"><div class="mestring-topp"><h2>Mestringskart</h2><p>Hver rute er et kapittel. Fargen viser resultatet på kapitteltesten. Trykk på en rute for å lese.</p></div>' +
        '<div class="mk-rutenett">' + ruter + '</div>' +
        '<div class="mk-skala" aria-hidden="true"><span>0 %</span><span class="mk-gradient"></span><span>100 %</span><span class="mk-tom-prove"></span><span>ikke tatt</span></div></section>' +
        '<div class="tre-kol">' +
        '<section><h2>Fortsett å lese</h2>' + fortsett + '</section>' +
        '<section><h2>Øv der du er svakest</h2>' + svakest + '<p><a class="knapp" href="#/oppgaver">Oppgavebank</a></p></section>' +
        '<section><h2>Snarveier</h2><p class="knapperad"><a class="knapp" href="#/plan">Hele planen</a> <a class="knapp" href="#/kapittel/00-oversikt">Start kompendiet</a> <a class="knapp" href="#/oppgaver">Gamle eksamensoppgaver</a> <a class="knapp" href="#/formelark">Formelark</a></p></section>' +
        '</div>' +
        '<section class="kort dag' + (dag ? ' idag' : '') + '" id="dagens">' + dagHtml + '<p class="dag-bunn"><a href="#/plan">Se hele planen →</a></p></section>');
      function oppdater() {
        var p = planFremdrift(plan), o = oppgFremdrift(oppg);
        $('#plan-tekst').innerHTML = '<strong>' + p.pst + ' %</strong> av planen fullført (' + p.ok + ' av ' + p.tot + ' blokker)';
        $('#oppg-tekst').innerHTML = '<strong>' + o.lost + '</strong> av ' + o.tot + ' oppgaver løst, ' + o.usikker + ' usikre';
        var q = lager.hent(N_QUIZ, {}), t = 0, rr = 0, nn = 0;
        KAPITLER.forEach(function (k) { var x = q[k.id]; if (x) { t++; rr += x.r; nn += x.n; } });
        $('#quiz-tekst').innerHTML = '<strong>' + t + '</strong> av ' + KAPITLER.length + ' kapitteltester tatt' + (nn ? ', snitt ' + Math.round(100 * rr / nn) + ' % riktige' : '');
      }
      oppdater();
      koblePlanBokser($('#dagens'), oppdater);
    });
  }

  function visPlan() {
    document.title = 'Øvingsplan – TTK4155';
    return hent('content/ovingsplan.json', true).then(function (plan) {
      var ferdig = lager.hent(N_PLAN, {}), dato = iDag();
      var html = '<h1 class="side-tittel">Øvingsplan 30.11–04.12</h1><p class="ingress">' + esc(plan.beskrivelse || '') + '</p>' +
        '<div class="kort"><div class="stolpe"><div id="plan-stolpe"></div></div><div id="plan-tekst"></div></div>';
      plan.dager.forEach(function (d) {
        html += '<section class="kort dag' + (d.dato === dato ? ' idag' : '') + '"><h2>' + esc(d.navn) +
          (d.dato === dato ? ' <span class="merke">I dag</span>' : '') + '</h2>' +
          d.blokker.map(function (b) { return blokkHtml(b, ferdig); }).join('') + '</section>';
      });
      html += '<p class="ikke-utskrift"><button class="knapp" id="nullstill-plan">Nullstill avkrysninger</button></p>';
      vis(html);
      function oppdater() {
        var p = planFremdrift(plan);
        $('#plan-stolpe').style.width = p.pst + '%';
        $('#plan-tekst').textContent = p.pst + ' % fullført (' + p.ok + ' av ' + p.tot + ' blokker)';
      }
      oppdater();
      koblePlanBokser(innhold, oppdater);
      $('#nullstill-plan').addEventListener('click', function () {
        if (window.confirm('Fjerne alle avkrysninger i planen?')) { lager.sett(N_PLAN, {}); visPlan(); }
      });
      var idag = $('.dag.idag');
      if (idag) idag.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0);
    });
  }

  var filter = { tema: '', ar: '', status: '' };
  function visOppgaver(fokusId) {
    document.title = 'Oppgavebank – TTK4155';
    return hent('content/oppgaver.json', true).then(function (oppg) {
      var temaer = [], ar = [];
      oppg.forEach(function (o) { if (temaer.indexOf(o.tema) < 0) temaer.push(o.tema); if (ar.indexOf(o.ar) < 0) ar.push(o.ar); });
      temaer.sort(); ar.sort().reverse();
      if (fokusId) filter = { tema: '', ar: '', status: '' };
      function valg(liste, valgt, alle) {
        return '<option value="">' + alle + '</option>' + liste.map(function (v) {
          return '<option value="' + esc(v) + '"' + (String(v) === String(valgt) ? ' selected' : '') + '>' + esc(v) + '</option>';
        }).join('');
      }
      vis('<h1 class="side-tittel">Oppgavebank</h1>' +
        '<p class="ingress">Oppgaver fra eksamen 2021–2025 sortert på tema. Selve oppgavene og løsningsforslagene ligger i Canvas (modulen «Previous exams»). Vanskelighetsgraden er mitt eget anslag.</p>' +
        '<div class="filtre">' +
        '<label>Tema<select id="f-tema">' + valg(temaer, filter.tema, 'Alle temaer') + '</select></label>' +
        '<label>År<select id="f-ar">' + valg(ar, filter.ar, 'Alle år') + '</select></label>' +
        '<label>Status<select id="f-status"><option value="">Alle</option>' +
        [['ikke', 'Ikke gjort'], ['lost', 'Løst'], ['usikker', 'Usikker']].map(function (s) {
          return '<option value="' + s[0] + '"' + (filter.status === s[0] ? ' selected' : '') + '>' + s[1] + '</option>';
        }).join('') + '</select></label>' +
        '<span class="teller" id="teller"></span></div><div id="liste"></div>');
      function tegn() {
        var st = lager.hent(N_OPPG, {});
        var vist = oppg.filter(function (o) {
          var s = st[o.id] || 'ikke';
          return (!filter.tema || o.tema === filter.tema) && (!filter.ar || String(o.ar) === String(filter.ar)) && (!filter.status || s === filter.status);
        });
        $('#teller').textContent = vist.length + ' av ' + oppg.length + ' oppgaver';
        $('#liste').innerHTML = vist.map(function (o) {
          var s = st[o.id] || 'ikke';
          function k(verdi, tekst, kl) {
            return '<button type="button" class="' + kl + '" data-id="' + esc(o.id) + '" data-status="' + verdi + '" aria-pressed="' + (s === verdi) + '">' + tekst + '</button>';
          }
          var i = kapittel(o.kapittel);
          return '<div class="oppgave" id="o-' + esc(o.id) + '"><div><h3>' + esc(o.ar) + ' oppgave ' + esc(o.nr) + ': ' + esc(o.tittel) + '</h3>' +
            '<div class="meta">' + esc(o.tema) + ' · ' + esc(o.type) + (o.poeng ? ' · ' + esc(o.poeng) + ' p' : '') + ' · ' + esc(o.vanskelighet) +
            (i >= 0 ? ' · <a href="#/kapittel/' + o.kapittel + '">K' + o.kapittel.slice(0, 2) + '</a>' : '') + '</div></div>' +
            '<div class="status" role="group" aria-label="Status">' + k('lost', 'Løst', 's-lost') + k('usikker', 'Usikker', 's-usikker') + k('ikke', 'Ikke gjort', 's-ikke') + '</div>' +
            (o.notat ? '<p class="notat">' + esc(o.notat) + '</p>' : '') + '</div>';
        }).join('') || '<p>Ingen oppgaver passer filteret.</p>';
      }
      tegn();
      ['tema', 'ar', 'status'].forEach(function (f) {
        $('#f-' + f).addEventListener('change', function (e) { filter[f] = e.target.value; tegn(); });
      });
      $('#liste').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-status]');
        if (!b) return;
        var st = lager.hent(N_OPPG, {});
        if (b.getAttribute('data-status') === 'ikke') delete st[b.getAttribute('data-id')];
        else st[b.getAttribute('data-id')] = b.getAttribute('data-status');
        lager.sett(N_OPPG, st);
        tegn();
      });
      if (fokusId) {
        var el = document.getElementById('o-' + fokusId);
        if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('kort'); } else window.scrollTo(0, 0);
      } else window.scrollTo(0, 0);
    });
  }

  /* ---------- Søk ---------- */
  var indeks = null;
  function byggIndeks() {
    if (indeks) return Promise.resolve(indeks);
    var kilder = KAPITLER.map(function (k) { return { sti: 'content/' + k.id + '.md', lenke: '#/kapittel/' + k.id, tittel: k.tittel }; });
    Object.keys(SIDER).forEach(function (n) {
      kilder.push({ sti: 'content/' + n + '.md', lenke: n === 'formelark' ? '#/formelark' : '#/side/' + n, tittel: SIDER[n] });
    });
    return Promise.all(kilder.map(function (k) {
      return hent(k.sti).then(function (md) { return { k: k, md: md }; }, function () { return { k: k, md: '' }; });
    })).then(function (alle) {
      indeks = [];
      alle.forEach(function (a) {
        var brukt = {}, overskrift = a.k.tittel, anker = '', tekst = [];
        function lagre() {
          var t = tekst.join(' ').replace(/[`*_>|#$\\]/g, ' ').replace(/\s+/g, ' ').trim();
          if (t) indeks.push({ lenke: a.k.lenke + (anker ? '/' + anker : ''), kilde: a.k.tittel, overskrift: overskrift, tekst: t });
          tekst = [];
        }
        var iKode = false;
        a.md.split('\n').forEach(function (linje) {
          if (/^```/.test(linje)) iKode = !iKode;
          var m = !iKode && /^(#{1,3})\s+(.*)$/.exec(linje);
          if (m) {
            lagre();
            overskrift = m[2].trim();
            var s = slug(overskrift), base = s, n = 2;
            while (brukt[s]) s = base + '-' + (n++);
            brukt[s] = 1;
            anker = m[1].length === 1 ? '' : s;
          } else tekst.push(linje);
        });
        lagre();
      });
      return indeks;
    });
  }
  function visSok(q) {
    document.title = 'Søk – TTK4155';
    $('#sok-felt').value = q;
    var ord = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!ord.length) { vis('<h1 class="side-tittel">Søk</h1><p>Skriv et søkeord i feltet øverst.</p>'); return; }
    vis('<p class="laster">Søker …</p>');
    return byggIndeks().then(function (ix) {
      var treff = ix.filter(function (s) {
        var hay = (s.overskrift + ' ' + s.tekst).toLowerCase();
        return ord.every(function (o) { return hay.indexOf(o) >= 0; });
      });
      var rx = new RegExp('(' + ord.map(function (o) { return o.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'); }).join('|') + ')', 'gi');
      function utdrag(t) {
        var lav = t.toLowerCase(), p = lav.indexOf(ord[0]);
        var start = Math.max(0, p - 80), u = (start ? '…' : '') + t.slice(start, start + 220) + (t.length > start + 220 ? '…' : '');
        return esc(u).replace(rx, '<mark>$1</mark>');
      }
      vis('<h1 class="side-tittel">Søk: «' + esc(q) + '»</h1><p class="teller">' + treff.length + ' treff</p>' +
        treff.slice(0, 60).map(function (s) {
          return '<div class="treff"><a href="' + s.lenke + '">' + esc(s.overskrift) + '</a> <span class="teller">· ' + esc(s.kilde) + '</span><p>' + utdrag(s.tekst) + '</p></div>';
        }).join('') + (treff.length > 60 ? '<p>Viser de 60 første treffene.</p>' : ''));
      window.scrollTo(0, 0);
    });
  }

  /* ---------- Ruter ---------- */
  function ruter() {
    ruteNr++;
    document.body.classList.remove('meny-apen');
    $('#meny-knapp').setAttribute('aria-expanded', 'false');
    var h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    var d = h.split('/');
    var p;
    if (!h) { markerAktiv('hjem'); p = visHjem(); }
    else if (d[0] === 'kapittel') { markerAktiv('kapittel', d[1]); p = visKapittel(d[1], d[2]); }
    else if (d[0] === 'side') { markerAktiv('side', d[1]); p = visSide(d[1], d[2]); }
    else if (d[0] === 'formelark') { markerAktiv('formelark'); p = visSide('formelark', d[1]); }
    else if (d[0] === 'plan') { markerAktiv('plan'); p = visPlan(); }
    else if (d[0] === 'oppgaver') { markerAktiv('oppgaver'); p = visOppgaver(d[1] === 'id' ? d.slice(2).join('/') : null); }
    else if (d[0] === 'sok') { markerAktiv('sok'); p = visSok(d.slice(1).join('/')); }
    else if (window.OVING && window.OVING.ruter[d[0]]) { markerAktiv(d[0]); p = window.OVING.ruter[d[0]](d); }
    else { markerAktiv(''); feil('Fant ikke siden «' + h + '».'); }
    if (p && p.catch) p.catch(feil);
  }

  /* ---------- Tema og meny ---------- */
  function settTema(t) {
    document.documentElement.setAttribute('data-tema', t);
    var lys = document.getElementById('hljs-light'), mork = document.getElementById('hljs-dark');
    if (lys && mork) { lys.disabled = t === 'mork'; mork.disabled = t !== 'mork'; }
  }
  settTema(document.documentElement.getAttribute('data-tema') || 'lys');
  $('#tema-knapp').addEventListener('click', function () {
    var t = document.documentElement.getAttribute('data-tema') === 'mork' ? 'lys' : 'mork';
    settTema(t);
    try { localStorage.setItem(N_TEMA, t); } catch (e) { /* ok */ }
  });
  $('#meny-knapp').addEventListener('click', function () {
    var apen = document.body.classList.toggle('meny-apen');
    this.setAttribute('aria-expanded', String(apen));
  });
  $('#sok-skjema').addEventListener('submit', function (e) {
    e.preventDefault();
    var q = $('#sok-felt').value.trim();
    location.hash = '#/sok/' + encodeURIComponent(q);
  });

  // Hjelpere som øvingsdelen (ov.js) bruker
  window.TTK = {
    KAPITLER: KAPITLER, lager: lager, esc: esc, slug: slug, vis: vis, hent: hent, hentBuffret: hentBuffret,
    rendreMarkdown: rendreMarkdown, etterbehandle: etterbehandle, mestringFarge: mestringFarge
  };
  byggSidemeny();
  window.addEventListener('hashchange', ruter);
  ruter();
})();
