# T06 Serielle busser: SPI, I2C, UART/RS-232, RS-422/485, USB

> [!mal] Læringsmål
> - Lese MOSI og MISO fra en SPI-bølgeform i hver av de fire modiene
> - Forklare I2C: to linjer, pull-up, adressering, ACK og start/stopp
> - Regne UBRR og baudfeil for UART, og forklare forskjellen på UART og RS-232
> - Sammenligne RS-232, RS-422, RS-485 og USB

> [!eksamen] Høy prioritet
> SPI har kommet hvert år 2022–2025 (bølgeform, egenskaper og driver, 5–8 p). I2C kom i 2023 og 2024.

## Oversikt over tilkoblinger

| Nivå | Eksempler |
| --- | --- |
| Parallelle busser (kortnivå) | prosessorbuss (XMEM), industribusser VME, cPCI, PC/104 |
| Lokale serielle busser (kortnivå) | SPI, I2C, MICROWIRE, 1-Wire |
| Serielle linjer (systemnivå, 1:1 eller 1:N) | UART, RS-232C, RS-422, USB |
| Nettverk (N:N) | CAN, RS-485, LAN/Ethernet |
| Trådløst | IR/IrDA, ISM, Wi-Fi, Bluetooth, LPWAN |

Synkrone serielle busser har egen klokkelinje, få pinner, lav kompleksitet, korte avstander og lav pris. Nesten alle MCU-er har maskinvarestøtte for dem.

## SPI (Serial Peripheral Interface)

- **Fire linjer**: SCLK, MOSI, MISO og /SS. Med N slaver har du **3 delte linjer + N chip select** (LF 2025 Q6).
- **Single-master**, **synkron** og **full dupleks**. Datarate er **ikke standardisert**. Øvre grense settes av **masterens klokke**, fordi slaven ikke har egen SPI-klokke (LF 2025 Q6). Eksempel fra LF: MCP2515 tåler 10 MHz, men ATmega162 på 4,9152 MHz klarer bare f_CPU/2 ≈ 2,45 MHz.
- **Distribuert skiftregister**: Masterens og slavens 8-bits registre bytter innhold over 8 klokker. For å lese sender master en dummy-byte.
- Bare én slave kan være valgt om gangen. Ellers driver flere MISO samtidig og lager kortslutning.
- **SS-fellen på AVR**: Er SS-pinnen (PB4) satt som inngang mens SPI er master, og noe trekker den lav, nullstilles MSTR. AVR-en blir da slave, og SPIF settes. Derfor settes PB4 som utgang i `SPI_Init`, selv om den bare brukes som /CS.
- **SCK-frekvens**:

| SPI2X SPR1 SPR0 | SCK | SPI2X SPR1 SPR0 | SCK |
| --- | --- | --- | --- |
| 0 0 0 | f_osc/4 | 1 0 0 | f_osc/2 |
| 0 0 1 | f_osc/16 | 1 0 1 | f_osc/8 |
| 0 1 0 | f_osc/64 | 1 1 0 | f_osc/32 |
| 0 1 1 | f_osc/128 | 1 1 1 | f_osc/64 |

**SPI-modi**:

| Modus | CPOL | CPHA | Leading edge | Trailing edge |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | sample (stigende) | setup (fallende) |
| 1 | 0 | 1 | setup (stigende) | sample (fallende) |
| 2 | 1 | 0 | sample (fallende) | setup (stigende) |
| 3 | 1 | 1 | setup (fallende) | sample (stigende) |

**Slik leser du en SPI-bølgeform** (eksamen hvert år 2022–2025):

1. Finn sample-flanken for modusen. Modus 0 sampler på stigende, modus 1 på fallende flanke.
2. Les MOSI (master) og MISO (slave) ved hver av de 8 sample-flankene mens /SS er lav.
3. MSB kommer først, med mindre DORD = 1.

