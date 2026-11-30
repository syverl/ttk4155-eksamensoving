# L9 Ferdigstilling, evaluering og eksamen

> [!mal] Læringsmål
> - Ha oversikt over hele systemet og hvilken øving hver del kom fra
> - Kjenne de vanligste designvalgene og feilsøkingsmetodene i labben
> - Vite hvilke labtemaer som går igjen på den skriftlige eksamenen

Når alle øvingene virker, gjenstår det å få spillet helt i drift til sluttevalueringen. Lab Lecture 1 sa at den skriftlige eksamenen i stor grad bygger på labtemaene, så dette kapittelet kobler labben til eksamen.

## Ferdigstilling og evaluering

- **Uke 46** var ny sjanse og kodelevering (13. november kl. 17). **Uke 47** var sluttevaluering: en demo av hele systemet og spørsmål. Labkittet måtte leveres tilbake komplett for å få gå opp til eksamen.
- **Posisjonsregulering** med tilbakekobling fra enkoderen er minstekravet (se [L8](#/lab/L8)).

Labmanualen foreslår ekstra funksjoner som kan imponere:

- dokumentert kode (f.eks. UML),
- kreativ bruk av skjermen og dobbel buffer i SRAM,
- regulatoren tunet mens spillet går,
- repetisjon av spillet (alle motorpådrag lagret i SRAM), vanskelighetsnivåer (ulike regulatorer) og statistikk,
- lyd med PWM og en høyttaler.

## Designvalg som går igjen

| Valg | Hva labben gjorde | Hvorfor |
| --- | --- | --- |
| Adressedekoding | Partiell, med ett eller to adressebit | Enkel logikk. Prisen er sløst adresserom ([L2](#/lab/L2)) |
| ADC-klokke | Timer på ATmega162 i CTC/PWM | MAX156 har ingen intern klokke ([L3](#/lab/L3)) |
| SPI-buss | Én master, tre slaver med egne SS | Bare én SS lav om gangen ([L4](#/lab/L4)) |
| CAN-driver | Lag: CAN → MCP2515 → SPI | Det øverste laget kan brukes på node 2 ([L5](#/lab/L5)) |
| Servo-PWM | PWM-modulen på SAM3X | Timer/counter gav hakkete servo ([L7](#/lab/L7)) |
| Regulator | PI kjørt fra timeravbrudd | Kjent, fast T. Avbrudd i stedet for polling ([L8](#/lab/L8)) |
| Trafikk på bussene | Senderate styrt med timere | Unngår at SPI og CAN blir overbelastet |

## Feilsøking

> [!lab] Fra Lab Lecture 1 og labmanualen
> 1. **Strøm og jord først**: Mål VCC, GND og RESET med multimeter.
> 2. **Klokke**: Se etter svingning på XTAL2.
> 3. **Signaler**: Oscilloskopet kan dekode UART og CAN, så du ser hva som faktisk går på linja.
> 4. **Kabler**: TX og RX byttet om er en klassiker.
> 5. **Én ting om gangen**: Test hver driver for seg før du setter dem sammen.

## Labben på eksamen

| Eksamenstema | Typisk oppgave | Labkapittel | Teori |
| --- | --- | --- | --- |
| Blokkdiagram node 1 og 2 | dra og slipp, 10–13 p | [L0](#/lab/L0) | – |
| Minnekart | start, slutt og størrelse fra logikken | [L2](#/lab/L2) | [T03](#/teori/T03) |
| SPI | les bølgeformen, egenskaper, driver | [L4](#/lab/L4) | [T06](#/teori/T06) |
| CAN | arbitrering, stuffing, rammer, bit timing | [L5](#/lab/L5), [L6](#/lab/L6) | [T07](#/teori/T07) |
| Regulatorer | LM7805, buck og boost | [L1](#/lab/L1) | [T01](#/teori/T01) |
| ADC | LSB, kode og spenning | [L3](#/lab/L3) | [T05](#/teori/T05) |
| PWM og servo | duty cycle, pulsbredde | [L7](#/lab/L7) | [T08](#/teori/T08) |
| PI-regulator | diskret form, hvorfor timeravbrudd | [L8](#/lab/L8) | [T08](#/teori/T08) |

> [!eksamen] Viktigst å kunne
> Tegne begge nodene fra hukommelsen, med signalene mellom blokkene. Si hvorfor hver brikke er der (latch, CS-logikk, MAX233, transceiver, ATmega16U2). Forklare de tre store kodemønstrene fra labben: timer + ISR med flagg, lagdelte drivere og regulator med fast samplingtid.

## Kilder

- Labmanual 6.1.5 kap. 3.9 (s. 51) og kap. 1.2 (timeplan og godkjenning)
- `TTK4155 Lab Lecture 1.pdf` (plan, evaluering, feilsøking av maskinvare, «skriftlig eksamen i stor grad basert på lab-temaer»)
- `TTK4155 Lab Lecture 4.pdf` (sluttevaluering uke 47)
- `lab-schedule.png`
- Eksamen 2022–2025 med LF (se [eksamensanalysen](#/side/eksamensanalyse))
