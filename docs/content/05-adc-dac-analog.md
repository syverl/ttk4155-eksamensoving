# T05 A/D, D/A og analoge grensesnitt

> [!mal] Læringsmål
> - Regne LSB, kode og spenning for en ADC med gitt oppløsning og referanse
> - Forklare oppløsning, LSB, referanse, single-ended mot differensiell og freerun mot single
> - Forklare hvordan MAX156 kobles og leses på minnebussen
> - Bruke PWM med lavpass som enkel DAC, og dimensjonere en målemotstand

> [!eksamen] Middels prioritet
> ADC har kommet som regneoppgaver og kode (2024 Q9, 2025 Q1 og Q11, 2023 Q15), ofte som del av designcasen.

## Begreper for ADC (analog-to-digital converter)

- **Oppløsning**: n bit gir 2ⁿ nivåer. Ett trinn (LSB) er V_ref/2ⁿ.
- **Referanse**: Den største koden (2ⁿ − 1) tilsvarer at inngangen er lik **V_ref**. V_ref kan være forsyningsspenningen, men trenger ikke være det (LF 2025 Q1).
- **Single-ended** måler mot **jord**. **Differensiell** måler forskjellen mellom to innganger (LF 2025 Q1).
- **Freerun/kontinuerlig**: ADC-en konverterer hele tiden. Data er alltid ferske, men det bruker mer energi. **Polled/single**: konvertering på forespørsel. Det sparer energi, men gir ventetid (LF 2025 Q1).

$$
\text{kode} = \left\lfloor \frac{V_{in}}{V_{ref}}\cdot (2^{n}-1) \right\rceil
\qquad
\text{LSB} = \frac{V_{ref}}{2^{n}}
$$

MAX156-databladet (figur 9a/9b, s. 17) bruker 1 LSB = FS/256:

- **Unipolar**: FS = V_REF. Første overgang (0000 0000 → 0000 0001) ligger på ½ LSB, og siste overgang (1111 1110 → 1111 1111) på FS − 3/2 LSB. Overgangene ligger altså midt mellom heltallige LSB-verdier, slik at koden er avrundet, ikke avkortet.
- **Bipolar**: FS = 2·V_REF, og koden er toerkomplement fra 1000 0000 (mest negativ) til 0111 1111. Overgangene rundt null ligger på −½ LSB og +½ LSB.

Andre datablader kan legge overgangene annerledes, så bruk det databladet i oppgaven sier.

## ADC-er i labben og på eksamen

**MAX156** (node 1):

- 4 kanaler, 8-bit SAR, parallell 8-bit databuss, ca. 3,6 µs konvertering per kanal.
- Single-ended eller differensiell. Kretsen har aktiv lav /CS, og BUSY-utgang.
- Kobles på XMEM som SRAM-en og trenger bare /CS fra adressedekoderen, ingen adresselinjer.
- **Trenger ekstern klokke**. Den lages med en timer i CTC- eller PWM-modus med 50 % duty, innenfor toleransen i databladet.
- Joysticken har to potensiometre (X, Y) og en knapp som trekker til jord. Touch-flatene behandles av AVR128DA64 på IO-kortet og sendes ut som analoge signaler via DAC.

**Mer om MAX156**:
- Alle 4 kanalene har egen track/hold og **samples samtidig** på den fallende flanken av /WR. Konverteringen (SAR) tar 3,6 µs per kanal, og resultatene lagres i en intern RAM.
- Kretsen har intern 2,5 V referanse og kan kjøre unipolar eller bipolar, single-ended eller differensielt.
- Konfigurasjonen skrives på databussen: D0–D2 = A0–A2 (kanal), D3 = PD (power down), D4 = INH, D5 = BIP, D6 = DIFF og D7 = ALL. Med INH = 1 oppdateres bare konfigurasjonen. Den siste skrivingen (INH = 0) starter konverteringen.
- **BUSY** går lav under konverteringen. Etterpå leses resultatene med påfølgende /RD-pulser.