```
Modus 0 (CPOL=0, CPHA=0): data settes opp før første stigende flanke og samples der
SCK   ____/‾‾\__/‾‾\__/‾‾\__ ... (8 pulser)
MOSI  =X b7 X b6  X b5  X ...      ^ sample på hver stigende flanke
/SS   ‾\_______________________ ... _/‾
```

| Eksamen | Modus | Master | Slave |
| --- | --- | --- | --- |
| 2025 Q7 (4 p) | 1 | 01001101 | 01000010 |
| 2024 Q5 (6 p) | 0 | 11011110 | 10101101 |
| 2023 Q8 (5 p) | 0 | 01010111 | 11001101 |
| 2022 Q12 (5 p) | 0 | 11011010 | 11110000 |

Alle fire svarene er kontrollert mot bølgeformene i LF-ene. Modus 0 sampler på stigende SCK-flanke, modus 1 på fallende. Les av MOSI (master) og MISO (slave) ved hver av de åtte sampleflankene, MSB først.

**SPI-driver for ATmega162** (egen versjon, oppgaven er eksamen 2025 Q11: modus 0, f_SCK = f_CPU/4, /SS på PB4):

```c
#include <avr/io.h>
#include <stdint.h>

/* ATmega162: SS = PB4, MOSI = PB5, MISO = PB6, SCK = PB7 */
void SPI_Init(void)
{
    DDRB  |= (1 << PB7) | (1 << PB5) | (1 << PB4);   /* SCK, MOSI og SS ut, MISO inn  */
    PORTB |= (1 << PB4);                              /* ingen slave valgt i starten   */
    SPCR   = (1 << SPE) | (1 << MSTR);                /* på, master, CPOL=CPHA=0, /4   */
    SPSR  &= ~(1 << SPI2X);                           /* ikke dobbel hastighet         */
}

uint8_t SPI_Transfer(uint8_t ut)       /* chip select styres av kalleren */
{
    SPDR = ut;                          /* skriving starter 8 klokker      */
    while ((SPSR & (1 << SPIF)) == 0) { /* vent til byten er skiftet ferdig */ }
    return SPDR;                        /* det slaven skiftet inn          */
}
```

**Varianter**:

- **MICROWIRE** er et subsett av SPI modus 0 (og forgjengeren til SPI), ofte i halv dupleks med tre ledere (SIO, SCLK, CS).
- **1-Wire** har én leder pluss jord, ca. 16 kbps, rekkevidde rundt 100 m, parasittisk strømforsyning og unik 64-bit ROM-ID.
- Nyere etterfølgere er QSPI, eSPI og I3C.

| | 1-Wire | I2C | SPI |
| --- | --- | --- | --- |
| Dataledere | 1 (+ jord) | 2 (+ jord) | 3+ (+ jord) |
| Avstand | lang (opptil ca. 100 m) | kort (noen meter) | svært kort (på kortet) |
| Hastighet | ca. 16 kbps | 100 kbps–3,4 Mbps | > 10 Mbps |
| Adressering | 64-bit ROM-ID | 7 eller 10 bit | én CS per enhet |

## I2C (Inter-Integrated Circuit)

