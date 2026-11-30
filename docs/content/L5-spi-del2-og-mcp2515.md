# L5 Øving 5: SPI del 2 og CAN-kontrolleren MCP2515

> [!mal] Læringsmål
> - Koble MCP2515 til SPI-bussen med klokke, reset og avbrudd
> - Implementere instruksjonssettet (READ, WRITE, RTS, READ STATUS, BIT MODIFY, RESET)
> - Bygge en lagdelt CAN-driver med et grensesnitt som ikke er bundet til kretsen
> - Teste i loopback og forklare hvorfor normal modus krever en annen node

Denne øvingen legger grunnlaget for CAN-nettet. Node 1 får en frittstående CAN-kontroller (MCP2515) med SPI-grensesnitt. Den testes først mot seg selv i loopback. Selve kommunikasjonen med node 2 kommer i [L6](#/lab/L6).

> [!lab] Sett av tid
> Labmanualen sier rett ut at CAN-øvingen er krevende, og at mange trenger ekstra tid. Les dokumentasjonen grundig. Hvis SPI og OLED var godt skilt i [L4](#/lab/L4), er det lett å bruke SPI-driveren på nytt.

## Oppkobling

- **MCP2515 er i praksis en egen liten mikrokontroller.** Den trenger det samme som AVR-en: klokke (**16 MHz krystall**), reset og stabil forsyning. Reset kan tas fra den eksisterende reset-kretsen.
- **SPI**: Den blir den tredje slaven på bussen, med egen SS-pinne.
- **INT**: MCP2515 har én felles avbruddsutgang som kobles til en avbruddspinne på ATmega162. Etter et avbrudd leser ATmega-en `CANINTF` for å finne ut hva som skjedde.

## Lagdeling

| Lag | Innhold | Eksempel |
| --- | --- | --- |
| CAN-kommunikasjon | Sende og motta meldinger. Uavhengig av kontrolleren | `can_init()`, `can_send(&msg)`, `can_receive(&msg)` |
| MCP2515-driver | Instruksjonssettet og tilgang til registrene | `mcp_read()`, `mcp_write()`, `mcp_bit_modify()` |
| SPI-driver | Overføring av byte | `spi_overfor()` |

Det øverste laget bør være så generelt at det kan brukes uendret på node 2, der CAN-kontrolleren er innebygd i ATSAM3X8E.

```c
/* Egen skisse av meldingsformatet */
typedef struct {
    uint16_t id;        /* 11-bit standard-ID */
    uint8_t  lengde;    /* 0–8 */
    uint8_t  data[8];
} can_melding_t;
```

## Instruksjonssettet

| Instruksjon | Kode | Sekvens |
| --- | --- | --- |
| RESET | 0xC0 | CS lav → 0xC0 → CS høy. Kretsen går til configuration mode |
| READ | 0x03 | 0x03, adresse, så leses én eller flere byte (adressen øker automatisk) |
| WRITE | 0x02 | 0x02, adresse, så skrives én eller flere byte |
| RTS | 0x81 / 0x82 / 0x84 | be om sending fra TXB0, TXB1 eller TXB2 |
| READ STATUS | 0xA0 | rask status for sende- og mottaksflaggene |
| BIT MODIFY | 0x05 | adresse, maske, data. Bare bitene der masken er 1, endres |

Start med READ. Den trengs for å teste alle de andre.

## Moduser og init

Modus velges med REQOP i `CANCTRL`: 000 normal, 001 sleep, 010 **loopback**, 011 listen-only og 100 configuration. `CANSTAT` viser hvilken modus kretsen faktisk er i.

1. Send RESET. Kretsen havner i configuration mode.
2. Les `CANSTAT` og sjekk at den virkelig er i configuration mode (selvtest av SPI-forbindelsen).
3. Sett bit timing (CNF1–3), masker og filtre. Dette går bare i configuration mode.
4. Be om loopback, og les `CANSTAT` igjen.

I **loopback** går meldingen rett tilbake til kretsens egen mottaksbuffer, og ingenting sendes ut på bussen. Da kan du teste hele driveren uten en annen node.

## Sende og motta

- **Send**: Skriv ID-en til `TXB0SIDH/L`, lengden til `TXB0DLC` og dataene til `TXB0D0…`, og send så RTS for TXB0.
- **Motta**: Når `RX0IF` i `CANINTF` er satt (eller INT-pinnen går lav), les ID, lengde og data fra RXB0, og nullstill flagget med BIT MODIFY.

> [!obs] Normal modus trenger en mottaker
> En CAN-melding regnes som sendt først når minst én annen node har kvittert (ACK). I normal modus med bare én node på bussen lykkes sendingen derfor aldri. Det er grunnen til at loopback brukes i denne øvingen.

## Typiske feil

- Flere SPI-slaver valgt samtidig. Da kortslutter de hverandre på MISO.
- Feil i SPI-oppsettet. ATmega162-databladet har eksempler som er verdt å lese.
- Ikke sjekket `CANSTAT` etter modusbytte.
- Glemt å nullstille avbruddsflagget, slik at neste melding aldri meldes.
- For mye trafikk. Bruk en timer til å styre hvor ofte det sendes på SPI og CAN.

> [!eksamen] Eksamenskobling
> CAN er det største enkelttemaet utenom designcasen: arbitrering, bit stuffing, rammer og sant/usant om egenskaper (10–15 p hvert år). CAN CONTROLLER og CAN TRANCEIVER er faste blokker for node 1. Se [T07](#/teori/T07).

## Kilder

- Labmanual 6.1.5 kap. 3.5 (s. 39–41)
- `TTK4155 Lab Lecture 3.pdf` (CAN, MCP2515, instruksjoner, registre, init, meldingsstruct)
- `CAN controller MCP2515.pdf` (kap. 10–12)
- `mcp2515.h`
- `AN713CAN_Basics.pdf`, `AN228 A CAN physical layer discussion.pdf`
