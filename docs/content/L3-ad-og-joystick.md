# L3 Øving 3: A/D-konvertering og joystick

> [!mal] Læringsmål
> - Koble MAX156 til minnebussen med chip select fra adressedekoderen
> - Lage ADC-klokka med en timer, og forklare hvorfor den trengs
> - Forklare hvordan joysticken gir en spenning, og hvorfor referansespenningen må passe til signalene
> - Skrive en driver som gir både posisjon i prosent og retning

ADC-en MAX156 kobles på den eksterne bussen fra [L2](#/lab/L2), slik at ATmega162 kan lese joysticken og touch-flatene på IO-kortet.

## MAX156 på bussen

- **Parallelt grensesnitt**: 8-bit databuss, 4 kanaler, ca. 3,6 µs konvertering per kanal.
- **Ingen adresselinjer**: Kretsen trenger bare databussen, /RD, /WR og en **chip select** fra dekoderen (0x1000–0x17FF i det anbefalte kartet).
- **Ingen intern klokke**: MAX156 må få klokke utenfra. Bruk en timer i CTC- eller PWM-modus som lager en firkantpuls på en pinne. Labmanualen anbefaler **PD4 eller PD5** for å unngå konflikter senere.
- **Lesesekvens**: En skriving (/WR) med INH = 0 starter konverteringen. BUSY går lav mens den pågår. Etterpå leses kanalene med påfølgende /RD-pulser, med laveste kanal først. Konfigurasjonsbitene står i [T05](#/teori/T05).
- **MODE-pinnen**: Med MODE fast til 0 eller 1 (tabell 4 i databladet) ignoreres mange av konfigurasjonsbitene, også D7/ALL (= 0). Da leses resultatene med påfølgende /RD-pulser.

> [!formel] Klokke fra en timer i CTC med toggling
> f_ut = F_CPU / (2 · N · (1 + OCR)). Høyest mulig med F_CPU = 4,9152 MHz er N = 1 og OCR = 0, altså 2,4576 MHz (egen utregning). Sjekk tillatt område i databladet.

> [!obs] volatile på ADC-pekeren
> Når konfigurasjonen skrives og samme adresse leses rett etterpå, kan kompilatoren fjerne lesingen fordi den tror verdien ikke har endret seg. Pekeren til den minnekartlagte ADC-en må derfor være `volatile`.

## Joysticken og touch

- **Joysticken** har to potensiometre, ett per akse, som fungerer som spenningsdelere. Den har også en knapp som kobler utgangen til jord når den trykkes.
- **Touch-flaten og slideren** leses av AVR128DA64 på IO-kortet med QTouch-biblioteket og sendes ut som analoge spenninger fra en DAC.
- **Spenningsområder** (IO-kortdokumentasjonen): joysticken gir ca. 1–4 V og touch-flatene 0–5 V. MAX156 har intern referanse på **2,5 V**, så se på **ekstern referanse** i databladet for å få med hele området.

Øvingen ber deg også finne et uttrykk for spenningen som funksjon av joystickvinkelen. Bruk oscilloskopet til å finne sammenhengen mellom posisjon og motstand, og deretter spenningen fra spenningsdeleren.

## Driveren

Labmanualen anbefaler to funksjoner:

- **Posisjon**: en struct med X og Y i prosent, f.eks. X = 83 %, Y = −21 %.
- **Retning**: en enum (LEFT, RIGHT, UP, DOWN, NEUTRAL) med terskler.

Lag **autokalibrering** i programvaren. Midtstillingen og endepunktene varierer fra joystick til joystick. Verdiene bør stemme med det IO-kortet viser på OLED-en.

```c
/* Egen skisse */
typedef enum { NEUTRAL, LEFT, RIGHT, UP, DOWN } retning_t;
typedef struct { int8_t x, y; } pos_t;          /* −100 … 100 % */

static uint8_t midt_x, midt_y;                    /* målt ved oppstart (kalibrering) */

pos_t joy_pos(uint8_t rx, uint8_t ry) {
    pos_t p;
    p.x = (int8_t)(((int16_t)rx - midt_x) * 100 / 128);
    p.y = (int8_t)(((int16_t)ry - midt_y) * 100 / 128);
    return p;
}
retning_t joy_retning(pos_t p) {
    if (p.x >  50) return RIGHT;
    if (p.x < -50) return LEFT;
    if (p.y >  50) return UP;
    if (p.y < -50) return DOWN;
    return NEUTRAL;
}
```

## Typiske feil

- Ingen klokke til MAX156, så den konverterer aldri.
- Pekeren mangler `volatile`, så lesingen etter konfigurasjonen blir optimalisert bort.
- Signalene er utenfor referanseområdet og klipper.
- Timingen er ikke sjekket. Mål /CS, /RD og /WR med oscilloskopet og sammenlign med kravene i databladet.

> [!eksamen] Eksamenskobling
> ADC-en er en fast blokk i diagrammet for node 1, og JOYSTICK skal kobles til den. ADC-begreper (LSB, oppløsning, kode til spenning) gis som regneoppgaver (2024 Q9, 2025 Q1 og Q11). Klokka fra en timer er en vanlig variant av CTC-oppgaven. Se [T05](#/teori/T05) og [T04](#/teori/T04).

## Kilder

- Labmanual 6.1.5 kap. 3.3 (s. 34–35)
- `TTK4155 Lab Lecture 2.pdf` (MAX156, klokke fra timer, joystick)
- `ADC MAX156CNG+(1).pdf`
- IO-kortet på itk.ntnu.no (spenningsområder)
