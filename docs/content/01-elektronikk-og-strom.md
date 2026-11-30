# T01 Elektronikk og strømforsyning

> [!mal] Læringsmål
> - Forklare jording, avkobling, pull-up/pull-down, open collector/drain, wired-AND og tri-state
> - Velge og forklare shunt-, lineær- og LDO-regulator, og regne effekttap og virkningsgrad
> - Forklare hvordan buck og boost virker, og plassere komponentene i skjemaet
> - Kjenne igjen de vanlige sant/usant-utsagnene om regulatorer

> [!eksamen] Middels prioritet
> Regulatorer har kommet i 2022, 2023 og 2025, enten som sant/usant-utsagn eller som dra og slipp av buck-, boost- eller lineært skjema (5–11 p).

## Kretsgrunnlag

Lysbildene i L2 og L3 er for det meste figurer. Her står temaene de lister opp, og det som står i teksten.

- **Jording** og **avkoblingskondensatorer** (decoupling capacitors). Anbefalingen (etter T. Williams):
  - én 22 µF bulk-kondensator per kort
  - én 1 µF tantal per 10 SSI/MSI-kretser eller per 2–3 LSI-kretser
  - én 10–100 nF keramisk per forsyningspinne på LSI
  - én 10–100 nF per oktal MSI-krets eller per 4 SSI-kretser
- **Pull-up-motstand**: AVR har programmerbar intern pull-up på innganger. Når pinnen er inngang og PORTx-biten er 1, er pull-up aktiv.
- **Open collector/drain**: Utgangen kan bare trekke linjen lavt, og en ekstern pull-up gir høyt nivå. Flere slike utganger på én linje gir **wired-AND** (linjen er lav hvis én trekker). Det er grunnlaget for I2C og en god modell for CANs dominante og recessive nivå. Eksempel: induktiv nærhetssensor med open collector-utgang for turtallsmåling.
- **Source/sink**: Om en pinne leverer strøm ut (source) eller tar strøm inn (sink). Det har betydning når en LED drives fra en MCU.
- **Tri-state** (tre-tilstandslogikk): høy, lav eller høyimpedans. Det lar flere enheter dele en buss.
- **Maskinvaredesign for AVR**:
  - Hver VCC/GND-pinnepar får sin egen avkobling. Den analoge forsyningen (AVCC) og AREF avkobles separat, typisk med 100 nF.
  - Har kretsen egen analog jord, kobles analog og digital jord sammen i ett punkt ved forsyningen.
  - **Reset**: RESET-pinnen har en intern pull-up, men den kan være for svak i støyfulle omgivelser, slik at kretsen resetter av seg selv. Anbefalt krets er en ekstern pull-up på ca. 4,7 kΩ til VCC og ca. 100 nF til jord, eventuelt med en diode.
- **Galvanisk isolasjon**: Bryter den elektriske forbindelsen, f.eks. med optokobler, for å unngå jordsløyfer og ulike jordpotensialer.

## Strømforsyning

En strømforsyning består av transformator, likeretter (full bro), glattekondensator og spenningsregulator. Regulatoren skal gi en stabil og støyfri spenning med nok effekt, uavhengig av inngangsspenning og last.

**Ytelsesmål**. Begge skal helst være små.

$$
\text{Line regulation} = 100\cdot\frac{\Delta V_{out}}{\Delta V_{in}}\ [\%]
\qquad
\text{Load regulation} = 100\cdot\frac{V_{out,maks\,last}-V_{out,min\,last}}{V_{out,nom}}\ [\%]
$$

Line og load regulation gjelder alle regulatorer, ikke bare lineære. Det var et utsagn på eksamen 2022.

### Shuntregulator

En zenerdiode parallelt med lasten og en seriemotstand foran. Den er enkel, men har dårlig virkningsgrad.

### Lineær regulator

En spenningsstyrt strømkilde (passtransistor) styres av en feilforsterker. Forsterkeren sammenligner en del av utgangsspenningen (fra deleren R1/R2) med en referansespenning Vref. **Transientrespons** er hvor raskt utgangen retter seg etter et lastsprang. Effekttapet er omtrent (Vin − Vout)·I_last.

**Dropout-spenning** er minste spenningsfall over regulatoren som gir regulering. Lavere dropout gir lavere tap og høyere virkningsgrad.

