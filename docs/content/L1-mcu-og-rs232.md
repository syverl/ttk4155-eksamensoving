# L1 Øving 1: MCU-oppstart og RS-232

> [!mal] Læringsmål
> - Forklare de tre tingene en MCU trenger for å starte: stabil forsyning, klokke og reset
> - Koble opp LM7805, avkobling, reset-krets, krystall og JTAG på breadboardet
> - Forklare forskjellen på UART (grensesnittet) og RS-232 (den elektriske standarden), og hvorfor MAX233 trengs
> - Skrive en UART-driver og koble den til `printf`

Den første øvingen setter opp ATmega162 på breadboardet, slik at den kan programmeres og feilsøkes over JTAG og snakke med PC-en over RS-232. Alt senere bygger på dette.

## Oppkobling steg for steg

1. **Forsyning.** LM7805 kobles til labforsyningen (8–12 V) med kondensatorer som i databladet. Labmanualen tillater 1 µF på inngangen i stedet for anbefalte 0,33 µF. Mål at utgangen er stabile 5 V før du kobler på noe mer, og slå av forsyningen igjen.
2. **MCU-en.** ATmega162 settes i og kobles til 5 V og jord, med avkoblingskondensatorer tett ved forsyningspinnene.
3. **Reset.** Reset-kretsen følger appnoten AVR042: trykknapp mellom reset og jord og en RC-krets med 0,1 µF. Diodene i appnoten kan sløyfes.
4. **Klokke.** Krystallen på **4,9152 MHz** sitter tett ved XTAL-pinnene, med 22 pF fra hvert ben til jord.
5. **JTAG.** Atmel-ICE kobles til JTAG-pinnene (de ligger på PC4–PC7, noe som får betydning i [L2](#/lab/L2)).
6. **Test.** Et lite program som toggler en utgang gir en firkantpuls du kan se på oscilloskopet.
7. **RS-232.** MAX233 kobles som i databladet: ATmega-ens TXD til T1IN og RXD fra R1OUT. T1OUT og R1IN går til DB9-kontakten mot PC-en.

| DB9-pinne | Signal | Brukes i labben |
| --- | --- | --- |
| 2 | RX (mottak) | ja |
| 3 | TX (sending) | ja |
| 5 | Signaljord | ja |
| 1, 4, 6–9 | DCD, DTR, DSR, RTS, CTS, RI | nei |

> [!lab] Fusebitene
> Sjekk fusene før første programmering: brown-out av, on-chip debug på, JTAG på, seriell programmering på, ekstern krystall 3–8 MHz med oppstart 16K CK + 65 ms, og **CLKDIV8 av** (ellers går klokka på en åttendedel). På Linux setter labmanualen `lfuse 0xFD`, `hfuse 0x19` og `efuse 0xFF` med avrdude. Fusene settes bare én gang.

## UART og RS-232

- **UART** er den serielle periferienheten i MCU-en: asynkron, med startbit, databit, eventuell paritet og stoppbit. Begge sider må ha samme baudrate.
- **RS-232** er den elektriske standarden på kabelen, med andre spenningsnivåer enn 0/5 V. Derfor trengs en nivåomformer, **MAX233**, mellom ATmega162 og DB9-kontakten.
- Mange seriekabler i labben er **krysset** (TX i den ene enden går til RX i den andre). Sjekk med multimeter.

> [!formel] Baudrate på ATmega162 (normal hastighet)
> UBRR = F_CPU / (16 · baud) − 1. Med 4,9152 MHz og 9600 baud blir UBRR = 4 915 200 / 153 600 − 1 = 31, helt uten avrundingsfeil. Krystallfrekvensen deler seg pent med vanlige baudrater (egen utregning).

## Driveren og printf

Driveren skal kunne sende og motta tegn. Labmanualen ber deg tenke gjennom to situasjoner:

- **Sending mens UART-en er opptatt**: Vent til senderegisteret er tomt (UDRE-flagget) før neste tegn skrives, eller legg tegnene i en buffer som tømmes fra et avbrudd.
- **Varsling ved mottak**: Bruk mottaksavbruddet (RXC) i stedet for å polle.

```c
/* Egen skisse for ATmega162, USART0, 8N1 */
void uart_init(uint16_t ubrr) {
    UBRR0H = (uint8_t)(ubrr >> 8);
    UBRR0L = (uint8_t)ubrr;
    UCSR0B = (1 << RXEN0) | (1 << TXEN0);
    UCSR0C = (1 << URSEL0) | (1 << UCSZ01) | (1 << UCSZ00);   /* URSEL0 = skriv til UCSR0C */
}
int uart_putchar(char c, FILE *f) {
    while (!(UCSR0A & (1 << UDRE0))) ;   /* vent til senderen er ledig */
    UDR0 = c;
    return 0;
}
int uart_getchar(FILE *f) {
    while (!(UCSR0A & (1 << RXC0))) ;
    return UDR0;
}
/* I main: uart_init(31); fdevopen(uart_putchar, uart_getchar); printf("Hei\n"); */
```

`fdevopen(send, motta)` kobler `printf` til driveren. Hele driveren er oppgave C02 i kodearenaen.

> [!obs] printf koster
> `printf` er stor og treg, og forsinkelsene kan endre hvordan programmet oppfører seg. ATmega162 har heller ingen flyttallsenhet. C sjekker ikke stack overflow, så hold god margin på minnebruken.

## Typiske feil

- Koble mens strømmen er på. Slå alltid av først.
- Feil spenning på VCC, GND eller RESET. Mål med multimeter før du feilsøker kode.
- Ingen klokke. Se etter svingning på XTAL2 med oscilloskopet.
- CLKDIV8 står på, slik at alt går åtte ganger for sakte og baudraten blir feil.
- TX og RX byttet om, eller en krysset kabel i tillegg til kryssing på brettet.
- Glemt kondensatorene rundt MAX233 eller avkobling mellom forsyning og jord.

> [!eksamen] Eksamenskobling
> MAX233 og LM7805 er faste brikker i blokkdiagrammet for node 1 (2022–2025). Baudrate og UART-oppsett er en vanlig regneoppgave, og sant/usant-utsagn om RS-232/422 har vært gitt (2023). Se også [T01](#/teori/T01) og [T06](#/teori/T06).

## Kilder

- Labmanual 6.1.5 kap. 3.1 (s. 25–28)
- `TTK4155 Lab Lecture 1.pdf` (UART mot RS-232, printf-innpakning, feilsøking av maskinvare)
- `Microcontroller ATmega162.pdf` (USART, fuser)
- `Voltage Regulator MC7805.pdf`, `RS232 Tranceiver MAX233(1).pdf`
- `Atmel AVR hardware design considerations.pdf` (AVR042, reset-krets)
