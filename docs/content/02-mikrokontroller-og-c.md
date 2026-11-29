# 02 Mikrokontroller, GPIO, modulær C og debugging

**Kilder:** `Lecture_1_Aug19.pdf` (lysbilde 13–18), `Lecture_5_Sep11.pdf` (lysbilde 3–9), `Lecture_6_Sep23.pdf` (lysbilde 2–3), `TTK4155 Lab Lecture 1.pdf`, `TTK4155 Lab Lecture 3.pdf` (node 2), `TTK4155 Lab Lecture 4.pdf` (PIO), labmanual 6.1.5 kap. 2.1–2.2 (s. 16–23), Catsoulis kap. 1–2 og 15 (via leselista), `Microcontroller ATmega162.pdf` (s. 1–4, 14), `Atmel-11057-32-bit-Cortex-M3-Microcontroller-SAM3X-SAM3A_Datasheet.pdf` (s. 1–2, 38–39), `Low Power Techniques for Atmel SMART ARM.pdf`, `Atmel-ICE Userguide.pdf`.

## Innvevde systemer

**Definisjon** (L1 lysbilde 13–14): Et datasystem som er designet og optimalisert for én dedikert oppgave, og som er bygd inn i et større system av andre komponenter (mekanisk, elektrisk). Datamaskinen er ikke selve «formålet» med systemet, og harde eller myke sanntidskrav er ofte en del av spesifikasjonen.

- **Åpne systemer** (PC): generelle, fleksible og uten strenge krav til energi og størrelse.
- **Innvevde systemer**: fast funksjon, optimalisert for ytelse, kostnad, effekt og størrelse.
- **Dypt innvevde systemer**: én funksjon, ikke synlige, typisk mønster «sense → process → act» (L1 lysbilde 15).

Krav (L1 lysbilde 17) omfatter sanntid, flere samplingsrater, sikkerhet, driftsmiljø, energi, fysisk størrelse, kostnad, små utviklingsteam og stramme frister. Historikk (L1 lysbilde 12): Whirlwind (MIT, slutten av 40-tallet), Apollo Guidance Computer, Intel 4004 (1971), første MCU TI TMS1000 (1974).

## Prosessor og mikrokontroller

L5 lysbilde 3–7:

- **Mikroprosessor**: CPU-en på én brikke (x86, ARM, PowerPC …).
- **Mikrokontroller (MCU)**: CPU + minne + I/O + busser + periferi på én brikke (AVR, ARM Cortex-M, PIC, MSP430).
- **SoC**: høyt integrert, for smarttelefoner og nettbrett.
- **DSP**: optimalisert for sanntids signalbehandling.
- **Instruksjonssyklus**: fetch → decode → execute (& store). Klokkeraten er 1/τ, der τ er tiden for de små operasjonene i kjernen.
- **Karakteristikker**: instruksjonssett (RISC/CISC), ordbredde (4/8/16/32/64 bit), klokkerate/MIPS/MFLOPS og arkitektur (hvordan minnet er organisert).
- **CPU** består av dataprosesseringsenhet og programkontrollenhet. **Registre**: akkumulator, programteller (PC), instruksjonsregister, stakkpeker, statusregistre og registerfil. **ALU** gjør heltallsaritmetikk og logikk.
- **Harvard** har separate program- og databusser og -minner (AVR). **Von Neumann** har felles minne for instruksjoner og data.

⚠️ Usikker: Mer om RISC/CISC, Harvard og pipelining står trolig i ProcessorBasics-videoene og Catsoulis kap. 1, som jeg ikke har sett eller lest. Eksamen 2022 stilte utsagn om pipelining, CISC og busmultipleksing, se nedenfor.

### ATmega162 (node 1)

L5 lysbilde 8–9, LL1, labmanual s. 17 og 29:

- 8-bit AVR, Harvard, ingen FPU (flyttall er dyrt). Den har 16-bit dataadresser, altså 64 kB adresserom.
- **Fra databladet** (s. 1–4): 16 KB Flash, 512 byte EEPROM, 1 KB intern SRAM, 35 I/O-linjer, 32 arbeidsregistre, JTAG for feilsøking og 5 sovemoduser. RISC-kjernen utfører de fleste instruksjoner på én klokkesyklus og gir opptil ca. 1 MIPS per MHz.
- **Byggeblokker**: CPU, minne, buss, klokkesystem, avbruddssystem, periferi og I/O-porter.
- **Periferi**: 4 timere (T0 8-bit, T2 8-bit asynkron/RTC, T1 og T3 16-bit), 2 USART, SPI, analog komparator og eksternt minnegrensesnitt (XMEM). Timerne står for 12 av totalt 28 avbruddskilder (L5 lysbilde 9).
- **Porter A–E** (8 pinner hver), de fleste med alternative funksjoner. XMEM bruker port A, port C og PD6/PD7 (labmanual s. 17).

