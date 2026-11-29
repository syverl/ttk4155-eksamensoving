# 10 Ethernet, trådløst, IoT og industrielle formater

**Kilder:** `Lecture_6_Sep23.pdf` (lysbilde 31–38), `Lecture_12_Nov06.pdf` (lysbilde 19–38), `Lecture_13_Nov13.pdf` (lysbilde 1–45), `Lecture_14_Nov20.pdf` (lysbilde 1–15), Catsoulis kap. 10 (IrDA) og kap. 12 (via leselista), `BLE BT840F.pdf` og `microcontroller nRF52840.pdf` (oversikt), lab-nettsiden ttk4155.github.io/docs.

> Disse temaene er pensum gjennom forelesningene. Jeg fant dem ikke i eksamenssettene 2021–2025. Les for forståelse, men bruk mindre tid her enn på kapittel 04 og 07.

## Ethernet (LAN)

L12 lysbilde 19–25:

- IEEE 802.3 er Ethernet med **CSMA/CD**. Til sammenligning finnes 802.4 token bus og 802.5 token ring. Under ligger LLC (802.2) og MAC i datalinklaget.
- Originalt Ethernet (Xerox, Intel, DEC 1980) var en buss på koaks: 10BASE5 «thick» og 10BASE2 «thin».
- **CSMA/CD**: Lytt, send, og trekk deg tilbake og prøv igjen ved kollisjon. Det er fleksibelt, åpent og billig, men **ved høy last blir det mange kollisjoner og ikke-deterministiske forsinkelser**. Det er et problem i sikkerhetskritiske sanntidssystemer. Sammenlign med CANs **ikke-destruktive** arbitrering, der vinneren fortsetter uten tap (L12 lysbilde 21–22).
- **Svitsjet Ethernet**: stjerne av stjerner med intelligente svitsjer. Det er ikke noe delt medium, og derfor ingen kollisjoner. Svitsjen lærer hvilke adresser som hører til hvilken port (L12 lysbilde 23).
- **Varianter**: 10BASE-T (tvunnet par, 100 m), Fast Ethernet 100 Mbps, Gigabit og 10 Gigabit. Det finnes frittstående Ethernet-kontrollere med buss- eller SPI-grensesnitt (L12 lysbilde 24–25).

## Grunnlag for trådløs overføring

L13 lysbilde 4–8:

- Basisbåndsignalet **moduleres** på en bærebølge (radio, lys eller lyd) ved å endre **amplitude, frekvens eller fase**, eller kombinasjoner av dem.
- Valget er alltid en avveining mellom rekkevidde, effekt, båndbredde og kostnad. I tillegg kommer sikkerhet, robusthet, interferens og sameksistens.

**Optisk/IR** (L13 lysbilde 9–13):

- **Fordeler**: enkle og billige komponenter (IR-LED, fotodiode), robust mot EMI, datarate fra kbps til Gbps, sikkert fordi det krever siktlinje.
- **Ulemper**: blokkeres lett, er retningsavhengig, har kort rekkevidde og trenger dagslysfilter. Typiske bølgelengder er 850 og 940 nm.
- **RC-5** (fjernkontroll): pakker på 14 bit, **Manchester-koding**, 36 kHz bærebølge (25 % duty), 562 bit/s (1 bit = 1778 µs), 24,9 ms per pakke og repetisjon hvert 114 ms. Mottakerens båndpass fjerner annet lys.
- **IrDA** bruker en UART, eller en SPI-UART med IrDA-modus.

**Radio og ISM** (L13 lysbilde 14–15):

- ISM-båndene (Industrial, Scientific, Medical) er lisensfrie, men har krav til sendeeffekt og duty cycle. I Europa er båndene 315, 433 og 868 MHz samt 2,4 og 5,8 GHz.
- 868 MHz-båndet tillater **≤ 14 dBm og ≤ 1 % airtime** (L13 lysbilde 14).
- Enkle radiomodemer erstatter kabler: smalbånd, FSK og lav rate. De brukes til fjernkontroll, adgangskontroll og telemetri.

