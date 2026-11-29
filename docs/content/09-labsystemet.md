# 09 Labsystemet (ping-pong-maskinen)

**Kilder:** `TTK4155 Lab Lecture 1.pdf`–`4.pdf`, labmanual 6.1.5 (kap. 1 og 3, s. 7–51), eksamen 2022–2025 (lab-blokkdiagrammer) med LF, leselista s. 3 («labprosjektet er pensum»), utstyrslista, IO-kortet og motorskjoldet på itk.ntnu.no (v26), `lab-schedule.png`, `oled_controller_SSD1309.pdf`, `oled_mcot128064h1v-wm_w_init_example.pdf`, `mcp2515.h`, `fonts.h`, `sram_test.c`.

Ifølge L14 lysbilde 16 handler en betydelig del av eksamen om labben. Blokkdiagrammene for node 1 og node 2 har vært gitt hvert år 2022–2025 (10–13 p).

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

Kilder: LL1 (komponentliste node 1), LL3 (node 2 og skjoldet), labmanual s. 42 (skjoldets innhold).

## De åtte øvingene

LL1 timeplan, labmanual kap. 3:

| # | Øving | Viktigste innhold | Kapittel |
| --- | --- | --- | --- |
| 1 | MCU og RS-232 | strøm (7805), krystall, JTAG, UART + MAX232, printf | [02](#/kapittel/02-mikrokontroller-og-c), [06](#/kapittel/06-serielle-busser) |
| 2 | Adressedekoding og ekstern RAM | XMEM, latch, NAND-dekoder, SRAM-test | [03](#/kapittel/03-minne-og-adressedekoding) |
| 3 | A/D og joystick | MAX156 på bussen, klokke fra timer, kalibrering | [05](#/kapittel/05-adc-dac-analog) |
| 4 | OLED, SPI del 1, knapper | SPI-driver, OLED (128×64, 8 sider à 128 byte), meny, IO-kort | [06](#/kapittel/06-serielle-busser) |
| 5 | SPI del 2 og CAN-kontroller | MCP2515-instruksjoner, loopback, lagdelt driver | [07](#/kapittel/07-can) |
| 6 | ARM og kommunikasjon mellom nodene | ATSAM (PMC, PIO, WDT), transceiver, bit timing, joystick over CAN | [07](#/kapittel/07-can) |
| 7 | Servo og IR | PWM-modul, servogrenser, IR-krets, ADC, digitalt filter, poengtelling | [04](#/kapittel/04-avbrudd-timere-pwm), [05](#/kapittel/05-adc-dac-analog) |
| 8 | Motor og solenoid | enkoder (TC2), A3959, posisjonsregulator, relé | [08](#/kapittel/08-motorstyring-pid) |

Ukeplanen (`lab-schedule.png`): øving 1 i uke 36, 2 i uke 37, 3 i uke 38, 4 i uke 39–40, 5 i uke 41, 6 i uke 42, ny sjanse i uke 43, 7 i uke 44 og 8 i uke 45. Uke 46 var ny sjanse og kodelevering (13. nov. kl. 17), og uke 47 var evaluering.

Sluttevalueringen i uke 47 var en demo av hele systemet, kodelevering og spørsmål. Labkittet måtte leveres tilbake for å få gå opp til eksamen (LL1, LL4).

## Detaljer som er verdt å kunne

- **ATmega162 + XMEM**: `SRE` i MCUCR. `XMM = 100` frigjør PC4–PC7 til JTAG. ADC ligger på 0x1000–0x17FF og SRAM på 0x1800–0x1FFF (labmanual s. 31).
- **OLED SSD1309**: Den er slave på SPI uten MISO, men med en D/!C-linje (data/kommando). GDDRAM er delt i 8 sider à 128 byte, og hver byte er 8 piksler loddrett (LL2). Kontrolleren støtter parallell 6800/8080, 4- og 3-tråds SPI og I2C, valgt med pinner på kretsen (databladet). Modulen (MCOT128064H1V-WM) er 128 × 64 med 3 V logikk, aktiv lav CS# og RES#, som må holdes høy i normal drift.
- **Skrifter**: `fonts.h` har tre skrifttyper (8×8, 5×7 og 4×7) for de 95 skrivbare ASCII-tegnene. De ligger i Flash med `PROGMEM` og leses med `pgm_read_byte`, slik at de ikke bruker av den interne SRAM-en på 1 KB.
- **IO-kortet** (AVR128DA64): knapper over SPI, touch via QTouch, analog ut via DAC (labmanual s. 34, LL2). Detaljer fra dokumentasjonen på itk.ntnu.no:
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
- **MCP2515**: SPI, egen 16 MHz krystall, INT til AVR, CNF1–3 for bit timing, loopback for test (LL3, labmanual s. 39–44).
- **Transceiver MCP2551**: Rs-pinnen via 22 kΩ for begrenset slew rate (LL3, labmanual s. 43). Med motstand til jord velges slope control-modus (MCP2551-databladet s. 3).
- **Utstyrslista for 2026** inneholder blant annet ATmega162, MAX233, 74ALS573, 74HC00, IDT7164, MAX156, MCP2515, MCP2551, 2 × MCP602, MC7805, to krystaller (**4,9152 MHz** til ATmega162 og **16 MHz** til MCP2515), relé RG2L-5VDC, MPSA56, IR-LED TSHA5200, fotodiode SFH203-FA, 1N4005-dioder, Arduino Due med skjold, IO-kortet og Atmel-ICE. Settet må leveres komplett og i riktig orden før du får tilgang til eksamen. Node 2 har MCP2562 og en jumper for termineringsmotstanden.
- **ATSAM3X8E**: 3,3 V, ikke 5 V-tolerant. PMC slår på periferiklokker, PIO_PDR/ABSR gir pinnen til en periferi, og vakthunden resetter hvis den ikke mates. `CAN_BR` må stemme med MCP2515 sin CNF. UART via ATmega16U2 (PA8/PA9) (labmanual s. 42–44).
- **IR-målet**: IR-LED og fotodiode med motstand valgt fra databladet. Op-amp-følger nær dioden, sjekk 0–3,3 V, intern ADC og digitalt filter med terskel og forsinkelse mot sprett (labmanual s. 46–47).
- **Senderate på CAN og SPI** begrenses med timere for å unngå at bussen blir overbelastet (labmanual s. 39–41).

## Blokkdiagrammene på eksamen

**Node 1.** LF 2025 Q4 plasserer: ATMEGA162, LM7805, CAN CONTR(OLLER), CAN TRANC(EIVER), MAX233, LATCH, SRAM, ADC, CS LOGIC, JOYSTICK, OLED display, AVR 128DA64 og BUTTONS. LF 2024 og 2023 hadde samme sett uten AVR128DA64 og knapper.

Distraktorer for node 1 (ikke i fasiten): ATSAM3X8E, SOLENOID, FLASH, EEPROM, SPI CONTROLLER, SERVO, DAC, CAN FILTER, JTAG, UART og ENCODER.

**Node 2.** LF 2025 Q5 plasserer: CAN TRANC(EIVER), MOTOR DRIV(ER), ENCODER C(ONNECTOR), SERVO CONN(ECTOR), ATSAM3X8E, ATMEGA16U2, QUAD. SIGNAL, PWM SIG(NAL) og PWM+D(IR SIGNAL). LF 2024 Q4 viser også CAN TRANCE, MOTOR DRIV, ENCODER CO, SERVO CONN, ATSAM3X8E og ATMEGA16U2.

Distraktorer for node 2: ATMEGA162, CAN CONTROLLER (eksternt), DAC, ADC, UART, OPAMP, RELAY, DISPLAY, RESISTOR, DIODE og FIR.

⚠️ Usikker: Plasseringen i selve figuren har jeg ikke sett. Listene er etikettene som står i LF-teksten for hvert år. ReadMe advarer om at gamle lab-spørsmål kan være utdaterte fordi labben er endret. 2023 node 2 hadde blant annet LEVEL CONV og BLUETOOTH, som ikke er i dagens lab.

## Vanlige feil

- Å plassere en ekstern CAN-kontroller på node 2. ATSAM3X8E har CAN innebygd, så node 2 trenger bare transceiver.
- Å glemme ATmega16U2 (USB-broen) på node 2, eller latchen og CS-logikken på node 1.
- Å tro at MAX156 har egen klokke. Den trenger klokke fra en timer.
