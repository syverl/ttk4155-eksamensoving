/* TTK4155 eksamensøving – øvingsdelen: øvingsarena (spørsmålsbank + generatorer),
 * kodearena, eksamenssimulator og fremdrift.
 * Ruter: #/arena[/gen[/<id>]]  #/kode[/<id>]  #/eksamen[/<id>]  #/fremdrift
 * Bruker hjelpere fra app.js via window.TTK (settes før første ruting).
 */
(function () {
  'use strict';

  var N_BANK = 'ttk4155-bank', N_KODE = 'ttk4155-kode', N_EKS = 'ttk4155-eksamen', N_GEN = 'ttk4155-gen';
  var PER_SIDE = 10;
  var T; // window.TTK, hentes ved første bruk
  function t() { return T || (T = window.TTK); }

  /* ================= Små hjelpere ================= */
  function esc(s) { return t().esc(s); }
  // Enkel inline-formatering: `kode`, **fet**, linjeskift
  function fmt(s) {
    return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
  }
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function velg(a) { return a[Math.floor(Math.random() * a.length)]; }
  function stokk(a) {
    a = a.slice();
    for (var j = a.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)), x = a[j]; a[j] = a[k]; a[k] = x; }
    return a;
  }
  var uidNr = 0;
  function uid() { return 'o' + (++uidNr); }
  function hex(n, siffer) { return '0x' + n.toString(16).toUpperCase().padStart(siffer || 2, '0'); }
  function bin(n, bits) { return n.toString(2).padStart(bits, '0'); }
  function tallTekst(x, des) {
    if (des === undefined) des = 4;
    var s = (Math.round(x * Math.pow(10, des)) / Math.pow(10, des)).toString();
    return s.replace('.', ',');
  }
  function iDag() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function kapNavn(id) {
    var k = t().KAPITLER.filter(function (x) { return x.id === id; })[0];
    return k ? k.kode + ' ' + k.tittel : id;
  }
  function teoriLenke(kap, anker) {
    if (!kap) return '';
    return '<a class="teori-lenke" href="' + t().lenke(kap, anker ? t().slug(anker) : '') + '">Les teorien i ' + esc(kapNavn(kap)) + ' →</a>';
  }

  /* Tolker et svar som tall. Godtar 0x1A, 1Ah, 0b101, komma som desimaltegn, prefiksene k, M, m, µ/u,
   * og for størrelser også «4 kB»/«4 KiB» (= 4096). */
  function tolkTall(str, f) {
    f = f || {};
    var s = String(str).trim().replace(/\s+/g, '').replace(/,/g, '.');
    if (!s) return NaN;
    if (f.enhet) {   // feltets egen enhet fjernes først, så «19,5 mV» ikke tolkes som milli·V
      var e = String(f.enhet).replace(/\s+/g, '');
      if (s.toLowerCase().slice(-e.length) === e.toLowerCase()) s = s.slice(0, -e.length);
    }
    if (/^[-+]?0x[0-9a-f]+$/i.test(s)) return parseInt(s, 16);
    if (/^0b[01]+$/i.test(s)) return parseInt(s.slice(2), 2);
    if (/^[0-9a-f]+h$/i.test(s)) return parseInt(s.slice(0, -1), 16);
    if (f.hex && /^[0-9a-f]+$/i.test(s)) return parseInt(s, 16);
    if (f.bytes) {
      var m1 = /^(\d+(?:\.\d+)?)(k|kb|kib)$/i.exec(s);
      if (m1) return parseFloat(m1[1]) * 1024;
      var m2 = /^(\d+(?:\.\d+)?)(b|byte|bytes)$/i.exec(s);
      if (m2) return parseFloat(m2[1]);
    }
    s = s.replace(/(hz|v|w|a|s|%|ohm|Ω|baud|bit\/s|bps|tq)$/i, '');
    var m = /^([-+]?\d*\.?\d+(?:e[-+]?\d+)?)(k|M|m|µ|u)?$/.exec(s);
    if (!m) return NaN;
    var v = parseFloat(m[1]), p = m[2];
    if (p === 'k') v *= 1e3; else if (p === 'M') v *= 1e6; else if (p === 'm') v *= 1e-3; else if (p === 'µ' || p === 'u') v *= 1e-6;
    return v;
  }
  function normTekst(s) { return String(s).toLowerCase().replace(/\s+/g, '').replace(/[.;:]+$/, ''); }
  function tallOk(v, f) {
    if (isNaN(v)) return false;
    var tol = Math.max(f.abs || 0, (f.rel || 0) * Math.abs(f.svar));
    if (!f.abs && !f.rel) tol = 1e-9 + 1e-9 * Math.abs(f.svar);
    return Math.abs(v - f.svar) <= tol;
  }
  function svarTekst(f) {
    if (f.vis) return f.vis;
    if (f.hex) return hex(f.svar, f.siffer || 2);
    return tallTekst(f.svar) + (f.enhet ? ' ' + f.enhet : '');
  }

  /* ================= Oppgavemotor =================
   * lagOppgave(rot, q, opts) tegner en oppgave og returnerer { ret(), fasit() }.
   * ret() retter, viser tilbakemelding og returnerer { andel: 0..1, ok: bool }.
   */
  var TYPE_NAVN = {
    flervalg: 'Flervalg', flere: 'Flere riktige', sant: 'Sant/usant', tall: 'Tallsvar', tekst: 'Kortsvar',
    koble: 'Koble sammen', figur: 'Plasser i figur', fyll: 'Fyll inn', kodeluke: 'Kodeluker', gen: 'Generert'
  };
  var NIVA_NAVN = { 1: 'Grunnleggende', 2: 'Middels', 3: 'Krevende' };

  function lagOppgave(rot, q, opts) {
    opts = opts || {};
    var id = uid(), r = RENDERE[q.type];
    if (window.OVING) window.OVING._sist = q;   // brukes av testene
    if (!r) { rot.innerHTML = '<p class="feil">Ukjent oppgavetype ' + esc(q.type) + '</p>'; return { ret: function () { return { andel: 0, ok: false }; } }; }
    var tekst = q.html || fmt(q.s || '');
    rot.innerHTML = '<div class="op-tekst">' + tekst + '</div><div class="op-kropp">' + r.html(q, id) + '</div>' +
      '<div class="op-bunn">' + (opts.eksamen ? '' : '<button type="button" class="knapp knapp-primar op-sjekk">Sjekk svar</button>') +
      (opts.ekstraKnapper || '') + '</div><div class="op-svar" aria-live="polite" hidden></div>';
    if (r.koble) r.koble(rot, q, id);
    var api = {
      ret: function () {
        var res = r.ret(rot, q, id);
        rot.classList.add('rettet');
        rot.classList.toggle('op-riktig', res.ok);
        rot.classList.toggle('op-delvis', !res.ok && res.andel > 0);
        rot.classList.toggle('op-feil', !res.ok && res.andel === 0);
        var boks = rot.querySelector('.op-svar');
        boks.hidden = false;
        boks.innerHTML = '<p class="op-dom">' + (res.ok ? '✓ Riktig.' : res.andel > 0 ? '◐ Delvis riktig (' + Math.round(res.andel * 100) + ' %).' : '✗ Ikke riktig.') + '</p>' +
          (res.fasit ? '<p class="op-fasit"><strong>Fasit:</strong> ' + res.fasit + '</p>' : '') +
          (q.losning ? '<div class="op-losning">' + q.losning + '</div>' : '') +
          (q.f ? '<p class="op-forklaring">' + fmt(q.f) + '</p>' : '') +
          (opts.skjulTeori ? '' : teoriLenke(q.kap, q.a));
        if (opts.etterRetting) opts.etterRetting(res);
        return res;
      }
    };
    var knapp = rot.querySelector('.op-sjekk');
    if (knapp) knapp.addEventListener('click', function () { api.ret(); });
    return api;
  }

  function valgListe(alternativer, navn, type) {
    return alternativer.map(function (a) {
      return '<label class="valg-rad"><input type="' + type + '" name="' + navn + '" value="' + a.i + '"><span>' + fmt(a.t) + '</span></label>';
    }).join('');
  }
  function select(navn, alternativer, cls) {
    return '<select class="' + (cls || 'op-select') + '" name="' + navn + '"><option value="">Velg …</option>' +
      alternativer.map(function (a, i) { return '<option value="' + esc(a) + '">' + esc(a) + '</option>'; }).join('') + '</select>';
  }
  function merk(el, ok) { if (!el) return; el.classList.remove('felt-riktig', 'felt-feil'); el.classList.add(ok ? 'felt-riktig' : 'felt-feil'); }

  var RENDERE = {
    flervalg: {
      html: function (q, id) {
        if (!q._orden) q._orden = stokk(q.v.map(function (_, i) { return i; }));
        return '<div class="valg-liste">' + valgListe(q._orden.map(function (i) { return { i: i, t: q.v[i] }; }), id, 'radio') + '</div>';
      },
      ret: function (rot, q, id) {
        var v = rot.querySelector('input[name="' + id + '"]:checked'), valgt = v ? +v.value : -1;
        rot.querySelectorAll('.valg-rad').forEach(function (l) {
          var i = +l.querySelector('input').value;
          l.classList.toggle('riktig', i === q.r);
          l.classList.toggle('feil', i === valgt && i !== q.r);
        });
        return { andel: valgt === q.r ? 1 : 0, ok: valgt === q.r };
      }
    },
    flere: {
      html: function (q, id) {
        if (!q._orden) q._orden = stokk(q.v.map(function (_, i) { return i; }));
        return '<p class="op-hint">Kryss av for alle som er riktige.</p><div class="valg-liste">' + valgListe(q._orden.map(function (i) { return { i: i, t: q.v[i] }; }), id, 'checkbox') + '</div>';
      },
      ret: function (rot, q, id) {
        var valgt = Array.prototype.map.call(rot.querySelectorAll('input[name="' + id + '"]:checked'), function (x) { return +x.value; });
        var rett = 0, galt = 0;
        rot.querySelectorAll('.valg-rad').forEach(function (l) {
          var i = +l.querySelector('input').value, skal = q.r.indexOf(i) >= 0, er = valgt.indexOf(i) >= 0;
          l.classList.toggle('riktig', skal);
          l.classList.toggle('feil', er && !skal);
          if (er && skal) rett++;
          if (er && !skal) galt++;
        });
        var andel = Math.max(0, (rett - galt) / q.r.length);
        return { andel: andel, ok: rett === q.r.length && galt === 0 };
      }
    },
    sant: {
      html: function (q, id) {
        return '<table class="sant-tabell"><thead><tr><th>Utsagn</th><th>Sant</th><th>Usant</th></tr></thead><tbody>' +
          q.u.map(function (u, i) {
            return '<tr data-i="' + i + '"><td>' + fmt(u.t) + '</td><td><input type="radio" aria-label="Sant" name="' + id + '-' + i + '" value="1"></td><td><input type="radio" aria-label="Usant" name="' + id + '-' + i + '" value="0"></td></tr>';
          }).join('') + '</tbody></table>';
      },
      ret: function (rot, q, id) {
        var n = 0;
        q.u.forEach(function (u, i) {
          var v = rot.querySelector('input[name="' + id + '-' + i + '"]:checked');
          var ok = !!v && (v.value === '1') === u.r;
          if (ok) n++;
          var tr = rot.querySelector('tr[data-i="' + i + '"]');
          tr.classList.toggle('rad-riktig', ok); tr.classList.toggle('rad-feil', !ok);
          tr.title = 'Riktig svar: ' + (u.r ? 'sant' : 'usant');
          if (!tr.querySelector('.rad-fasit')) tr.cells[0].insertAdjacentHTML('beforeend', ' <span class="rad-fasit">(' + (u.r ? 'sant' : 'usant') + (u.f ? ': ' + fmt(u.f) : '') + ')</span>');
        });
        return { andel: n / q.u.length, ok: n === q.u.length };
      }
    },
    tall: {
      html: function (q, id) {
        return '<div class="felt-liste">' + q.felt.map(function (f, i) {
          return '<label class="felt"><span class="felt-navn">' + fmt(f.l) + '</span><span class="felt-inn"><input type="text" inputmode="text" autocomplete="off" spellcheck="false" name="' + id + '-' + i + '">' +
            (f.enhet ? '<span class="felt-enhet">' + esc(f.enhet) + '</span>' : '') + '</span></label>';
        }).join('') + '</div>';
      },
      ret: function (rot, q, id) {
        var n = 0, fasit = [];
        q.felt.forEach(function (f, i) {
          var inp = rot.querySelector('input[name="' + id + '-' + i + '"]');
          var ok = f.sjekk ? f.sjekk(inp.value) : (f.godta ? f.godta.some(function (g) { return normTekst(g) === normTekst(inp.value); }) : tallOk(tolkTall(inp.value, f), f));
          if (ok) n++;
          merk(inp, ok);
          fasit.push(fmt(f.l) + ' = <strong>' + esc(svarTekst(f)) + '</strong>');
        });
        return { andel: n / q.felt.length, ok: n === q.felt.length, fasit: fasit.join(', ') };
      }
    },
    tekst: {
      html: function (q, id) { return RENDERE.tall.html(q, id); },
      ret: function (rot, q, id) {
        var n = 0, fasit = [];
        q.felt.forEach(function (f, i) {
          var inp = rot.querySelector('input[name="' + id + '-' + i + '"]');
          var ok = f.svar.some(function (g) { return normTekst(g) === normTekst(inp.value); });
          if (ok) n++;
          merk(inp, ok);
          fasit.push(fmt(f.l) + ' = <strong>' + esc(f.svar[0]) + '</strong>');
        });
        return { andel: n / q.felt.length, ok: n === q.felt.length, fasit: fasit.join(', ') };
      }
    },
    koble: {
      html: function (q, id) {
        var hoyre = q.par.map(function (p) { return p[1]; }).concat(q.ekstra || []);
        if (!q._hoyre) q._hoyre = stokk(hoyre.filter(function (x, i) { return hoyre.indexOf(x) === i; }));
        return '<table class="koble-tabell"><tbody>' + q.par.map(function (p, i) {
          return '<tr data-i="' + i + '"><td>' + fmt(p[0]) + '</td><td>' + select(id + '-' + i, q._hoyre) + '</td></tr>';
        }).join('') + '</tbody></table>';
      },
      ret: function (rot, q, id) {
        var n = 0, fasit = [];
        q.par.forEach(function (p, i) {
          var s = rot.querySelector('select[name="' + id + '-' + i + '"]'), ok = s.value === p[1];
          if (ok) n++;
          merk(s, ok);
          if (!ok) fasit.push(fmt(p[0]) + ' → <strong>' + esc(p[1]) + '</strong>');
        });
        return { andel: n / q.par.length, ok: n === q.par.length, fasit: fasit.length ? fasit.join('; ') : '' };
      }
    },
    fyll: {
      html: function (q, id) {
        var i = 0;
        return '<p class="fyll-tekst">' + fmt(q.tekst).replace(/\[\[(\d+)\]\]/g, function (_, n) {
          return '<input type="text" class="fyll-felt" autocomplete="off" spellcheck="false" aria-label="Luke ' + (+n + 1) + '" name="' + id + '-' + n + '">';
        }) + '</p>';
      },
      ret: function (rot, q, id) {
        var n = 0, fasit = [];
        q.svar.forEach(function (godta, i) {
          var inp = rot.querySelector('input[name="' + id + '-' + i + '"]');
          var ok = godta.some(function (g) { return normTekst(g) === normTekst(inp.value); });
          if (ok) n++;
          merk(inp, ok);
          fasit.push('luke ' + (i + 1) + ': <strong>' + esc(godta[0]) + '</strong>');
        });
        return { andel: n / q.svar.length, ok: n === q.svar.length, fasit: fasit.join(', ') };
      }
    },
    kodeluke: {
      html: function (q, id) {
        var kode = esc(q.kode).replace(/\[\[(\d+)\]\]/g, function (_, n) {
          var l = q.luker[+n];
          return '<select class="kode-select" name="' + id + '-' + n + '" aria-label="Luke ' + (+n + 1) + '"><option value="">…</option>' +
            l.v.map(function (v, i) { return '<option value="' + i + '">' + esc(v) + '</option>'; }).join('') + '</select>';
        });
        return '<pre class="kodeluke"><code>' + kode + '</code></pre>';
      },
      ret: function (rot, q, id) {
        var n = 0, fasit = [];
        q.luker.forEach(function (l, i) {
          var s = rot.querySelector('select[name="' + id + '-' + i + '"]'), ok = s.value !== '' && +s.value === l.r;
          if (ok) n++;
          merk(s, ok);
          fasit.push((i + 1) + ': <code>' + esc(l.v[l.r]) + '</code>');
        });
        return { andel: n / q.luker.length, ok: n === q.luker.length, fasit: fasit.join(', ') };
      }
    },
    figur: {
      html: function (q, id) {
        var etiketter = q._etiketter || (q._etiketter = stokk(q.luker.map(function (l) { return l.svar; }).concat(q.distraktorer || [])));
        return '<div class="figur-ramme">' + FIGURER[q.figur]() + '</div>' +
          '<p class="op-hint">Velg en etikett for hver nummererte boks. Noen etiketter er distraktorer.</p>' +
          '<ol class="figur-luker">' + q.luker.map(function (l, i) {
            return '<li><span class="luke-nr">' + l.nr + '</span><span class="luke-hint">' + fmt(l.hint) + '</span>' + select(id + '-' + i, etiketter) + '</li>';
          }).join('') + '</ol>';
      },
      koble: function (rot, q, id) {
        q.luker.forEach(function (l, i) {
          var s = rot.querySelector('select[name="' + id + '-' + i + '"]');
          s.addEventListener('change', function () {
            var tx = rot.querySelector('.fig-luke[data-nr="' + l.nr + '"] text.fig-svar');
            if (tx) tx.textContent = s.value || '?';
          });
        });
      },
      ret: function (rot, q, id) {
        var n = 0, fasit = [];
        q.luker.forEach(function (l, i) {
          var s = rot.querySelector('select[name="' + id + '-' + i + '"]'), ok = s.value === l.svar;
          if (ok) n++;
          merk(s, ok);
          var g = rot.querySelector('.fig-luke[data-nr="' + l.nr + '"]');
          if (g) { g.classList.toggle('fig-ok', ok); g.classList.toggle('fig-galt', !ok); }
          if (!ok) fasit.push(l.nr + ' = <strong>' + esc(l.svar) + '</strong>');
        });
        return { andel: n / q.luker.length, ok: n === q.luker.length, fasit: fasit.join(', ') };
      }
    },
    gen: {
      html: function (q, id) { return RENDERE.tall.html(q, id); },
      ret: function (rot, q, id) { return RENDERE.tall.ret(rot, q, id); }
    }
  };

  /* ================= Figurer (egne blokkdiagrammer av labsystemet) ================= */
  function svgBoks(x, y, w, h, nr, fast) {
    if (fast) return '<g><rect class="fig-fast" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6"/><text class="fig-tekst" x="' + (x + w / 2) + '" y="' + (y + h / 2 + 4) + '" text-anchor="middle">' + esc(fast) + '</text></g>';
    return '<g class="fig-luke" data-nr="' + nr + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6"/>' +
      '<circle cx="' + (x + 2) + '" cy="' + (y + 2) + '" r="10"/><text class="fig-nr" x="' + (x + 2) + '" y="' + (y + 6) + '" text-anchor="middle">' + nr + '</text>' +
      '<text class="fig-svar" x="' + (x + w / 2) + '" y="' + (y + h / 2 + 4) + '" text-anchor="middle">?</text></g>';
  }
  function svgLinje(pkt, etikett, lx, ly, pil) {
    var d = pkt.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join(' ');
    return '<path class="fig-linje" d="' + d + '"' + (pil ? ' marker-end="url(#pil)"' : '') + '/>' +
      (etikett ? '<text class="fig-etikett" x="' + lx + '" y="' + ly + '">' + esc(etikett) + '</text>' : '');
  }
  var PIL = '<defs><marker id="pil" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="fig-pil"/></marker></defs>';
  var FIGURER = {
    node1: function () {
      var s = '<svg class="figur" viewBox="0 0 760 470" role="img" aria-label="Blokkdiagram for node 1 med nummererte bokser">' + PIL;
      s += svgBoks(10, 20, 110, 36, 0, '8–12 V inn') + svgBoks(160, 20, 130, 36, 1);
      s += svgLinje([[120, 38], [158, 38]], '', 0, 0, true);
      s += svgLinje([[225, 56], [225, 118]], '5 V', 232, 90, true);
      s += svgBoks(10, 150, 110, 36, 0, 'PC (DB9)') + svgBoks(10, 230, 110, 40, 2);
      s += svgLinje([[65, 186], [65, 228]], 'RS-232', 72, 212, true);
      s += svgBoks(160, 120, 130, 170, 3);
      s += svgLinje([[120, 250], [158, 250]], 'UART', 122, 244, true);
      // ekstern buss
      s += svgBoks(360, 90, 120, 40, 4) + svgBoks(360, 200, 120, 40, 5);
      s += svgLinje([[290, 160], [330, 160], [330, 110], [358, 110]], 'AD0–7, ALE', 296, 176, true);
      s += svgLinje([[290, 220], [358, 220]], 'A8–A11', 296, 214, true);
      s += svgBoks(560, 40, 130, 40, 6) + svgBoks(560, 140, 130, 40, 7);
      s += svgLinje([[480, 110], [520, 110], [520, 60], [558, 60]], 'A0–7', 486, 104, true);
      s += svgLinje([[520, 110], [520, 160], [558, 160]], '', 0, 0, true);
      s += svgLinje([[480, 220], [540, 220], [540, 175], [558, 175]], 'CS', 492, 214, true);
      s += svgLinje([[540, 175], [540, 75], [558, 75]], '', 0, 0, true);
      s += svgLinje([[290, 125], [300, 125], [300, 10], [720, 10], [720, 52], [692, 52]], 'D0–7 (data)', 470, 24, true);
      s += svgLinje([[720, 52], [720, 152], [692, 152]], '', 0, 0, true);
      // SPI
      s += svgBoks(360, 300, 120, 40, 8) + svgBoks(560, 300, 140, 40, 9) + svgBoks(560, 245, 140, 34, 0, 'CAN-buss (CANH/CANL)');
      s += svgLinje([[290, 270], [330, 270], [330, 320], [358, 320]], 'SPI', 296, 264, true);
      s += svgLinje([[480, 320], [558, 320]], 'TXD/RXD', 488, 314, true);
      s += svgLinje([[630, 300], [630, 281]], '', 0, 0, true);
      s += '<rect class="fig-ramme" x="345" y="365" width="405" height="98" rx="10"/><text class="fig-etikett" x="355" y="458">User-I/O board</text>';
      s += svgBoks(360, 380, 120, 40, 10) + svgBoks(500, 380, 110, 40, 11) + svgBoks(630, 380, 110, 34, 12) + svgBoks(630, 424, 110, 30, 13);
      s += svgLinje([[330, 320], [330, 400], [358, 400]], '', 0, 0, true);
      s += svgLinje([[330, 400], [330, 445], [555, 445], [555, 422]], 'SPI', 400, 440, true);
      s += svgLinje([[628, 397], [612, 397]], '', 0, 0, true);
      s += svgLinje([[740, 439], [752, 439], [752, 165], [692, 165]], 'analog', 700, 196, true);
      s += '</svg>';
      return s;
    },
    node2: function () {
      var s = '<svg class="figur" viewBox="0 0 830 340" role="img" aria-label="Blokkdiagram for node 2 med nummererte bokser">' + PIL;
      s += '<rect class="fig-ramme" x="150" y="12" width="535" height="316" rx="10"/><text class="fig-etikett" x="160" y="320">Arduino Due + motorskjold</text>';
      // linjer først, så boksene oppå
      s += svgLinje([[120, 58], [168, 58]], '', 0, 0, true);                          // PC -> 16U2
      s += svgLinje([[230, 78], [230, 170], [318, 170]], 'UART', 238, 162, true);     // 16U2 -> MCU
      s += svgLinje([[320, 260], [292, 260]], '', 0, 0, true);                       // MCU -> CAN-transceiver
      s += svgLinje([[170, 260], [122, 260]], '', 0, 0, true);                       // transceiver -> buss
      s += svgLinje([[440, 140], [610, 140], [610, 78]], '', 0, 0, true);            // MCU -> motordriver
      s += svgLinje([[670, 58], [698, 58]], '', 0, 0, true);                         // driver -> motor
      s += svgLinje([[700, 208], [672, 208]], '', 0, 0, true);                       // enkoder -> kontakt
      s += svgLinje([[550, 208], [442, 208]], '', 0, 0, true);                       // kontakt -> MCU
      s += svgLinje([[440, 278], [548, 278]], '', 0, 0, true);                       // MCU -> servokontakt
      s += svgLinje([[670, 278], [698, 278]], '', 0, 0, true);                       // kontakt -> servo
      s += svgBoks(10, 40, 110, 36, 0, 'PC (USB)') + svgBoks(170, 38, 120, 40, 1);
      s += svgBoks(320, 110, 120, 190, 2);
      s += svgBoks(170, 240, 120, 40, 3) + svgBoks(10, 242, 110, 36, 0, 'CAN-buss');
      s += svgBoks(550, 40, 120, 38, 4) + svgBoks(700, 40, 110, 36, 0, 'DC-motor');
      s += svgBoks(447, 128, 96, 24, 5);
      s += svgBoks(550, 190, 120, 38, 6) + svgBoks(700, 190, 110, 36, 0, 'Enkoder');
      s += svgBoks(447, 196, 96, 24, 7);
      s += svgBoks(550, 260, 120, 38, 8) + svgBoks(700, 260, 110, 36, 0, 'Servo');
      s += svgBoks(447, 266, 96, 24, 9);
      s += '</svg>';
      return s;
    }
  };

  /* ================= Generatorer ================= */
  function svgSpi(mode, mosi, miso) {
    var cpol = mode >> 1, cpha = mode & 1, w = 34, x0 = 90, start = x0 + 30, nb = 8, slutt = start + nb * w;
    var rad = { ss: 30, sck: 80, mosi: 130, miso: 180 }, h = 26;
    function niv(y, hoy) { return hoy ? y - h / 2 : y + h / 2; }
    var s = '<svg class="figur spi-figur" viewBox="0 0 ' + (slutt + 50) + ' 205" role="img" aria-label="SPI-bølgeform for 8 bit">';
    for (var i = 0; i <= nb; i++) s += '<line class="fig-rutenett" x1="' + (start + i * w) + '" y1="8" x2="' + (start + i * w) + '" y2="200"/>';
    ['/SS', 'SCK', 'MOSI', 'MISO'].forEach(function (n, k) { s += '<text class="fig-signal" x="8" y="' + (34 + k * 50) + '">' + n + '</text>'; });
    // /SS: høy, går lav et halvt bit før første bit, høy igjen etter siste bit
    var ssNed = start - w / 2, ssOpp = slutt + w / 2;
    s += '<path class="fig-bolge" d="M' + x0 + ' ' + niv(rad.ss, 1) + ' L' + ssNed + ' ' + niv(rad.ss, 1) + ' L' + ssNed + ' ' + niv(rad.ss, 0) + ' L' + ssOpp + ' ' + niv(rad.ss, 0) + ' L' + ssOpp + ' ' + niv(rad.ss, 1) + ' L' + (slutt + 45) + ' ' + niv(rad.ss, 1) + '"/>';
    // SCK: CPHA=0 → ledende flanke midt i bitet; CPHA=1 → ledende flanke ved bitstart
    var hvile = cpol === 1, d = 'M' + x0 + ' ' + niv(rad.sck, hvile), y = hvile;
    function til(x, ny) { if (ny !== y) { d += ' L' + x + ' ' + niv(rad.sck, y) + ' L' + x + ' ' + niv(rad.sck, ny); y = ny; } }
    for (var b = 0; b < nb; b++) {
      var bs = start + b * w;
      if (cpha === 0) { til(bs + w / 2, !hvile); til(bs + w, hvile); }
      else { til(bs, !hvile); til(bs + w / 2, hvile); }
    }
    d += ' L' + (slutt + 45) + ' ' + niv(rad.sck, y);
    s += '<path class="fig-bolge" d="' + d + '"/>';
    // Data: skiftes ved bitgrensene (CPHA=0) eller ved ledende flanke = bitstart (CPHA=1).
    function data(byte, yc) {
      var bits = [], p = '';
      for (var k = 7; k >= 0; k--) bits.push((byte >> k) & 1);
      var forst = cpha === 0 ? ssNed : start;
      // udrevet (stiplet midtlinje) før data og etter /SS går høy
      var u = '<path class="fig-udrevet" d="M' + x0 + ' ' + yc + ' L' + forst + ' ' + yc + '"/>' +
        '<path class="fig-udrevet" d="M' + ssOpp + ' ' + yc + ' L' + (slutt + 45) + ' ' + yc + '"/>';
      var yy = niv(yc, bits[0]);
      p = 'M' + forst + ' ' + yc + ' L' + forst + ' ' + yy;
      for (var j = 0; j < nb; j++) {
        var xs = start + j * w, ny = niv(yc, bits[j]);
        if (j > 0 && ny !== yy) { p += ' L' + xs + ' ' + yy + ' L' + xs + ' ' + ny; yy = ny; }
      }
      p += ' L' + ssOpp + ' ' + yy + ' L' + ssOpp + ' ' + yc;
      return u + '<path class="fig-bolge" d="' + p + '"/>';
    }
    s += data(mosi, rad.mosi) + data(miso, rad.miso) + '</svg>';
    return s;
  }

  function finnPrescaler(F, f, liste, maks) {
    for (var i = 0; i < liste.length; i++) {
      var N = liste[i], ocr = Math.round(F / (N * f)) - 1;
      if (ocr >= 0 && ocr <= maks) return { N: N, ocr: ocr };
    }
    return null;
  }
  var PRESKALER = {
    0: [1, 8, 64, 256, 1024], 1: [1, 8, 64, 256, 1024], 2: [1, 8, 32, 64, 128, 256, 1024], 3: [1, 8, 16, 32, 64, 256, 1024]
  };
  var FREKV = [4915200, 8000000, 16000000, 6553600, 1843200];
  function mhz(F) { return tallTekst(F / 1e6, 4) + ' MHz'; }

  var GENERATORER = [
    {
      id: 'spi', navn: 'SPI-bølgeform', beskr: 'Les byten på MOSI og MISO i modus 0–3.', kap: '06-serielle-busser', a: 'SPI (Serial Peripheral Interface)',
      lag: function () {
        var mode = rnd(0, 3), mosi = rnd(1, 254), miso = rnd(1, 254);
        var cpol = mode >> 1, cpha = mode & 1;
        return {
          html: '<p>SPI-bussen går i <strong>modus ' + mode + '</strong> (CPOL = ' + cpol + ', CPHA = ' + cpha + '). Les av hva master sender på MOSI og hva slaven svarer på MISO. Det er 8 bit med MSB først. Stiplet midtlinje betyr at linjen ikke drives. Oppgi svarene i hex.</p>' + '<div class="figur-ramme">' + svgSpi(mode, mosi, miso) + '</div>',
          felt: [{ l: 'Master sender (MOSI)', svar: mosi, hex: true }, { l: 'Slave sender (MISO)', svar: miso, hex: true }],
          losning: '<p>I modus ' + mode + ' er klokken ' + (cpol ? 'høy' : 'lav') + ' i hvile, og data samples på ' + (cpha ? 'den <strong>bakre</strong> (andre) flanken' : 'den <strong>ledende</strong> (første) flanken') +
            ' i hver klokkeperiode, altså ' + (cpol ^ cpha ? 'fallende' : 'stigende') + ' flanke. MOSI = ' + bin(mosi, 8) + ' = ' + hex(mosi) + ', MISO = ' + bin(miso, 8) + ' = ' + hex(miso) + '.</p>'
        };
      }
    },
    {
      id: 'can-arb', navn: 'CAN-arbitrering', beskr: 'Finn rekkefølgen meldingene sendes i.', kap: '07-can', a: 'Arbitrering',
      lag: function () {
        var n = 4, ider = [], noder = ['A', 'B', 'C', 'D'];
        while (ider.length < n) { var x = rnd(0x010, 0x7EF); if (ider.indexOf(x) < 0) ider.push(x); }
        var opptatt = Math.random() < 0.35 ? rnd(0, n - 1) : -1;
        var visBin = Math.random() < 0.5;
        var rekke = noder.slice().sort(function (a, b) {
          var ia = noder.indexOf(a), ib = noder.indexOf(b);
          if (ia === opptatt) return -1; if (ib === opptatt) return 1;
          return ider[ia] - ider[ib];
        });
        // vinneren av den første arbitreringen blant de ventende
        var ventende = noder.filter(function (_, i) { return i !== opptatt; }).sort(function (a, b) { return ider[noder.indexOf(a)] - ider[noder.indexOf(b)]; });
        var vinner = ventende[0], taper = ventende[1];
        var iv = ider[noder.indexOf(vinner)], it = ider[noder.indexOf(taper)], bit = 10;
        while (bit >= 0 && ((iv >> bit) & 1) === ((it >> bit) & 1)) bit--;
        var tabell = '<table class="liten-tabell"><thead><tr><th>Node</th><th>Identifikator (11 bit)</th></tr></thead><tbody>' + noder.map(function (nd, i) {
          return '<tr><td>' + nd + '</td><td><code>' + (visBin ? bin(ider[i], 11) : hex(ider[i], 3)) + '</code></td></tr>';
        }).join('') + '</tbody></table>';
        return {
          html: '<p>Fire noder vil sende en dataramme med standard identifikator (11 bit). ' +
            (opptatt >= 0 ? 'Node <strong>' + noder[opptatt] + '</strong> hadde allerede startet sin ramme da de andre ble klare. ' : 'Alle blir klare samtidig mens bussen er ledig. ') +
            'Hver node sender bare én ramme, og ingen feil oppstår.</p>' + tabell +
            '<p>Oppgi rekkefølgen som bokstaver (f.eks. <code>BDAC</code>). Oppgi også hvilket ID-bit node ' + taper + ' taper arbitreringen på i den første runden der ' + vinner + ' og ' + taper + ' konkurrerer. ID10 er MSB.</p>',
          felt: [
            { l: 'Rekkefølge', vis: rekke.join(''), sjekk: function (v) { return String(v).toUpperCase().replace(/[^A-D]/g, '') === rekke.join(''); } },
            { l: 'Node ' + taper + ' taper på bit ID', svar: bit, vis: 'ID' + bit, sjekk: function (v) { return tolkTall(String(v).replace(/^id/i, '')) === bit; } }
          ],
          losning: '<p>Lavest identifikator har høyest prioritet, fordi 0 er dominant og vinner bitvis arbitrering. ' + (opptatt >= 0 ? 'En ramme som allerede er i gang, blir ikke avbrutt, så ' + noder[opptatt] + ' sendes først. ' : '') +
            'ID-ene i stigende rekkefølge gir ' + rekke.join(', ') + '. ' + vinner + ' = ' + bin(iv, 11) + ' og ' + taper + ' = ' + bin(it, 11) + (bit === 10 ? ' er ulike allerede på ID10' : ' er like fra ID10 til og med ID' + (bit + 1)) + ', og på ID' + bit + ' sender ' + taper + ' recessiv 1 mens ' + vinner + ' sender dominant 0.</p>'
        };
      }
    },
    {
      id: 'stuff', navn: 'Bit stuffing', beskr: 'Sett inn stuffbitene i en CAN-bitstrøm.', kap: '07-can', a: 'Bit stuffing og koding',
      lag: function () {
        var bits = '', lengde = rnd(18, 24);
        while (bits.length < lengde) { var b = Math.random() < 0.5 ? '0' : '1', l = Math.random() < 0.45 ? rnd(5, 7) : rnd(1, 3); bits += new Array(l + 1).join(b); }
        bits = bits.slice(0, lengde);
        var ut = '', forrige = '', lop = 0, antall = 0;
        for (var i = 0; i < bits.length; i++) {
          var c = bits[i];
          if (c === forrige) lop++; else { forrige = c; lop = 1; }
          ut += c;
          if (lop === 5) { var s = c === '0' ? '1' : '0'; ut += s; antall++; forrige = s; lop = 1; }
        }
        return {
          html: '<p>Bitene under er et utdrag fra den delen av en CAN-ramme som stuffes (SOF til og med CRC). Tell bare bitene som står her, som om rekken starter på første bit.</p><p class="bitstreng"><code>' + bits.replace(/(.{4})/g, '$1 ') + '</code></p><p>Hvor mange stuffbit settes inn, og hvordan ser bitstrømmen ut på bussen? Skriv bitene uten mellomrom eller med mellomrom, det spiller ingen rolle.</p>',
          felt: [
            { l: 'Antall stuffbit', svar: antall },
            { l: 'Bitstrøm på bussen', vis: ut, sjekk: function (v) { return String(v).replace(/[^01]/g, '') === ut; } }
          ],
          losning: '<p>Etter fem like bit på rad settes det inn ett bit med motsatt verdi. Stuffbitet teller med i neste rekke. Resultat: <code>' + ut + '</code> (' + antall + ' stuffbit).</p>'
        };
      }
    },
    {
      id: 'minnekart', navn: 'Minnekart', beskr: 'Fra dekodingslogikk til start, slutt, størrelse og speiling.', kap: '03-minne-og-adressedekoding', a: 'Adressedekoding',
      lag: function () {
        var dek = rnd(2, 4), k = rnd(8, 12), krets = velg(['SRAM', 'ADC', 'OLED', 'I/O-krets']);
        if (k > 16 - dek) k = 16 - dek;
        var verdi = [], uttrykk = [];
        for (var i = 0; i < dek; i++) {
          var linje = 15 - i, v = rnd(0, 1);
          if (i === 0 && dek >= 3) v = 0; // unngå at alt havner øverst
          verdi.push(v);
          uttrykk.push((v ? '' : '¬') + 'A' + linje);
        }
        var start = 0;
        verdi.forEach(function (v, i) { if (v) start |= 1 << (15 - i); });
        var vindu = 1 << (16 - dek), slutt = start + vindu - 1, kretsStr = 1 << k, speil = vindu / kretsStr;
        return {
          html: '<p>En ' + krets + ' på ' + (kretsStr >= 1024 ? kretsStr / 1024 + ' KiB' : kretsStr + ' byte') + ' er koblet til en 16-bit adressebuss. Den bruker adresselinjene A0–A' + (k - 1) + '. Chip select er aktiv når</p>' +
            '<p class="uttrykk"><code>CS = ' + uttrykk.join(' · ') + '</code></p><p>(¬ betyr invertert, · betyr OG). De andre adresselinjene er ikke koblet til kretsen.</p>',
          felt: [
            { l: 'Første adresse der CS er aktiv (hex)', svar: start, hex: true, siffer: 4 },
            { l: 'Siste adresse der CS er aktiv (hex)', svar: slutt, hex: true, siffer: 4 },
            { l: 'Størrelse på adresseområdet (byte)', svar: vindu, bytes: true },
            { l: 'Hvor mange ganger kretsen speiles i området', svar: speil }
          ],
          losning: '<p>De dekodede linjene A15–A' + (16 - dek) + ' er låst til ' + verdi.join('') + '. Resten (A' + (15 - dek) + '–A0) kan være hva som helst, så området er ' + hex(start, 4) + '–' + hex(slutt, 4) + ', altså 2^' + (16 - dek) + ' = ' + vindu + ' byte. Kretsen bruker ' + k + ' adresselinjer (' + kretsStr + ' byte). ' + (speil > 1 ? 'Linjene A' + k + '–A' + (15 - dek) + ' er ikke koblet til kretsen, så den dukker opp ' + speil + ' ganger i området (speiling).' : 'Den fyller hele området, så det er ingen speiling.') + '</p>'
        };
      }
    },
    {
      id: 'ctc', navn: 'Timer i CTC', beskr: 'Prescaler, OCR og faktisk frekvens på ATmega162.', kap: '04-avbrudd-timere-pwm', a: 'Timerne på ATmega162',
      lag: function () {
        var F = velg(FREKV), timer = rnd(0, 3), f = velg([1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000]);
        var maks = (timer === 1 || timer === 3) ? 65535 : 255;
        var best = finnPrescaler(F, f, PRESKALER[timer], maks);
        if (!best) return GENERATORER[4].lag();
        var faktisk = F / (best.N * (best.ocr + 1));
        var gyldig = PRESKALER[timer];
        return {
          html: '<p>En ATmega162 går på F_CPU = ' + mhz(F) + '. <strong>Timer' + timer + '</strong> (' + (maks === 255 ? '8' : '16') + ' bit) skal i CTC-modus gi et compare match-avbrudd med <strong>' + f + ' Hz</strong>. Velg den minste prescaleren som gjør at OCR-verdien får plass, og rund OCR til nærmeste heltall.</p>' +
            '<p class="dempet">Prescalere for Timer' + timer + ': ' + gyldig.join(', ') + '.</p>',
          felt: [
            { l: 'Prescaler N', svar: best.N, sjekk: function (v) { return +tolkTall(v) === best.N; } },
            { l: 'OCR' + timer + (timer === 1 || timer === 3 ? 'A' : ''), svar: best.ocr, abs: 0 },
            { l: 'Faktisk frekvens', svar: faktisk, rel: 0.002, enhet: 'Hz' }
          ],
          losning: '<p>f = F_CPU / (N · (1 + OCR)), så OCR = F_CPU/(N·f) − 1. Med N = ' + best.N + ': ' + tallTekst(F / (best.N * f), 3) + ' − 1 ≈ ' + best.ocr + ' (maks ' + maks + '). ' +
            (gyldig.indexOf(best.N) > 0 ? 'Mindre prescalere gir OCR over ' + maks + '. ' : '') + 'Faktisk frekvens: ' + tallTekst(faktisk, 3) + ' Hz.</p>'
        };
      }
    },
    {
      id: 'uart', navn: 'UART-baudrate', beskr: 'UBRR og baudfeil.', kap: '06-serielle-busser', a: 'UART og RS-232',
      lag: function () {
        var F = velg(FREKV), B = velg([2400, 4800, 9600, 19200, 38400, 57600]), u2x = Math.random() < 0.3 ? 1 : 0;
        var del = u2x ? 8 : 16, ubrr = Math.round(F / (del * B)) - 1, ekte = F / (del * (ubrr + 1)), feil = (ekte / B - 1) * 100;
        return {
          html: '<p>USART0 på en ATmega162 med F_CPU = ' + mhz(F) + ' skal kjøre asynkront med <strong>' + B + ' baud</strong>, U2X = ' + u2x + '. Finn UBRR (rundet til nærmeste heltall), faktisk baudrate og feilen i prosent.</p>',
          felt: [
            { l: 'UBRR', svar: ubrr },
            { l: 'Faktisk baudrate', svar: ekte, rel: 0.001, enhet: 'baud' },
            { l: 'Feil', svar: feil, abs: 0.1, enhet: '%' }
          ],
          losning: '<p>UBRR = F_CPU/(' + del + '·BAUD) − 1 = ' + tallTekst(F / (del * B), 3) + ' − 1 ≈ ' + ubrr + '. Faktisk baud = F_CPU/(' + del + '·(UBRR+1)) = ' + tallTekst(ekte, 1) + ', altså ' + tallTekst(feil, 2) + ' %. ' +
            (Math.abs(feil) > 2 ? 'Feil over ca. 2 % er for mye for sikker kommunikasjon.' : 'Det er innenfor det som vanligvis fungerer.') + '</p>'
        };
      }
    },
    {
      id: 'adc', navn: 'A/D-omforming', beskr: 'LSB, digital kode og tilbake til spenning.', kap: '05-adc-dac-analog', a: 'Begreper for ADC (analog-to-digital converter)',
      lag: function () {
        var n = velg([8, 10, 12]), vref = velg([2.5, 3.3, 5.0, 2.56]), maks = Math.pow(2, n);
        var vin = Math.round(Math.random() * vref * 0.95 * 1000) / 1000, kode = Math.floor(vin / vref * maks);
        var kode2 = rnd(1, maks - 1), v2 = kode2 * vref / maks;
        return {
          html: '<p>En ' + n + '-bit unipolar ADC har V_ref = ' + tallTekst(vref) + ' V og 1 LSB = V_ref/2^n.</p>',
          felt: [
            { l: '1 LSB', svar: vref / maks * 1000, rel: 0.01, enhet: 'mV' },
            { l: 'Kode for V_in = ' + tallTekst(vin, 3) + ' V (desimalt)', svar: kode, abs: 1 },
            { l: 'Spenning for kode ' + kode2, svar: v2, rel: 0.005, abs: vref / maks, enhet: 'V' }
          ],
          f: 'Om koden rundes ned eller til nærmeste, varierer mellom datablader. Svar innenfor ±1 LSB godtas.',
          losning: '<p>1 LSB = ' + tallTekst(vref) + '/' + maks + ' = ' + tallTekst(vref / maks * 1000, 3) + ' mV. Kode = ⌊' + tallTekst(vin, 3) + '/' + tallTekst(vref) + ' · ' + maks + '⌋ = ' + kode + '. Kode ' + kode2 + ' tilsvarer ' + tallTekst(v2, 4) + ' V.</p>'
        };
      }
    },
    {
      id: 'can-bt', navn: 'CAN bit-timing', beskr: 'BRP og registerverdier for MCP2515 og ATSAM3X8E.', kap: '07-can', a: 'Bit timing',
      lag: function () {
        var kombo = [];
        [125000, 250000, 500000, 1000000].forEach(function (br) {
          [8, 10, 12, 16, 20].forEach(function (ntq) {
            var tq = 1 / (br * ntq), brpM = 16e6 * tq / 2 - 1, brpS = 42e6 * tq - 1;
            if (Math.abs(brpM - Math.round(brpM)) < 1e-9 && brpM >= 0 && brpM <= 63 && Math.abs(brpS - Math.round(brpS)) < 1e-9 && brpS >= 1) kombo.push({ br: br, ntq: ntq, tq: tq, brpM: Math.round(brpM), brpS: Math.round(brpS) });
          });
        });
        var k = velg(kombo), prop = rnd(1, Math.min(3, k.ntq - 5)), sp = Math.round(k.ntq * velg([0.625, 0.75, 0.8]));
        var ps1 = sp - 1 - prop, ps2 = k.ntq - sp;
        if (ps1 < 1 || ps2 < 2 || ps1 > 8 || ps2 > 8 || ps1 + prop < ps2) return GENERATORER[7].lag();
        var cnf1 = k.brpM, cnf2 = 0x80 | ((ps1 - 1) << 3) | (prop - 1), cnf3 = ps2 - 1;
        return {
          html: '<p>Bussen skal gå på <strong>' + k.br / 1000 + ' kbit/s</strong> med <strong>' + k.ntq + ' TQ</strong> per bit: SYNC = 1, PROP = ' + prop + ', samplepunkt etter ' + sp + ' TQ (' + Math.round(100 * sp / k.ntq) + ' %). SJW = 1 TQ og én sample per bit.</p>' +
            '<p>Node 1 bruker MCP2515 med 16 MHz krystall: TQ = 2·(BRP+1)/F_OSC, og PRSEG, PHSEG1 og PHSEG2 lagres som «verdi − 1». BTLMODE = 1. Node 2 bruker ATSAM3X8E, og her antar vi at CAN-kontrolleren klokkes med <strong>42 MHz</strong> (MCK/2): t_CSC = (BRP+1)/42 MHz.</p>',
          felt: [
            { l: 'PS1 (TQ)', svar: ps1 }, { l: 'PS2 (TQ)', svar: ps2 },
            { l: 'MCP2515 BRP', svar: k.brpM }, { l: 'CNF1 (hex)', svar: cnf1, hex: true }, { l: 'CNF2 (hex)', svar: cnf2, hex: true }, { l: 'CNF3 (hex)', svar: cnf3, hex: true },
            { l: 'ATSAM BRP', svar: k.brpS }
          ],
          losning: '<p>TQ = 1/(' + k.br + '·' + k.ntq + ') = ' + tallTekst(k.tq * 1e9, 1) + ' ns. PS1 = ' + sp + ' − 1 − ' + prop + ' = ' + ps1 + ', PS2 = ' + k.ntq + ' − ' + sp + ' = ' + ps2 + '. ' +
            'MCP2515: BRP = TQ·16 MHz/2 − 1 = ' + k.brpM + ', CNF1 = ' + hex(cnf1) + ' (SJW = 0 betyr 1 TQ), CNF2 = 0x80 | (' + (ps1 - 1) + '<<3) | ' + (prop - 1) + ' = ' + hex(cnf2) + ', CNF3 = ' + hex(cnf3) + '. ' +
            'ATSAM: BRP = TQ·42 MHz − 1 = ' + k.brpS + ', og PROPAG = ' + (prop - 1) + ', PHASE1 = ' + (ps1 - 1) + ', PHASE2 = ' + (ps2 - 1) + '.</p>'
        };
      }
    },
    {
      id: 'servo', navn: 'Servo-PWM', beskr: 'Timer1 i fast PWM med ICR1 som TOP.', kap: '04-avbrudd-timere-pwm', a: 'PWM',
      lag: function () {
        var F = velg(FREKV), fp = 50, puls = velg([0.9, 1.0, 1.2, 1.5, 1.8, 2.0, 2.1]);
        var best = null;
        [1, 8, 64, 256, 1024].some(function (N) { var top = Math.round(F / (N * fp)) - 1; if (top <= 65535) { best = { N: N, top: top }; return true; } return false; });
        var ocr = Math.round(F * puls / 1000 / best.N) - 1;
        return {
          html: '<p>En servo skal styres med 50 Hz PWM fra Timer1 på en ATmega162 med F_CPU = ' + mhz(F) + '. Timeren går i fast PWM-modus 14 (TOP = ICR1), ikke-inverterende utgang på OC1A. Pulsen skal være <strong>' + tallTekst(puls) + ' ms</strong>. Velg minste prescaler som gir TOP ≤ 65535.</p>',
          felt: [
            { l: 'Prescaler N', svar: best.N },
            { l: 'ICR1', svar: best.top, abs: 1 },
            { l: 'OCR1A', svar: ocr, abs: 1 }
          ],
          losning: '<p>f_PWM = F_CPU/(N·(1+TOP)), så TOP = ' + tallTekst(F / (best.N * fp), 2) + ' − 1 ≈ ' + best.top + '. Pulsen er høy i OCR1A + 1 tellinger: OCR1A = ' + tallTekst(puls) + ' ms · ' + tallTekst(F / best.N, 1) + ' Hz − 1 ≈ ' + ocr + '.</p>'
        };
      }
    }
  ];
  function genEtterId(id) { return GENERATORER.filter(function (g) { return g.id === id; })[0]; }
  function lagGenOppgave(g) {
    var o = g.lag();
    o.type = 'gen'; o.kap = g.kap; o.a = g.a; o.genId = g.id; o.tittel = g.navn;
    return o;
  }

  /* ================= Data ================= */
  var bankLaster = null;
  function hentBank() {
    if (!bankLaster) {
      bankLaster = Promise.all([
        t().hentBuffret('content/bank.json', true),
        t().hentBuffret('content/quiz.json', true).catch(function () { return {}; })
      ]).then(function (r) {
        var bank = r[0].slice(), quiz = r[1];
        // Kapitteltestene er også flervalg i banken
        Object.keys(quiz).forEach(function (kap) {
          quiz[kap].forEach(function (q, i) {
            bank.push({ id: 'K' + kap.slice(0, 2) + '-' + String(i + 1).padStart(2, '0'), kap: kap, type: 'flervalg', niva: 1, s: q.s, v: q.v, r: q.r, f: q.f, a: q.a, kilde: 'kapitteltest' });
          });
        });
        bank.forEach(function (q) { if (!q.niva) q.niva = 2; });
        return bank;
      }).catch(function (e) { bankLaster = null; throw e; });
    }
    return bankLaster;
  }
  function lagreBank(id, res) {
    var s = t().lager.hent(N_BANK, {});
    var x = s[id] || { n: 0 };
    x.n++; x.ok = res.ok; x.andel = res.andel; x.dato = iDag();
    s[id] = x;
    t().lager.sett(N_BANK, s);
  }

  /* ================= Øvingsarena ================= */
  var filter = { kap: '', type: '', niva: '', status: '', side: 0 };
  function visArena(d) {
    document.title = 'Øvingsarena – TTK4155';
    var fane = d[1] === 'gen' ? 'gen' : 'bank';
    if (d[1] === 'kap' && d[2]) { filter = { kap: d[2], type: '', niva: '', status: '', side: 0 }; d = ['arena']; }
    return hentBank().then(function (bank) {
      t().vis('<div class="ov-side"><h1 class="side-tittel">Øvingsarena</h1><p class="ingress">' + bank.length +
        ' spørsmål av ulike typer, pluss generatorer som lager nye eksamensoppgaver med nye tall hver gang. Svarene dine lagres i nettleseren.</p>' +
        '<nav class="faner" role="tablist"><a role="tab" href="#/arena" class="' + (fane === 'bank' ? 'aktiv' : '') + '" aria-selected="' + (fane === 'bank') + '">Spørsmålsbank</a>' +
        '<a role="tab" href="#/arena/gen" class="' + (fane === 'gen' ? 'aktiv' : '') + '" aria-selected="' + (fane === 'gen') + '">Generatorer</a></nav><div id="arena"></div></div>');
      if (fane === 'gen') visGeneratorer(d[2]); else visBank(bank, d[1]);
      window.scrollTo(0, 0);
    });
  }

  function visBank(bank, fokus) {
    var rot = document.getElementById('arena'), KAP = t().KAPITLER;
    var typer = Object.keys(TYPE_NAVN).filter(function (k) { return k !== 'gen' && bank.some(function (q) { return q.type === k; }); });
    if (fokus && fokus.indexOf('id=') === 0) {
      var fid = fokus.slice(3);
      filter = { kap: '', type: '', niva: '', status: '', side: 0, id: fid };
    }
    function opt(v, tekst, valgt) { return '<option value="' + esc(v) + '"' + (v === valgt ? ' selected' : '') + '>' + esc(tekst) + '</option>'; }
    rot.innerHTML = '<div class="filtre">' +
      '<label>Kapittel<select id="f-kap">' + opt('', 'Alle', filter.kap) + KAP.map(function (k) { return opt(k.id, k.kode + ' ' + k.tittel, filter.kap); }).join('') + '</select></label>' +
      '<label>Type<select id="f-type">' + opt('', 'Alle', filter.type) + typer.map(function (k) { return opt(k, TYPE_NAVN[k], filter.type); }).join('') + '</select></label>' +
      '<label>Nivå<select id="f-niva">' + opt('', 'Alle', filter.niva) + [1, 2, 3].map(function (n) { return opt(String(n), NIVA_NAVN[n], filter.niva); }).join('') + '</select></label>' +
      '<label>Status<select id="f-status">' + opt('', 'Alle', filter.status) + opt('ny', 'Ikke besvart', filter.status) + opt('feil', 'Feil sist', filter.status) + opt('ok', 'Riktig', filter.status) + '</select></label>' +
      '<button type="button" class="knapp" id="f-tilfeldig">Tilfeldig spørsmål</button></div>' +
      '<p class="treff" id="treff" aria-live="polite"></p><div id="bank-liste"></div><nav class="sidetall" id="sidetall" aria-label="Sider"></nav>';
    ['kap', 'type', 'niva', 'status'].forEach(function (k) {
      document.getElementById('f-' + k).addEventListener('change', function () { filter[k] = this.value; filter.side = 0; filter.id = null; tegn(); });
    });
    document.getElementById('f-tilfeldig').addEventListener('click', function () {
      var liste = filtrert();
      if (!liste.length) return;
      filter.id = velg(liste).id; tegn();
    });
    function filtrert() {
      var st = t().lager.hent(N_BANK, {});
      return bank.filter(function (q) {
        if (filter.kap && q.kap !== filter.kap) return false;
        if (filter.type && q.type !== filter.type) return false;
        if (filter.niva && String(q.niva) !== filter.niva) return false;
        var s = st[q.id];
        if (filter.status === 'ny' && s) return false;
        if (filter.status === 'feil' && !(s && !s.ok)) return false;
        if (filter.status === 'ok' && !(s && s.ok)) return false;
        return true;
      });
    }
    function tegn() {
      var liste = filtrert(), st = t().lager.hent(N_BANK, {});
      if (filter.id) {
        var enkelt = bank.filter(function (q) { return q.id === filter.id; });
        if (enkelt.length) liste = enkelt;
      }
      var sider = Math.max(1, Math.ceil(liste.length / PER_SIDE));
      if (filter.side >= sider) filter.side = sider - 1;
      var del = liste.slice(filter.side * PER_SIDE, (filter.side + 1) * PER_SIDE);
      document.getElementById('treff').innerHTML = filter.id && liste.length === 1
        ? 'Viser ett spørsmål. <button type="button" class="lenkeknapp" id="vis-alle">Vis alle som passer filteret</button>'
        : liste.length + ' spørsmål' + (sider > 1 ? ', side ' + (filter.side + 1) + ' av ' + sider : '') + '.';
      var va = document.getElementById('vis-alle');
      if (va) va.addEventListener('click', function () { filter.id = null; tegn(); });
      var lr = document.getElementById('bank-liste');
      lr.innerHTML = del.length ? del.map(function (q, i) {
        var s = st[q.id];
        return '<article class="op-kort" data-id="' + esc(q.id) + '"><header class="op-hode"><span class="op-nr">Spørsmål ' + (filter.side * PER_SIDE + i + 1) + ' av ' + liste.length + '</span>' +
          '<span class="merke merke-type">' + TYPE_NAVN[q.type] + '</span><span class="merke">' + NIVA_NAVN[q.niva] + '</span><span class="merke merke-id">' + esc(q.id) + '</span>' +
          (s ? '<span class="merke ' + (s.ok ? 'merke-ok' : 'merke-feil') + '">' + (s.ok ? 'Riktig sist' : 'Feil sist') + '</span>' : '') + '</header><div class="op-innhold"></div></article>';
      }).join('') : '<p class="dempet">Ingen spørsmål passer filteret.</p>';
      del.forEach(function (q) {
        var kort = lr.querySelector('.op-kort[data-id="' + q.id + '"]');
        lagOppgave(kort.querySelector('.op-innhold'), q, { etterRetting: function (res) { lagreBank(q.id, res); } });
      });
      var nav = document.getElementById('sidetall');
      nav.innerHTML = sider > 1 ? Array.apply(null, Array(sider)).map(function (_, i) {
        return '<button type="button" class="side-knapp' + (i === filter.side ? ' aktiv' : '') + '" data-s="' + i + '"' + (i === filter.side ? ' aria-current="page"' : '') + '>' + (i + 1) + '</button>';
      }).join('') : '';
      nav.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () { filter.side = +b.getAttribute('data-s'); tegn(); document.getElementById('arena').scrollIntoView(); });
      });
    }
    tegn();
  }

  function visGeneratorer(aktivId) {
    var rot = document.getElementById('arena'), g = genEtterId(aktivId) || GENERATORER[0], st = t().lager.hent(N_GEN, {});
    rot.innerHTML = '<div class="gen-oppsett"><ul class="gen-liste">' + GENERATORER.map(function (x) {
      var s = st[x.id];
      return '<li><a href="#/arena/gen/' + x.id + '" class="' + (x.id === g.id ? 'aktiv' : '') + '"><strong>' + esc(x.navn) + '</strong><span>' + esc(x.beskr) + '</span>' +
        (s ? '<span class="gen-stat">' + s.ok + ' av ' + s.n + ' riktige</span>' : '') + '</a></li>';
    }).join('') + '</ul><article class="op-kort gen-kort"><header class="op-hode"><h2>' + esc(g.navn) + '</h2><span class="merke merke-type">Generert</span></header><div class="op-innhold" id="gen-innhold"></div></article></div>';
    function ny() {
      var o = lagGenOppgave(g);
      lagOppgave(document.getElementById('gen-innhold'), o, {
        ekstraKnapper: '<button type="button" class="knapp gen-ny">Ny oppgave</button>',
        etterRetting: function (res) {
          var s = t().lager.hent(N_GEN, {}), x = s[g.id] || { n: 0, ok: 0 };
          if (!o._talt) { x.n++; if (res.ok) x.ok++; o._talt = true; s[g.id] = x; t().lager.sett(N_GEN, s); }
        }
      });
      document.querySelector('#gen-innhold .gen-ny').addEventListener('click', ny);
    }
    ny();
  }

  /* ================= Kodearena ================= */
  var kodeLaster = null;
  function hentKode() {
    if (!kodeLaster) kodeLaster = t().hentBuffret('content/kode.json', true).catch(function (e) { kodeLaster = null; throw e; });
    return kodeLaster;
  }
  var KODETYPE = { skriv: 'Skriv kode', feil: 'Finn feilen', analyser: 'Analyser' };
  var kodeFilter = { type: '', mcu: '', tema: '' };
  function visKode(d) {
    return hentKode().then(function (alle) {
      if (d[1]) return visKodeOppgave(alle, d[1]);
      document.title = 'Kodearena – TTK4155';
      var st = t().lager.hent(N_KODE, {}), ferdig = alle.filter(function (k) { return st[k.id] && st[k.id].ferdig; }).length;
      var mcuer = [], temaer = [];
      alle.forEach(function (k) { if (mcuer.indexOf(k.mcu) < 0) mcuer.push(k.mcu); k.tema.forEach(function (x) { if (temaer.indexOf(x) < 0) temaer.push(x); }); });
      temaer.sort();
      function opt(v, tx, valgt) { return '<option value="' + esc(v) + '"' + (v === valgt ? ' selected' : '') + '>' + esc(tx) + '</option>'; }
      t().vis('<div class="ov-side"><h1 class="side-tittel">Kodearena</h1><p class="ingress">' + alle.length + ' oppgaver i C for ATmega162 og ATSAM3X8E: skriv drivere, finn feil og analyser kode. ' +
        'Koden din kjøres ikke i nettleseren. Du skriver svaret, sammenligner med fasiten og vurderer deg selv med rubrikken, slik eksamen rettes. Fasitene for ATmega162 er kompilert med avr-gcc, og fasitene for ATSAM3X8E med arm-none-eabi-gcc og CMSIS-headerne fra labbens node 2-kode.</p>' +
        '<p><strong>' + ferdig + '</strong> av ' + alle.length + ' er markert som ferdige.</p>' +
        '<div class="filtre"><label>Type<select id="k-type">' + opt('', 'Alle', kodeFilter.type) + Object.keys(KODETYPE).map(function (k) { return opt(k, KODETYPE[k], kodeFilter.type); }).join('') + '</select></label>' +
        '<label>MCU<select id="k-mcu">' + opt('', 'Alle', kodeFilter.mcu) + mcuer.map(function (m) { return opt(m, m, kodeFilter.mcu); }).join('') + '</select></label>' +
        '<label>Tema<select id="k-tema">' + opt('', 'Alle', kodeFilter.tema) + temaer.map(function (m) { return opt(m, m, kodeFilter.tema); }).join('') + '</select></label></div>' +
        '<div class="tabell-ramme"><table class="kode-tabell"><thead><tr><th>ID</th><th>Oppgave</th><th>Type</th><th>MCU</th><th>Nivå</th><th>Status</th></tr></thead><tbody id="k-rader"></tbody></table></div></div>');
      function tegn() {
        var rader = alle.filter(function (k) {
          return (!kodeFilter.type || k.type === kodeFilter.type) && (!kodeFilter.mcu || k.mcu === kodeFilter.mcu) && (!kodeFilter.tema || k.tema.indexOf(kodeFilter.tema) >= 0);
        });
        document.getElementById('k-rader').innerHTML = rader.map(function (k) {
          var s = st[k.id];
          return '<tr><td class="mono">' + esc(k.id) + '</td><td><a href="#/kode/' + esc(k.id) + '">' + esc(k.tittel) + '</a></td><td>' + KODETYPE[k.type] + '</td><td>' + esc(k.mcu) + '</td>' +
            '<td><span class="prikker" aria-label="Nivå ' + k.niva + ' av 3">' + '●●●'.slice(0, k.niva) + '<span class="dempet">' + '●●●'.slice(k.niva) + '</span></span></td>' +
            '<td>' + (s && s.ferdig ? '<span class="merke merke-ok">Ferdig' + (s.max ? ' ' + s.poeng + '/' + s.max : '') + '</span>' : s && s.tekst ? '<span class="merke">Påbegynt</span>' : '–') + '</td></tr>';
        }).join('') || '<tr><td colspan="6" class="dempet">Ingen oppgaver passer filteret.</td></tr>';
      }
      ['type', 'mcu', 'tema'].forEach(function (k) {
        document.getElementById('k-' + k).addEventListener('change', function () { kodeFilter[k] = this.value; tegn(); });
      });
      tegn();
      window.scrollTo(0, 0);
    });
  }

  // Tegner én kodeoppgave inn i rot. Brukes både i kodearenaen og i eksamenssimulatoren.
  function lagKodeOppgave(rot, k, opts) {
    opts = opts || {};
    var st = t().lager.hent(N_KODE, {}), s = st[k.id] || {};
    var tekst = opts.eksamen ? (opts.tekst || '') : (s.tekst != null ? s.tekst : (k.start || ''));
    rot.innerHTML = '<div class="kode-oppgave">' + t().rendreMarkdown(k.oppgave) + '</div>' +
      (k.gitt ? '<div class="kode-gitt"><p class="etikett">Gitt kode</p><pre><code class="language-c">' + esc(k.gitt) + '</code></pre></div>' : '') +
      '<label class="etikett" for="ed-' + k.id + '">Ditt svar</label>' +
      '<textarea class="kode-editor" id="ed-' + k.id + '" spellcheck="false" autocapitalize="off" autocomplete="off" rows="' + Math.max(12, (tekst.split('\n').length + 4)) + '">' + esc(tekst) + '</textarea>' +
      '<div class="op-bunn"><button type="button" class="knapp knapp-primar vis-fasit">Vis fasit og rubrikk</button>' + (opts.eksamen ? '' : '<span class="lagret dempet" aria-live="polite"></span>') + '</div>' +
      '<div class="fasit-del" hidden><h3>Fasit</h3><pre><code class="language-c">' + esc(k.fasit) + '</code></pre>' +
      (k.kompilert ? '<p class="dempet kompilert">✓ ' + esc(k.kompilert) + '</p>' : '') +
      (k.forklaring ? '<div class="kode-forklaring">' + t().rendreMarkdown(k.forklaring) + '</div>' : '') +
      '<h3>Rubrikk – kryss av det du fikk til</h3><ul class="rubrikk">' + k.rubrikk.map(function (r, i) {
        return '<li><label><input type="checkbox" data-p="' + r.p + '" data-i="' + i + '"' + (!opts.eksamen && s.kryss && s.kryss[i] ? ' checked' : '') + '><span class="rub-p">' + r.p + ' p</span><span>' + fmt(r.t) + '</span></label></li>';
      }).join('') + '</ul><p class="rub-sum" aria-live="polite"></p>' +
      (opts.eksamen ? '' : '<p><button type="button" class="knapp marker-ferdig">' + (s.ferdig ? 'Marker som ikke ferdig' : 'Marker som ferdig') + '</button></p>') +
      (k.kap ? teoriLenke(k.kap, k.a) : '') + '</div>';
    t().etterbehandle(rot);
    var ed = rot.querySelector('.kode-editor'), fasit = rot.querySelector('.fasit-del');
    ed.addEventListener('keydown', function (e) {
      if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        var a = ed.selectionStart, b = ed.selectionEnd;
        ed.value = ed.value.slice(0, a) + '    ' + ed.value.slice(b);
        ed.selectionStart = ed.selectionEnd = a + 4;
        ed.dispatchEvent(new Event('input'));
      }
    });
    var tid = null;
    ed.addEventListener('input', function () {
      if (opts.eksamen) { if (opts.vedEndring) opts.vedEndring(ed.value); return; }
      clearTimeout(tid);
      tid = setTimeout(function () {
        var st2 = t().lager.hent(N_KODE, {}), x = st2[k.id] || {};
        x.tekst = ed.value; st2[k.id] = x; t().lager.sett(N_KODE, st2);
        var l = rot.querySelector('.lagret'); if (l) l.textContent = 'Lagret i nettleseren';
      }, 400);
    });
    function sum() {
      var p = 0, max = 0, kryss = [];
      rot.querySelectorAll('.rubrikk input').forEach(function (c) { max += +c.getAttribute('data-p'); if (c.checked) p += +c.getAttribute('data-p'); kryss.push(c.checked); });
      rot.querySelector('.rub-sum').textContent = 'Egenvurdering: ' + p + ' av ' + max + ' poeng.';
      return { p: p, max: max, kryss: kryss };
    }
    rot.querySelectorAll('.rubrikk input').forEach(function (c) {
      c.addEventListener('change', function () {
        var r = sum();
        if (opts.eksamen) { if (opts.vedPoeng) opts.vedPoeng(r); return; }
        var st2 = t().lager.hent(N_KODE, {}), x = st2[k.id] || {};
        x.kryss = r.kryss; x.poeng = r.p; x.max = r.max; st2[k.id] = x; t().lager.sett(N_KODE, st2);
      });
    });
    rot.querySelector('.vis-fasit').addEventListener('click', function () {
      fasit.hidden = !fasit.hidden;
      this.textContent = fasit.hidden ? 'Vis fasit og rubrikk' : 'Skjul fasit';
      sum();
    });
    var mf = rot.querySelector('.marker-ferdig');
    if (mf) mf.addEventListener('click', function () {
      var st2 = t().lager.hent(N_KODE, {}), x = st2[k.id] || {}, r = sum();
      x.ferdig = !x.ferdig; x.poeng = r.p; x.max = r.max; x.kryss = r.kryss; st2[k.id] = x; t().lager.sett(N_KODE, st2);
      mf.textContent = x.ferdig ? 'Marker som ikke ferdig' : 'Marker som ferdig';
    });
    return {
      visFasit: function () { fasit.hidden = false; rot.querySelector('.vis-fasit').textContent = 'Skjul fasit'; sum(); return sum(); },
      poeng: sum, tekst: function () { return ed.value; }
    };
  }

  function visKodeOppgave(alle, id) {
    var i = -1;
    alle.forEach(function (k, j) { if (k.id === id) i = j; });
    if (i < 0) { t().vis('<p class="feil">Fant ikke kodeoppgave ' + esc(id) + '.</p>'); return; }
    var k = alle[i], forrige = alle[i - 1], neste = alle[i + 1];
    document.title = k.id + ' ' + k.tittel + ' – Kodearena';
    t().vis('<article class="ov-side kode-side"><nav class="smuler"><a href="#/kode">Kodearena</a><span aria-hidden="true">/</span><span>' + esc(k.id) + '</span></nav>' +
      '<h1 class="side-tittel">' + esc(k.tittel) + '</h1><p class="op-hode"><span class="merke merke-type">' + KODETYPE[k.type] + '</span><span class="merke">' + esc(k.mcu) + '</span>' +
      '<span class="merke">' + NIVA_NAVN[k.niva] + '</span>' + k.tema.map(function (x) { return '<span class="merke merke-id">' + esc(x) + '</span>'; }).join('') + '</p>' +
      '<div id="kode-rot"></div><nav class="blaing">' +
      (forrige ? '<a class="forrige" href="#/kode/' + forrige.id + '"><small>← Forrige</small>' + esc(forrige.id + ' ' + forrige.tittel) + '</a>' : '<span></span>') +
      (neste ? '<a class="neste" href="#/kode/' + neste.id + '"><small>Neste →</small>' + esc(neste.id + ' ' + neste.tittel) + '</a>' : '<span></span>') + '</nav></article>');
    lagKodeOppgave(document.getElementById('kode-rot'), k);
    window.scrollTo(0, 0);
  }

  /* ================= Eksamenssimulator ================= */
  var eksLaster = null;
  function hentEksamener() {
    if (!eksLaster) eksLaster = t().hentBuffret('content/eksamener.json', true).catch(function (e) { eksLaster = null; throw e; });
    return eksLaster;
  }
  var aktivEksamen = null; // { id, oppgaver: [...], svar }
  function visEksamen(d) {
    return Promise.all([hentEksamener(), hentBank(), hentKode()]).then(function (r) {
      var eks = r[0], bank = r[1], kode = r[2];
      if (d[1]) return kjorEksamen(eks, bank, kode, d[1]);
      document.title = 'Eksamenssimulator – TTK4155';
      var res = t().lager.hent(N_EKS, {});
      t().vis('<div class="ov-side"><h1 class="side-tittel">Eksamenssimulator</h1><p class="ingress">Øvingseksamener bygd som de siste eksamenene: korte oppgaver i fast format først, så et designcase med kodeoppgaver. ' +
        'Det er ingen tidsbegrensning, men eksamen er 4 timer. Faste oppgaver rettes automatisk med delpoeng, og kodeoppgavene vurderer du selv mot fasit og rubrikk.</p>' +
        '<div class="eks-liste">' + eks.map(function (e) {
          var x = res[e.id], maks = e.deler.reduce(function (s, del) { return s + del.p; }, 0);
          return '<article class="kort eks-kort"><h2>' + esc(e.tittel) + '</h2><p class="dempet">' + esc(e.inspirert) + ' ' + e.deler.length + ' oppgaver, ' + maks + ' poeng.</p><p>' + fmt(e.kort) + '</p>' +
            '<p class="eks-res">' + (x ? 'Sist: <strong>' + x.p + ' av ' + x.max + ' poeng</strong> (' + Math.round(100 * x.p / x.max) + ' %, ' + esc(x.dato) + ')' : 'Ikke tatt ennå') + '</p>' +
            '<a class="knapp knapp-primar" href="#/eksamen/' + e.id + '">Start</a></article>';
        }).join('') +
        '<article class="kort eks-kort"><h2>Tilfeldig øvingseksamen</h2><p class="dempet">Ny kombinasjon hver gang.</p><p>Trukket fra spørsmålsbanken, generatorene og kodearenaen, med samme struktur som eksamenene over.</p>' +
        '<p class="eks-res">' + (res.tilfeldig ? 'Sist: <strong>' + res.tilfeldig.p + ' av ' + res.tilfeldig.max + ' poeng</strong> (' + esc(res.tilfeldig.dato) + ')' : 'Ikke tatt ennå') + '</p>' +
        '<a class="knapp knapp-primar" href="#/eksamen/tilfeldig">Lag et nytt sett</a></article></div></div>');
      window.scrollTo(0, 0);
    });
  }

  function lagTilfeldig(bank, kode) {
    var deler = [];
    function trekk(filterFn, p) {
      var kand = bank.filter(function (q) { return q.kilde !== 'kapitteltest' && filterFn(q) && !deler.some(function (d) { return d.id === q.id; }); });
      if (kand.length) deler.push({ type: 'bank', id: velg(kand).id, p: p });
    }
    trekk(function (q) { return q.type === 'flere' || q.type === 'sant'; }, 5);
    deler.push({ type: 'gen', gen: 'minnekart', p: 6 });
    trekk(function (q) { return q.kap === '01-elektronikk-og-strom'; }, 5);
    deler.push({ type: 'bank', id: velg(['FIG-N1', 'FIG-N2']), p: 6 });
    deler.push({ type: 'gen', gen: 'spi', p: 4 });
    trekk(function (q) { return q.kap === '06-serielle-busser' && q.type !== 'flervalg'; }, 4);
    deler.push({ type: 'gen', gen: 'can-arb', p: 4 });
    trekk(function (q) { return q.kap === '07-can' && q.type !== 'flervalg'; }, 5);
    deler.push({ type: 'gen', gen: velg(['ctc', 'servo', 'uart']), p: 5 });
    trekk(function (q) { return q.kap === '08-motorstyring-pid' || q.type === 'kodeluke'; }, 5);
    var skriv = stokk(kode.filter(function (k) { return k.type === 'skriv' && k.mcu === 'ATmega162'; })).slice(0, 3);
    var pts = [17, 17, 17];
    skriv.forEach(function (k, i) { deler.push({ type: 'kode', id: k.id, p: pts[i] }); });
    return { id: 'tilfeldig', tittel: 'Tilfeldig øvingseksamen', inspirert: '', case: 'Designcaset består av tre tilfeldige kodeoppgaver for ATmega162. Les hver oppgave nøye. Antagelsene står i oppgaveteksten.', deler: deler };
  }

  function kjorEksamen(eks, bank, kode, id) {
    var e = id === 'tilfeldig' ? lagTilfeldig(bank, kode) : eks.filter(function (x) { return x.id === id; })[0];
    if (!e) { t().vis('<p class="feil">Fant ikke eksamen ' + esc(id) + '.</p>'); return; }
    document.title = e.tittel + ' – Eksamenssimulator';
    var maks = e.deler.reduce(function (s, d) { return s + d.p; }, 0);
    var forsteKode = -1;
    e.deler.forEach(function (d, i) { if (d.type === 'kode' && forsteKode < 0) forsteKode = i; });
    t().vis('<div class="ov-side eks-side"><nav class="smuler"><a href="#/eksamen">Eksamenssimulator</a><span aria-hidden="true">/</span><span>' + esc(e.tittel) + '</span></nav>' +
      '<h1 class="side-tittel">' + esc(e.tittel) + '</h1><p class="dempet">' + e.deler.length + ' oppgaver, ' + maks + ' poeng. Svar på alt, og trykk «Lever» nederst. Du kan gå tilbake til forsiden når som helst, men da forsvinner svarene.</p>' +
      '<div id="eks-oppg"></div><div class="eks-lever kort"><p>Når du leverer, rettes de faste oppgavene automatisk. Deretter vurderer du kodeoppgavene selv med rubrikken.</p><button type="button" class="knapp knapp-primar" id="lever">Lever</button></div>' +
      '<div id="eks-resultat" class="kort" hidden aria-live="polite"></div></div>');
    var rot = document.getElementById('eks-oppg'), api = [], kodeApi = [];
    e.deler.forEach(function (d, i) {
      if (i === forsteKode) rot.insertAdjacentHTML('beforeend', '<section class="kort eks-case"><h2>Designcase</h2>' + (e.case ? t().rendreMarkdown(e.case) : '') + '</section>');
      var q, tittel, k;
      if (d.type === 'bank') { q = bank.filter(function (x) { return x.id === d.id; })[0]; tittel = q ? TYPE_NAVN[q.type] : '?'; }
      else if (d.type === 'gen') { var g = genEtterId(d.gen); q = lagGenOppgave(g); tittel = g.navn; }
      else { k = kode.filter(function (x) { return x.id === d.id; })[0]; tittel = k ? k.tittel : '?'; }
      rot.insertAdjacentHTML('beforeend', '<article class="op-kort eks-oppgave" id="eo-' + i + '"><header class="op-hode"><h2 class="eks-nr">Oppgave ' + (i + 1) + '</h2><span class="merke merke-type">' + esc(tittel) + '</span><span class="merke">' + d.p + ' p</span><span class="eks-score"></span></header><div class="op-innhold"></div></article>');
      var inn = document.querySelector('#eo-' + i + ' .op-innhold');
      if (k) { kodeApi[i] = lagKodeOppgave(inn, k, { eksamen: true, vedPoeng: oppdaterSum }); inn.querySelector('.vis-fasit').hidden = true; }
      else if (q) api[i] = lagOppgave(inn, q, { eksamen: true, skjulTeori: false });
      else inn.innerHTML = '<p class="feil">Mangler oppgave ' + esc(d.id || d.gen) + '.</p>';
    });
    var levert = false, autoPoeng = 0, autoMaks = 0;
    function oppdaterSum() {
      if (!levert) return;
      var kodeP = 0, kodeMaks = 0;
      e.deler.forEach(function (d, i) {
        if (kodeApi[i]) {
          var r = kodeApi[i].poeng(), andel = r.max ? r.p / r.max : 0, p = Math.round(andel * d.p * 10) / 10;
          kodeP += p; kodeMaks += d.p;
          document.querySelector('#eo-' + i + ' .eks-score').textContent = p + ' / ' + d.p + ' p';
        }
      });
      var tot = Math.round((autoPoeng + kodeP) * 10) / 10;
      document.getElementById('eks-resultat').innerHTML = '<h2>Resultat</h2><p class="eks-total"><strong>' + tot + ' av ' + maks + ' poeng</strong> (' + Math.round(100 * tot / maks) + ' %)</p>' +
        '<p>Faste oppgaver: ' + (Math.round(autoPoeng * 10) / 10) + ' av ' + autoMaks + ' p (rettet automatisk). Kodeoppgaver: ' + kodeP + ' av ' + kodeMaks + ' p (egenvurdering, kryss av i rubrikkene over).</p>' +
        '<p class="dempet">Resultatet lagres hver gang du endrer egenvurderingen. Karaktergrensene varierer fra år til år, så siden gir ingen karakter.</p>' +
        '<p class="knapperad"><a class="knapp" href="#/eksamen">Tilbake til simulatoren</a> <a class="knapp" href="#/arena">Øvingsarena</a></p>';
      var res = t().lager.hent(N_EKS, {});
      res[e.id] = { p: tot, max: maks, dato: iDag() };
      t().lager.sett(N_EKS, res);
    }
    document.getElementById('lever').addEventListener('click', function () {
      if (levert) return;
      levert = true;
      this.disabled = true;
      e.deler.forEach(function (d, i) {
        if (api[i]) {
          var r = api[i].ret(), p = Math.round(r.andel * d.p * 10) / 10;
          autoPoeng += p; autoMaks += d.p;
          document.querySelector('#eo-' + i + ' .eks-score').textContent = p + ' / ' + d.p + ' p';
          if (d.type === 'bank') lagreBank(d.id, r);
        } else if (kodeApi[i]) {
          var knapp = document.querySelector('#eo-' + i + ' .vis-fasit');
          knapp.hidden = false;
          kodeApi[i].visFasit();
        }
      });
      document.getElementById('eks-resultat').hidden = false;
      oppdaterSum();
      document.getElementById('eks-resultat').scrollIntoView({ behavior: 'smooth' });
    });
    window.scrollTo(0, 0);
  }

  /* ================= Fremdrift ================= */
  function visFremdrift() {
    document.title = 'Fremdrift – TTK4155';
    return Promise.all([hentBank(), hentKode().catch(function () { return []; }), hentEksamener().catch(function () { return []; })]).then(function (r) {
      var bank = r[0], kode = r[1], eks = r[2], st = t().lager.hent(N_BANK, {}), ks = t().lager.hent(N_KODE, {}), es = t().lager.hent(N_EKS, {}), gs = t().lager.hent(N_GEN, {});
      var KAP = t().KAPITLER;
      var besvart = 0, riktig = 0;
      bank.forEach(function (q) { var s = st[q.id]; if (s) { besvart++; if (s.ok) riktig++; } });
      var rader = KAP.map(function (k) {
        var qs = bank.filter(function (q) { return q.kap === k.id; }), b = 0, ok = 0;
        qs.forEach(function (q) { var s = st[q.id]; if (s) { b++; if (s.ok) ok++; } });
        var andel = qs.length ? ok / qs.length : 0, f = t().mestringFarge(andel);
        return '<tr><td><a href="' + t().lenke(k) + '">' + esc(k.kode + ' ' + k.tittel) + '</a></td><td>' + qs.length + '</td><td>' + b + '</td><td>' + ok + '</td>' +
          '<td><span class="ministolpe stor"><span style="width:' + Math.round(100 * andel) + '%;background:' + f.bg + '"></span></span> ' + Math.round(100 * andel) + ' %</td>' +
          '<td><button type="button" class="lenkeknapp ov-kap" data-kap="' + k.id + '">Øv</button></td></tr>';
      }).join('');
      var genRader = GENERATORER.map(function (g) {
        var s = gs[g.id];
        return '<li><a href="#/arena/gen/' + g.id + '">' + esc(g.navn) + '</a> <span class="dempet">' + (s ? s.ok + ' av ' + s.n + ' riktige' : 'ikke prøvd') + '</span></li>';
      }).join('');
      var kFerdig = kode.filter(function (k) { return ks[k.id] && ks[k.id].ferdig; }).length;
      var eksRader = eks.map(function (e) {
        var x = es[e.id];
        return '<li><a href="#/eksamen/' + e.id + '">' + esc(e.tittel) + '</a> <span class="dempet">' + (x ? x.p + ' av ' + x.max + ' p (' + esc(x.dato) + ')' : 'ikke tatt') + '</span></li>';
      }).join('') + (es.tilfeldig ? '<li>Tilfeldig sett <span class="dempet">' + es.tilfeldig.p + ' av ' + es.tilfeldig.max + ' p (' + esc(es.tilfeldig.dato) + ')</span></li>' : '');
      t().vis('<div class="ov-side"><h1 class="side-tittel">Fremdrift</h1><p class="ingress">Alt lagres bare i denne nettleseren.</p>' +
        '<ul class="hero-tall fremdrift-tall"><li><strong>' + besvart + '</strong> av ' + bank.length + ' spørsmål besvart, ' + riktig + ' riktige sist</li><li><strong>' + kFerdig + '</strong> av ' + kode.length + ' kodeoppgaver ferdige</li>' +
        '<li><strong>' + Object.keys(es).length + '</strong> øvingseksamener tatt</li></ul>' +
        '<h2>Spørsmålsbanken per kapittel</h2><div class="tabell-ramme"><table class="fremdrift-tabell"><thead><tr><th>Kapittel</th><th>Spørsmål</th><th>Besvart</th><th>Riktig sist</th><th>Mestring</th><th></th></tr></thead><tbody>' + rader + '</tbody></table></div>' +
        '<div class="tre-kol"><section><h2>Generatorer</h2><ul class="svak-liste">' + genRader + '</ul></section><section><h2>Øvingseksamener</h2><ul class="svak-liste">' + eksRader + '</ul></section>' +
        '<section><h2>Nullstill</h2><p class="dempet">Sletter svarene i øvingsarenaen, generatorene, kodearenaen og eksamenssimulatoren. Planen og kapitteltestene beholdes.</p><button type="button" class="knapp" id="nullstill">Nullstill øvingsdata</button></section></div></div>');
      document.querySelectorAll('.ov-kap').forEach(function (b) {
        b.addEventListener('click', function () { filter = { kap: b.getAttribute('data-kap'), type: '', niva: '', status: '', side: 0 }; location.hash = '#/arena'; });
      });
      document.getElementById('nullstill').addEventListener('click', function () {
        if (this.getAttribute('data-bekreft') !== '1') { this.setAttribute('data-bekreft', '1'); this.textContent = 'Trykk igjen for å bekrefte'; return; }
        [N_BANK, N_KODE, N_EKS, N_GEN].forEach(function (n) { t().lager.sett(n, {}); });
        visFremdrift();
      });
      window.scrollTo(0, 0);
    });
  }

  /* ================= Eksport ================= */
  window.OVING = {
    ruter: { arena: visArena, kode: visKode, eksamen: visEksamen, fremdrift: visFremdrift },
    // for tester
    _intern: { GENERATORER: GENERATORER, tolkTall: tolkTall, tallOk: tallOk, RENDERE: RENDERE, hentBank: hentBank, svgSpi: svgSpi }
  };
})();