## Spredt spektrum (spread spectrum)

L13 lysbilde 16–24:

$$
C = B\cdot\log_2\!\left(1+\frac{S}{N}\right)
$$

Lav SNR over stor båndbredde gir samme kapasitet som høy SNR over smal båndbredde (Shannon–Hartley). Senderen sprer energien over et bredt bånd med en **PRN-kode** (pseudo-random noise), og mottakeren samler den igjen ved å korrelere med samme kode. For alle andre ser signalet ut som støy.

- **Fordeler**: robust mot flerveisfading, interferens, jamming og avlytting, og flere brukere kan dele båndet.
- **DSSS** (direct sequence): Koden XOR-es direkte med data, og signalet fasemoduleres (BPSK/QPSK). Eksempel på prosessgevinst: 10·log(7) ≈ 8 dB. Brukes i Wi-Fi 802.11b og ZigBee.
- **FHSS** (frequency hopping): Koden bestemmer hopping mellom frekvenser, med FSK. Brukes i Bluetooth. Det finnes også andre teknikker, f.eks. chirp spread spectrum (L13 lysbilde 23). LoRa står på lista over systemer som bruker spredt spektrum (L13 lysbilde 16).

## Wi-Fi, Bluetooth og ZigBee

L13 lysbilde 25–38:

- **Wi-Fi (IEEE 802.11)**, «trådløst Ethernet»:
  - 802.11b bruker DSSS med 1–11 Mbps i 2,4 GHz-båndet.
  - Topologien er stjerne med aksesspunkt (opptil 32 klienter per AP, ca. 100 m) eller peer-to-peer.
  - HaLow (802.11ah) går på 900 MHz og er laget for IoT. Wi-Fi 7 er nevnt.
- **Bluetooth classic**:
  - WPAN med 0,7–2,1 Mbps og opptil ca. 100 m (BT 2.1), i 2,4 GHz-båndet.
  - **FHSS** over 79 kanaler à 1 MHz med 1600 hopp/s (625 µs).
  - Topologien er piconet og scatternet. Protokollstakken har LMP, L2CAP, RFCOMM (seriell emulering) og SDP. BT 5 har både høyhastighet og Low Energy.
- **ZigBee / IEEE 802.15.4**:
  - DSSS, 20–250 kbps og 70–300 m. Den har lav kompleksitet, lav pris og lavt effektforbruk.
  - Topologien kan være stjerne, mesh eller cluster tree, med koordinator, full-function og reduced-function noder.
  - Bånd: 2,4 GHz med 250 kbps og 16 kanaler, 868 MHz med 20 kbps og 1 kanal, 915 MHz med 40 kbps og 10 kanaler.

| Egenskap | 802.11b | Bluetooth | ZigBee |
| --- | --- | --- | --- |
| Batteritid | timer | dager | år |
| Kompleksitet | svært høy | høy | lav |
| Noder per master | 32 | 7 | 64 000 |
| Rekkevidde | 100 m | 10 m | 70–300 m |
| Datarate | 11 Mbps | 1 Mbps | 250 kbps |

Kilde: L13 lysbilde 38.

**Bluetooth Low Energy i labben (frivillig)**: Lab-nettsiden har en frivillig ekstraøving med BLE og IoT («Extras»). Derfor ligger databladene for BT840F og nRF52840 i Canvas. nRF52840 er en SoC med ARM Cortex-M4F på 64 MHz og en 2,4 GHz-radio for Bluetooth 5 og IEEE 802.15.4. BT840F er en ferdig modul med denne brikken, 1 MB Flash, 256 KB RAM (databladene, oversiktssidene).

## IoT og LPWAN

L13 lysbilde 39–45, L14 lysbilde 2–7:

- I **IoT** og **Industri 4.0** får fysiske ting innvevde datamaskiner, sensorer, aktuatorer og kommunikasjon, slik at de kan inngå i prosesser og systemer. Muliggjørende teknologier er lavenergi-MCU-er, trådløs kommunikasjon og internettprotokoller. Den siste etappen er ofte trådløs.
- **Teknologier** (L14 lysbilde 4):

| Område | Teknologier |
| --- | --- |
| Kort rekkevidde | RFID og NFC. Høy rate: Wi-Fi, BLE, UWB. Lavenergi-mesh: ZigBee, Z-Wave, Thread (Matter som mulig felles standard) |
| Cellulær IoT | 4G, 5G, 5G RedCap. Lavenergi: NB-IoT, LTE-M |
| Ikke-cellulær LPWAN | LoRaWAN, Sigfox, Wi-SUN, Wi-Fi HaLow, DECT NR+ |
| Globalt | satellitt-IoT (NTN) |

- Applikasjonens krav (rekkevidde, datarate, effekt, sikkerhet, kompleksitet, kostnad og forretningsmodell) bestemmer valget. **LoRaWAN-arkitektur**: endenoder sender via gateways til nettverks- og applikasjonsservere (L13 lysbilde 43, L14 lysbilde 6). ⚠️ Usikker: Detaljene om LoRaWAN-arkitekturen står i figurer jeg ikke har lest.

## Industrielle datamaskinformater

L6 lysbilde 31–38, L14 lysbilde 8–15:

Spørsmålet forelesningen stiller, er om det er verdt å bygge selv, eller om man heller bør kjøpe en ferdig datamaskin.

| Format | Kjennetegn |
| --- | --- |
| **SBC** (single board computer) | Raspberry Pi, Arduino, BeagleBoard. Svært god ytelse per krone og ofte god programvarestøtte, men robusthet og leveranse må vurderes for profesjonell bruk |
| **COM + carrier** | prosessormodul på et eget bærekort |
| **VMEbus** (backplane) | Bygger på Motorola 68K-bussen (tidlig 80-tall) og ble standard i 1987. 21 kort per ramme, asynkron, multi-master, 40–80 Mbps. Utvidet til VME64, VPX og OpenVPX. Har dominert i luftfart, forsvar og automasjon, og ble brukt i Mars-roverne Spirit og Opportunity (RAD6000, VxWorks) |
| **cPCI** (compactPCI) | Bygger på PCI og ble «industrialisert» i 1994 med Eurocard 3U/6U og 220-pinners kontakt. Passiv, synkron, 32-bit, 33 MHz, maks 133 MB/s, 8 kort per segment. Populær i telekom. Etterfølgere er compactPCI Serial og PXI/PXIe |
| **PC/104** (stack) | Bygger på ISA-bussen (1984). Ca. 90 × 96 mm, 8 MHz, 8/16 bit, stables med 104-pinners kontakter uten backplane. Varianter er PC/104-Plus, PCI/104, PCIe/104 og EBX |

**Eksempel** (L6 lysbilde 38, L14 lysbilde 15): Raspberry Pi 4 med StratoPi CAN-kort (CAN 2.0B, RS-485 med optoisolasjon, vakthund, RTC og relé) er styresystemet i NTNUs autonome overflatefartøy «FishOtter».

## Slik er det spurt om på eksamen

Jeg fant ingen oppgaver om disse temaene i eksamenssettene 2021–2025. Det er likevel pensum, og faglærer sier at «ikke alt» på eksamen er lab-relatert. Mulige spørsmål er CSMA/CD mot CAN-arbitrering, DSSS mot FHSS, en sammenligning av Wi-Fi, BT og ZigBee, og valg av LPWAN.

## Vanlige feil

- Å tro at Ethernet med CSMA/CD er deterministisk.
- Å blande DSSS (Wi-Fi b, ZigBee) og FHSS (Bluetooth).
- Å glemme at IR krever siktlinje.