| Type | Passelement | V_D(min) | Typisk dropout | Jordpinnestrøm | Best til |
| --- | --- | --- | --- | --- | --- |
| Standard (NPN, f.eks. 7805) | NPN Darlington + PNP | 2·V_BE + V_CE | 1,5–2,2 V (spesifisert 2,5–3 V). MC7805: typisk 2,0 V ved 1 A | lav (< 10 mA ved 1 A) | AC-drevet, V_in − V_out > 3 V |
| Quasi-LDO | NPN + PNP | V_BE + V_CE | ca. 0,9–1,5 V | lav (< 10 mA) | mellomting |
| LDO | én PNP | V_CE(sat) | 0,7–0,8 V maks (typ. 0,6 V, ned til ca. 50 mV ved lav last) | høyest (f.eks. 28 mA ved 250 mA) | batteri |

**LDO dominerer batteridrevne systemer** fordi de utnytter batterispenningen bedre. Eksempel: et 6 V blybatteri går fra 6,3 V til 5,5 V, så en 5 V-utgang krever LDO. Ved mer enn 3 V fall er en standardregulator mer effektiv, fordi LDO-ens jordpinnestrøm koster.

### Svitsjeregulatorer

**Grunnlag**: Spenningen over en spole er v = L·di/dt. Strømmen i en spole kan derfor ikke endres momentant, og rask endring gir høy spenning (induktivt spark). **PWM**: Pulser med toppverdi V_pk filtreres i et LC-filter.

$$
V_{out} = V_{pk}\cdot\frac{T_{on}}{T}
$$

**Buck (ned)**: Bryteren kobler V_in til spolen. Når bryteren er lukket, øker spolestrømmen og lader C og lasten. Når den er åpen, holder spolen strømmen gående via dioden. DC-laststrømmen er snittet av spolestrømmen. Rippelstrømmen velges typisk til 20–30 % av DC. Driften kan være kontinuerlig eller diskontinuerlig. Ideelt er V_out ≈ D·V_in.

**Boost (opp)**: Når bryteren er lukket, bygges strøm opp i spolen. Når den åpnes, svinger spoleenden positivt, dioden leder og C lades over V_in. Utgangsstrømmen er lavere enn inngangsstrømmen, og maks laststrøm er lavere enn bryterens strømgrense.

**Buck-boost (inverterende)** gir negativ utgang. **Flyback** bruker transformator, kan gi flere utganger og tilbys med LDO-etterregulering. Push-pull og halv/hel bro brukes ved høyere effekt.

```
BUCK                                  BOOST
         S        L                            L        D
Vin ---o/ o---+--mmm--+--- Vout       Vin ---mmm---+---|>|---+--- Vout
              |       |                            |         |
             _|_     ===  C   [last]              o/ S      ===  C   [last]
             /_\ D    |                            |         |
              |       |                            |         |
GND ----------+-------+---           GND ----------+---------+---
(D: katode opp mot S/L-noden)
```