### ATSAM3X8E (node 2, Arduino Due)

LL3, LL4, labmanual s. 17–19 og 42–44:

- ARM Cortex-M3, 32-bit, **3,3 V logikk som ikke tåler 5 V**.
- **Fra databladet** (s. 1–2): opptil 84 MHz, 512 KB Flash og 100 KB SRAM og drift fra 1,62–3,6 V. Periferi som brukes i labben: 2 CAN-kontrollere (8 mailbokser hver), 9 timer-kanaler på 32 bit (med kvadraturdekoder), 8 PWM-kanaler på 16 bit, 16-kanals 12-bit ADC (1 Msps) og 2-kanals 12-bit DAC.
- **Peripheral-ID** (tabell 9-1, brukes både for PMC-klokken og NVIC):

| ID | Enhet | ID | Enhet |
| --- | --- | --- | --- |
| 11–14 | PIOA–PIOD | 36 | PWM |
| 27–35 | TC0–TC8 (TC2-blokken er kanal 6–8) | 37 / 38 | ADC / DACC |
| 43 / 44 | CAN0 / CAN1 | | |

- **Lavenergimoduser** (databladet og appnotat AT11489): Kretsen har modusene Sleep, Wait og Backup. Fra Wait våkner den på under 10 µs. Strøm spares også ved lavere spenning og frekvens, ved å slå av ubrukte periferiklokker i PMC og ved å sette opp ubrukte pinner riktig.
- **PMC** (Power Management Controller): Klokken til hver periferi må slås på (`PMC->PMC_PCERn |= 1 << PID`), ellers virker den ikke. LL3 og labmanual kaller dette en «felle».
- **PIO**: opptil 32 pinner per port. `PIO_PER`/`PIO_PDR` gir pinnen til PIO eller til en periferi. `PIO_ABSR` velger periferi A eller B. `PIO_SODR`/`PIO_CODR` setter og nullstiller utganger, og `PIO_PDSR` leser pinner.
- Integrert CAN, PWM-modul, 12-bit ADC og timer/counter med kvadraturdekoder.
- **Vakthund (WDT)**: Mater du den ikke, resetter den MCU-en. Den kan slås av med `WDT->WDT_MR = WDT_MR_WDDIS` (labmanual s. 44).
- ATmega16U2 på kortet er en bro mellom USB og UART.

## GPIO på AVR

Labmanual 2.2.3, s. 17:

| Register | Funksjon |
| --- | --- |
| `DDRx` | retning: 1 = utgang, 0 = inngang |
| `PORTx` | utgang: verdi. Inngang: 1 = intern pull-up på |
| `PINx` | les pinnenivå (bare lesing) |

```c
/* Egne eksempler på bitmanipulering (jf. labmanual fig. 9 og 11) */
#define BIT(n)            (1u << (n))
#define SETT(reg, n)      ((reg) |=  BIT(n))
#define NULLSTILL(reg, n) ((reg) &= ~BIT(n))
#define ER_SATT(reg, n)   ((reg) &   BIT(n))

void gpio_init(void) {
    DDRB  = BIT(PB0) | BIT(PB1);   /* PB0 og PB1 utganger, resten innganger   */
    PORTB |= BIT(PB2);             /* PB2 inngang med intern pull-up          */
}
void gpio_eksempel(void) {
    SETT(PORTB, PB0);                    /* PB0 høy                           */
    if (!ER_SATT(PINB, PB2)) {           /* knapp mot jord trykket (aktiv lav) */
        NULLSTILL(PORTB, PB1);
    }
}
```

## C for innvevde systemer

- **`volatile`**: Variabelen kan endres utenfor den kodeflyten kompilatoren ser, f.eks. av en ISR eller maskinvare. Derfor leses den fra minnet hver gang. Bruk den for variabler som deles med ISR-er og for minnekartlagte registre (MMIO).
- **`static` i en funksjon**: Variabelen beholder verdien mellom kall og initialiseres bare én gang. En teller med `static int n = 0; n++;` teller derfor antall kall (eksamen 2025 Q1).
- **unsigned brukt som signed**: Kompilatoren godtar det, men det kan gi logiske feil og udefinert eller uventet oppførsel (LF 2025 Q1).
- **Flexible array member**: Det siste feltet i en struct kan være en tabell uten størrelse, f.eks. `char data[];` (LF 2025 Q1).
- **struct/union** for meldinger (labmanual s. 21): En CAN-melding grupperes som id, lengde og data, og en union lar de samme 8 bytene leses som andre typer.
- **Ingen FPU** på ATmega162: Flyttall er dyrt. Gjør flyttallsberegninger i hovedløkken (ikke i ISR) eller bruk fastpunkt (LF 2023 Q14, LF 2025 Q12).
- `F_CPU` må defineres før `util/delay.h` (labmanual s. 22).

