# Formelark og huskeliste – TTK4155

## Timere (ATmega162)

| Hva | Formel / regel |
| --- | --- |
| Normal (overflow) | f_TOV = f_clk / (N · 2^bits), der bits = 8 (T0, T2) eller 16 (T1, T3) |
| CTC | f = f_clk / (N · (OCR + 1)), dvs. **OCR = f_clk/(N·f) − 1** |
| Fast PWM | f_PWM = f_clk / (N · (1 + TOP)). TOP = 0xFF / 0x1FF / 0x3FF / OCRnA / ICRn |
| Tikk | t = N / f_clk. Pulsbredde = antall tikk · t |
| Valg av N | minste N som gir (OCR + 1) ≤ 256 (8-bit) eller ≤ 65 536 (16-bit) |
| Prescalere | T0/T1: 1, 8, 64, 256, 1024. T2: også 32 og 128. T3: også 16 og 32 |
| CS-bit | 001 = /1, 010 = /8. T3: 110 = /16, 111 = /32. T2: 101 = /128. T1: 111 = ekstern T1-pinne, stigende flanke |
| 16-bit register | skriv høy byte først, les lav byte først (felles TEMP-register). Atomisk mot ISR |
| Prioritet | lavere vektoradresse = høyere prioritet. RESET, så INT0, INT1, INT2 … |
| Avbruddsregistre | T0/T1/T2: TIMSK/TIFR. **T3: ETIMSK/ETIFR**. Flagg nullstilles ved å skrive 1 |
| Input capture | ICP1 = PE0, ICP3 = PD3. ICESn = 1 betyr stigende flanke, ICNCn = støyfilter. Differanse med unsigned |

## PWM, servo og analog

| Hva | Formel / regel |
| --- | --- |
| Snittspenning | V = V_pk · T_on / T |
| PWM-DAC | f_PWM ≫ 1/(RC). Spenningsfølger etter filteret |
| Servo | 50 Hz (20 ms). Pulsbredde 0,9–2,1 ms, 1,5 ms = midt. **Pulsbredden** styrer, ikke duty |
| ADC | LSB = V_ref / 2ⁿ. Maks kode ↔ V_in = V_ref. Single-ended måles mot GND |
| Målemotstand | R = V_maks / I_maks |
| Buck | V_out ≈ D · V_in |
| Line regulation | 100 · ΔV_out / ΔV_in [%] |
| Load regulation | 100 · (V_out ved maks last − V_out ved min last) / V_nom [%] |
| Lineært tap | P = (V_in − V_out) · I |

## Minne

| Hva | Regel |
| --- | --- |
| ATmega162 internt | 0x0000–0x04FF (reg 0x00–0x1F, I/O 0x20–0x5F, ekst. I/O 0x60–0xFF, SRAM 0x100–0x4FF) |
| Ekstern | 0x0500–0xFFFF. SRE i MCUCR. XMM = 100 gir 12-bit buss (JTAG på PC4–7) |
| Bussignaler | AD0–7 = PA, A8–15 = PC, ALE = PE1, /WR = PD6, /RD = PD7 |
| Fra CS-logikk | start = mønster med x = 0. Slutt = mønster med x = 1. Størrelse = 2^(frie bit) |

## CAN

