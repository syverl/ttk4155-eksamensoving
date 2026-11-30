# T04 Avbrudd, timere, PWM og scheduling

> [!mal] Læringsmål
> - Forklare avbruddsvektorer, prioritet og hva som skjer når en ISR kjøres
> - Regne prescaler og OCR for en gitt frekvens i normal, CTC og PWM-modus
> - Skrive mønsteret timer + ISR som setter flagg + hovedløkke
> - Måle puls og frekvens med input capture, ekstern klokke eller telling

> [!eksamen] Høyest prioritet
> Timer + ISR + hovedløkke har vært med i designcasen hvert år 2021–2025, og designcasen ga 43–51 % av poengene i 2023–2025. Pulsmåling (input capture eller telling) har vært med i alle årene.

## Polling og avbrudd

- **Polling** (busy waiting): CPU-en sjekker et statusbit gang på gang. Det er enkelt, men sløser CPU-tid og kan bli for tregt med mange hendelser. Det må brukes med forsiktighet i sanntidssystemer (2022 Q6).
- **Avbrudd** (interrupt): Maskinvaren avbryter programmet, lagrer tilstanden og hopper via vektortabellen til en **ISR**. Etterpå fortsetter programmet der det slapp. Fordelene er rask respons, effektiv håndtering av asynkrone hendelser, energisparing og prioritering.
- **Vektoriserte avbrudd**: Avbruddskilden oppgir identiteten sin, og adressen hentes fra tabellen. **Pollede avbrudd**: CPU-en må finne kilden selv. Også vektoriserte avbrudd har latens, fordi tilstand må lagres (2022 Q6: «zero latency» er usant).
- På AVR er andre avbrudd sperret mens en ISR kjører, og `sei()`/`cli()` slår avbrudd globalt på og av. På SAM brukes `__enable_irq()`/`__disable_irq()`.
- **Prioritet**: Jo lavere vektoradresse, desto høyere prioritet. RESET har høyest prioritet, og deretter kommer INT0. LF 2022 sier at utsagnet «eksterne avbrudd har høyest prioritet» kan argumenteres begge veier, fordi det kommer an på om RESET regnes som et avbrudd.

**ISR-designregler** («ISR code should be fast!»):

1. Hold ISR-en kort: les tidsstempel eller register, sett et flagg og gå ut.
2. Tungt arbeid gjøres i hovedløkken: display, CAN-sending, flyttall, printf.
3. Variabler som deles mellom ISR og hovedløkke, skal være `volatile`.
4. Les 16- og 32-bitsvariabler **atomisk** på 8-bit AVR: lagre SREG, `cli()`, kopier, gjenopprett SREG.
5. Nullstill flaggbiter som venter, før avbruddet slås på. På AVR gjøres det ved å *skrive 1* til flaggbiten (LF 2023 kode-kommentar, «se AVR130»).

## Timerne på ATmega162

| Timer | Bredde | Prescalere N | Spesielt |
| --- | --- | --- | --- |
| T/C0 | 8 bit | 1, 8, 64, 256, 1024 | OC0, TOV0. Registre TCCR0, TCNT0, OCR0, TIMSK/TIFR |
| T/C2 | 8 bit | 1, 8, 32, 64, 128, 256, 1024 | asynkron drift fra 32 768 Hz RTC-krystall, OC2 |
| T/C1 | 16 bit | 1, 8, 64, 256, 1024 + ekstern klokke på T1-pinnen | OC1A/OC1B, input capture ICP1 (PE0), ICR1. Avbrudd i TIMSK/TIFR |
| T/C3 | 16 bit | 1, 8, 16, 32, 64, 256, 1024. Ingen ekstern klokke | OC3A/OC3B, ICP3 (PD3). Avbrudd i **ETIMSK/ETIFR** |

Prescalerlistene er bekreftet i ATmega162-databladet. Merk at T0 også kan klokkes eksternt fra T0-pinnen (PB0).

**Clock Select-bitene (CSn2:0)**:

| CS2:0 | T0 og T1 | T2 (fra clk_T2S) | T3 |
| --- | --- | --- | --- |
| 000 | stoppet | stoppet | stoppet |
| 001 | /1 | /1 | /1 |
| 010 | /8 | /8 | /8 |
| 011 | /64 | /32 | /64 |
| 100 | /256 | /64 | /256 |
| 101 | /1024 | /128 | /1024 |
| 110 | ekstern pinne, fallende flanke | /256 | **/16** |
| 111 | ekstern pinne, stigende flanke | /1024 | **/32** |

