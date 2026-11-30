# L0 Systemet som helhet

> [!mal] Læringsmål
> - Tegne node 1 og node 2 med alle blokkene og signalene mellom dem
> - Forklare hvorfor hver brikke er der (latch, CS-logikk, MAX233, transceiver, ATmega16U2)
> - Vite hvilken øving hver del av systemet kommer fra
> - Plassere etikettene riktig i blokkdiagrammene fra eksamen

> [!eksamen] Høy prioritet
> En betydelig del av eksamen handler om labben. Blokkdiagrammene for node 1 og node 2 har vært gitt hvert år 2022–2025 (10–13 p), og Lab Lecture 1 sier at den skriftlige eksamenen i stor grad bygger på labtemaene.

## Systemoversikt

```
NODE 1 – breadboard (5 V)                              NODE 2 – Arduino Due + motorskjold (3,3 V logikk)
+-----------------------------------------------+      +------------------------------------------------+
| MC7805 (5 V)        ATmega162 (Atmel-ICE/JTAG) |      | ATSAM3X8E (ARM Cortex-M3)                      |
|                      |  |  |  |                |      |   |-- PWM-modul --> servo (50 Hz, 0,9–2,1 ms)  |
| XMEM: AD0-7 -> 74ALS573 latch (ALE)            |      |   |-- PWM + DIR --> A3959 motordriver --> DC-motor |
|       A8-A11 -> NAND-dekoder -> /CS            |      |   |<- TC2 kvadratur <-- enkoder (RE30E)         |
|       -> IDT7164 SRAM, MAX156 ADC <- joystick/ |      |   |<- intern ADC <-- op-amp <-- IR-fotodiode    |
|                              touch (IO-kort)   |      |   |-- GPIO --> MPSA56 --> relé (+diode) --> solenoid 12 V |
| SPI: OLED (SSD1309), IO-kort (AVR128DA64,      |      |   |-- CAN (integrert) --> MCP2562 transceiver   |
|      knapper), MCP2515 CAN-kontroller          |      |   |-- UART --> ATmega16U2 --> USB --> PC        |
| UART -> MAX232/233 -> RS-232 -> PC             |      +------------------------------------------------+
| MCP2515 -> MCP2551 transceiver                 |
+-----------------------------------------------+
           \================ CAN-buss (CAN_H/CAN_L, 120 Ω i hver ende) ================/
```

## De åtte øvingene

