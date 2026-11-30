# 07 CAN-bus (Controller Area Network)

**Kilder:** `CAN_20B.pdf` (Bosch 1991, del B s. 40–68), `Lecture_7_Sep25.pdf` (lysbilde 20–33), `Lecture_8_Oct9.pdf` (lysbilde 1–24), `Lecture_9_Oct16.pdf` (lysbilde 2–17), `TTK4155 Lab Lecture 3.pdf` (CAN-seksjonen), labmanual 3.5–3.6 (s. 39–44), eksamen 2021–2025 med LF, Catsoulis kap. 12 (via leselista), `CAN controller MCP2515.pdf`, `CAN transceiver MCP2551.pdf`, `AN228 A CAN physical layer discussion.pdf`, `AN713CAN_Basics.pdf`, ATSAM3X8E-databladet (kap. 40), `mcp2515.h` og dokumentasjonen for motorskjoldet (itk.ntnu.no, v26).

## Egenskaper

L8 lysbilde 3, CAN_20B s. 40–41:

- En feiltolerant industriell feltbuss fra Bosch, opprinnelig laget for biler. Den definerer **datalinklaget og deler av det fysiske laget** i OSI-modellen. Fysiske nivåer og medium er ikke spesifisert i 2.0B (s. 41).
- **Multi-master** og **kringkasting**: Når bussen er ledig, kan alle noder sende, og alle mottar alle meldinger.
- **Innholdsadressert**: Nodene har ingen adresse. Meldings-ID-en sier hva innholdet er og gir **prioritet**. Å fordele ID-er etter tidsfrister er en viktig designoppgave (L8 lysbilde 6).
- **Datakonsistens**: En melding godtas av alle eller av ingen (L8 lysbilde 3).
- **Robust**: omfattende feildeteksjon og **aktiv feilinnesperring** (fault confinement), der defekte noder kobles fra.
- **Sanntidsvennlig**: kjente forsinkelser, prioritet og korte meldinger.
- **Hastighet mot lengde**: 1000 kbps ved 40 m og 40 kbps ved 1000 m (L8 lysbilde 3). Antall noder har ingen teoretisk grense, men begrenses av forsinkelser og elektrisk last (s. 41).

**Fysisk lag** (ISO 11898-2 «High-Speed CAN», L8 lysbilde 5, LL3):

```
 Node 1     Node 2     Node 3     Node 4
   |          |          |          |
===+==========+==========+==========+===  CAN_H
===+==========+==========+==========+===  CAN_L
[120 Ω]                             [120 Ω]   (terminering i begge ender)

Recessiv (logisk 1): CAN_H ≈ CAN_L ≈ 2,5 V
Dominant (logisk 0): CAN_H ≈ 3,5 V, CAN_L ≈ 1,5 V
```

Når én node sender dominant og en annen recessiv samtidig, blir bussen **dominant** (wired-AND: dominant = 0) (s. 41).

**Kontroller og transceiver** (LL3, labmanual s. 39):

- **CAN-kontrolleren** (MCP2515 på node 1, integrert i ATSAM3X8E) håndterer rammer, CRC, stuffing og feil.
- **Transceiveren** (MCP2551/MCP2562) står for det fysiske laget: den driver linjen, oppdager linjefeil og beskytter mot transienter.

**MCP2551 i tall** (databladet s. 1, 3 og 9):

- 1 Mbit/s, ISO-11898, opptil **112 noder**. Driveren tåler en last ned til 45 Ω.
- Rs-pinnen velger modus: **high-speed**, **slope control** (motstand til jord begrenser flankene og gir mindre stråling) eller **standby**.
- Dominant: CANH 2,75–4,5 V og CANL 0,5–2,25 V, differensielt 1,5–3,0 V. Recessiv: differensielt −0,5 til +0,05 V, rundt 2–3 V på begge linjene.
- Beskyttelse: detektering av permanent dominant TXD, termisk utkobling og kortslutningsvern. En node uten strøm forstyrrer ikke bussen.

**Fysisk lag fra AN228** (s. 3–9):

