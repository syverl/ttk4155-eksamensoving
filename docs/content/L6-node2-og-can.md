# L6 Øving 6: Node 2 og CAN mellom nodene

> [!mal] Læringsmål
> - Kjenne Arduino Due med ATSAM3X8E og skjoldet, og hvorfor du ikke kan koble 5 V rett inn
> - Slå på periferienheter i PMC og håndtere vakthunden
> - Koble CAN-bussen fysisk riktig: transceiver, terminering og felles bit timing
> - Sende joystickposisjonen fra node 1 til node 2 over CAN

Her kommer node 2 inn for første gang: Arduino Due med et skjold på toppen. Etterpå snakker de to nodene sammen over CAN.

> [!obs] 3,3 V
> Arduino Due bruker 3,3 V logikk og tåler ikke 5 V. Ikke koble 5 V-signaler direkte til pinnene, ellers kan de bli ødelagt.

## Node 2

- **USB og UART**: ATmega16U2 på kortet er en bro fra USB til seriell. ATSAM3X8E snakker med den over UART på **PA8/PA9**. Et lite UART- og printf-bibliotek ligger i Canvas. Bruk USB-porten nærmest den runde strømkontakten.
- **Skjoldet** har banankontakter for motorstrøm inn og ut, kontakt for enkoder og servo, en 5 V-regulator for servoen, CAN-kontakt, en jumper for termineringsmotstanden, CAN-transceiveren **MCP2562** og motordriveren. Ikke ta av skjoldet. (Labmanualen nevner A3959, mens den gjeldende skjolddokumentasjonen beskriver DRV8871, se [T08](#/teori/T08).)
- **Linux**: I tillegg til Makefile trengs SAM-mappa fra Canvas. Den setter opp mikrokontrolleren og hvor programmet skal ligge i minnet.

> [!lab] Det første på ATSAM3X8E
> - **PMC**: Hver periferienhet må få klokke før den virker: `PMC->PMC_PCER0 |= 1 << ID`.
> - **PIO**: `PIO_PDR` gir pinnen til en periferienhet, og `PIO_ABSR` velger periferi A eller B.
> - **Vakthunden**: Hvis kortet resetter hele tiden, er det vakthunden. Mat den, eller slå den av med `WDT->WDT_MR = WDT_MR_WDDIS`.
>
> Kodeoppgave S01 gjør PMC og PIO for én pinne.

## CAN-bussen mellom nodene

1. **Transceiver på node 1**: MCP2551 kobles etter databladet. Rs-pinnen kan gå via **22 kΩ** til jord for begrenset slew rate.
2. **CAN-biblioteket for node 2** ligger i Canvas. Det kan utvides, f.eks. med masker og ringbuffer.
3. **Kabling** etter appnoten AN228. Bussen skal termineres i **begge ender**. Skjoldet har innebygd terminering, og jumperen (CAN_TERM) må stå på.
4. **Bit timing**: Sett CNF1–3 på MCP2515 og `CAN_BR` på ATSAM3X8E slik at begge har **samme tidskvantum og like mange TQ i hvert segment**.
5. **Normal modus**: Sett node 1 i normal modus og test igjen. Node 2 kan bruke det øverste laget av CAN-koden fra [L5](#/lab/L5).
6. **Joystick over CAN**: Send joystickposisjonen fra node 1 til node 2.

> [!formel] Bit-tiden
> En bit består av synkroniseringssegmentet, propagasjonssegmentet og fasesegment 1 og 2, målt i tidskvanta (TQ). Samplepunktet ligger mellom fasesegment 1 og 2. MCP2515: TQ = 2(BRP + 1)/F_OSC. ATSAM3X8E: t_CSC = (BRP + 1)/MCK. Utregning og eksempel med begge kretsene står i [T07](#/teori/T07). Øv med generatoren for CAN bit timing.

## Typiske feil

- Periferienheten fungerer ikke fordi klokka ikke er slått på i PMC.
- Kortet resetter hele tiden (vakthunden).
- Sendingen lykkes ikke i normal modus: ingen annen node kvitterer.
- Bussen er ikke terminert i begge ender.
- CNF-registrene er skrevet i feil rekkefølge. Les alle tre tilbake etterpå.
- Feil krystall på CAN-kontrolleren. Det skal være 16 MHz.
- DTR-signalet er koblet til reset på ATSAM3X8E, så kortet resetter hver gang du kobler til COM-porten i Windows.

> [!eksamen] Eksamenskobling
> Blokkdiagrammet for node 2 (2022–2025) har CAN TRANCEIVER, ATSAM3X8E og ATMEGA16U2 som faste blokker. Ekstern CAN-kontroller på node 2 er en klassisk feil, fordi ATSAM3X8E har CAN innebygd. Bit timing og sant/usant om CAN gis jevnlig. Se [T07](#/teori/T07) og [L0](#/lab/L0).

## Kilder

- Labmanual 6.1.5 kap. 3.6 (s. 42–44)
- `TTK4155 Lab Lecture 3.pdf` (node 2, PMC, vakthund, transceiver, CAN_BR)
- `TTK4155 Lab Lecture 4.pdf` (PMC og PIO)
- `Atmel-11057-32-bit-Cortex-M3-Microcontroller-SAM3X-SAM3A_Datasheet.pdf` (PMC, PIO, WDT, CAN)
- `CAN transceiver MCP2551.pdf`, `AN228 A CAN physical layer discussion.pdf`
- Motorskjoldet på itk.ntnu.no