- **To linjer**: SDA (data) og SCL (klokke), med pull-up-motstander. Utgangene er **open drain/collector**, som gir **wired-AND**. Det gjør multi-master mulig.
- **Multi-master** med kollisjonsdeteksjon og arbitrering, men oftest med én master. Linjene er toveis, men kommunikasjonen er **halv dupleks**.
- **Hastigheter**: Standard 100 kbit/s, Fast 400 kbit/s, Fast-mode Plus 1 Mbit/s, High-speed 3,4 Mbit/s og Ultra Fast 5 Mbit/s (bare enveis). Antall enheter begrenses av busskapasitansen.
- **Bitoverføring**: SDA må være stabil mens SCL er høy, og kan bare endres når SCL er lav.
- **START** (S): SDA går høy→lav mens SCL er høy. **STOP** (P): SDA går lav→høy mens SCL er høy. Begge genereres alltid av master. Repeated START (Sr) holder bussen opptatt.
- **Byteformat**: 8 bit, MSB først, og hver byte etterfølges av **ACK**. Mottakeren trekker SDA lav i 9. klokkepuls. SDA høy i 9. puls er **NACK**. Ingen mottaker med den adressen, en opptatt mottaker, ukjent data eller en master-mottaker som vil avslutte, gir NACK.
- **Adresse**: Første byte er 7-bit slaveadresse + R/W (0 = skriv, 1 = les). 10-bit adressering starter med `1111 0XX`. Det finnes også «general call».
- **Klokkesynk**: Fordi SCL er wired-AND, bestemmer masteren med lengst LOW og den med kortest HIGH klokka.
- **Arbitrering** skjer bit for bit på SDA mens SCL er høy. En master som sender HIGH men ser LOW, har tapt og slår av driveren sin. **Ingen data går tapt**, og det finnes ingen sentral master eller fast prioritet.
- **Clock stretching**: Slaven holder SCL lav for å få master til å vente.

```
SCL  ‾‾‾‾\__/‾‾\__/‾‾\__ … __/‾‾\__/‾‾‾‾‾‾
SDA  ‾‾\____X A6 X A5 X … X R/W X ACK X ... __/‾‾
       ^START (SDA ned mens SCL høy)          ^STOP (SDA opp mens SCL høy)
```

**Eksamen 2024 Q6** (6 p), fasit fra LF: **2** linjer, **multi-master**, **bidirectional**, **100** kbit/s Standard og **400** kbit/s Fast. Overføringene avgrenses av **start- og stoppbetingelser (conditions)**, ikke start- og stoppbit.

**Eksamen 2023 Q9** (3 p), fasit fra LF: Master, Slave 1 og Slave 2 på de to linjene, **pull-up**-motstander fra begge linjene til forsyningen, linjene merket SCL/SDA og jordsymbolet på felles jord. Distraktorene var Repeater, Gateway, termineringsmotstander, debounce-motstander, pull-down-motstander, MISO/MOSI, D+/D− og «I2C H/L».

**I2C sammenlignet med SPI**: I2C har færre ledere, adressering i protokollen og multi-master, men er tregere og halv dupleks. SPI er raskere og full dupleks, men trenger én CS per slave og har bare én master.

## UART og RS-232

- **UART** (Universal Asynchronous Receiver Transmitter) er en serie/parallell- og parallell/serie-omformer. **Asynkron**: hver side har sin egen klokke, så parametrene må avtales på forhånd. Det er baudrate, antall databit, startbit, stoppbit og paritet, f.eks. **9600 8N1**.
- Den er grunnlaget for RS-232, RS-422, RS-485 og LIN. **USART** kan i tillegg kjøre synkront. ATmega162 har 2, ATSAM3X8E har 4.
- **Baudrate på AVR**: Asynkron normal modus gir BAUD = f_osc/(16·(UBRR+1)), altså UBRR = f_osc/(16·BAUD) − 1. Med U2X = 1 (dobbel hastighet) brukes 8 i stedet for 16. Eksempel med labkrystallen: 4 915 200/(16·9600) − 1 = **31**, og det går opp uten feil.
- Mottakeren synkroniserer på startbitet og sampler midt i hvert bit. Feil baudrate gir feil data, og derfor velges «rare» krystallverdier som gir eksakte baudrater.
- **UART og RS-232 er ikke det samme**: UART er grensesnittet, mens RS-232 er en elektrisk standard (nivåer, kabler, kontakter).

```
Idle ‾‾‾\_S_/D0\D1/D2\D3/D4\D5/D6\D7/ P /‾Stop‾‾   (LSB først, S = startbit = 0)
```

**RS-232C**:

- Fra 1969, asynkron, **ubalansert (single-ended)** og referert til lokal jord.
- 1 startbit, 7/8/9 databit, paritet none/even/odd og 1/1,5/2 stoppbit.
- Opprinnelig opptil 38,4 kbps (moderne drivere klarer mer) og maks 25 m kabel.
- Flytkontroll med maskinvare (RTS/CTS), programvare (Xon/Xoff) eller ingen.
- Nivåomformer i labben: MAX232/MAX233.
- **Nivåer**: EIA/TIA-232 definerer spenning over +3 V som logisk 0. Derfor inverterer mottakerne, og logisk 1 er negativ spenning. Dette er det sikre poenget. Lysbildet kaller −15 til −3 V «space» og +3 til +15 V «mark». Det vanlige er motsatt (mark = 1 = negativ), men databladet bruker ikke ordene mark og space.
- **MAX233** lager ±10 V fra 5 V med innebygde ladepumper (spenningsdobler og inverter) og trenger ingen ytre kondensatorer. Senderne gir minst ±5 V (typisk ±8 V) inn i 3 kΩ. Mottakerne har terskler på ca. 0,8 og 2,4 V.

**Feil som går igjen**: TX må kobles til RX og omvendt.

## RS-422 og RS-485

- **Balansert/differensiell** overføring på tvunnet par. Støy kobles likt inn på begge ledere og fjernes av den differensielle mottakeren.
- **RS-422** er punkt-til-punkt eller multidrop med én sender. **RS-485** er en **multipunktbuss** og en ren **elektrisk standard**. Protokollen kommer fra høyere lag.

| Egenskap | RS-485 |
| --- | --- |
| Common mode | −7 V til +12 V |
| Driver ut / mottaker-terskel | ≥ 1,5 V differensielt over 54 Ω / ±200 mV |
| Last | 32 unit loads (1 UL ≈ 12 kΩ). Med 1/8 UL opptil 256 noder |
| Hastighet og lengde | 10 Mbps ved 40 fot (ca. 12 m), 4000 fot (ca. 1200 m) ved 100 kbps. Tommelfingerregel: lengde [m] · rate [bps] < 10⁷ |
| Kabel | UTP, Z₀ = 120 Ω, 22–24 AWG |
| Terminering | 120 Ω i begge ender (eller 2 × 60 Ω + 220 pF). Korte stubber, daisy-chain |
| Failsafe | biasmotstander gir definert tilstand ved åpen, kortsluttet eller ledig buss |

- **Halv dupleks** (2 ledere): Bare én driver kan være aktiv om gangen, og programvaren styrer **DE** og **/RE** (f.eks. på MAX485). **Full dupleks** krever 4 ledere.
- MAX485 (eksamen 2021, figur 4): RO er mottakerutgang, /RE aktiverer RO når lav, DE aktiverer driveren når høy, DI er driverinngang, og A/B er bussen.
- Det finnes en TVS-diode mot transienter, og jordpotensialforskjeller må håndteres, ev. med isolasjon.

## USB

- **Vertssentrert**: én host per buss, ikke multi-master (OTG kan forhandle hvem som er host). Host planlegger all båndbredde, og alle transaksjoner starter med en **token-pakke** fra host, deretter **data-pakke** og **handshake**.
- **Topologi**: tiered star med hubber, opptil 127 enheter. Strøm kan overvåkes per port, og hubben filtrerer bort trafikk i høyere hastighet til tregere enheter.
- **Hastigheter**: Low 1,5 Mbit/s, Full 12 Mbit/s og High 480 Mbit/s (USB 2.0).
- **Kabel**: 4 ledere: +5 V, GND og tvunnet differensielt par D+/D−. Kodingen er **NRZI** med sync-felt.
- **Type A**-kontakten vender oppstrøms mot host/hub, **type B** sitter på enheten. Plug-and-play med drivere lastes etter VID/PID.

| Overføring | Bruk | Egenskaper |
| --- | --- | --- |
| Control | enumerering, konfigurasjon, status | alltid endepunkt 0 |
| Interrupt | små, enhetsgenererte meldinger | garantert latens |
| Bulk | store sporadiske blokker (filer) | garantert levering, ingen garantert båndbredde |
| Isochronous | tidskritisk strøm (lyd/video) | garantert båndbredde, feildeteksjon, men ingen retransmisjon |

