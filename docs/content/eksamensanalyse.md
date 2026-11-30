# Eksamensanalyse 2021–2025

**Kilder:** `Exam_2025`, `Exam_2024`, `Exam_2023`, `Exam_2022` og `Exam 2021` med løsningsforslag (modulen Previous exams i Canvas). Poengene er hentet fra Inspera-oversiktene i løsningsforslagene (2022–2025, totalt ca. 100 p). 2021 var en papireksamen med vekt i prosent.

**Konklusjon:** Det tyngste og mest stabile er **timeroppsett + ISR + C-drivere i designcasen**, som ga 43–51 % av poengene i 2023–2025. Minnekart, SPI-bølgeform, CAN-arbitrering og lab-blokkdiagram kommer nesten hvert år og gir 4–15 p hver.

## Format per år

| År | Dato | Hjelpemidler | Designcase | Andel |
| --- | --- | --- | --- | --- |
| 2025 | lør 6.12.2025 | C: vedlegg i Inspera + enkel kalkulator | Motorovervåking: MCP3004 (SPI-ADC), MAX6666 (PWM-temp.), CAN-sensornode, ATmega162 | 51 % (Q11–Q13) |
| 2024 | lør 7.12.2024 | C | Fotokjemisk reaktor: TSL235 (lys → frekvens), PWM-lyskilde, PI | 46 % (Q10–Q12) |
| 2023 | man 27.11.2023 | C. **Minuspoeng for feil avkrysning** | Dusjmåler: strømningssensor, LMT01 (pulstelling), display | 43 % (Q13–Q15) |
| 2022 | des. 2022 | C. Karaktergrensene ble senket 7 p pga. uklare utsagn | Antennestyring: 360°-servo med tilbakemelding, PI | 30 % (Q17–Q18) |
| 2021 | tir 30.11.2021 | D: enkel kalkulator, papir | LiDAR-skanner: SJA1000 CAN, MAX485, 32 kB SRAM, servo | P1 40 % + P2 60 % |

## Tema, år, oppgavetype og vekt

| Tema | År (oppgave) | Oppgavetype | Ca. vekt |
| --- | --- | --- | --- |
| Timer/counter (prescaler, OCR, CTC, normal, fast PWM) | 2025 (Q9, Q10, Q13), 2024 (Q10–Q12), 2023 (Q12–Q15), 2022 (Q13, Q17), 2021 (P1b, P1c, P2d) | regning, nedtrekk, kode | 5–6 p separat + kjernen i alle designcaser |
| Designcase: drivere, ISR og hovedløkke i C | 2025 (51 p), 2024 (46 p), 2023 (43 p), 2022 (30 p), 2021 (P1 + P2d) | fri kode / nedtrekk i kode (2024) | 30–51 p |
| Input capture / pulsmåling | 2025 Q12, 2024 Q11, 2023 Q14–Q15, 2022 Q17, 2021 P1c | kode | 15–20 p |
| CAN (arbitrering, ramme, stuffing, egenskaper, rammelengde) | 2025 Q8–Q9, 2024 Q7–Q8, 2023 Q10–Q11, 2022 Q14–Q16, 2021 P2 | flervalg, sant/usant, regning, bølgeform | 10–15 p |
| Lab-blokkdiagram node 1 og 2 | 2025 Q4–Q5, 2024 Q3–Q4, 2023 Q6–Q7, 2022 Q10–Q11 | dra og slipp | 10–13 p |
| Minnekart / adressedekoding | 2025 Q2, 2024 Q1, 2023 Q3, 2022 Q5, 2021 P2b | tallfelt (hex, kB) | 6 p |
| SPI (bølgeform, modi, egenskaper, driver) | 2025 Q6–Q7 + Q11, 2024 Q5, 2023 Q8, 2022 Q12 | les bitmønster, nedtrekk, kode | 5–8 p (+ driver) |
| Strømforsyning / regulatorer | 2025 Q3, 2024 Q2 (strøket), 2023 Q4–Q5, 2022 Q7–Q9 | dra og slipp, sant/usant | 5–11 p |
| PWM / servo / DAC | 2025 Q1, 2024 Q12, 2022 Q17, 2021 P1a–b, P2d | regning, kode | 1–20 p |
| PID/PI og diskretisering | 2025 Q10, 2024 Q12, 2022 Q18 | nedtrekk, kode | 5–10 p |
| ADC / analog | 2025 Q1 + Q11, 2024 Q9, 2023 Q15 | flervalg, regning, kode | 2–6 p + kode |
| I2C | 2024 Q6, 2023 Q9 | nedtrekk, dra og slipp | 3–6 p |
| Begreper (embedded, MCU, RISC/CISC, Harvard, buss, polling/avbrudd) | 2023 Q1–Q2, 2022 Q1–Q4 + Q6 | flervalg | 0–15 p |
| C-språk (volatile, static, fortegn, struct) | 2025 Q1 (+ indirekte i all kode) | flervalg | ca. 2 p |
| RS-232/422/485, UART | 2023 Q2 (utsagn), 2021 P2 (MAX485) | flervalg, blokkdiagram | lav |
| USB, Ethernet, trådløst, IoT, industriformater | ikke funnet 2021–2025 | – | 0 hittil (men pensum) |