**ATSAM3X8E sin interne ADC**. Den har 16 kanaler, 12 bit og 1 Msps, og det finnes også en 2-kanals 12-bit DAC. Inngangsområdet er 0–3,3 V. Single-ended freerun er enklest. Registrene er ADC_MR, ADC_CHER, ADC_CR, ADC_CDR[n] og ADC_LCDR. ADC-en er en ekstrafunksjon, ikke periferi A/B.

**MCP3004** (eksamen 2025 Q11): 4-kanals 10-bit ADC med SPI (modus 0 eller 3). En lesing er 3 byte på SPI. Egen versjon av driveren:

```c
/* Egen versjon (oppgave: eksamen 2025 Q11). Forutsetter SPI_Transfer() fra kapittel 06
 * og at /CS sitter på PB4. Protokollen (startbit, SGL/DIFF, D2..D0) står i MCP3004-databladet. */
#include <avr/io.h>
#include <stdint.h>

#define ADC_CS_LAV()  (PORTB &= ~(1 << PB4))
#define ADC_CS_HOY()  (PORTB |=  (1 << PB4))
#define MCP_FEIL      0xFFFFu            /* egen feilverdi utenfor 10-bit-området */

uint8_t SPI_Transfer(uint8_t ut);

uint16_t MCP3004_Read(uint8_t kanal)
{
    if (kanal > 3) return MCP_FEIL;               /* bare kanal 0–3 er gyldig */

    uint8_t konfig = (uint8_t)(0x80 | (kanal << 4)); /* SGL = 1 (single-ended), D2 = 0, D1:D0 = kanal */
    ADC_CS_LAV();
    (void)SPI_Transfer(0x01);                     /* byte 1: startbit, svaret er uinteressant */
    uint8_t hoy = SPI_Transfer(konfig);           /* byte 2: konfig ut, B9..B8 inn i bit 1..0 */
    uint8_t lav = SPI_Transfer(0x00);             /* byte 3: dummy ut, B7..B0 inn             */
    ADC_CS_HOY();

    return (uint16_t)(((uint16_t)(hoy & 0x03) << 8) | lav);   /* resten av bitene er udefinert */
}
```

## Målemotstand og strømmåling

Eksamen 2024 Q9 (6 p). Motordriveren DRV8251A har et strømspeil på **1575 µA/A**. Strømmen skal gjøres om til spenning over en motstand, slik at 4,1 A gir 3,3 V (ADC-ens maks):

$$
I_{speil} = 4{,}1\,\text{A}\cdot 1575\,\tfrac{\mu\text{A}}{\text{A}} = 6{,}4575\,\text{mA},
\qquad
R = \frac{3{,}3\,\text{V}}{6{,}4575\,\text{mA}} \approx 511\,\Omega
$$

Med 12-bit ADC blir trinnet 4,1 A/4096 ≈ **1,0 mA per telling**.

LF bekrefter begge svarene: 511 Ω og 1,0 mA per telling er markert som riktige i nedtrekkslistene.

**Fra strøm til spenning** (2023 Q15, LMT01): Strømpulser på 34/125 µA går gjennom en shuntmotstand og sammenlignes med 1,1 V. Den høye pulsen må gi mer enn 1,1 V, så R > 1,1 V/125 µA = 8,8 kΩ. Samtidig må sensoren ha minst 2 V over seg, så R < (5 − 2) V/125 µA = 24 kΩ. LF valgte 12 kΩ (E12).

## Signalkondisjonering

