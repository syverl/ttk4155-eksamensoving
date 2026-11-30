# L2 Øving 2: Ekstern buss, SRAM og adressedekoding

> [!mal] Læringsmål
> - Forklare hvordan ATmega162-ens eksterne buss (XMEM) multiplekser adresse og data, og hvorfor latchen trengs
> - Forklare hvorfor JTAG-pinnene maskeres ut, og hva det gjør med adresserommet
> - Lese og lage minnekartet for labben (ADC og SRAM) med partiell adressedekoding
> - Teste SRAM-en og kjenne igjen typiske feilmønstre

I denne øvingen kobles SRAM og senere ADC til ATmega162 via den parallelle bussen. Etterpå leser og skriver programmet til enhetene med vanlige minneoperasjoner på bestemte adresser.

## Bussignalene

Når den eksterne bussen er slått på (bit `SRE` i `MCUCR`), tar den over disse pinnene:

| Pinner | Funksjon |
| --- | --- |
| PA0–PA7 | AD0–AD7: multiplekset. Først adressebit 0–7, så de åtte databitene |
| PC0–PC7 | A8–A15: høy adressebyte |
| PD6 | /WR: fallende flanke = gyldige data ut, stigende = enheten låser dataene |
| PD7 | /RD: fallende flanke = enheten skal legge ut data, stigende = MCU-en leser |
| PE1 | ALE: stigende flanke starter syklusen og åpner latchen, fallende flanke låser lav adressebyte |

**Latchen 74ALS573** holder A0–A7 mens AD0–AD7 brukes til data. Sammen med ALE skiller den adresse og data, slik at du får en 8-bit databuss og en 16-bit adressebuss. Den nøyaktige timingen (T1–T4) står i [T03](#/teori/T03).

## JTAG-maskering og minnekartet

JTAG ligger på PC4–PC7, altså de fire øverste adressebitene. Med `XMM2:0 = 100` i `SFIOR` frigjøres disse pinnene til JTAG. Adressene er fortsatt gyldige internt, men pinnene reagerer ikke. Da er det bare **12 adressebit = 4 KB** igjen på den eksterne bussen.

- Adressene opp til **0x04FF** er interne (registre, I/O og 1 KB intern SRAM) og når aldri bussen.
- Labmanualen anbefaler å starte det eksterne området på **0x1000**. Da svarer 0x1000–0x1FFF nøyaktig til 0x000–0xFFF på de 12 bussbitene, og alle 4 KB kan brukes. Å starte på 0x0500 blir mer komplisert (skriv tallene binært, så ser du hvorfor).

| Område | Enhet | Dekoding |
| --- | --- | --- |
| 0x1000–0x17FF | ADC (MAX156) | A11 = 0 |
| 0x1800–0x1FFF | SRAM, 2 KiB brukt | A11 = 1 |

Bare **ett adressebit (A11)** skiller enhetene. Det er **partiell dekoding**: enkel logikk, men mye av adresserommet går med til ADC-en, og bare 2 KiB av SRAM-en brukes.

> [!formel] Frivillig utfordring: 3 KiB SRAM
> Med to adressebit kan ADC-en ligge på 0x1000–0x13FF og SRAM-en på 0x1400–0x1FFF. ADC-en er da valgt når A11 = 0 og A10 = 0, og SRAM-en ellers. En aktiv lav /CS for ADC-en blir A11 + A10 (OR), som kan lages med NAND-porter: NAND(/A11, /A10). Labmanualen ber om dette med NAND-kretsen i settet (utregningen er min egen).

**Eksempel fra labmanualen.** Programmet skriver 0x51 til adresse 0x183E. AVR-en ser at adressen er ekstern, og fordi de fire øverste bitene er maskert, kommer 0x83E ut på bussen samtidig som ALE går høy. Dekoderen ser at adressen hører til SRAM-en og aktiverer dens chip select. ALE går lav, og latchen husker de åtte nederste bitene. Så legges 0x51 på databussen, /WR går lav og deretter høy, og skrivingen er ferdig.

```c
/* Egen skisse */
void xmem_init(void) {
    MCUCR |= (1 << SRE);                     /* slå på ekstern buss            */
    SFIOR = (SFIOR & ~(7 << XMM0)) | (4 << XMM0);  /* XMM2:0 = 100: PC4–PC7 til JTAG */
}
volatile uint8_t *const sram = (uint8_t *)0x1800;   /* volatile: hver lesing går ut på bussen */
```

## SRAM-testen

Testprogrammet fra Canvas skriver tilfeldige tall til alle 2048 adressene og leser dem straks tilbake (skrivefase). Deretter starter det tallgeneratoren på nytt med samme frø og sjekker at ingenting er endret (lesefase). Et lite antall feil kan skyldes støy på breadboardet. Mange feil peker på kobling eller forsyning.

## Typiske feil

- Glemt `SRE` i `MCUCR`, så bussen aldri blir slått på.
- SRAM-en har to chip enable-signaler. Bruk ett til dekoderen og bind det andre fast til aktivt nivå. Ikke la det flyte.
- Feil som kommer igjen for bestemte kombinasjoner (f.eks. 0x00 skrevet til adresser som slutter på 0xFF) tyder på forsyningsproblemer. Sjekk avkoblingen og stjernekoblet forsyning og jord.
- Ustabil latch. Et lavpassfilter på ALE kan hjelpe (labmanualen viser til STK501-skjemaet).
- Adresselinjene trenger ikke gå til samme nummer på SRAM-en. Dataene havner bare på andre fysiske plasser, så velg den rekkefølgen som gir ryddigst kobling.

> [!eksamen] Eksamenskobling
> Minnekart og adressedekoding har vært med hvert år (2021–2025, 6 p). Oppgaven er nesten alltid «finn start, slutt og størrelse ut fra logikken», ofte for nettopp ATmega162 med JTAG-maskering (2025 Q2). LATCH, CS LOGIC og SRAM er faste i blokkdiagrammet for node 1. Øv med generatoren for minnekart.

## Kilder

- Labmanual 6.1.5 kap. 3.2 (s. 29–33)
- `TTK4155 Lab Lecture 2.pdf` (MMIO, minnekartet, XMEM, adressedekoding, volatile-pekere)
- `Microcontroller ATmega162.pdf` (External Memory Interface, XMEM-registrene)
- `sram_test.c`