- ISO 11898 krever at en transceiver kan drive **40 m ved 1 Mbit/s**. Lengre buss krever lavere bitrate, og den største begrensningen er forplantningsforsinkelsen.
- Alle noder må kunne sample samme bit i samme bit-tid for at arbitreringen skal virke. Forsinkelsen er t_prop = 2·(t_bus + t_drv + t_cmp), altså rundturen på bussen pluss driver og komparator. PROP_SEG må dekke dette.
- Nodene trenger ikke felles jord. Bussen tåler fellesspenning (common mode) fra −2 til +7 V etter ISO 11898, og MCP2551 tåler ±12 V.
- Bussen har karakteristisk impedans 120 Ω og termineres med 120 Ω i hver ende. For mindre stråling kan man bruke split-terminering (2 × 60 Ω med kondensator til jord) eller biased split.

## Rammer

CAN_20B s. 42–43, L8 lysbilde 6–11:

- **Formater**: **Standard** med 11-bit ID (CAN 2.0A) og **utvidet** med 29-bit ID (2.0B).
- **Rammetyper** (også AN713):
  - **Data frame** sender data.
  - **Remote frame** ber om data med samme ID.
  - **Error frame** sendes av den som oppdager en feil.
  - **Overload frame** gir ekstra pause mellom rammer.
- Data- og remote-rammer skilles fra forrige ramme av et **interframe space** (minst 3 bit, *intermission*).

```
Standard dataramme (uten stuff-bit), maks 108 bit + 3 bit IFS
+-----+-------------+-----+-----+----+-------+-----------+---------+-----+-----+-----+---------+
| SOF |  ID (11)    | RTR | IDE | r0 | DLC(4)| DATA 0-64 | CRC(15) | Del | ACK | Del | EOF (7) |
+-----+-------------+-----+-----+----+-------+-----------+---------+-----+-----+-----+---------+
   1    arbitrering: 12  | kontroll: 6        |  data     |   CRC-felt: 16  | ACK: 2   |   7
Utvidet: SOF | ID-A (11) | SRR | IDE=1 | ID-B (18) | RTR | r1 | r0 | DLC | …
```

- **SOF**: én dominant bit. Alle noder hard-synkroniserer på flanken.
- **RTR** er dominant (0) i data frame og recessiv i remote frame. Derfor vinner data frame over remote frame med samme ID (s. 40).
- **DLC** angir 0–8 byte, altså 9 mulige lengder (eksamen 2022 Q14).

**Regneeksempel** (LF 2025 Q9, 6 p):

$$
1_{SOF} + 12_{arb} + 6_{kontroll} + 64_{data} + 16_{CRC} + 2_{ACK} + 7_{EOF} = 108\ \text{bit}
$$

$$
f_{maks} = \frac{1\,\text{Mbit/s}}{108 + 3\ \text{(IFS)}} \approx 9009\ \text{meldinger/s}
$$

Med 125 kbit/s og meldinger på 112 bit tar én melding 112/125 000 = 896 µs. Pluss 350 µs kode blir det 1246 µs, som gir maks **802 Hz** (avrundet ned).

## Arbitrering

CAN_20B s. 40, LL3:

- Når bussen er ledig og flere starter samtidig, avgjøres tilgangen **bit for bit på ID-en**. Hver sender leser bussen mens den sender. Sender den recessiv (1) og ser dominant (0), har den tapt og trekker seg *uten å sende mer*. Den prøver igjen når bussen blir ledig.
- **Laveste numeriske ID vinner** (flest ledende 0-er). Verken data eller tid går tapt, fordi vinnerens melding fortsetter uforstyrret.
- En node som **allerede er i gang**, blir ikke avbrutt. Arbitrering skjer bare blant noder som starter samtidig.

| Eksamen | ID-er | Rekkefølge |
| --- | --- | --- |
| 2025 Q8 (4 p) | A 0x0AB, B 0x1CD, C 0x0FE, D 0x1BD | **A C D B** |
| 2024 Q7 (4 p) | A 0x0DA, B 0x1BA, C 0x1DA, D 0x0CE, E 0x0AF | **E D A B C** |
| 2023 Q11 (4 p) | A 0x0AB, B 0x0BC, C 0x0CD, D 0x0AF | **A D B C** |
| 2022 Q16 (5 p) | A 0x1F1 (har allerede sendt 5 bit), B 0x10E, C 0x10F, D 0x0FF | **A D B C** |