**Vektortabell**. Rekkefølgen er også prioriteten:

| Nr. | Adresse | Kilde | Nr. | Adresse | Kilde |
| --- | --- | --- | --- | --- | --- |
| 1 | 0x000 | RESET | 13 | 0x018 | TIMER1 CAPT |
| 2 | 0x002 | INT0 | 14 | 0x01A | TIMER1 COMPA |
| 3 | 0x004 | INT1 | 16 | 0x01E | TIMER1 OVF |
| 4 | 0x006 | INT2 | 17 | 0x020 | TIMER0 COMP |
| 7 | 0x00C | TIMER3 CAPT | 18 | 0x022 | TIMER0 OVF |
| 8 | 0x00E | TIMER3 COMPA | 19 | 0x024 | SPI, STC |
| 10 | 0x012 | TIMER3 OVF | 20 | 0x026 | USART0, RXC |
| 11 | 0x014 | TIMER2 COMP | 27 | 0x034 | ANA_COMP |

**Moduser for 16-bit timer** (WGMn3:0):

| Modus | WGMn3:0 | Beskrivelse | TOP |
| --- | --- | --- | --- |
| 0 | 0000 | Normal | 0xFFFF |
| 4 | 0100 | CTC | OCRnA |
| 5 / 6 / 7 | 0101 / 0110 / 0111 | Fast PWM 8 / 9 / 10 bit | 0x00FF / 0x01FF / 0x03FF |
| 8 / 9 | 1000 / 1001 | Phase and frequency correct | ICRn / OCRnA |
| 12 | 1100 | CTC | ICRn |
| 14 | 1110 | Fast PWM | ICRn |
| 15 | 1111 | Fast PWM | OCRnA |

WGMn1:0 ligger i TCCRnA og WGMn3:2 i TCCRnB. For 8-bit T0/T2 finnes Normal, Phase Correct PWM, CTC og Fast PWM (TOP = 0xFF eller OCR).

**16-bitsregistre**: TCNTn, OCRnA/B og ICRn leses og skrives som to byte gjennom ett felles TEMP-register per timer. Ved skriving skrives **høy byte først**, ved lesing leses **lav byte først**. C-kompilatoren gjør dette riktig, men hvis en ISR bruker de samme registrene mellom de to bytene, blir verdien feil. Derfor gjelder regelen om atomisk tilgang også her.

**Moduser** (oppgavetekst 2021):

- **Normal**: TCNT teller 0 → MAX og ruller over til 0, og da kommer TOV-avbruddet. Brukes til periodiske avbrudd, input capture og telling av eksterne pulser.
- **CTC** (clear timer on compare match): TCNT nullstilles når den treffer OCRnA (eller ICRn). Gir compare-avbrudd (OCFnA) og kan toggle OCnA-pinnen.
- **Fast PWM**: én rampe BOTTOM → TOP. TOP kan være 0x00FF, 0x01FF, 0x03FF, OCRnA eller ICRn. OCnx settes eller nullstilles ved compare match og ved TOP (ikke-inverterende eller inverterende).
- **Phase correct / phase and frequency correct PWM**: dobbel rampe, gir symmetrisk PWM.

### Formler

$$
f_{TOV} = \frac{f_{clk}}{N\cdot 2^{\,bits}} \qquad
f_{CTC} = \frac{f_{clk}}{N\,(OCR+1)} \qquad
f_{PWM,fast} = \frac{f_{clk}}{N\,(1+TOP)} \qquad
t_{tikk} = \frac{N}{f_{clk}}
$$

**Fremgangsmåte for CTC**: Regn ut K = f_clk/f_ønsket. Velg minste N som gir K/N ≤ 256 (8-bit) eller ≤ 65 536 (16-bit). Minste N gir best oppløsning. Sett så OCR = f_clk/(N·f) − 1.

### Løste timeroppgaver

