# T08 Motorstyring og PID-regulering

> [!mal] Læringsmål
> - Styre servo med pulsbredde og DC-motor med H-bro (PWM og retning)
> - Forklare kvadraturenkoderen og hvordan den leses med en teller
> - Diskretisere en PID-regulator og forklare hvorfor samplingtiden må være fast
> - Forklare integratoroppvikling og hvordan den begrenses

> [!eksamen] Middels prioritet
> PI/PID og diskretisering har kommet i 2022, 2024 og 2025 (5–10 p), og servo/PWM i flere designcaser.

## Aktuatorer

**Servo** (RC-servo i labben):

- Styres med PWM på **50 Hz (20 ms)**. **Pulsbredden** gir posisjonen: 1,5 ms er midten, og 0,9 og 2,1 ms er maksimalt utslag. En annen vanlig angivelse er 1 ms = 0° og 2 ms = 180°.
- **Send aldri pulser utenfor 0,9–2,1 ms**, og sjekk signalet med oscilloskop før servoen kobles til.
- Informasjonen ligger i pulsbredden, ikke i duty cycle eller PWM-frekvens (LF 2025 Q1).
- På ATSAM3X8E brukes PWM-modulen (registrene PWM_CMR, PWM_CPRD, PWM_CDTY og PWM_ENA), fordi timer-PWM har gitt hakkete servo.
- **360°-servo med tilbakemelding** (eksamen 2022 Q17, 2021 P2d): Styrepulsen gir *hastighet* (1480–1520 µs er stopp, området er 1280–1720 µs). Tilbakemeldingen er et PWM-signal på ca. 910 Hz der duty cycle 2,9–97,1 % tilsvarer 0–360°. Det måles med input capture.

**DC-motor med driver A3959**:

- **Phase/enable**-styring: ENABLE får PWM (fart, der duty cycle bestemmer farten), og PHASE/DIR gir retning. Motoren virker selv som lavpassfilter.
- A3959: opptil ±3 A og 50 V, intern strømbegrensning med fast av-tid, valgbar langsom, rask eller blandet decay, SLEEP-inngang og termisk vern.

**Motorskjoldet på node 2.** Den gjeldende dokumentasjonen for motorskjoldet på itk.ntnu.no (lenket fra lab-nettsiden) beskriver **DRV8871** med en NOR-port som gjør PWM + retning om til de to PWM-inngangene driveren har. Skjemaet `arduino_due_shield.pdf` i Canvas er datert 2024 og viser **A3959**, altså en eldre versjon av skjoldet. Styringen fra ATSAM er den samme:

| Signal | Arduino-pinne | ATSAM3X8E | Merknad |
| --- | --- | --- | --- |
| MOTOR PWM (ENABLE) | D20 | PB12 | periferi B, PWM-kanal 0, under 200 kHz |
| MOTOR DIR (PHASE) | D7 | PC23 | GPIO høy/lav |
| QUAD A / B | D4 / D5 | PC26 / PC25 | TC2 kanal 0 i kvadraturmodus. D4 er også koblet til PA29 |
| SERVO PWM | D21 | PB13 | periferi B, PWM-kanal 1, 50 Hz, 0,9–2,1 ms |
| CANRX0 / CANTX0 | D68 / D69 | CAN0 | via MCP2562 |

- Motoren får **9–12 V** på bananpluggene. En buck-omformer (AP64502) lager 8,3 V til servoen.
- DRV8871 på det nåværende skjoldet har strømgrense satt til 1,9 A og er koblet for **fast decay** («coast»). Dokumentasjonen sier at dette er valgt med vilje: med slow decay ville motoren bremse av seg selv, og PID-regulatoren ville knapt hatt bruk for I- og D-leddet.
- En **H-bro** lar strømmen gå begge veier gjennom motoren. Et diagonalt par brytere driver motoren i én retning, og to brytere på samme side må aldri lede samtidig (kortslutning). Motoren er induktiv, så strømmen må få et sted å gå når bryterne åpnes. Det er dette decay-modusene handler om.

**Solenoid**:

