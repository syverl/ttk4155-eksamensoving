# T03 Minne, ekstern buss og adressedekoding

> [!mal] Læringsmål
> - Tegne minnekartet til ATmega162, med internt og eksternt område
> - Forklare den multipleksede bussen: ALE, latch, /RD og /WR, og busstimingen T1–T4
> - Finne start, slutt og størrelse for hver enhet ut fra dekodingslogikken
> - Forklare forskjellen på full og partiell dekoding, og hva speiling er

> [!eksamen] Høy prioritet
> Minnekart og adressedekoding har vært med hvert år 2021–2025 (6 p). Oppgaven er nesten alltid å finne start, slutt og størrelse fra logikken.

## Minnekart for ATmega162

```
Adresse          Innhold
0x0000-0x001F    32 arbeidsregistre
0x0020-0x005F    64 I/O-registre
0x0060-0x00FF    160 utvidede I/O-registre
0x0100-0x04FF    intern SRAM (1024 x 8)
0x0500-0xFFFF    ekstern minne og I/O (via XMEM)
```

Adressene **0x0000–0x04FF (1280 adresser)** er interne og kan ikke nås eksternt. Ved tilgang dit driver AVR-en verken /RD eller /WR på den eksterne bussen (LF 2021 P2b).

## Ekstern minnebuss (XMEM)

| Signal | Pinne | Funksjon |
| --- | --- | --- |
| AD0–AD7 | PA0–PA7 | multiplekset: først adresse bit 0–7, så data |
| A8–A15 | PC0–PC7 | høy adressebyte |
| ALE | PE1 | address latch enable. Stigende flanke starter bussyklus og åpner latchen, fallende flanke låser lav adressebyte |
| /WR | PD6 | skrivestrobe. Fallende flanke: data gyldig ut. Stigende flanke: enheten låser data |
| /RD | PD7 | lesestrobe. Fallende flanke: enheten legger data ut. Stigende flanke: MCU leser |

- **Slå på** med bit `SRE` i `MCUCR`.
- **JTAG** bruker PC4–PC7 (A12–A15). Med `XMM2:0 = 100` i `SFIOR` frigjøres disse pinnene, og den eksterne bussen får **12 bit (4 kB)**. Adressene er fortsatt gyldige internt, men de øverste bitene kommer ikke ut på pinnene.
- **Latch** (74ALS573, 8-bit D-latch) holder lav adressebyte mens AD0–7 bærer data. Den demultiplekser bussen. Når LE er høy, følger utgangene inngangene (transparent). Når LE går lav, holdes verdien. /OE setter utgangene i høyimpedans. ALE kobles altså til LE.
- `XMBK = 1` holder siste verdi på linjene (busskeeper).
- Når ALE går fra høy til lav, ligger det en gyldig adresse på AD7:0, og ALE er lav under dataoverføringen. Når XMEM er på, gir også interne tilganger aktivitet på adresse-, data- og ALE-pinnene, men /RD og /WR toggler ikke da.

**Pinner som frigjøres** (XMM2:0 i SFIOR):

| XMM2:0 | Høye adressebit | Frigjorte pinner |
| --- | --- | --- |
| 000 | 8 (A8–A15, hele 60 KB) | ingen |
| 001 | 7 | PC7 |
| 010 | 6 | PC7–PC6 |
| 011 | 5 | PC7–PC5 |
| **100** | **4 (A8–A11, 12-bit buss)** | **PC7–PC4 (JTAG)** |
| 101 | 3 | PC7–PC3 |
| 110 | 2 | PC7–PC2 |
| 111 | 0 | hele port C |

**Busstiming uten wait states** (databladets figur 13). En buss-syklus er fire klokkeperioder, T1–T4:

| Signal | T1 | T2 | T3 | T4 |
| --- | --- | --- | --- | --- |
| ALE | går høy midt i T1 | faller midt i T2, og latchen låser A7:0 | lav | lav (ny puls bare hvis neste instruksjon også går mot RAM) |
| A15:8 | forrige adresse | adresse | adresse | adresse |
| AD7:0, skriving | forrige data | lav adresse, så kort udefinert | data | data |
| /WR | høy | høy | lav | går høy i starten av T4 |
| AD7:0, lesing | – | lav adresse, så slippes bussen (høy-Z) | enheten legger ut data | data holdes til /RD går høy |
| /RD | høy | høy | lav | går høy i starten av T4, og MCU-en leser data |

Rekkefølgen er altså: adresse ut og ALE, latch låser, så strobe (/WR eller /RD) i T3. Wait states (SRWn1/SRWn0) forlenger syklusen for trege enheter. Med bus keeper (XMBK = 1) holder AD7:0 siste verdi i stedet for å flyte.