| Oppgave | Gitt | Svar |
| --- | --- | --- |
| 2025 Q10 (5 p) | F_CPU 8 MHz, PID 100 Hz, T1 CTC | 80 000 > 65 536, så N = 1 virker ikke. N = 8 gir OCR1A = 9999. Begrunnelse: I- og D-leddet krever konstant tidssteg |
| 2025 Q13 | 6,5536 MHz, 10 Hz, T1 CTC | N = 64, OCR1A = 6 553 600/(64·10) − 1 = 10 239 (større N er også ok med tilpasset OCR) |
| 2025 Q9 | timerklokke 7812 Hz, maks 651 Hz, 8-bit CTC | CC = 7812/651 − 1 = 11 |
| 2024 Q10 (12 p) | 2,62144 MHz, 10 Hz, T0 normal + TOV | N = 2 621 440/(256·10) = 1024. `TCCR0 = (1<<CS02)\|(1<<CS00)`, `TIMSK \|= (1<<TOIE0)`, `volatile uint8_t control_flag`, ISR setter flagget, main kaller `controlLight()`. Samme eksempel står i L5 lysbilde 15 |
| 2023 Q12 (6 p) | 6,5536 MHz, N = 256, 50 Hz, T1 CTC | OCR1A = 6 553 600/(256·50) − 1 = 511 |
| 2023 Q13 (10 p) | 4,194304 MHz, oppdater display 1 Hz, TOV1 | N = 64: 4 194 304/(64·65 536) = 1 Hz. Kall `updateDisplay()` i main via flagg, ikke i ISR |
| 2022 Q13 (5 p) | T2 asynkron 32 768 Hz, normal, toggle OC2 1 Hz | `TCCR2 = 0b00010101`. Bitrekkefølgen er FOC2 WGM20 COM21 COM20 WGM21 CS22 CS21 CS20, så verdien gir COM20 = 1 (toggle) og CS22:0 = 101 → /128. 32 768/(128·256) = 1 Hz overflow |
| 2021 P1b | 4,194304 MHz, N = 8, 8-bit fast PWM-DAC, sagtann 1 s | 524 288/256 = 2048 Hz TOV. 256 trinn/s → `OCR1B++` hver 8. TOV |
| Forelesningseksempel | 8 MHz, grunntakt 100 Hz | N = 64, OCR1A = 1249, oppgaver på 50 Hz og 10 Hz via tellere |

## Mønster: periodisk oppgave med flagg (egen versjon)

Samme oppgave som eksamen 2025 Q13 (Timer1 CTC 10 Hz, 6,5536 MHz), skrevet på min måte:

```c
#define F_CPU 6553600UL
#include <avr/io.h>
#include <avr/interrupt.h>
#include <stdint.h>

#define T1_PRESC   64UL
#define RATE_HZ    10UL
#define T1_TOPP    ((F_CPU / (T1_PRESC * RATE_HZ)) - 1)   /* = 10239 */

static volatile uint8_t tid_for_sending = 0;   /* satt av ISR, lest i main */

void Timer1_Init(void)
{
    TCCR1A = 0x00;                          /* ingen PWM-utganger              */
    OCR1A  = (uint16_t)T1_TOPP;
    TIFR   = (1 << OCF1A);                  /* skriv 1 = fjern ventende flagg  */
    TIMSK |= (1 << OCIE1A);                 /* compare A-avbrudd på            */
    TCCR1B = (1 << WGM12)                   /* modus 4: CTC, TOP = OCR1A       */
           | (1 << CS11) | (1 << CS10);     /* start med N = 64 sist           */
}

ISR(TIMER1_COMPA_vect)
{
    tid_for_sending = 1;                    /* bare marker – ingenting tregt   */
}

int main(void)
{
    /* andre init-funksjoner her (SPI, CAN, sensorer) */
    Timer1_Init();
    sei();
    for (;;) {
        if (tid_for_sending) {
            tid_for_sending = 0;
            /* les sensorer, pakk data, send CAN – i main, ikke i ISR */
        }
        /* her kan MCU-en sove til neste avbrudd */
    }
}
```

## Eksterne avbrudd og analog komparator

ISCn1:0 velger når INT0/INT1 utløser. 00 betyr lavt nivå, 01 enhver endring, 10 fallende flanke og 11 stigende flanke. INT2 kan bare være flanketrigget (ISC2). Etter at ISC2 er endret, bør flagget nullstilles før avbruddet slås på igjen.

Den analoge komparatoren kan bruke den interne båndgapreferansen (ACBG i ACSR). Referansen trenger litt tid på å starte før komparatorutgangen kan brukes. Det er relevant for LMT01-oppgaven (2023 Q15).

## Sanntid og enkel scheduling

