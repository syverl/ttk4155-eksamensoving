# Ordliste norsk – engelsk

Fagbegrepene er sortert etter tema. Den engelske termen er den du ser i eksamenssett og datablader.

## Generelt og arkitektur

| Norsk | Engelsk | Forklaring |
| --- | --- | --- |
| innvevd (innebygd) system | embedded system | datasystem for en dedikert oppgave i et større system |
| mikrokontroller | microcontroller (MCU) | CPU, minne, I/O og periferi på én brikke |
| system på én brikke | system-on-chip (SoC) | høyt integrert brikke for kraftige enheter |
| enkeltkortdatamaskin | single board computer (SBC) | komplett datamaskin på ett kort |
| instruksjonssyklus | instruction cycle (fetch, decode, execute) | |
| samlebånd | pipelining | overlappende utføring av instruksjoner |
| Harvard- / Von Neumann-arkitektur | Harvard / Von Neumann architecture | separat eller felles program- og dataminne |
| sanntid (hard/myk) | real-time (hard/soft) | |
| vakthund | watchdog timer (WDT) | resetter MCU-en hvis den ikke mates |
| strømstyringsenhet | power management controller (PMC) | slår periferiklokker av og på (ATSAM) |
| inn/ut-pinne | general purpose I/O (GPIO) | |

## Minne og buss

| Norsk | Engelsk |
| --- | --- |
| minnekart | memory map |
| minnekartlagt I/O | memory-mapped I/O (MMIO) |
| adressedekoding (full/delvis) | address decoding (full/partial) |
| brikkevalg | chip select (CS) |
| adresse-latch | address latch, address latch enable (ALE) |
| multiplekset adresse-/databuss | multiplexed address/data bus |
| lese-/skrivestrobe | read/write strobe (/RD, /WR) |
| ventetilstand | wait state |
| busshvile, bussholder | bus keeper |
| aksesstid | access time |
| flyktig / ikke-flyktig minne | volatile / non-volatile memory |

## Avbrudd og timere

| Norsk | Engelsk |
| --- | --- |
| avbrudd | interrupt |
| avbruddsrutine | interrupt service routine (ISR) |
| avbruddsvektor | interrupt vector |
| spørring, aktiv venting | polling, busy waiting |
| teller/tidtaker | timer/counter (T/C) |
| forskalering | prescaler |
| overflyt | overflow (TOV) |
| sammenligningsregister | output compare register (OCR) |
| nullstill ved likhet | clear timer on compare match (CTC) |
| inngangsfangst | input capture (ICP/ICR) |
| pulsbreddemodulasjon | pulse width modulation (PWM) |
| driftssyklus, pulsforhold | duty cycle |
| atomisk tilgang | atomic access |

## Analog og strøm

| Norsk | Engelsk |
| --- | --- |
| A/D-omformer | analog-to-digital converter (ADC) |
| D/A-omformer | digital-to-analog converter (DAC) |
| referansespenning | reference voltage (V_ref) |
| enkeltendet / differensiell | single-ended / differential |
| suksessiv approksimasjon | successive approximation (SAR) |
| spenningsfølger | voltage follower (buffer) |
| lavpassfilter | low-pass filter |
| spenningsregulator | voltage regulator |
| lineær regulator / lavt spenningsfall | linear regulator / low-dropout (LDO) |
| svitsjeregulator, nedomformer, oppomformer | switching regulator, buck, boost |
| frafallsspenning | dropout voltage |
| linje-/lastregulering | line/load regulation |
| rippel | ripple |
| avkoblingskondensator | decoupling capacitor |
| opptrekks-/nedtrekksmotstand | pull-up/pull-down resistor |
| åpen kollektor/drain | open collector/drain |
| tre-tilstandsutgang | tri-state output |
| galvanisk isolasjon | galvanic isolation |

## Kommunikasjon

| Norsk | Engelsk |
| --- | --- |
| synkron / asynkron | synchronous / asynchronous |
| full / halv dupleks | full / half duplex |
| klokkepolaritet / klokkefase | clock polarity (CPOL) / clock phase (CPHA) |
| start-/stoppbetingelse | START/STOP condition (I2C) |
| kvittering | acknowledge (ACK) / not acknowledge (NACK) |
| klokkestrekking | clock stretching |
| balansert / ubalansert linje | balanced / unbalanced (single-ended) line |
| avslutningsmotstand | termination resistor |
| sender-mottaker | transceiver |
| enhetslast | unit load (UL) |
| voldgift | arbitration |
| dominant / recessiv | dominant / recessive |
| bitinnstikking | bit stuffing |
| feilinnesperring | fault confinement |
| sendefeil-/mottaksfeilteller | transmit/receive error counter (TEC/REC) |
| tidskvantum | time quantum (TQ) |
| samplingspunkt | sample point |
| resynkronisering, hoppbredde | resynchronization, sync jump width (SJW) |
| maske og filter | mask and filter (acceptance filtering) |
| postkasse (CAN-buffer i ATSAM) | mailbox |
| enkeltforsøk | one-shot mode |
| vertsmaskin | host |
| endepunkt | endpoint |
| trestjerne-topologi | tiered star topology |
| spredt spektrum | spread spectrum (DSSS, FHSS) |
| kollisjonsdeteksjon | carrier sense multiple access / collision detection (CSMA/CD) |
| lavenergi-vidområdenett | low-power wide-area network (LPWAN) |

## Regulering og aktuatorer

| Norsk | Engelsk |
| --- | --- |
| regulator (P, PI, PID) | controller (P, PI, PID) |
| avvik | error |
| pådrag | control signal/output |
| samplingtid | sampling period (T) |
| integratoroppvikling | integrator windup / anti-windup |
| metning | saturation |
| dødbånd | dead band |
| kvadraturenkoder (inkrementell/absolutt) | quadrature encoder (incremental/absolute) |
| H-bro | H-bridge |
| rask/langsom strømavtaking | fast/slow current decay |
| ladepumpe | charge pump |
| relé, magnetspole | relay, solenoid |