- Trenger ca. 12 V og styres via **relé** (RG2L-5VDC i utstyrslista). MCU-pinnen klarer ikke reléstrømmen, så en **transistor** (MPSA56) brukes som driver. MPSA56 er en **PNP**-transistor for opptil 300 mA, og frihjulsdiodene i settet er 1N4005.
- **Diode** over reléspolen fanger det induktive sparket. Tommelfingerregel: «Hvis node 2 resetter, bruker du trolig ikke dioden.»
- Hold drivstrømmer unna digitale forsyninger, og bruk god avkobling.

## Sensor: kvadraturenkoder

- Enkoderen i labben er en optisk RE30E med kanalene A og B og en indekspuls Z. Den finnes med 100–1024 pulser per omdreining. Inkrementell enkoder: en slisset skive mellom LED og fotodetektor gir pulser. Antall slisser gir oppløsningen. Den teller **relativt**, fra 0 ved oppstart. En absolutt enkoder gir vinkelen direkte.
- **Kvadratur**: to kanaler som er 90° forskjøvet, slik at rekkefølgen viser retningen.

```
A  __/‾‾\__/‾‾\__/‾‾\__
B  ____/‾‾\__/‾‾\__/‾‾\   (B henger etter A → én retning; leder B → motsatt)
```

- På ATSAM3X8E brukes **TC2 kanal 0 i kvadraturdekodermodus** (32-bit teller, registrene TC_CV, TC_BMR og TC_CCR). Telleren kan flyte over, og det er ikke det samme som mekaniske endestopp. To ting å passe på: Block mode-registeret endrer modus for hele TC2-instansen, og XC0 må velges som klokke for kanal 0. TC2-blokken er kanal 6–8 i databladet, så kanal 0 i TC2 har peripheral-ID 33 i PMC.

## PID-regulator

$$
u(t) = K_p\, e(t) + K_i \int e(t)\,dt + K_d\,\frac{de(t)}{dt},\qquad e = r - y
$$

**Diskretisert** med samplingtid T:

$$
u[n] = K_p\, e[n] + T K_i \sum_{i=0}^{n} e[i] + \frac{K_d}{T}\bigl(e[n]-e[n-1]\bigr)
$$

- I- og D-leddet bygger på at **T er kjent og konstant**. Derfor kjøres regulatoren fra et **timeravbrudd**, ikke fra en delay-løkke (LF 2025 Q10, eksamen 2024 Q12).
- Med integraltid T_i er K_i = K_p·T/T_i (LF 2022 Q18).
- Labbens minstekrav er en **posisjonsregulator** med tilbakekobling fra enkoderen. De fleste bruker **PI**, fordi D-leddet sjelden trengs.
- **Integratoroppvikling (windup)**: Begrens summen og pådraget til det fysisk mulige. Friksjon gir et dødbånd ved lav fart, og I-leddet fjerner stasjonært avvik.

**Egen PI-implementasjon** (fast T fra timer, metning og anti-windup):

```c
#include <stdint.h>

typedef struct {
    float kp, ki, T;          /* forsterkninger og samplingtid [s]     */
    float sum;                /* integrert avvik                       */
    float umin, umaks;        /* lovlig pådrag (f.eks. -100..100 %)    */
} pi_t;

float pi_steg(pi_t *r, float referanse, float maling)
{
    float e = referanse - maling;                 /* fortegn: ref minus måling   */
    float u_p = r->kp * e;
    float u   = u_p + r->ki * r->T * (r->sum + e);

    if (u > r->umaks)      u = r->umaks;          /* metning ...                 */
    else if (u < r->umin)  u = r->umin;
    else                   r->sum += e;           /* ... og integrer bare når vi ikke er i metning */
    return u;
}

/* Kalles fra hovedløkken når timer-ISR-en har satt et flagg (f.eks. 50 Hz → T = 0,02 s).
 * Pådraget gjøres om til duty cycle eller retning for motordriveren, eller til servo-pulsbredde
 * begrenset til 0,9–2,1 ms. */
```

## Løste eksamensoppgaver