Komponenter fra forelesningen: MAX3420E er en USB 2.0 Full-Speed enhetskontroller over SPI (EP0 + 3 endepunkter). FTDI-brikker er broer mellom USB og UART/RS-485/422/232. På Arduino Due er ATmega16U2 en bro mellom USB og UART.

## Slik er det spurt om på eksamen

| År | Oppgave | Innhold |
| --- | --- | --- |
| 2025 | Q6 (4 p), Q7 (4 p), Q11 (17 p) | SPI-egenskaper (nedtrekk), bølgeform modus 1, driver |
| 2024 | Q5 (6 p), Q6 (6 p) | SPI-bølgeform modus 0, I2C-egenskaper |
| 2023 | Q2 (MC), Q8 (5 p), Q9 (3 p) | RS-232/422 «balanserte» (usant for RS-232), SPI-bølgeform, I2C-diagram |
| 2022 | Q12 (5 p) | SPI-bølgeform modus 0 |
| 2021 | P2 | RS-485 med MAX485 i designcasen |

USB har ikke vært spurt om 2021–2025 i settene jeg har lest.

## Vanlige feil

- Å sample på feil flanke i SPI, eller å lese LSB først.
- Å tro at SPI-raten begrenses av «slaveklokken» eller at den er standardisert.
- Å blande I2C **START/STOP-betingelser** med UART-ens start- og stoppbit.
- Å kalle RS-232 balansert. Det er RS-422 og RS-485 som er differensielle.
- Å glemme terminering i begge ender på RS-485, eller å la to drivere være aktive samtidig.
- Å glemme dummy-byte ved lesing over SPI.

> [!eksamen] Eksamensrelevant oppsummering
> - SPI: 3 felles linjer + én SS per slave, single-master, synkron og full dupleks. Ingen standardisert maks hastighet.
> - Modus 0: sample på stigende flanke. Modus 1: sample på fallende. Les MSB først.
> - I2C: 2 linjer (SDA, SCL) med pull-up, multi-master, avgrenset av start- og stoppbetingelser. 100 kbit/s standard, 400 kbit/s fast.
> - UART: UBRR = F_CPU/(16·baud) − 1. RS-232 er den elektriske standarden og trenger nivåomformer.
> - RS-422/485 er balanserte (differensielle). RS-232 er ikke.

## Kilder

Stoffet i kapittelet bygger på disse kildene.

- `Lecture_6_Sep23.pdf` (lysbilde 11–30)
- `Lecture_7_Sep25.pdf` (lysbilde 2–19)
- `Lecture_9_Oct16.pdf` (lysbilde 18–31)
- `Lecture_10_Oct21.pdf` (lysbilde 2–31)
- `Lecture_11_Oct28.pdf` (lysbilde 3–32)
- `Lecture_12_Nov06.pdf` (lysbilde 3–18)
- `TTK4155 Lab Lecture 2.pdf` (SPI og OLED)
- `I2C_Specification.pdf` (NXP UM10204 rev. 4, s. 4–17)
- `RS485_Design_Guide_TI.pdf` (s. 1–6)
- `USB_Nutshell.pdf` (s. 1–5)
- Labmanual 3.1 (RS-232), 3.4 (SPI), 3.5.3 og 3.6.1
- Catsoulis kap. 7–11 (via leselista)
- ATmega162-databladet (SPI s. 157–165, USART s. 166–191)
- `RS232 Tranceiver MAX233(1).pdf`
- LF-figurer og nedtrekksfasit: `TTK4155-suggested_solution-2022_comment.pdf` (Q12), `TTK4155-suggested-solution-autumn2023.pdf` (Q8–Q9), `LF_byggern_h24.pdf` (Q5–Q6), `TTK4155_Exam_Dec2025_Solution_comments.pdf` (Q6–Q7)