- **Spenningsfølger** (op-amp med forsterkning 1) som buffer gir høy inngangs- og lav utgangsimpedans. Op-ampen i labben er MCP602: enkel forsyning 2,7–6 V, rail-to-rail utgang, inngangsområde som inkluderer jord, 2,8 MHz forsterkning × båndbredde. Databladet nevner selv «photo diode pre-amp» og «A/D converter driver» som bruksområder. Den brukes etter IR-fotodioden i labben og plasseres nær dioden for å redusere støy.
- **RC-lavpass** for å filtrere støy. Et **digitalt filter** i programvaren tar resten (IR-målet: forsinkelse eller terskel mot sprett).
- **Nivåtilpasning**: Ned fra 5 til 3,3 V kan gjøres med en spenningsdeler (1 kΩ/2 kΩ). Opp trengs en nivåomformer eller en rask optokobler. Analoge signaler tilpasses med op-amp-krets. **Kontroller alltid at signalet er innenfor 0–3,3 V før det kobles til ATSAM**.
- **IR-fotodiode**: Strømmen øker med lyset. IR-LED-en er TSHA5200 (875 nm). Canvas har databladet for PD202B, mens utstyrslista for 2026 oppgir SFH203-FA (svart) som fotodiode. Velg motstanden etter databladet slik at spenningen havner i ADC-området.

## DAC (digital-to-analog)

- ATmega162 har ingen intern DAC.
- **PWM + lavpass** fungerer som DAC: V_ut = D·V_pk. PWM-frekvensen må være mye høyere enn filterets knekkfrekvens. Valget er et kompromiss mellom rippel og respons, og en spenningsfølger buffer utgangen (LF 2021 P1a, se [kapittel 04](#/kapittel/04-avbrudd-timere-pwm)).
- IO-kortet (AVR128DA64) bruker DAC for å sende touch-verdier analogt.
- **Motorstyring med PWM, H-bro og enkoder** gjennomgås i [kapittel 08](#/kapittel/08-motorstyring-pid).

## Slik er det spurt om på eksamen

| År | Oppgave | Innhold |
| --- | --- | --- |
| 2025 | Q1 (MC) | freerun mot polled, single-ended referanse, maks spenning = V_ref |
| 2025 | Q11 (17 p) | MCP3004 SPI-driver |
| 2024 | Q9 (6 p) | målemotstand og kvantiseringstrinn |
| 2023 | Q15 (18 p) | komparator + shunt (LMT01) |
| 2021 | P1a | PWM-DAC med RC + følger |

## Vanlige feil

- Å blande V_ref og forsyningsspenningen.
- Å glemme å maskere de udefinerte bitene i svaret fra en SPI-ADC (`& 0x03` for MCP3004).
- Å koble 5 V-signaler direkte til ATSAM.
- Å glemme at MAX156 trenger klokke fra en timer.

> [!eksamen] Eksamensrelevant oppsummering
> - 1 LSB = V_ref / 2^n. Største kode (2^n − 1) svarer til V_inn = V_ref.
> - MAX156 trenger klokke utenfra, chip select fra dekoderen og leses med påfølgende /RD.
> - PWM med lavpass gir snittspenningen duty · V.
> - Signalet må ligge innenfor ADC-ens område. Bruk spenningsdeler, buffer eller forsterker.

## Kilder

Stoffet i kapittelet bygger på disse kildene.

- `TTK4155 Lab Lecture 2.pdf` (seksjon Exercise 3: joystick og MAX156)
- `TTK4155 Lab Lecture 4.pdf` (IR og ADC på ATSAM)
- Labmanual 3.3 (s. 34–35) og 3.7.3–3.7.4 (s. 45–46)
- Eksamen 2025 Q1 + Q11, 2024 Q9, 2023 Q15, 2021 P1a med LF (nedtrekksfasiten i 2024 Q9 er lest i `LF_byggern_h24.pdf`)
- Catsoulis kap. 13 (via leselista: «les hele, fokus på prinsipper»)
- `ADC MAX156CNG+(1).pdf` (figur 9a/9b, s. 17)
- `OpAmp MCP602.pdf`
- `photodiode_PD202B.pdf`
- ATSAM3X8E-databladet (s. 2)
- Utstyrslista (itk.ntnu.no)