⚠️ Usikker: Rekkefølgene er regnet ut av meg etter regelen om laveste ID. LF viser bare alternativene og «se spesifikasjonen», uten markert svar i teksten.

## Bit stuffing og koding

CAN_20B s. 58, LL3:

- SOF, arbitreringsfelt, kontrollfelt, datafelt og CRC-sekvens kodes med **bit stuffing**. Etter **5 like bit på rad** setter senderen inn ett **komplementært** bit.
- CRC-delimiter, ACK-felt, EOF, error frame og overload frame har fast form og stuffes **ikke**.
- Kodingen er **NRZ**. Stuffing sikrer nok flanker til å resynkronisere. Mottakeren melder **stuff error** ved 6 like bit.

**Fremgangsmåte for å finne stuff-posisjoner** (eksamen 2023 Q10, 2024 Q8):

1. Start å telle på SOF, som er dominant (0) og teller med.
2. Når 5 like bit er sett, settes et stuff-bit inn *etter* det 5. bitet.
3. **Stuff-bitet er selv første bit i neste sekvens.** Følger det fire like bit etter det, kommer et nytt stuff-bit.
4. Stopp etter CRC-sekvensen.

```
Bitstrøm:      0 0 0 0 0 1 1 1 1 1 0 ...
(SOF inkl.)    1 2 3 4 5        → stuff '1' etter bit 5
Sendt:         0 0 0 0 0 [1] 1 1 1 1 1 → '1'-ene: stuff-bitet + 4 = 5 like → ny stuff '0'
               0 0 0 0 0 [1] 1 1 1 1 [0] 1 0 ...
```

LF 2024 (forordet): Det ga halv uttelling å legge til 1 på alle posisjoner eller å flytte hele strømmen etter hver innsetting. Det ga **null poeng å glemme SOF når man fant første stuff-bit**.

⚠️ Usikker: Selve rammebølgeformene i 2023 og 2024 er figurer jeg ikke har sett. Det samme gjelder fasiten for posisjonene. LF-teksten bekrefter bare at dominant er logisk 0.

## Feildeteksjon

CAN_20B s. 40 og 59–60, L8 lysbilde 12:

| Feil | Oppdages når |
| --- | --- |
| **Bit error** | en sender ser et annet nivå enn den sendte. Unntak: recessiv under arbitrering og i ACK-sloten |
| **Stuff error** | 6. like bit i et stuffet felt |
| **CRC error** | mottakerens CRC er ulik den mottatte |
| **Form error** | ulovlig bit i et felt med fast form |
| **ACK error** | senderen ser ikke dominant bit i ACK-sloten |

- Den som oppdager feilen, sender et **error flag** fra neste bit. Ved CRC-feil sendes det etter ACK-delimiteren. Alle noder forkaster meldingen, og den **sendes automatisk på nytt**. Gjenoppretting tar maks 31 bit-tider uten nye feil (s. 40).
- CAN oppdager alle globale feil, alle lokale feil hos senderen, opptil 5 tilfeldige bitfeil, burst kortere enn 15 og alle odde antall feil. **Restsannsynlighet for en uoppdaget korrupt melding** < meldingsfeilrate · 4,7·10⁻¹¹ (s. 40).
- ACK-biten betyr at *minst én* node mottok rammen riktig. Den bekrefter ikke at alle har gjort det. Konsistensen kommer av at alle som ser en feil, ødelegger rammen med error flag (eksamen 2022 Q14).

## Feilinnesperring (fault confinement)

CAN_20B s. 61–63:

```
                TEC ≥ 128 eller REC ≥ 128                TEC ≥ 256
ERROR ACTIVE  --------------------------->  ERROR PASSIVE  ------------>  BUS OFF
     ^   <--- begge ≤ 127 ---------------------'                             |
     '------ etter 128 × 11 recessive bit: tellerne settes til 0 ------------'
```

- **Error active**: normal drift. Ved feil sendes **aktivt** (dominant) error flag.
- **Error passive**: deltar fortsatt, men sender bare **passivt** error flag og venter ekstra før neste sending (suspend transmission).
- **Bus off**: noden har ingen innvirkning på bussen (driverne er av).
- **Telleregler** i hovedtrekk:
  - En mottaker som ser en feil, får REC +1, i noen tilfeller +8.
  - En sender som sender error flag, får TEC +8, med unntak.
  - Vellykket sending gir TEC −1. Vellykket mottak gir REC −1, og er REC > 127, settes den til 119–127.
  - Over ca. 96 tyder på en sterkt forstyrret buss.