Uten operativsystem lager man en enkel «scheduler» med en timer som gir en fast grunntakt. Hver oppgave kjøres hvert n-te tikk. Labben anbefaler også å bruke timere som hendelsesplanlegger (les ADC, oppdater OLED, send meldinger), og avbrudd framfor polling.

```c
/* Egen skisse: 100 Hz grunntakt, oppgaver på 50 Hz og 10 Hz */
#define F_CPU 8000000UL
#include <avr/io.h>
#include <avr/interrupt.h>

typedef struct { uint8_t periode; uint8_t teller; volatile uint8_t klar; } oppgave_t;
static oppgave_t opp[] = { {2, 0, 0}, {10, 0, 0} };       /* 50 Hz, 10 Hz */
#define ANTALL (sizeof opp / sizeof opp[0])

ISR(TIMER1_COMPA_vect) {                                   /* 100 Hz       */
    for (uint8_t i = 0; i < ANTALL; i++)
        if (++opp[i].teller >= opp[i].periode) { opp[i].teller = 0; opp[i].klar = 1; }
}
void tikk_init(void) {                                     /* 8 MHz / 64 / 1250 = 100 Hz */
    OCR1A = 1249;
    TIMSK |= (1 << OCIE1A);
    TCCR1B = (1 << WGM12) | (1 << CS11) | (1 << CS10);
}
```

- **Hard sanntid**: En frist som ikke må brytes. **Myk sanntid**: Å bomme på fristen reduserer kvaliteten.
- **RTOS** kan være nyttig i komplekse industrielle styringer, men er ikke nødvendig for å møte harde sanntidskrav (eksamen 2022 Q1 og 2023 Q1).
- **Jitter**: ISR-er som er korte og ikke-blokkerende, gir jevn timing (oppgaveteksten i 2025 Q13).

Scheduling nevnes i forelesningene bare som ett av bruksområdene for timere (periodiske, tidsstyrte avbrudd), og når CAN-ID-er fordeles etter frister. Teori om prioritetsbaserte schedulere (RMS/EDF) finnes ikke i forelesningene.

## PWM