| Oppgave | Kort svar |
| --- | --- |
| 2025 Q10 (5 p) | 100 Hz PID på 8 MHz: T1 CTC med N = 8 og OCR1A = 9999. Hvorfor timer: «I- og D-leddet bygger matematisk på et konstant tidssteg» (LF) |
| 2024 Q12 (16 p) | Lyskilde med PI: Timer3 10-bit fast PWM på 40 Hz (N = 64). error = REFLIGHT − light, errorsum += error, u = Kp·error + T·Ki·errorsum, OCR3A = 0x3FF·u/100. Hvorfor timer: «I-leddet avhenger av kjent oppdateringsrate». Resten av fasiten: `DDRD |= (1<<DDD4)` (OC3A), `TCCR3A = (1<<WGM30)|(1<<WGM31)|(1<<COM3A1)`, `TCCR3B = (1<<WGM32)|(1<<CS31)|(1<<CS30)`. Alt er bekreftet mot nedtrekksfasiten i LF |
| 2022 Q17 (20 p) | Servodriver på 12,8 MHz med T1 og N = 8: fast PWM modus 15, OCR1A = 31 999 (50 Hz) og OCR1B 2047–2751 (stopp 2399). ICP1 med støyfilter, bytte av flanke, tilbakemelding regnet om til vinkel. Midtstilling: kjør mot 180° og stopp i et dødbånd |
| 2022 Q18 (10 p) | PI på 50 Hz i TOV1: error = ref − målt, sum += error, u = Kp·e + Ki·sum med Ki = Kp·T/Ti. ref_angle er `volatile` (oppdateres fra CAN) |
| 2021 P2d | Skanning over 150° (105°–255°): T1 fast PWM, OCR1A = 19 999 (8 MHz/8, 50 Hz), snu retning ved grensene i TOV-ISR-en |

## Slik er det spurt om på eksamen

- «Hvorfor timeravbrudd og ikke delay-løkke for PID?» (2025 Q10, 2024 Q12)
- Velg prescaler og OCR for samplingraten (2025 Q10).
- Skriv eller fullfør PI i kode (2022 Q18, 2024 Q12).
- Servodriver med PWM-generering og vinkelmåling (2022 Q17, 2021 P2d).

## Vanlige feil

- Feil fortegn på avviket. Det skal være referanse minus måling.
- Å kjøre regulatoren med varierende T (fra hovedløkka uten timer).
- Å glemme metning, slik at servoen får pulser utenfor 0,9–2,1 ms eller PWM-verdien overstiger TOP.
- Å mangle anti-windup, slik at regulatoren svinger og overskyter lenge etter metning.
- Å glemme diode over relé/solenoid.

> [!eksamen] Eksamensrelevant oppsummering
> - Servo: 50 Hz, pulsbredden gir posisjonen (1,5 ms = midten, 0,9–2,1 ms i labben).
> - Diskret PID: u = Kp·e + T·Ki·Σe + (Kd/T)·(e − e_forrige).
> - Kjør regulatoren fra et timeravbrudd, fordi I- og D-leddet bygger på at T er kjent og konstant.
> - Begrens integralet og pådraget mot windup.
> - Kvadraturenkoder: to kanaler 90° forskjøvet gir både antall pulser og retning.

## Kilder

Stoffet i kapittelet bygger på disse kildene.

- `TTK4155 Lab Lecture 4.pdf` (servo, enkoder, A3959, posisjonsregulator, solenoid)
- Labmanual 3.7–3.8 (s. 45–50)
- Eksamen 2025 Q10, 2024 Q12, 2022 Q17–Q18, 2021 P2d med LF (nedtrekksfasiten i 2024 Q12 er lest i `LF_byggern_h24.pdf`)
- Catsoulis kap. 13 (via leselista: «motorstyring – PWM, H-bro, enkodere – svært relevant»)
- `A3959-Datasheet.pdf`
- `arduino_due_shield.pdf` (skjema datert 20.9.2024)
- Dokumentasjonen for motorskjoldet på itk.ntnu.no (DRV8871, NOR-port, strømgrense 1,9 A)
- `encoder_re30e.pdf`
- `Transistor MPSA56.pdf`