## Rangering etter hvor ofte × hvor tungt

1. **Timer + ISR med flagg til hovedløkken** – hvert år, størst vekt → [kapittel 04](#/kapittel/04-avbrudd-timere-pwm)
2. **Pulsmåling** med input capture, ekstern klokke eller komparator, og omregning til fysisk størrelse → [04](#/kapittel/04-avbrudd-timere-pwm)
3. **CAN**: arbitrering, stuffing, rammeoppbygging og regning → [07](#/kapittel/07-can)
4. **Lab-blokkdiagrammer** → [09](#/kapittel/09-labsystemet)
5. **Minnekart og adressedekoding** → [03](#/kapittel/03-minne-og-adressedekoding)
6. **SPI** → [06](#/kapittel/06-serielle-busser)
7. **Regulatorer** → [01](#/kapittel/01-elektronikk-og-strom)
8. **PWM, servo, PID og ADC** → [08](#/kapittel/08-motorstyring-pid), [05](#/kapittel/05-adc-dac-analog)
9. **I2C, begreper og C-detaljer** → [06](#/kapittel/06-serielle-busser), [02](#/kapittel/02-mikrokontroller-og-c)
10. **UART/RS-485, USB, Ethernet, trådløst og industriformater** → [06](#/kapittel/06-serielle-busser), [10](#/kapittel/10-nettverk-tradlost-industri)

## Gjengangere

- «Konfigurer Timer n i CTC-modus slik at den gir X Hz ved F_CPU = Y.» Du skal finne N og OCR, og ISR-en skal bare sette et flagg (2023 Q12–Q13, 2024 Q10, 2025 Q10 + Q13).
- «I hvilken rekkefølge sendes CAN-meldingene?» Laveste ID vinner. I 2022 hadde én node allerede begynt, og den fikk sende først.
- «Les SPI-bølgeformen i modus 0/1 og oppgi byten fra master og slave» (2022–2025).
- «Finn start, slutt og størrelse ut fra dekodingslogikken» (2022–2025).
- «Skriv en ikke-blokkerende driver som måler en pulssensor kontinuerlig i bakgrunnen» (2021–2025).
- «Dra komponentene inn i blokkdiagrammet for node 1 og node 2» (2022–2025).

## Typiske feil

- **Off-by-one**: OCR = f/(N·f_ønsket) − 1, og sluttadresse = start + størrelse − 1. I 2024 ga off-by-one **0 poeng** (forordet i LF 2024).
- **Feil timerbredde**: T0 og T2 er 8 bit, T1 og T3 er 16 bit. N = 1 for 100 Hz på 8 MHz flyter over (2025 Q10).
- **Normal og CTC blandes**: Normal gir f_clk/(N·2^bits), CTC gir f_clk/(N·(OCR+1)).
- **CAN**: Dominant er 0, og *laveste* ID vinner. SOF teller med i stuffingen, og et stuff-bit starter en ny sekvens. Å glemme SOF ga 0 poeng i 2024.
- **Servo**: Det er pulsbredden som styrer, ikke duty cycle.
- **Tunge kall i ISR**: display, CAN-sending eller flyttall i ISR-en. Bruk flagg.
- **Delte variabler**: Glemt `volatile`, eller ikke-atomisk lesing av 16 bit på AVR.
- **Fastpunkt** i 16 bit flyter over. Bruk int32_t og multipliser før du dividerer.
- **Flervalg**: Gjett ikke når det kan gi minuspoeng, slik det var i 2023.

For nedtrekkslister og avkryssing viser løsningsforslagene alle alternativene og markerer det riktige med grønn tekst eller grønn hake. Alle svarene i kompendiet er sjekket mot disse markeringene i LF-PDF-ene for 2022–2025.