**Wait states**: Ekstra klokkesykluser på bussen for trege minner og I/O-enheter. Det var et sant/usant-utsagn i 2022 og 2023. ATmega162 har fire valg per sektor, satt med SRWn1:0:

| SRWn1:0 | Wait states |
| --- | --- |
| 00 | ingen |
| 01 | én syklus ekstra under lese- eller skrivestroben |
| 10 | to sykluser ekstra under stroben |
| 11 | to sykluser under stroben og én før ny adresse legges ut |

Det eksterne minnet kan deles i en nedre og en øvre sektor (SRL2:0) med hver sin innstilling. Velg wait states ut fra aksesstiden til minnet: Er minnet tregere enn bussvinduet, trengs flere. IDT7164 i labben har 20 eller 25 ns aksesstid.

## Minnekartlagt I/O (MMIO)

Fra MCU-ens side er adresserommet én sammenhengende blokk. Fysisk kan SRAM, ADC (MAX156), CAN-kontroller (SJA1000), LCD m.m. ligge der. Tilgang skjer med vanlige les og skriv gjennom en **`volatile`-peker**, slik at kompilatoren ikke optimaliserer bort lesinger.

```c
/* Egen skisse: SRAM i labben ligger fra 0x1800 (2 KiB), ADC fra 0x1000 */
#include <avr/io.h>
#include <stdint.h>

#define SRAM_BASE  ((volatile uint8_t *)0x1800)
#define SRAM_STR   0x0800u
#define ADC_BASE   ((volatile uint8_t *)0x1000)

void xmem_init(void) {
    MCUCR |= (1 << SRE);    /* skru på eksternt minnegrensesnitt          */
    SFIOR |= (1 << XMM2);   /* XMM = 100: frigjør PC7–PC4 (JTAG), 12 bit  */
}

uint16_t sram_selvtest(void) {          /* skriv et mønster og les det tilbake */
    uint16_t feil = 0;
    for (uint16_t i = 0; i < SRAM_STR; i++) SRAM_BASE[i] = (uint8_t)(i ^ 0xA5);
    for (uint16_t i = 0; i < SRAM_STR; i++) if (SRAM_BASE[i] != (uint8_t)(i ^ 0xA5)) feil++;
    return feil;
}
```

Labmanualen har et eget SRAM-testprogram med tilfeldige verdier. Det ligger også i Canvas som `sram_test.c` (og `sram_test_cr.c`, som bruker `\r\n` for terminaler som trenger linjeskift med CR). Det tester 2 KB fra 0x1800 i to faser. I **skrivefasen** skrives en pseudotilfeldig verdi, og den leses tilbake med en gang. I **lesefasen** settes `srand` til samme startverdi, og alt leses på nytt. Min tolkning er at den andre fasen er den viktige for adressefeil: Er en adresselinje død eller kortsluttet, havner flere adresser på samme fysiske celle. Skrivingen ser da riktig ut, men senere skrivinger overskriver tidligere verdier. Labmanualen sier at et lite antall feil på breadboard skyldes støy og ikke er noe å bekymre seg over.

## Adressedekoding

Bare én enhet skal drive databussen om gangen. **Adressedekoderen** lager chip select (CS) ut fra de mest signifikante adressebitene.

- **Full dekoding** bruker alle adressebitene, slik at hver enhet bare finnes på ett sted.
- **Partiell (delvis) dekoding** bruker færre bit. Logikken blir enklere, men du får speilinger og sløser adresserom.
- **NAND** er universell, og alle uttrykk kan lages med bare NAND via De Morgan. Labben bruker 74HC00.

**Oppskrift for minnekart fra logikk:**

1. Skriv hvert CS-uttrykk som et bitmønster på de øverste adressebitene. Eksempel: CS = /A15·A14·A13 gir `011x xxxx xxxx xxxx`.
2. **Start** = mønsteret med alle x = 0. **Slutt** = mønsteret med alle x = 1.
3. **Størrelse** = 2^(antall frie bit) byte.
4. Rom som ingen CS dekker (og 0x0000–0x04FF), er reservert eller utilgjengelig.

**Motsatt vei (lag logikk fra krav):** Del rommet i potenser av to. Velg færrest mulig adressebit som skiller enhetene. For aktiv lav CS inverterer du uttrykket.

```
Eksempel (eksamen 2024 Q1), 16 bit:
A15 A14 A13
 1   x   x   -> SRAM  0x8000-0xFFFF  32 kB
 0   1   1   -> CAN   0x6000-0x7FFF   8 kB
 0   1   0   -> IMU   0x4000-0x5FFF   8 kB
 0   0   x   -> fri/reservert 0x0000-0x3FFF 16 kB (internt bare 0x0000-0x04FF)
```

## Løste eksamensoppgaver