- **Alene på bussen**: Noden får ingen ACK. Den kan bli error passive, men ikke bus off av denne grunnen (s. 63). Labmanual s. 44: Sending i normal modus lykkes aldri før en annen node kan kvittere.

## Bit timing

CAN_20B s. 65–68, LL3, labmanual 3.6.4 (s. 42–43):

$$
T_{bit} = \frac{1}{\text{bitrate}} = \underbrace{1}_{SYNC} + \underbrace{(1..8)}_{PROP} + \underbrace{(1..8)}_{PS1} + \underbrace{\max(PS1,\ IPT\le 2)}_{PS2}\quad [TQ],\qquad 8 \le N_{TQ} \le 25
$$

```
|<------------------------- nominell bit-tid ------------------------->|
| SYNC_SEG | PROP_SEG          | PHASE_SEG1        | PHASE_SEG2          |
|  1 TQ    | 1..8 TQ           | 1..8 TQ           |                     |
                                                   ^ samplepunkt (slutten av PS1)
```

- **Tidskvantum (TQ)** = m · minste TQ, med programmerbar prescaler m = 1–32.
- **PROP_SEG** kompenserer for fysisk forsinkelse: 2 × (linjeforsinkelse + komparator + driver).
- **PHASE_SEG1/2** kompenserer for faseavvik og kan forlenges eller forkortes ved resynkronisering.
- **Hard synk** skjer på recessiv→dominant-flanken når bussen er ledig (SOF). **Resynk** forlenger PS1 eller forkorter PS2 med høyst **SJW** = 1..min(4, PS1). Det er bare én synk per bit, og maks 29 bit-tider mellom flanker som brukes til resynk.
- Keramisk resonator er greit opptil ca. 125 kbit/s (maks oscillatortoleranse 1,58 %). Ved høyere rate trengs kvarts (s. 41 og 64).
- **Alle noder må ha samme bit-tid og samme antall TQ per segment** (labmanual s. 42, LL3: «mange får dette feil»). I labben skal CNF1–3 på MCP2515 (16 MHz krystall) stemme med `CAN_BR` på ATSAM3X8E. Rekkefølgen du skriver CNF-registrene i, betyr noe (labmanual s. 44).
- **MCP2515**: TQ = 2·(BRP+1)/F_OSC (databladet register 5-1). Segmentene er programmert som «verdi + 1»:

| Register (adresse) | Felt | Betyr |
| --- | --- | --- |
| CNF1 (0x2A) | SJW1:0, BRP5:0 | SJW = (SJW+1)·TQ, TQ = 2(BRP+1)/F_OSC |
| CNF2 (0x29) | BTLMODE, SAM, PHSEG1 2:0, PRSEG 2:0 | PS1 = (PHSEG1+1)·TQ, PROP = (PRSEG+1)·TQ. BTLMODE = 1: PS2 tas fra CNF3. SAM = 1: tre sampler |
| CNF3 (0x28) | SOF, WAKFIL, PHSEG2 2:0 | PS2 = (PHSEG2+1)·TQ, minst 2 TQ |

CNF1–3 kan bare skrives i configuration mode.

- **ATSAM3X8E** (CAN_BR, databladet fig. 40-5): t_CSC = (BRP+1)/MCK, t_PRS = t_CSC·(PROPAG+1), t_PHS1 = t_CSC·(PHASE1+1), t_PHS2 = t_CSC·(PHASE2+1) og t_BIT = t_CSC + t_PRS + t_PHS1 + t_PHS2. BRP = 0 er ikke lov. SMP = 1 gir tre sampler.