## Drivere og modulær C

Labmanual 2.2.1 (s. 16), 3.5.4 (s. 40):

- Én `.h` (grensesnitt: prototyper) og én `.c` (implementasjon) per driver.
- **Lagdeling**: applikasjon → CAN-kommunikasjon (maskinvareuavhengig) → MCP2515-driver → SPI-driver. Det øverste laget kan da gjenbrukes på node 2.
- Unngå unødvendige avhengigheter og globale variabler, fordi de gir skjulte bivirkninger.
- Gi variabler og funksjoner selvforklarende navn, og kommenter vanskelige algoritmer (Doxygen er et alternativ).

```c
/* can.h – maskinvareuavhengig grensesnitt (egen skisse) */
#ifndef CAN_H
#define CAN_H
#include <stdint.h>
typedef struct {
    uint16_t id;        /* 11-bit standard-ID */
    uint8_t  lengde;    /* 0–8 byte           */
    uint8_t  data[8];
} can_melding_t;

void    can_init(void);
uint8_t can_send(const can_melding_t *m);   /* 0 = ok   */
uint8_t can_motta(can_melding_t *m);         /* 1 = fikk */
#endif
```

## Debugging

LL1, labmanual 2.2.8–2.2.9 (s. 22–23):

- **Maskinvare**: Slå av strømmen før du endrer noe. Sjekk strøm, jord og løse ledninger med multimeter først. Bruk oscilloskop på signaler som endrer seg, og det kan dekode UART, RS-232 og CAN. Sjekk at TX og RX er krysset, og at JTAG er riktig koblet.
- **Atmel-ICE** (brukerveiledningen s. 1–4): programmerer og feilsøker 8-bit AVR via JTAG eller debugWIRE (programmering også via SPI/ISP), og SAM Cortex-M via SWD eller JTAG. Den tåler målspenning 1,62–5,5 V, og kontakten er en 10-pins 50-mil JTAG.
- **Programvare**: Microchip Studio eller GDB via Atmel-ICE (JTAG) med brytepunkter, `watch`, `step` og `next`. Skru av optimalisering (`-O0`) når du stepper. printf over UART og egne feilmeldinger.
- Stakken kan vokse inn i heapen uten at noe varsler. Hold god margin på minnebruken (labmanual s. 27–28).

## Slik er det spurt om på eksamen

| År | Oppgave | Innhold |
| --- | --- | --- |
| 2025 | Q1 (MC, 5 p totalt) | `volatile`, `static`, unsigned/signed, struct med flexible array |
| 2023 | Q1 «MC 1», Q2 «MC 2» (4,5 p hver) | Utsagn om innvevde systemer, RTOS, MCU, Harvard, avbrudd, RS-232/422, partiell dekoding, wait states. Feil kryss ga **minuspoeng** |
| 2022 | Q1–Q4 og Q6 (3 p hver) | Innvevde systemer, CISC/RISC, pipelining, ekstern buss, busmultipleksing, Flash, 8-bit, Von Neumann, minnetyper, polling og avbrudd |

**Utsagn verdt å kunne.** Sannhetsverdiene er mine egne vurderinger, fordi avkryssingen ikke vises som tekst i løsningsforslagene. ⚠️ Usikker der det er merket.

- «Innvevde systemer trenger RTOS for å oppfylle harde sanntidskrav» – usant (de *kan* ha nytte av RTOS).
- «Innvevde datamaskiner er mindre vanlige enn PC-er» – usant (L1 lysbilde 2).
- «MCU integrerer CPU, buss, minne og I/O på én brikke» – sant.
- «8-bit MCU kjennes på 8-bit adressebuss» – usant, 8 bit er databredden.
- «MCU-er bruker vanligvis Flash som programminne» – sant.
- «Ingen forskjell på data- og programminne i Harvard» – usant.
- «Von Neumann skiller instruksjoner og data prinsipielt» – usant.
- «SRAM er ikke-flyktig» – usant. «Flash er symmetrisk, med lik lese- og skrivehastighet» – usant.
- «CISC trenger mer programminne» – LF 2022 sier utsagnet var uheldig formulert og at det burde vært usant. Karaktergrensene ble senket 7 poeng som kompensasjon.
- «Pipelining reduserer kjøretid» – sant. «Busmultipleksing sparer pinner» – sant. «Wait states brukes for å justere krystallfrekvensen» – usant (2022). «… brukes mot tregere minner og I/O» – sant (2023, ⚠️ Usikker på fasit).

## Vanlige feil

- Å glemme `volatile` på variabler som deles med en ISR.
- Å koble 5 V-signaler direkte til ATSAM3X8E.
- Å glemme å slå på periferiklokken i PMC, eller å la vakthunden resette kortet.