**Charge pump**: Bruker kondensatorer i stedet for spole og kan gjøre buck, boost og invertering. Den gir lav strøm (< 45 mA i eksempelet) og høy virkningsgrad (98 % i eksempelet). Et eksempel fra labben er MAX233, som dobler 5 V til +10 V og inverterer til −10 V for RS-232 uten ytre kondensatorer (se [kapittel 06](#/kapittel/06-serielle-busser)).

**Støy fra svitsjere**: Utgangsrippel er typisk 10–100 mV ved f_PWM, og det kommer også rippel på forsyningen. Strømmen i spolene stråler støy. Kretser med svake signaler (< 100 µV) eller høy forsterkning må være ekstra forsiktige. Lineære regulatorer er enklere, billigere og mindre støyende, men mindre effektive.

## Slik er det spurt om på eksamen

| År | Oppgave | Format |
| --- | --- | --- |
| 2025 | Q3 «Switching regulator 2» (5 p) | Bygg en boost-regulator med dra og slipp |
| 2024 | Q2 «Boost converter» (7 p) | Dra og slipp. Strøket fra sensuren fordi løsningen var synlig i Inspera (forordet i LF 2024) |
| 2023 | Q4 «Power» (4,5 p) + Q5 «Switching regulator» (3,5 p) | Sant/usant + bygg en buck-regulator |
| 2022 | Q7 «Power 1» (3 p), Q8 «Power 2» (3 p), Q9 «Voltage regulator circuit» (5 p) | Sant/usant + 5 V-regulator med dra og slipp |

**Fasit på dra og slipp-skjemaene** (avhuket i LF):

- **Boost, 2025 Q3**: 3 V inn. Spolen sitter i serie fra inngangen til et knutepunkt. En NPN-transistor går fra knutepunktet til jord og styres av PWM CONTROL. Dioden går fra knutepunktet mot utgangen (anode mot spolen). En elektrolyttkondensator (+ opp) står parallelt med lasten, og utgangen er 5 V.
- **Buck, 2023 Q5**: 12 V inn. Bryteren (SWITCH, styrt av PWM CONTROL) sitter i serie med inngangen. Frihjulsdioden går fra jord opp til knutepunktet etter bryteren (katode mot knutepunktet). Spolen går i serie videre til utgangen, og kondensatoren (+ opp) står parallelt med lasten. Utgangen er 5 V.
- **Lineær 5 V-regulator, 2022 Q9**: 12 V inn med kondensator til jord, LM7805 med pinne 1 = Vin, 3 = Vout og 2 = jord (rett ledning til jord), og kondensator til jord på utgangen. Distraktorene var blant annet SFH485 og MPSA56 tegnet som «regulatorer», dioder, zenerdiode, spole og 3,3 V.

**Sant/usant-utsagn** (2022 Q7–Q8 og 2023 Q4, fasit fra avkrysningen i LF):

- «Lineære regulatorer bruker PWM for å regulere» – usant.
- «Lineære regulatorer støyer mindre enn svitsjeregulatorer» – sant. «Lineære er enkle, billige og lite støyende» – sant.
- «Lineære regulatorer har bedre virkningsgrad enn svitsjeregulatorer» – usant.
- «Shuntregulatorer kan baseres på zenerdiode» – sant. «… på Schottky-diode» – usant.
- «Load regulation er evnen til å holde utgangsspenningen når laststrømmen endres» – sant.
- «Load og line regulation gjelder bare lineære regulatorer» – usant.
- «LDO egner seg for batteri» – sant. «Lav dropout hindrer bruk av LDO på batteri» – usant.
- «LDO er kjent for god virkningsgrad ved høy laststrøm» – usant.
- «Svitsjeregulatorer har rippel på utgangen» – sant. «Svitsjeregulatorer egner seg for batteri» – sant.
- «Boost øker strømmen og senker spenningen» – usant, den øker spenningen.
- «Avkoblingskondensatorer kan sløyfes ved batteridrift» – usant.
- «Buck bør ikke brukes når virkningsgrad er kritisk» – usant.

## Vanlige feil

- Å forveksle buck og boost i skjemaet. I buck sitter bryteren i serie med inngangen og dioden går til jord. I boost sitter spolen i serie med inngangen, bryteren går til jord og dioden går mot utgangen.
- Å tro at LDO alltid er mest effektiv. Ved stort spenningsfall vinner en standardregulator på grunn av jordpinnestrømmen.
- Å glemme at line og load regulation gjelder alle regulatortyper.

> [!eksamen] Eksamensrelevant oppsummering
> - Lineær regulator: enkel, billig og lite støy, men tapet er (Vinn − Vut)·I. LDO tåler liten forskjell mellom inn og ut.
> - Svitsjeregulator: høy virkningsgrad, men rippel på utgangen. Buck senker spenningen, boost øker den.
> - Buck: bryter i serie, frihjulsdiode til jord, spole i serie til utgangen. Boost: spole i serie, bryter til jord, diode mot utgangen.
> - Shuntregulator kan lages med en zenerdiode. Load regulation er evnen til å holde Vut når laststrømmen endres.
> - Avkoblingskondensatorer trengs også med batteri.

## Kilder

Stoffet i kapittelet bygger på disse kildene.

- `Lecture_2_Aug21.pdf` (lysbilde 1–7)
- `Lecture_3_Aug26.pdf` (lysbilde 1–8)
- `Lecture_4_Sep02.pdf` (lysbilde 1–23)
- `Lecture_5_Sep11.pdf` (lysbilde 1)
- `Linear_Reg.pdf` (s. 1–10)
- `Switching_Reg.pdf` (s. 30–40)
- Catsoulis kap. 4–5 (via leselista, boka ligger ikke i Canvas)
- `atmel-2521-avr-hardware-design-considerations_applicationnote_avr042.pdf` (AVR042, også i eldre versjon)
- `Voltage Regulator MC7805.pdf`
- `RS232 Tranceiver MAX233(1).pdf`
- LF med avkrysning og dra og slipp-fasit: `TTK4155-suggested_solution-2022_comment.pdf` (Q7–Q9), `TTK4155-suggested-solution-autumn2023.pdf` (Q4–Q5), `TTK4155_Exam_Dec2025_Solution_comments.pdf` (Q3)