**Eget regneeksempel** (ikke fra labkoden, sjekk mot handout før bruk). Med 125 kbit/s og 16 TQ per bit blir TQ = 0,5 µs. Delingen SYNC 1 + PROP 2 + PS1 7 + PS2 6 gir 16 TQ med samplepunktet etter 10/16 = 62,5 %.
- MCP2515 med 16 MHz krystall: 2(BRP+1)/16 MHz = 0,5 µs gir BRP = 3. Da blir CNF1 = 0x03 (SJW = 1 TQ), CNF2 = 0x80 | (6<<3) | 1 = **0xB1** og CNF3 = **0x05**.
- ATSAM med MCK = 84 MHz: (BRP+1)/84 MHz = 0,5 µs gir BRP = 41, PROPAG = 1, PHASE1 = 6 og PHASE2 = 5.
- ⚠️ Usikker: Databladet nevner at CAN-kontrollerne på lavhastighetsbroen kan klokkes med MCK/2 eller MCK/4 (s. 39). I labbens utdelte node 2-kode (`can.c` i github.com/TTK4155/node2) sier kommentaren «DIV = 1 (can clk = MCK/2)», men selve verdien er stående igjen som en oppgave til studentene. Sjekk hvilken klokke din egen kode setter før du regner. Med MCK/2 = 42 MHz og TQ = 0,5 µs blir BRP = 20.

## MCP2515 i labben

LL3, labmanual 3.5 (s. 39–41):

- Frittstående CAN-kontroller med **SPI**. Den trenger egen krystall, reset og strøm, og har INT-pinne til AVR. CANINTF leses for å finne avbruddskilden.
- **SPI-instruksjoner** (databladet kap. 12): Read, Write, Request-to-send, Read status, Bit modify og Reset.
- **Moduser**: configuration (oppsett av bit timing, masker og filtre), normal, sleep, listen-only og loopback. Test først i loopback.
- **Mask og filter**: Masken sier hvilke ID-bit som skal sjekkes, og filteret hvilken verdi de må ha. Bare godkjente meldinger tas inn.
- **Viktige registre**: CANCTRL, CANSTAT, CNF1–3, TXBnSIDH/L, TXBnDLC, TXBnDm, RXBnSIDH/L, RXBnDLC, RXBnDm, CANINTE og CANINTF.
- **Ressurser** (databladet s. 1): 3 sendebuffere med prioritet og avbryting, 2 mottaksbuffere, **2 masker og 6 filtre** (29 bit), filtrering på de to første databytene, one-shot mode og CLKOUT med prescaler. SPI opptil **10 MHz** i modus 0,0 og 1,1, altså SPI-modus 0 eller 3.

**SPI-instruksjoner** (databladet tabell 12-1, verdiene finnes også i `mcp2515.h`):

| Instruksjon | Kode | Bruk |
| --- | --- | --- |
| RESET | 0xC0 | nullstill registre, gå til configuration mode |
| READ | 0x03 | adresse, så les data fra og med adressen |
| READ RX BUFFER | 0x90 / 0x94 (1001 0nm0) | les mottaksbuffer direkte. RXnIF nullstilles når CS går høy |
| WRITE | 0x02 | adresse, så data |
| LOAD TX BUFFER | 0x40–0x45 (0100 0abc) | skriv rett i et sendebuffer |
| RTS | 0x81 / 0x82 / 0x84 (1000 0nnn) | be om sending fra TXB0/1/2 (0x87 = alle) |
| READ STATUS | 0xA0 | rask status for sende- og mottaksflagg |
| RX STATUS | 0xB0 | hvilket filter traff, og hvilken rammetype |
| BIT MODIFY | 0x05 | adresse, maske, data. Bare bitene der masken er 1, endres. Fungerer bare på noen registre |

**Moduser** (REQOP2:0 i CANCTRL, adresse 0x0F, s. 60): 000 normal, 001 sleep, 010 loopback, 011 listen-only og 100 configuration. Etter oppstart står kretsen i configuration mode. CANSTAT (0x0E) viser hvilken modus som faktisk er aktiv, så les den etter at du har bedt om bytte.

**Maske og filter** (tabell 4-2, s. 32): Er maskebit n lik 0, godtas biten uansett. Er maskebit n lik 1, må ID-bit n være lik filterbit n. RXM0 med RXF0–RXF1 hører til RXB0, og RXM1 med RXF2–RXF5 hører til RXB1.

