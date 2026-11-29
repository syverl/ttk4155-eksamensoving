# 08 Motorstyring og PID-regulering

**Kilder:** `TTK4155 Lab Lecture 4.pdf` (servo, enkoder, A3959, posisjonsregulator, solenoid), labmanual 3.7–3.8 (s. 45–50), eksamen 2025 Q10, 2024 Q12, 2022 Q17–Q18, 2021 P2d med LF, Catsoulis kap. 13 (via leselista: «motorstyring – PWM, H-bro, enkodere – svært relevant»).

## Aktuatorer

**Servo** (RC-servo i labben) (LL4, labmanual s. 45):

- Styres med PWM på **50 Hz (20 ms)**. **Pulsbredden** gir posisjonen: 1,5 ms er midten, og 0,9 og 2,1 ms er maksimalt utslag. LL4 viser 1 ms = 0° og 2 ms = 180°.
- **Send aldri pulser utenfor 0,9–2,1 ms**, og sjekk signalet med oscilloskop før servoen kobles til.
- Informasjonen ligger i pulsbredden, ikke i duty cycle eller PWM-frekvens (LL4, LF 2025 Q1).
- På ATSAM3X8E brukes PWM-modulen (kap. 38 i databladet: PWM_CMR, PWM_CPRD, PWM_CDTY, PWM_ENA), fordi timer-PWM har gitt hakkete servo (labmanual s. 46).
- **360°-servo med tilbakemelding** (eksamen 2022 Q17, 2021 P2d): Styrepulsen gir *hastighet* (1480–1520 µs er stopp, området er 1280–1720 µs). Tilbakemeldingen er et PWM-signal på ca. 910 Hz der duty cycle 2,9–97,1 % tilsvarer 0–360°. Det måles med input capture.

**DC-motor med driver A3959** (LL4, labmanual s. 48):

- **Phase/enable**-styring: ENABLE får PWM (fart, der duty cycle bestemmer farten), og PHASE/DIR gir retning. Motoren virker selv som lavpassfilter.
- En **H-bro** lar strømmen gå begge veier gjennom motoren (Catsoulis kap. 13, ⚠️ Usikker: boka er ikke lest direkte).

**Solenoid** (LL4, labmanual s. 48–49):

- Trenger ca. 12 V og styres via **relé**. MCU-pinnen klarer ikke reléstrømmen, så en **transistor** (MPSA56) brukes som driver.
- **Diode** over reléspolen fanger det induktive sparket. LL4: «Hvis node 2 resetter, bruker du trolig ikke dioden.»
- Hold drivstrømmer unna digitale forsyninger, og bruk god avkobling.

## Sensor: kvadraturenkoder

Labmanual s. 48, LL4:

- Inkrementell enkoder: en slisset skive mellom LED og fotodetektor gir pulser. Antall slisser gir oppløsningen. Den teller **relativt**, fra 0 ved oppstart. En absolutt enkoder gir vinkelen direkte.
- **Kvadratur**: to kanaler som er 90° forskjøvet, slik at rekkefølgen viser retningen.

```
A  __/‾‾\__/‾‾\__/‾‾\__
B  ____/‾‾\__/‾‾\__/‾‾\   (B henger etter A → én retning; leder B → motsatt)
```

- På ATSAM3X8E brukes **TC2 kanal 0 i kvadraturdekodermodus** (32-bit teller, registrene TC_CV, TC_BMR og TC_CCR). Telleren kan flyte over, og det er ikke det samme som mekaniske endestopp (LL4).

## PID-regulator

Labmanual s. 49, LL4 (henviser til AVR221 «Discrete PID controller»):

$$
u(t) = K_p\, e(t) + K_i \int e(t)\,dt + K_d\,\frac{de(t)}{dt},\qquad e = r - y
$$

**Diskretisert** med samplingtid T (labmanual likning 2):

$$
u[n] = K_p\, e[n] + T K_i \sum_{i=0}^{n} e[i] + \frac{K_d}{T}\bigl(e[n]-e[n-1]\bigr)
$$

- I- og D-leddet bygger på at **T er kjent og konstant**. Derfor kjøres regulatoren fra et **timeravbrudd**, ikke fra en delay-løkke (labmanual s. 49, LF 2025 Q10, eksamen 2024 Q12).
- Med integraltid T_i er K_i = K_p·T/T_i (LF 2022 Q18).
- Labbens minstekrav er en **posisjonsregulator** med tilbakekobling fra enkoderen. De fleste bruker **PI**, fordi D-leddet sjelden trengs (labmanual s. 50).
- **Integratoroppvikling (windup)**: Begrens summen og pådraget til det fysisk mulige. Friksjon gir et dødbånd ved lav fart, og I-leddet fjerner stasjonært avvik (labmanual s. 50).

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
| 2024 Q12 (16 p) | Lyskilde med PI: Timer3 10-bit fast PWM på 40 Hz (N = 64). error = REFLIGHT − light, errorsum += error, u = Kp·error + T·Ki·errorsum, OCR3A = 0x3FF·u/100. Hvorfor timer: «I-leddet avhenger av kjent oppdateringsrate». ⚠️ Usikker: mine valg fra nedtrekkslistene |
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
