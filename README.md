# ttk4155-eksamen

Studiemateriell for eksamen i **TTK4155 Industrielle og innebygde datasystemers konstruksjon («Byggern»)** ved NTNU, høsten 2026. Eksamen er lørdag 5. desember 2026 kl. 09:00–13:00.

**Nettside:** https://syverl.github.io/ttk4155-eksamen/ (GitHub Pages, serveres fra `docs/`)

## Innhold

- **Kompendium** i 11 kapitler (`docs/content/00-…` til `10-…`): kjernebegreper, formler, egne C-eksempler, «slik er det spurt om på eksamen» og vanlige feil
- **Eksamensanalyse** 2021–2025 (`eksamensanalyse.md`)
- **Øvingsplan** 29.11–05.12 (`ovingsplan.json`) med avkrysning på nettsiden
- **Oppgavebank** (`oppgaver.json`): 65 eksamensoppgaver med tema, år og vanskelighetsgrad
- **Formelark** (utskriftsvennlig) og **ordliste** norsk–engelsk
- **Kilder** med liste over hva som ikke er lest (`kilder.md`)

## Bruk

- Åpne nettsiden, også på mobil. Fremdrift i plan og oppgavebank lagres lokalt i nettleseren (localStorage). Den følger ikke med mellom enheter.
- Formelarket skrives ut fra siden «Formelark» med knappen «Skriv ut formelarket».
- Lokalt: `cd docs && python3 -m http.server` og åpne http://localhost:8000. Siden må serveres over http, ikke åpnes som fil.

## Om innholdet

- Alt her er **mine egne oppsummeringer** med henvisning til kilden (filnavn og side/lysbilde i Canvas). Originalfilene (lysbilder, eksamenssett, løsningsforslag, labmanual) ligger **ikke** i repoet. De tilhører NTNU og foreleserne.
- Kodeeksemplene er skrevet selv, ikke kopiert fra løsningsforslagene.
- Det som er usikkert eller ikke dekket av kildene, er merket **⚠️ Usikker**. Sjekk alltid mot kildene.
- Ikke offisielt NTNU-materiale.

## Teknisk

Statisk side uten byggesteg: `index.html`, `style.css` og `app.js`. Bibliotekene hentes fra CDN: [marked](https://marked.js.org/) (Markdown), [KaTeX](https://katex.org/) (formler) og [highlight.js](https://highlightjs.org/) (C-kode).