| Oppgave | Gitt | Svar (fra LF) |
| --- | --- | --- |
| 2025 Q2 (6 p) | 12-bit buss (JTAG). CS_IO = /A11·A10·A9; CS_RAM = A11 | I/O 512 B fra 0x600, SRAM 2048 B fra 0x800. Utilgjengelig 0x500–0x5FF = 256 B |
| 2024 Q1 (6 p) | CS_SRAM = A15; CS_CAN = /A15·A14·A13; CS_IMU = /A15·A14·/A13 | se eksempelet over. «Reserved» 0x0000–0x3FFF (16 kB). LF godtok også 0x0000–0x04FF (1 kB) |
| 2023 Q3 (6 p) | CS_SRAM = A15; CS_ADC = /A15·/A14·A13; CS_LCD = /A15·A14 | AVR reservert/fri 0x0000–0x1FFF (8 kB), ADC 0x2000–0x3FFF (8 kB), LCD 0x4000–0x7FFF (16 kB), SRAM 0x8000–0xFFFF (32 kB) |
| 2022 Q5 (6 p) | A15 gjennom en inverter gir /SRAM (SRAM når A15 = 1). NAND av /A15 og A14 gir /ADC (ADC når A15 = 0 og A14 = 1) | reservert/fri 0x0000–0x3FFF (16 kB), ADC 0x4000–0x7FFF (16 kB), SRAM 0x8000–0xFFFF (32 kB) |
| 2021 P2b | 32 kB SRAM + SJA1000 CAN, færrest mulig adressesignaler | Reservert 0x0000–0x3FFF, CAN 0x4000–0x7FFF, SRAM 0x8000–0xFFFF. Aktiv lav: /CS_SRAM = /A15, /CS_CAN = /(/A15·A14). LF godtok også bare A15 *med forklaring* |
| Lab | 12-bit buss, ADC + SRAM | ADC 0x1000–0x17FF, SRAM 0x1800–0x1FFF (A11 alene). Frivillig: ADC 0x1000–0x13FF, SRAM 0x1400–0x1FFF (3 KiB) |

**Regneeksempel fra labmanualen**: Skriving av 0x51 til 0x183E gir 0x83E på den eksterne bussen fordi de 4 øverste bitene er maskert. ALE går høy, dekoderen aktiverer SRAM-ens CS, ALE går lav og latchen holder 0x3E. Deretter legges 0x51 på databussen, og /WR pulses.

## Vanlige feil

- **Off-by-one**: Slutt = start + størrelse − 1. I 2024 ga off-by-one 0 poeng på både adresse og størrelse (forordet i LF 2024).
- Å glemme at 0x0000–0x04FF er internt.
- Å regne med 64 kB når JTAG har gjort bussen til 12 bit.
- Å blande sammen aktiv høy og aktiv lav chip select.
- Kontrollbussen på ATmega162 er **/RD, /WR og ALE** (2022 Q4).
- Partiell dekoding bruker de mest signifikante bitene av **adressebussen**, ikke databussen (2022 Q4 og 2023 Q2).
- SRAM-en (IDT7164, 8K × 8) har to chip enable-pinner: **/CS1 er aktiv lav** og **CS2 er aktiv høy**. Kretsen går i standby når /CS1 er høy eller CS2 er lav. Den pinnen du ikke bruker, må kobles fast og ikke flyte. Med 12-bit buss bruker labben bare 2 KB av de 8 KB.

> [!eksamen] Eksamensrelevant oppsummering
> - Intern del av ATmega162 slutter på 0x04FF. Eksternt område er 0x0500–0xFFFF.
> - Med JTAG på (XMM = 100) er bare 12 adressebit igjen: 4 KB eksternt.
> - Størrelse = 2^(antall adressebit som ikke er med i dekodingen). Start = laveste adresse der chip select er aktiv.
> - Partiell dekoding gir enkel logikk, men speilinger og sløst adresserom.
> - ALE låser lav adressebyte i latchen. /WR og /RD er aktive i T3.

## Kilder

Stoffet i kapittelet bygger på disse kildene.

- `TTK4155 Lab Lecture 2.pdf` (seksjon «Exercise 2», lysbilde ca. 7–18)
- Labmanual 6.1.5 kap. 3.2 (s. 29–33)
- Eksamen 2021 P2b, 2022 Q4–Q5, 2023 Q3, 2024 Q1, 2025 Q2 med LF (logikkfigurene i 2022 Q5 og 2025 Q2 er lest i LF-PDF-ene)
- Catsoulis kap. 15 (via leselista: «studer AVR-eksempelet med minnekart og ekstern buss»)
- ATmega162-databladet (s. 26–32, figur 13 s. 28)
- `SRAM IDT_7164SL.pdf`
- `Latch_sn74als573c.pdf`
- `sram_test.c`