- **Duty cycle** D = pulsbredde/periode. **Snittspenning** V = V_pk·D. Eksempel fra 2025 Q1: 6 V, på 2 ms og av 10 ms gir 6·2/12 = **1 V**.
- **PWM som analog spenning (DAC)**: Bruk et RC-lavpass eller tregheten i lasten, f.eks. en motor. **PWM-frekvensen må være mye høyere enn 1/tidskonstanten** i lasten (2025 Q1). Valget er et kompromiss mellom rippel og responstid. En spenningsfølger etter filteret gir høy inngangsimpedans og lav utgangsimpedans (LF 2021 P1a).
- **8-bit DAC med T1** (2021 P1a): fast PWM 8-bit (TOP = 0x00FF) på OC1B. Da er V = OCR1B/TOP·5 V.
- **Servo**: Posisjonen gis av **pulsbredden** (0,9–2,1 ms, 1,5 ms = midt, periode 20 ms / 50 Hz), ikke av duty cycle (LF 2025 Q1). Mer i [kapittel 08](#/kapittel/08-motorstyring-pid).
- **Fast PWM med variabel TOP** (2022 Q17, 2021 P2d): modus 15, TOP = OCR1A gir frekvensen, og OCR1B gir pulsbredden. Ved 12,8 MHz og N = 8 er tikket 0,625 µs. OCR1A = 31 999 gir 50 Hz, og OCR1B = 2399 gir 1,5 ms. Ved 8 MHz og N = 8 er tikket 1 µs, så OCR1A = 19 999 og 1500 µs gir OCR1B = 1500 (LF 2021).
- **Lys-PWM** (2024 Q12): Timer3 i 10-bit fast PWM (TOP 0x3FF) gir 40 Hz med N = 64 (2 621 440/(64·1024) = 40). Utgangen er OC3A, som er **PD4**, altså `DDRD |= (1<<DDD4)`. Distraktoren `DDRB |= (1<<DDB4)` er PB4, som er OC3B.

## Input capture og pulsmåling

Dette tas med i designcasen hvert år: 2025 MAX6666, 2024 TSL235, 2023 strømningsmåler/LMT01, 2022 servo-tilbakemelding og 2021 LiDAR.

Ved en flanke på ICPn kopierer maskinvaren TCNTn til **ICRn** og setter ICFn (avbrudd `TIMERn_CAPT_vect`). **ICESn** velger flanke (1 = stigende, 0 = fallende), og **ICNCn** slår på støyfilteret. Filteret krever fire like sampler på rad og forsinker fangsten med fire klokkesykluser. ICP1 er PE0 og ICP3 er PD3. Ved å bytte ICES i ISR-en kan du måle både høy- og lavtid. Differansen mellom to fangster regnes med **unsigned** aritmetikk, som automatisk tåler én overflyt.

**Oppløsningskrav** (2025 Q12): Høyperioden er nominelt 10 ms og skal måles med 11 bit (2048 trinn). Det gir t_tikk = 10 ms/2048 ≈ 4,88 µs, så N = 6,5536 MHz · 4,88 µs = **32**. Det er en gyldig prescaler for Timer3.

**Egen versjon av en MAX6666-driver** (samme krav som 2025 Q12: Timer3, ICP3 = PD3, temperatur ×100 som `int16_t`). Formelen T = 235 − 400·t₁/t₂ (t₁ = høytid, t₂ = lavtid) står i oppgaveteksten og i LF.

```c
#define F_CPU 6553600UL
#include <avr/io.h>
#include <avr/interrupt.h>
#include <stdint.h>

typedef enum { VENTER_STIGENDE, VENTER_FALLENDE } fase_t;

static volatile uint16_t hoy_tid = 0, lav_tid = 0;   /* i timertikk (4,88 us) */
static volatile fase_t   fase = VENTER_STIGENDE;

void Timer3_Init(void)
{
    DDRD  &= ~(1 << PD3);                  /* ICP3 som inngang                  */
    TCCR3A = 0;                            /* normal modus                      */
    TCCR3B = (1 << ICES3)                  /* første fangst på stigende flanke  */
           | (1 << CS32) | (1 << CS31) | (1 << CS30);   /* N = 32 (antakelse: CS3=111 er /32 for T3) */
    ETIFR  = (1 << ICF3);                  /* fjern gammelt flagg               */
    ETIMSK |= (1 << TICIE3);               /* input capture-avbrudd på          */
}

ISR(TIMER3_CAPT_vect)
{
    static uint16_t forrige = 0;
    uint16_t naa = ICR3;
    uint16_t varighet = (uint16_t)(naa - forrige);   /* tåler wrap-around */
    forrige = naa;

    if (fase == VENTER_STIGENDE) {       /* stigende flanke: en lavperiode er slutt */
        lav_tid = varighet;
        TCCR3B &= ~(1 << ICES3);         /* neste: fallende                         */
        fase = VENTER_FALLENDE;
    } else {                             /* fallende flanke: en høyperiode er slutt */
        hoy_tid = varighet;
        TCCR3B |= (1 << ICES3);
        fase = VENTER_STIGENDE;
    }
}

int16_t MAX6666_Read(void)              /* °C * 100, f.eks. -2456 = -24,56 °C */
{
    uint16_t t1, t2;
    uint8_t sreg = SREG;                 /* atomisk kopi av 16-bitsverdiene */
    cli();
    t1 = hoy_tid;
    t2 = lav_tid;
    SREG = sreg;

    if (t2 == 0) return INT16_MIN;       /* ingen gyldig måling ennå (egen feilkode) */
    /* 100*T = 23500 - 40000*t1/t2 ; multipliser før divisjon, 32-bit mellomregning */
    int32_t brok = (int32_t)(((uint32_t)t1 * 40000UL) / t2);
    return (int16_t)(23500L - brok);
}
```

`CS32:0 = 111` gir /32 for Timer3. Timer3 har også /16 (110), noe T1 ikke har.

**Andre måter å måle på**:

- **Frekvens ved telling** (2024 Q11): La sensoren klokke Timer1 via T1-pinnen (ekstern klokke, CS12:0 = 111 for stigende flanke, tabell 57). Fasiten i LF: `volatile uint16_t count`, `uint32_t light`, `DDRB &= ~(1<<DDB1)` (T1-pinnen som inngang), `TCCR1A = 0x00`, `TCCR1B = (1<<CS10)|(1<<CS11)|(1<<CS12)`. I Timer0-ISR-en på 10 Hz: `count = TCNT1; TCNT1 = 0;`. I main: `light = count*10;`. For *instantan* måling (periode per puls) er fasiten «input capture på en av 16-bit-timerne».
- **Telle pulser med ICP** (2023 Q14): `flowCounter++` i CAPT-ISR-en. TOV1 hvert sekund kopierer og nullstiller telleren. Q = f/6,6 l/min, og forbruket øker med Q/60 liter per sekund. Flyttallsberegningen gjøres i main.
- **Analog komparator** (2023 Q15, LMT01): AIN1 mot intern båndgap på 1,1 V (`ACBG`), avbrudd på stigende flanke (`ACIS1:0 = 11`). Compare A på Timer1 104 ms etter TOV avslutter målingen: OCR1A = 6815 ved 65,536 tikk/ms. Temperaturen er T = PC·0,0625 − 50 °C. Shuntmotstanden velges mellom 8,8 kΩ (1,1 V/125 µA) og 24 kΩ ((5 − 2) V/125 µA), og LF valgte 12 kΩ.
- **LiDAR** (2021 P1c): Pulsbredden er 10 µs/cm. Med 8 MHz/8 er ett tikk 1 µs, så avstanden er tikk/10 cm. Gyldig område er 5 cm–40 m. Timer3 med ICP3 og bytte av flanke.

## Slik er det spurt om på eksamen

| År | Oppgaver | Format |
| --- | --- | --- |
| 2025 | Q9 (6 p), Q10 (5 p), Q12–Q13 (17 + 17 p) | tallfelt, nedtrekk, fri kode |
| 2024 | Q10 (12 p), Q11 (18 p), Q12 (16 p) | nedtrekk inne i kode |
| 2023 | Q12 (6 p), Q13 (10 p), Q14 (15 p), Q15 (18 p) | nedtrekk, fri kode |
| 2022 | Q6 (3 p), Q13 (5 p), Q17 (20 p), Q18 (10 p) | MC, bitmønster, fri kode |
| 2021 | P1b, P1c, P2d | fri kode på papir |

## Vanlige feil

- Å glemme **−1** i OCR (CTC og fast PWM med TOP).
- Feil bredde: å prøve OCR > 255 på T0/T2, eller å velge en prescaler som gir overflyt (2025 Q10: N = 1 virker ikke).
- Å bruke TIMSK/TIFR for Timer3. Den bruker ETIMSK/ETIFR (LF 2021 og LF 2025).
- Å kalle tunge funksjoner (display, CAN, flyttall) i ISR-en. Eksamensteksten krever ofte en «ikke-blokkerende ISR».
- Å glemme `sei()`, `volatile` eller atomisk lesing av 16-bitsvariabler.
- Å glemme å bytte ICES etter hver fangst, eller å trekke fra i feil rekkefølge.
- Å regne fastpunkt i 16 bit: 40 000·t₁ flyter over. Bruk 32 bit og multipliser før du dividerer.
- Servo: å styre på duty cycle i stedet for pulsbredde.

> [!eksamen] Eksamensrelevant oppsummering
> - CTC: f = F_CPU / (N·(1 + OCR)) for avbrudd. Med toggling av pinnen blir frekvensen halvparten.
> - ISR-en skal være kort: sett et flagg (volatile) og la hovedløkka gjøre jobben.
> - Delte 16-bit variabler må leses atomisk (slå av avbrudd rundt lesingen).
> - Input capture gir tidsstempel på flanken. Periode = differansen mellom to tidsstempler.
> - Frekvens ved telling: tell pulser i en fast port (f.eks. 0,1 s) og gang opp.

## Kilder

Stoffet i kapittelet bygger på disse kildene.

- `Lecture_5_Sep11.pdf` (lysbilde 9–15)
- `Lecture_6_Sep23.pdf` (lysbilde 3–10)
- `TTK4155 Lab Lecture 2.pdf` (klokke til ADC, kort om T/C)
- `TTK4155 Lab Lecture 4.pdf` (PWM og servo)
- Labmanual 2.2.5 (s. 19–21)
- Eksamen 2021–2025 med LF (se tabellene). Nedtrekksfasiten i 2024 Q10–Q12 er lest i `LF_byggern_h24.pdf`
- Søk i `Lecture_1`–`Lecture_14` etter scheduling-teori (bare nevnt i L5/L6 og L7/L8)
- `Microcontroller ATmega162.pdf` (s. 14, 57, 85, 102, 109, 130–132, 149–156)