**Avbruddsflagg** (CANINTF, 0x2C): MERRF, WAKIF, ERRIF, TX2IF, TX1IF, TX0IF, RX1IF og RX0IF (bit 7–0). Flaggene må nullstilles av MCU-en, f.eks. med BIT MODIFY. TEC og REC kan leses i 0x1C og 0x1D.

```c
/* Egen skisse av lavnivålesing (jf. LL3): én registerlesing over SPI */
#define MCP_READ  0x03
uint8_t SPI_Transfer(uint8_t ut);

uint8_t mcp2515_les(uint8_t adr)
{
    uint8_t verdi;
    CAN_CS_LAV();
    SPI_Transfer(MCP_READ);       /* instruksjon           */
    SPI_Transfer(adr);            /* registeradresse       */
    verdi = SPI_Transfer(0x00);   /* dummy ut, data inn    */
    CAN_CS_HOY();
    return verdi;
}
```

READ = 0000 0011 = 0x03 står i tabell 12-1 i MCP2515-databladet.

Begrens hvor ofte det sendes CAN-meldinger med en timer (LL3, labmanual s. 41).

**CAN på node 2** (ATSAM3X8E-databladet s. 2 og 38, motorskjoldet v26): Kontrolleren har 2 CAN-kontrollere med **8 mailbokser** hver, som kan settes opp som sendere eller mottakere. Peripheral-ID er 43 (CAN0) og 44 (CAN1), og klokken slås på i PMC. På skjoldet går CANRX0 og CANTX0 (Arduino D68/D69) til en MCP2562-transceiver. Jumperen CAN_TERM kobler inn 120 Ω, og den skal bare stå på når skjoldet er i enden av bussen.

## Videre utvikling og høyere protokoller

L8 lysbilde 15–16, L9 lysbilde 8:

- **CAN FD**: opptil 64 byte data og opptil ca. 6× throughput. Kan sameksistere med gamle noder.
- **CAN XL**: ISO 2024, 2 kB nyttelast, 20 Mbit/s.
- **TTCAN**: tidsstyrt med global synk (time master).
- **LIN**: lav-ende, én leder, master + 15 slaver, 20 kbit/s ved 40 m, UART-basert.
- **Høyere lag**: CANopen, CAN Kingdom, DeviceNet, SAE J1939, CANaerospace, NMEA2000, MilCAN.

## Slik er det spurt om på eksamen

| År | Oppgave | Innhold |
| --- | --- | --- |
| 2025 | Q8 (4 p), Q9 (6 p) | arbitrering, rammelengde og maks rate |
| 2024 | Q7 (4 p), Q8 (7 p) | arbitrering, dominant tilstand, stuff-posisjoner og datafelt |
| 2023 | Q10 (6 p), Q11 (4 p) | rammedekoding (dominant, første stuff-bit, ID), arbitrering |
| 2022 | Q14–Q16 (5 p hver) | sant/usant om egenskaper, arbitrering med node i gang |
| 2021 | P2a–c | SJA1000 (multiplekset buss, ALE/RD/WR/CS, INT) i designcasen |

**Sant/usant fra 2022** (mine vurderinger fra spesifikasjonen, ⚠️ Usikker på fasit):

- «Error active-node må straks slutte å sende» – usant, det er normaltilstanden.
- «Recessiv/dominant løser konflikter uten forsinkelse» – sant.
- «Ni mulige lengder i 2.0B» – sant.
- «Fysisk lag er ikke fullt spesifisert» – sant.
- «Melding regnes som vellykket når én node har kvittert» – usant.
- «En koordinator holder oversikt over alle adresser» – usant.
- «Node med lav adresse har alltid høyere prioritet» – usant, prioriteten gjelder meldings-ID, ikke node.
- «Korrupt node blir til slutt koblet fra» – sant.
- «Noden synkroniserer på klokkesignalet på bussen» – usant, det finnes ingen klokkelinje.
- «En melding godtas eller avvises av alle» – sant.

## Vanlige feil

- Å tro at høyeste ID vinner. Det er **laveste** som vinner.
- Å glemme at SOF teller med i stuffingen, eller at et stuff-bit starter en ny sekvens.
- Å glemme IFS (3 bit) når du regner maks meldingsrate.
- Å tro at CAN har nodeadresser, en klokkelinje eller en koordinator.
- Å bare terminere i én ende, eller å ha ulik bit timing på nodene.
