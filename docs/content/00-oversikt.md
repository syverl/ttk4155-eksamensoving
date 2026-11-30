# 00 Oversikt: pensum, eksamensformat og strategi

> Dette er mine egne oppsummeringer for eksamensøving i TTK4155 høsten 2026. Det er ikke offisielt NTNU-materiale. Henvisninger som «L6 lysbilde 10» peker til forelesningsfilene i Canvas (f.eks. `Lecture_6_Sep23.pdf`). «LL2» betyr `TTK4155 Lab Lecture 2.pdf`. «Labmanual» er versjon 6.1.5 (lenket fra Canvas via ttk4155.github.io).

## Eksamensformat

- **Form**: Digital skoleeksamen i Inspera med Safe Exam Browser, **4 timer** (kilde: `Lecture_1_Aug19.pdf` lysbilde 4, `Lecture_14_Nov20.pdf` lysbilde 16).
- **Hjelpemidler**: Ingen trykte eller håndskrevne hjelpemidler. Relevante datablader og dokumenter ligger digitalt i Inspera. En godkjent enkel kalkulator er tillatt (L14 lysbilde 16, siden «ReadMe» i modulen Previous exams). Eksamen 2024 og 2025 kalte dette «Option C» (forsiden av `Exam_2025` og `Exam_2024`).
- **Oppbygging**: Faglærer skriver at fjorårets eksamen (2025) er representativ for årets (L14 lysbilde 16). Den har to deler:
  - Faste svarformater: flervalg, nedtrekkslister, merking av figurer (dra og slipp), matriser og tallfelt.
  - En designcase med C-kode i Inspera-kodebokser. I 2025 talte designcasen 51 % (forsiden av `Exam_2025`).
- **Kode**: Feilfri C kreves ikke. Pseudokode godtas hvis logikken er tydelig, og du kan blande C og pseudokode (L14 lysbilde 16, ReadMe).
- **Labprosjektet**: En betydelig del av eksamen, men ikke alt, handler direkte eller indirekte om labprosjektet (L14 lysbilde 16). Lab-spørsmål i gamle sett kan være utdaterte fordi labben er endret (ReadMe).
- **Ingen håndtegning** på Inspera-eksamenene 2023–2025 (forsidene).

## Pensum

Kilde: `Reading list and manual 2026.pdf` s. 1–4.

**Bok**: Catsoulis, *Designing Embedded Hardware*, 2. utg. (O'Reilly 2005).

| Kapittel | Hva leselista sier |
| --- | --- |
| 1 Datamaskinarkitektur | Les hele |
| 2 Assembly | Begreper: maskinkode, registre, adresseringsmåter, stakk, endianness |
| 3 Forth | Hopp over |
| 4 Elektronikk 101 | Bla gjennom og kunne grunnleggende komponenter |
| 5 Strømkilder | Hele, avsnittet om elektrisk støy er viktig |
| 6 Bygge maskinvare | Rask gjennomgang |
| 7 SPI | Hele: skiftregister-analogi, fire SPI-modi |
| 8 I2C | Hele: open drain, START/STOP, adressering, arbitrering, sammenligning med SPI |
| 9 Seriell | Hele: UART, RS-232C/422/485 og forskjellene |
| 10 IrDA | Oversikt |
| 11 USB | Oversikt, «tiered star»-topologi |
| 12 Nettverk | CAN-avsnittet + CAN 2.0B-spesifikasjonen. «Finn feilen i første setning på s. 217» |
| 13 Analog | Hele, særlig motorstyring (PWM, H-bro, enkodere) |
| 14 PIC | Hopp over |
| 15 AVR | Hele: minnekart og ekstern bussgrensesnitt |
| 16–19 | Hopp over |

**Artikler** (modulen Reading material):

| Fil | Fokus ifølge leselista |
| --- | --- |
| `Linear_Reg.pdf` | s. 1–10 |
| `Switching_Reg.pdf` | s. 30–39 |
| `I2C_Specification.pdf` | kap. 1, 2, 3, 5. Leselista viser til utgave 2.1, men filen i Canvas er NXP UM10204 rev. 4 (2012). I rev. 4 er kap. 1, 2, 3 og 5 innledningen, egenskapene, selve protokollen og busshastighetene |
| `USB_Nutshell.pdf` | hovedtrekk, mer enn s. 18 er valgfritt |
| `CAN_20B.pdf` | «det meste er relevant» |
| `RS485_Design_Guide_TI.pdf` | hovedtrekk (8 s.) |

**Lab**: Labprosjektet og labmaterialet er pensum. Navn på enkeltbit i registre trenger du ikke huske. Les labmanualen på nytt, datablad for ATmega162 (oversikt, CPU, minne, klokke, avbrudd, I/O, Timer/UART/SPI), ATSAM3X8E (oversikt, Features, blokkdiagram fig. 2-3) og MCP2515 (seksjon 1–7). Kilde: leselista s. 3.

**Lysbilder og videoer**: Forelesningslysbildene og videoene (ProcessorBasics 1 og 2, «gjerne på 2× hastighet»). Kilde: leselista s. 3.

**Ikke pensum**: Utover kapitlene som skal hoppes over, fant jeg ingen kunngjøring om hva som *ikke* er pensum.

## Kapitlene i dette kompendiet

| Kapittel | Tema | Eksamensvekt (2021–2025) |
| --- | --- | --- |
| [01](#/kapittel/01-elektronikk-og-strom) | Elektronikk og strømforsyning | middels |
| [02](#/kapittel/02-mikrokontroller-og-c) | MCU, GPIO, modulær C, debugging | lav–middels |
| [03](#/kapittel/03-minne-og-adressedekoding) | Minne, ekstern buss, adressedekoding | 6 p hvert år |
| [04](#/kapittel/04-avbrudd-timere-pwm) | Avbrudd, timere, PWM, input capture, scheduling | **høyest** |
| [05](#/kapittel/05-adc-dac-analog) | ADC, DAC, analoge grensesnitt | middels |
| [06](#/kapittel/06-serielle-busser) | SPI, I2C, UART, RS-485, USB | høy (SPI) |
| [07](#/kapittel/07-can) | CAN | høy |
| [08](#/kapittel/08-motorstyring-pid) | Motorstyring og PID | middels |
| [09](#/kapittel/09-labsystemet) | Labsystemet | høy (blokkdiagram) |
| [10](#/kapittel/10-nettverk-tradlost-industri) | Ethernet, trådløst, IoT, industriformater | ikke sett 2021–2025 |

## Strategi på eksamensdagen

1. Bla gjennom hele settet først. Les designcasen nøye, fordi den gir halve poengsummen.
2. Ta tallfeltene raskt: minnekart, timerverdier og CAN-rekkefølge.
3. Sett av rundt 2 timer til koden. Skriv antakelser som kommentarer, og finn registernavn i databladet i Inspera.
4. Gjett aldri på avkryssing når det kan gi minuspoeng. Det var minuspoeng i 2023 («Information on scores A23» i `Exam_2023`).