| Lab | Øving | Viktigste innhold | Teori |
| --- | --- | --- | --- |
| [L1](#/lab/L1) | MCU og RS-232 | strøm (7805), krystall, JTAG, UART + MAX233, printf | [T02](#/teori/T02), [T06](#/teori/T06) |
| [L2](#/lab/L2) | Adressedekoding og ekstern RAM | XMEM, latch, NAND-dekoder, SRAM-test | [T03](#/teori/T03) |
| [L3](#/lab/L3) | A/D og joystick | MAX156 på bussen, klokke fra timer, kalibrering | [T05](#/teori/T05) |
| [L4](#/lab/L4) | OLED, SPI del 1, knapper | SPI-driver, OLED (128×64, 8 sider à 128 byte), meny, IO-kort | [T06](#/teori/T06) |
| [L5](#/lab/L5) | SPI del 2 og CAN-kontroller | MCP2515-instruksjoner, loopback, lagdelt driver | [T07](#/teori/T07) |
| [L6](#/lab/L6) | ARM og kommunikasjon mellom nodene | ATSAM (PMC, PIO, WDT), transceiver, bit timing, joystick over CAN | [T07](#/teori/T07) |
| [L7](#/lab/L7) | Servo og IR | PWM-modul, servogrenser, IR-krets, ADC, digitalt filter, poengtelling | [T04](#/teori/T04), [T05](#/teori/T05) |
| [L8](#/lab/L8) | Motor og solenoid | enkoder (TC2), A3959, posisjonsregulator, relé | [T08](#/teori/T08) |

Ukeplanen: øving 1 i uke 36, 2 i uke 37, 3 i uke 38, 4 i uke 39–40, 5 i uke 41, 6 i uke 42, ny sjanse i uke 43, 7 i uke 44 og 8 i uke 45. Uke 46 var ny sjanse og kodelevering (13. nov. kl. 17), og uke 47 var evaluering.

Sluttevalueringen i uke 47 var en demo av hele systemet, kodelevering og spørsmål. Labkittet måtte leveres tilbake for å få gå opp til eksamen.

## Detaljer som er verdt å kunne

- **ATmega162 + XMEM**: `SRE` i MCUCR. `XMM = 100` frigjør PC4–PC7 til JTAG. ADC ligger på 0x1000–0x17FF og SRAM på 0x1800–0x1FFF.
- **OLED SSD1309**: Den er slave på SPI uten MISO, men med en D/!C-linje (data/kommando). GDDRAM er delt i 8 sider à 128 byte, og hver byte er 8 piksler loddrett. Kontrolleren støtter parallell 6800/8080, 4- og 3-tråds SPI og I2C, valgt med pinner på kretsen. Modulen (MCOT128064H1V-WM) er 128 × 64 med 3 V logikk, aktiv lav CS# og RES#, som må holdes høy i normal drift.
- **Skrifter**: `fonts.h` har tre skrifttyper (8×8, 5×7 og 4×7) for de 95 skrivbare ASCII-tegnene. De ligger i Flash med `PROGMEM` og leses med `pgm_read_byte`, slik at de ikke bruker av den interne SRAM-en på 1 KB.
- **IO-kortet** (AVR128DA64): knapper over SPI, touch via QTouch, analog ut via DAC. Detaljer fra dokumentasjonen på itk.ntnu.no:
  - **Hovedkontakten (14 pinner)**: DISP_D/C, DISP_CS, IO_CS, MOSI, MISO, SCK, DISP_RES, GND, 5V, JOY_B, PAD_Y, PAD_X, JOY_Y og JOY_X. MISO går bare til AVR-en, ikke til displayet.
  - **Analoge signaler**: Joysticken gir **1–4 V**. Touch-flaten gir **0–5 V** fra lavpassfiltrert PWM, så signalet har litt støy. JOY_B og knappene er åpne når de ikke er trykket og jord når de er trykket, så MCU-en trenger pull-up.
  - **Aldri IO_CS og en annen slave lav samtidig**, ellers driver flere kretser MISO på en gang.
  - **SPI-kommandoer til AVR-en** (én kommandobyte og så databyte):

| Kommando | Funksjon | Data |
| --- | --- | --- |
| 0x01 | touch-flate | X, Y, størrelse |
| 0x02 | touch-slider | X, størrelse |
| 0x03 | joystick | X, Y, knapp |
| 0x04 | knapper | høyre, venstre, nav (bitfelt) |
| 0x05 | LED av/på | LED-nr. 0–5, av/på |
| 0x06 | LED-PWM | LED-nr., pulsbredde |
| 0x07 | info | 35 byte |

  - **Tidskrav**: Det må gå minst **40 µs** fra kommandobyten til første databyte, og minst **2 µs** mellom databytene ved lesing. Bruk `_delay_us` eller lavere SPI-klokke.
  - **Displayet**: Minimalt oppsett er A1 (speilvending av segmenter), C8 (snu skanneretning) og AF (skru på). Det enkleste er sideadressering, med B0–B7 for å velge side og 0x00/0x10 for kolonne.

```c
/* Egen skisse: les joysticken fra IO-kortet. Forutsetter SPI_Transfer() fra kapittel 06,
 * og at IO_CS sitter på en ledig pinne (her PB3). Alle andre slaver må være deselektert. */
#define F_CPU 4915200UL
#include <util/delay.h>
typedef struct { uint8_t x, y, knapp; } joystick_t;

joystick_t io_les_joystick(void)
{
    joystick_t j;
    PORTB &= ~(1 << PB3);        /* IO_CS lav                         */
    SPI_Transfer(0x03);          /* kommando: joystick                */
    _delay_us(40);               /* minst 40 µs før første databyte   */
    j.x = SPI_Transfer(0x00);
    _delay_us(2);                /* minst 2 µs mellom databyte        */
    j.y = SPI_Transfer(0x00);
    _delay_us(2);
    j.knapp = SPI_Transfer(0x00);
    PORTB |= (1 << PB3);         /* IO_CS høy                         */
    return j;
}
```
- **MCP2515**: SPI, egen 16 MHz krystall, INT til AVR, CNF1–3 for bit timing, loopback for test.
- **Transceiver MCP2551**: Rs-pinnen via 22 kΩ for begrenset slew rate. Med motstand til jord velges slope control-modus.
- **Utstyrslista for 2026** inneholder blant annet ATmega162, MAX233, 74ALS573, 74HC00, IDT7164, MAX156, MCP2515, MCP2551, 2 × MCP602, MC7805, to krystaller (**4,9152 MHz** til ATmega162 og **16 MHz** til MCP2515), relé RG2L-5VDC, MPSA56, IR-LED TSHA5200, fotodiode SFH203-FA, 1N4005-dioder, Arduino Due med skjold, IO-kortet og Atmel-ICE. Settet må leveres komplett og i riktig orden før du får tilgang til eksamen. Node 2 har MCP2562 og en jumper for termineringsmotstanden.
- **ATSAM3X8E**: 3,3 V, ikke 5 V-tolerant. PMC slår på periferiklokker, PIO_PDR/ABSR gir pinnen til en periferi, og vakthunden resetter hvis den ikke mates. `CAN_BR` må stemme med MCP2515 sin CNF. UART via ATmega16U2 (PA8/PA9).
- **IR-målet**: IR-LED og fotodiode med motstand valgt fra databladet. Op-amp-følger nær dioden, sjekk 0–3,3 V, intern ADC og digitalt filter med terskel og forsinkelse mot sprett.
- **Senderate på CAN og SPI** begrenses med timere for å unngå at bussen blir overbelastet.

## Blokkdiagrammene på eksamen

**Node 1** (LF 2025 Q4, alle etiketter avhuket):

- *Breadboard*: PWR → **LM7805** → 5 V. **CAN CONTROLLER** ↔ **CAN TRANCEIVER** ↔ CAN-bussen, og CAN-kontrolleren henger på **ATMEGA162** via SPI. **MAX233** sitter mellom ATmega162 og RS232. Under ATmega162 sitter **LATCH**, **CS LOGIC**, **SRAM** og **ADC**.
- *IO-kortet*: **JOYSTICK** (til ADC-en), **BUTTONS**, **AVR 128DA64** og **OLED display**. Touch-blokken var ferdig merket. SPI-linjen fra ATmega162 går også ned til AVR128DA64 og OLED.
- LF 2024 Q3 hadde samme oppsett, men med «USB multifunction board» i stedet for IO-kortet, og bare JOYSTICK og OLED der (ingen AVR128DA64 eller knapper).
- Distraktorer for node 1: ATSAM3X8E, SOLENOID, FLASH, EEPROM, SPI CONTROLLER, SERVO, DAC, CAN FILTER, JTAG, UART og ENCODER.

**Node 2** (LF 2025 Q5, alle etiketter avhuket):

- *Skjoldet*: **CAN TRANCEIVER** ↔ ATSAM3X8E og ut på CAN-bussen. ATSAM → **PWM+DIR SIGNAL** → **MOTOR DRIVER** → motor/enkoder. Motor/enkoder → **QUAD. SIGNAL** → **ENCODER CONNECTOR** → ATSAM. ATSAM → **PWM SIGNAL** → **SERVO CONNECTOR** → servo. IR-sensoren går rett til ATSAM, og ATSAM styrer solenoiden.
- *Arduino Due*: **ATSAM3X8E** ← **ATMEGA16U2** ↔ USB.
- LF 2024 Q4 avhuket CAN TRANCEIVER, MOTOR DRIVER, ENCODER CONNECTOR, SERVO CONNECTOR, ATSAM3X8E og ATMEGA16U2. DRV8251A sto i etikettlista uten å være riktig plassering.
- Distraktorer for node 2: ATMEGA162, CAN CONTROLLER (ekstern), DAC, ADC, UART, OPAMP, RELAY, DISPLAY, RESISTOR, DIODE, FIR, STOP SIGNAL, SPI, RX/TX, CAPTURE SIGNAL og ANALOG SIGNAL.

ReadMe advarer om at gamle lab-spørsmål kan være utdaterte fordi labben er endret. Node 2 i 2023 hadde for eksempel LEVEL CONVERTERS og BLUETOOTH, som ikke er med i dagens lab.

## Vanlige feil

- Å plassere en ekstern CAN-kontroller på node 2. ATSAM3X8E har CAN innebygd, så node 2 trenger bare transceiver.
- Å glemme ATmega16U2 (USB-broen) på node 2, eller latchen og CS-logikken på node 1.
- Å tro at MAX156 har egen klokke. Den trenger klokke fra en timer.

## Kilder

Stoffet i kapittelet bygger på disse kildene.

- `TTK4155 Lab Lecture 1.pdf`–`4.pdf`
- Labmanual 6.1.5 (kap. 1 og 3, s. 7–51)
- Eksamen 2022–2025 (lab-blokkdiagrammer) med LF. Plasseringene er lest i figurene i `LF_byggern_h24.pdf` (Q3–Q4) og `TTK4155_Exam_Dec2025_Solution_comments.pdf` (Q4–Q5)
- Leselista s. 3 («labprosjektet er pensum»)
- Utstyrslista
- IO-kortet og motorskjoldet på itk.ntnu.no
- `lab-schedule.png`
- `oled_controller_SSD1309.pdf`
- `oled_mcot128064h1v-wm_w_init_example.pdf`
- `mcp2515.h`
- `fonts.h`
- `sram_test.c`