| Hva | Regel |
| --- | --- |
| Arbitrering | **laveste ID vinner**. Dominant = 0 (wired-AND). En node som er i gang, avbrytes ikke |
| Standardramme | 1 + 12 + 6 + 0–64 + 16 + 2 + 7 = maks **108 bit** (uten stuff) + **3 bit IFS** |
| Stuffing | etter 5 like bit (SOF…CRC-sekvens). Stuff-bitet starter ny sekvens. Ikke i CRC-delimiter, ACK eller EOF |
| Feiltyper | bit, stuff, CRC, form, ACK |
| Feiltilstand | TEC eller REC ≥ 128 gir passive. TEC ≥ 256 gir bus off. 128 × 11 recessive bit gir active igjen |
| Bit-tid | SYNC 1 + PROP 1–8 + PS1 1–8 + PS2 TQ = 8–25 TQ. Samplepunkt på slutten av PS1. SJW ≤ min(4, PS1) |
| Fysisk | CAN_H/CAN_L, 120 Ω i begge ender. 1 Mbit/s @ 40 m, 40 kbit/s @ 1 km |
| Eksempel | 1 Mbit/s / (108 + 3) ≈ 9009 meldinger/s |
| MCP2515 | TQ = 2·(BRP+1)/F_OSC. PROP, PS1 og PS2 = (verdi + 1)·TQ. Instr.: RESET C0, READ 03, WRITE 02, BIT MODIFY 05, RTS 81/82/84, READ STATUS A0 |
| ATSAM CAN_BR | t_CSC = (BRP+1)/MCK. Segment = t_CSC·(verdi + 1). BRP ≥ 1 |
| Forplantning | t_prop = 2·(t_bus + t_drv + t_cmp) må få plass i PROP_SEG |

## Serielle busser

| Buss | Huskeregel |
| --- | --- |
| SPI | 3 delte linjer + N × /SS. Single-master, synkron, full dupleks. Rate ikke standardisert (begrenset av masterens klokke). MSB først |
| SPI-modi | 0: CPOL 0, CPHA 0, sample stigende. 1: CPOL 0, CPHA 1, sample fallende. 2: CPOL 1, CPHA 0, sample fallende. 3: CPOL 1, CPHA 1, sample stigende |
| I2C | SDA + SCL + pull-up, open drain, multi-master. 100 k / 400 k / 1 M / 3,4 M. START: SDA↓ mens SCL høy. STOP: SDA↑ mens SCL høy. 7-bit adr + R/W (0 = skriv), ACK = lav i 9. klokke |
| UART | asynkron, f.eks. 9600 8N1, LSB først, startbit = 0 |
| UBRR (AVR) | UBRR = f_osc/(16·BAUD) − 1 (U2X = 1: 8 i stedet for 16). 4,9152 MHz og 9600 gir 31 |
| SPI SCK (AVR) | f_osc/4 som standard, /2 med SPI2X. SS må være utgang i master-modus |
| RS-232 | ubalansert, ±3–15 V, ≤ 25 m |
| RS-485 | differensiell, ≥ 1,5 V ut / ±200 mV inn, 32 UL, CM −7..+12 V, 120 Ω i begge ender, lengde·rate < 10⁷ |
| USB | 1,5 / 12 / 480 Mbit/s, maks 127 enheter, host starter alt (token), NRZI |

## Regulering

| Hva | Formel |
| --- | --- |
| Diskret PID | u[n] = Kp·e[n] + T·Ki·Σe[i] + (Kd/T)·(e[n] − e[n−1]), e = ref − måling |
| PI med Ti | Ki = Kp·T/Ti |
| Krav | fast T fra timeravbrudd, metning og anti-windup |
| Shannon | C = B · log₂(1 + S/N) |

## Huskeliste for kode på eksamen

1. `#define F_CPU …UL`, `#include <avr/io.h>`, `<avr/interrupt.h>`, `<stdint.h>`.
2. Init: retning på pinner (DDR), moduser (WGM), prescaler (CS), OCR/TOP, slå på avbrudd (TIMSK/ETIMSK), nullstill flagg (skriv 1) og `sei()`.
3. ISR: kort. Sett et `volatile`-flagg eller lagre et tidsstempel.
4. main: init → `sei()` → `while(1)`: sjekk flagg → gjør arbeidet → nullstill flagg.
5. Delte 16-bitsverdier: lagre SREG, `cli()`, kopier, gjenopprett SREG.
6. Fastpunkt: int32_t, multipliser før du dividerer. Valider inndata.
7. Skriv antakelsene dine som kommentarer.
