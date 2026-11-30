# L7 Øving 7: Servo og IR-måldeteksjon

> [!mal] Læringsmål
> - Lage servo-PWM med PWM-modulen på ATSAM3X8E og sikre at pulsen aldri går utenfor 0,9–2,1 ms
> - Konvertere mellom 5 V og 3,3 V på en trygg måte
> - Bygge IR-målet: lysdiode, fotodiode, op-amp og den interne ADC-en
> - Filtrere et støyete sensorsignal og telle mål uten falske treff

Servoen på spillbrettet styres med joysticken fra node 1, og et brudd i en IR-stråle registrerer mål.

## PWM og servo

PWM er en digital puls med fast periode der pulsbredden varieres. **Duty cycle** = pulsbredde / periode. Etter et lavpassfilter blir signalet en analog spenning: 5 V med 20 % duty gir 1 V i snitt.

**Servoen** styres av selve **pulsbredden**:

| Pulsbredde | Posisjon |
| --- | --- |
| 0,9 ms | maks utslag den ene veien |
| 1,5 ms | midtstilling |
| 2,1 ms | maks utslag den andre veien |

Perioden er **20 ms (50 Hz)**. Sjekk signalet på oscilloskopet **før** servoen kobles til. Pulser utenfor 0,9–2,1 ms kan ødelegge den.

> [!lab] Bruk PWM-modulen, ikke timeren
> ATSAM3X8E kan lage PWM både med timer/counter og med en egen PWM-modul. Labmanualen sier at du skal bruke **PWM-modulen**, fordi timeren har gitt hakkete servo tidligere. Registrene er `PWM_CMR` (klokke og polaritet), `PWM_CPRD` (periode), `PWM_CDTY` (pulsbredde) og `PWM_ENA` (slå på kanalen).

> [!formel] Tallene for 50 Hz
> Periode = CPRD · prescaler / MCK. Med MCK = 84 MHz og prescaler 32 tikker kanalen på 2,625 MHz, og 20 ms blir CPRD = 52 500. Med CPOL = 1 er pulsen høy i CDTY tellinger, så 1,5 ms gir CDTY ≈ 3937 (egen utregning, samme som kodeoppgave S02).

Labmanualen ber om en servodriver som tar regulatorens utgang og regner om til pulsbredde, med **sikring** som aldri slipper gjennom verdier utenfor gyldig område. Kontroller med oscilloskopet at grensen holder.

## Spenningsnivåer

ATSAM3X8E bruker 3,3 V, mens ATmega162 og servoen bruker 5 V.

- **Ned fra 5 V til 3,3 V**: En spenningsdeler med 1 kΩ og 2 kΩ kan være nok.
- **Opp fra 3,3 V til 5 V** (digitalt): nivåomformer eller rask optokobler.
- **Analoge signaler**: en op-amp-krets. En vanlig op-amp kan bare levere lite strøm.

Ifølge Lab Lecture 4 er servopinnene på skjoldet allerede nivåskiftet til 5 V.

## IR-målet

IR-lysdioden og fotodioden settes i hullene i sideveggene på brettet. Når ballen bryter strålen, endres strømmen gjennom fotodioden.

1. Velg motstanden R ut fra fotodiodens datablad, slik at strømmen gir en passende spenning.
2. Bruk op-ampen minst som **spenningsfølger** (buffer), og sørg for at signalet ligger innenfor ADC-ens område på **0–3,3 V**. Sjekk dette før du kobler til mikrokontrolleren.
3. Les signalet med den **interne ADC-en**. Freerun og single-ended er enklest (`ADC_MR`, `ADC_CHER`, `ADC_CR` og resultatet i `ADC_CDR`).
4. Filtrer: et enkelt RC-lavpass i maskinvaren, og et digitalt filter med terskel og **forsinkelse**, slik at en ball som spretter ikke gir flere mål.
5. Lag en funksjon som teller mål. Den brukes senere i spillet.

> [!obs] Tips fra labmanualen
> Skriv ut IR-verdiene på terminalen for å finne gode terskler. Kameraet i mobilen kan se IR-lys, så du kan sjekke om IR-lysdioden lyser.

**IO-kontakten på de blå spillbrettene** har pinner for solenoid, servo (signal, 5 V, jord), fotodiode (+/−) og IR-lysdiode (+/−).

## Typiske feil

- Servoen kobles til før pulsen er sjekket.
- PWM laget med timer/counter i stedet for PWM-modulen, med hakkete servo som resultat.
- 5 V koblet rett til en pinne på ATSAM3X8E.
- IR-signalet går over 3,3 V inn på ADC-en.
- Ingen forsinkelse i måltellingen, så én ball gir mange mål.

> [!eksamen] Eksamenskobling
> PWM og servo kommer igjen i regneoppgaver og designcaser: snittspenning fra duty cycle (2025 Q1), servoposisjon gitt av pulsbredden (LF 2025 Q1) og servo med tilbakemelding (2022). Servo-PWM med timer på ATmega162 er kodeoppgave C09. SERVO CONNECTOR og PWM SIGNAL er blokker for node 2. Se [T08](#/teori/T08) og [T04](#/teori/T04).

## Kilder

- Labmanual 6.1.5 kap. 3.7 (s. 45–47)
- `TTK4155 Lab Lecture 4.pdf` (PWM, servo, PWM-modulen, IR-krets, intern ADC)
- `Atmel-11057-32-bit-Cortex-M3-Microcontroller-SAM3X-SAM3A_Datasheet.pdf` (kap. 38 PWM, kap. 43 ADC)
- `ir_emitter_tsha5200.pdf`
