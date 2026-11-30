# L4 Øving 4: OLED, SPI del 1 og IO-kortet

> [!mal] Læringsmål
> - Skrive en SPI-master for ATmega162 som håndterer flere slaver uten buskonflikt
> - Forklare hvordan OLED-en (SSD1309) er organisert i sider, og hva D/!C-linja gjør
> - Lagre skrifter i Flash med PROGMEM og lese dem derfra
> - Bygge en meny som styres med joysticken, og lese knappene på IO-kortet

Her settes SPI-bussen opp mot IO-kortet og OLED-en. Den samme SPI-driveren brukes igjen mot CAN-kontrolleren i [L5](#/lab/L5), så den må være lagdelt og grundig testet.

## SPI på ATmega162

SPI er en synkron, full dupleks master/slave-buss med tre felles linjer (MISO, MOSI, SCK) og én slave select per slave. En overføring går slik:

1. Masteren velger en slave ved å sette dens SS lav.
2. Skriving til `SPDR` starter klokka. For hver klokkeperiode skiftes én bit fra master til slave (MOSI) og én fra slave til master (MISO).
3. Etter åtte perioder er byten overført. Den mottatte byten ligger da i `SPDR`. SS settes høy igjen.

Fordi SPI er full dupleks, finnes det ingen ren lese- eller skriveoperasjon. For å lese sender du en dummybyte.

```c
/* Egen skisse. ATmega162: PB4 = /SS, PB5 = MOSI, PB6 = MISO, PB7 = SCK */
void spi_init(void) {
    DDRB |= (1 << PB4) | (1 << PB5) | (1 << PB7);   /* /SS som utgang: ellers kan masteren falle ut av mastermodus */
    SPCR = (1 << SPE) | (1 << MSTR) | (1 << SPR0);  /* master, modus 0, F_CPU/16 */
}
uint8_t spi_overfor(uint8_t ut) {
    SPDR = ut;
    while (!(SPSR & (1 << SPIF))) ;
    return SPDR;
}
```

> [!lab] Tre slaver på samme buss
> Ved slutten av L5 har bussen tre slaver: IO-kortets AVR, OLED-en og MCP2515. **Bare én SS kan være lav om gangen**, ellers driver flere kretser MISO samtidig. Regn også på båndbredden: hvor ofte skal OLED, knapper og CAN få bussen? Timere kan brukes til å styre takten.

## OLED-en (SSD1309)

- **128 × 64 piksler, monokrom.** Displayminnet (GDDRAM) er 1 KB, delt i **8 sider à 128 byte**. Én byte fyller 8 piksler loddrett i én kolonne, så du skriver minst 8 piksler om gangen.
- **D/!C**: OLED-en har ingen MISO mot ATmega-en. I stedet forteller D/!C-linja om byten som kommer, er data (1) eller en kommando (0).
- **Minimalt oppsett** fra IO-kortdokumentasjonen: A1 (speilvender segmentene), C8 (snur skanneretningen) og AF (skrur på). Med sideadressering velges siden med B0–B7 og kolonnen med 0x00/0x10.
- **Skrifter**: `fonts.h` har tre skrifttyper (8×8, 5×7 og 4×7). De er for store for den interne SRAM-en, så de lagres i Flash med `PROGMEM` og leses med `pgm_read_byte`.

Labmanualen foreslår disse funksjonene: `oled_init`, `oled_reset`, `oled_home`, `oled_goto_line`, `oled_goto_column`, `oled_clear_line`, `oled_pos(rad, kolonne)` og `oled_print`. Vil du bruke `printf` mot både RS-232 og OLED, kan du lage en egen strøm med `FDEV_SETUP_STREAM`.

## IO-kortet

AVR128DA64 på IO-kortet leser knapper, joystick og touch, og svarer på kommandoer over SPI (én kommandobyte og så databyter). Hele kommandotabellen står i [L0](#/lab/L0).

> [!obs] Tidskravene på IO-kortet
> Det må gå minst **40 µs** fra kommandobyten til første databyte, og minst **2 µs** mellom databytene ved lesing. Bruk `_delay_us` eller lavere SPI-klokke. Kodeoppgave C13 leser joysticken på denne måten.

## Menyen

Minstekravet er en meny med en liste av tekster der joysticken flytter markøren opp og ned og knappen returnerer valget. Tenk på hvordan du kan lage undermenyer med det samme rammeverket.

Frivillig:
- egne tegn,
- en lokal kopi av skjermbildet i SRAM som skrives til OLED-en periodisk (f.eks. 30 Hz fra en timer), helst med dobbel buffer mot flimring,
- tegnefunksjoner som `oled_line` og `oled_circle`.

## Typiske feil

- To slaver valgt samtidig, slik at de krangler om MISO.
- /SS-pinnen (PB4) ikke satt som utgang, så masteren slår seg av hvis pinnen blir lav.
- For kort tid mellom kommando og data mot IO-kortet.
- Skrifter lagt i RAM i stedet for Flash, så minnet går tomt.
- D/!C satt feil, slik at data tolkes som kommandoer.

> [!eksamen] Eksamenskobling
> SPI har kommet hvert år: les MOSI og MISO fra en bølgeform i modus 0 eller 1 (2022–2025), egenskaper (antall linjer, single-master, full dupleks, 2025 Q6) og en SPI-driver i designcasen (2025 Q11). OLED og AVR128DA64 er blokker i diagrammet for node 1. Se [T06](#/teori/T06).

## Kilder

- Labmanual 6.1.5 kap. 3.4 (s. 36–38)
- `TTK4155 Lab Lecture 2.pdf` (SPI, modustabellen, OLED, PROGMEM, meny)
- `Microcontroller ATmega162.pdf` (SPI)
- `oled_controller_SSD1309.pdf`, `oled_mcot128064h1v-wm_w_init_example.pdf`, `fonts.h`
- IO-kortet på itk.ntnu.no (kontakt, kommandoer, tidskrav, oppsett av displayet)
