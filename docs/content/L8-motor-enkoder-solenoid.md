# L8 Øving 8: Motor, enkoder, regulator og solenoid

> [!mal] Læringsmål
> - Forklare hvordan en inkrementell kvadraturenkoder gir posisjon og retning, og lese den med TC2
> - Styre DC-motoren med fart (PWM) og retning gjennom motordriveren
> - Implementere en posisjonsregulator (PI) som kjøres med fast samplingtid fra et timeravbrudd
> - Koble solenoiden trygt via transistor og relé, med diode over spolen

Den siste øvingen styrer racketen. Motoren får posisjonsregulering med tilbakekobling fra enkoderen, og solenoiden slår ballen.

## Enkoderen

- En **inkrementell** enkoder gir firkantpulser når akselen roterer. Inne i den sitter en lysdiode og en fotodetektor med en slisset skive mellom seg. Antall slisser gir oppløsningen.
- Den måler bare **relativ** bevegelse og starter på 0 ved oppstart. En absolutt enkoder gir vinkelen direkte.
- Det er en **kvadraturenkoder**: to kanaler (A og B) som er 90° forskjøvet. Faseforskyvningen viser hvilken vei akselen går.
- På ATSAM3X8E brukes **TC2 i kvadraturdekodermodus**. Telleren `TC_CV` teller opp og ned, og oppsettet gjøres med `TC_BMR` og `TC_CCR`. Kodeoppgave S03 viser hele oppsettet.

## Motoren

Motordriveren tar to signaler fra ATSAM3X8E: **PWM** (fart) og et **digitalt retningssignal**. Labmanualen beskriver A3959 i «phase/enable»-modus, der ENABLE får PWM og PHASE gir retning. Det gjeldende skjoldet bruker DRV8871 med en NOR-port som gjør det samme om til to PWM-innganger, så styringen fra ATSAM er lik (se [T08](#/teori/T08)). Motoren selv virker som et lavpassfilter på PWM-signalet.

Oppkobling: skjoldets 4 mm-kontakter til 12 V-forsyningen og 2 mm-kontaktene til motoren. Først styres motoren direkte fra joysticken (x-aksen til motoren, y-aksen til servoen). Det går, men er vanskelig å spille med.

## Regulatoren

> [!formel] PID, kontinuerlig og diskret
> Kontinuerlig: u = Kp·e + Ki·∫e dt + Kd·de/dt, der e er avviket mellom ønsket og målt posisjon.
>
> Diskret med samplingtid T: u[n] = Kp·e[n] + T·Ki·Σe[i] + (Kd/T)·(e[n] − e[n−1]).

Den diskrete formen krever at **T er kjent og konstant**. Derfor kjøres regulatoren fra et **timeravbrudd**, ikke fra en løkke med delay.

- **Minstekravet** for godkjenning (og for å gå opp til lab-eksamenen) er en **posisjonsregulator** med tilbakekobling fra enkoderen. Velger du fartsregulering, må du likevel også ha posisjonsregulering.
- De fleste bruker **PI**. D-leddet trengs sjelden. Nøyaktig tuning er ikke viktig, men spillet må være spillbart.
- **Friksjon** gir et dødbånd: Ved lav fart når vognen ikke helt fram. I-leddet integrerer avviket og overvinner dette.

```c
/* Egen skisse: PI kjørt fra et timeravbrudd med fast T */
#define T   0.01f            /* 100 Hz */
#define KP  0.8f
#define KI  2.0f

static float integral;

int16_t pi_steg(int32_t onsket, int32_t malt) {
    float e = (float)(onsket - malt);
    integral += T * e;
    if (integral >  500.0f) integral =  500.0f;   /* begrens mot windup */
    if (integral < -500.0f) integral = -500.0f;
    float u = KP * e + KI * integral;
    if (u >  100.0f) u =  100.0f;                 /* pådrag i prosent  */
    if (u < -100.0f) u = -100.0f;
    return (int16_t)u;                            /* fortegn = retning, absoluttverdi = PWM */
}
```

Kodeoppgave C11 er en fullstendig PI-regulator med metning og anti-windup.

## Solenoiden

Solenoiden slår ballen og trenger **12 V**. Den styres med et **relé**, en strømstyrt bryter. Reléet trekker for mye strøm til å drives rett fra en pinne, så en **transistor (MPSA56)** brukes som driver, med 1 kΩ fra pinnen på ATSAM3X8E.

- Spoler kan gi svært høy spenning når strømmen brytes brått (inductive kick). Derfor må det sitte en **diode over spolen**. Lab Lecture 4 sier rett ut at node 2 resetter hvis dioden mangler. En kondensator kan også trengs.
- Test kretsen med 3,3 V inn på motstanden før du kobler til Arduino Due.
- Solenoiden skal få en puls som er akkurat lang nok til å treffe ballen, utløst av en knapp på joysticken.

> [!obs] Strøm og varme
> Solenoid og relé kan trekke mye strøm. Sørg for god avkobling, og vurder egne forsyninger for dem og for den digitale delen. Kondensatorene må tåle spenningen de får, ellers kan de ta fyr. Når skuddet virker, kan solenoidspenningen økes til 16 V, fordi pulsen er kort.

## Typiske feil

- Regulatoren kjøres fra hovedløkka med varierende tid, slik at I- og D-leddet blir feil.
- Ingen begrensning av integratoren, så racketen skyter over (windup).
- Diode over reléspolen mangler, og node 2 resetter.
- Enkoderen gir feil fortegn eller teller én vei, fordi A og B er byttet om eller kvadraturmodus ikke er slått på.

> [!eksamen] Eksamenskobling
> PI/PID og diskretisering har vært gitt i 2022, 2024 og 2025 (nedtrekk og kode), og «hvorfor regulatoren skal kjøres fra et timeravbrudd» var et eget spørsmål (2024 Q12, 2025 Q10). MOTOR DRIVER, PWM+DIR SIGNAL, QUAD. SIGNAL og ENCODER CONNECTOR er blokker for node 2. Se [T08](#/teori/T08) og [T04](#/teori/T04).

## Kilder

- Labmanual 6.1.5 kap. 3.8 (s. 48–50)
- `TTK4155 Lab Lecture 4.pdf` (enkoder i TC2, motordriver, regulator, solenoid)
- `A3959-Datasheet.pdf`, `encoder_re30e.pdf`, `Transistor MPSA56.pdf`
- Motorskjoldet på itk.ntnu.no (DRV8871)
