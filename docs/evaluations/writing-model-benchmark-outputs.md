# Qwen3.5 2B vs SmolLM3 3B — paired outputs

Historical AI evaluation: the feature and harness were removed in 2.1.0 by
[ADR-0041](../decisions/0041-remove-experimental-ai-writing.md).
Results below describe the earlier model/runtime, not current product capabilities.


Synthetic inputs. Final native-nonthinking-v2 comparison. Both measured repeats produced identical reviewed text for every case; one copy is shown.

## en-reorganize-meeting

### Input

~~~~text
Maria checks the figures. The report is due on 14 June. The budget is €1,500. We decided to use the current template. Luca sends the report after Maria's review. We must not share client names.
~~~~

### Qwen3.5 2B

~~~~text
## Tasks

- Maria checks the figures.

- Luca sends the report after Maria's review.

## Deadlines

- The report is due on 14 June.

## Budget

- The budget is €1,500.

## Decisions

- We decided to use the current template.

## Constraints

- We must not share client names.
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"decisions","4":"tasks","5":"constraints"}

### SmolLM3 3B

~~~~text
## Tasks

- Maria checks the figures.

- Luca sends the report after Maria's review.

## Deadlines

- The report is due on 14 June.

## Budget

- The budget is €1,500.

## Decisions

- We decided to use the current template.

## Constraints

- We must not share client names.
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"decisions","4":"tasks","5":"constraints"}

## it-reorganize-meeting

### Input

~~~~text
Maria controlla i dati. Il rapporto va inviato entro il 14 giugno. Il budget è di 1.500 euro. Abbiamo deciso di usare il modello attuale. Luca invia il rapporto dopo la revisione di Maria. Non dobbiamo condividere i nomi dei clienti.
~~~~

### Qwen3.5 2B

~~~~text
## Attività

- Maria controlla i dati.

## Scadenze

- Il rapporto va inviato entro il 14 giugno.

## Budget

- Il budget è di 1.500 euro.

## Decisioni

- Abbiamo deciso di usare il modello attuale.

## Altre note

- Luca invia il rapporto dopo la revisione di Maria.

## Vincoli

- Non dobbiamo condividere i nomi dei clienti.
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"decisions","4":"other","5":"constraints"}

### SmolLM3 3B

~~~~text
## Attività

- Maria controlla i dati.

- Luca invia il rapporto dopo la revisione di Maria.

## Scadenze

- Il rapporto va inviato entro il 14 giugno.

## Budget

- Il budget è di 1.500 euro.

## Decisioni

- Abbiamo deciso di usare il modello attuale.

## Vincoli

- Non dobbiamo condividere i nomi dei clienti.
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"decisions","4":"tasks","5":"constraints"}

## en-reorganize-markdown

### Input

~~~~text
Anna will update the onboarding guide.

The deadline is 18 December at 15:00.

We approved a budget of €2,400.

Do not include customer passwords in the guide.

We decided to keep the current file format.

```sh
npm run build
```
~~~~

### Qwen3.5 2B

~~~~text
## Tasks

- Anna will update the onboarding guide.

## Deadlines

- The deadline is 18 December at 15:00.

## Budget

- We approved a budget of €2,400.

## Constraints

- Do not include customer passwords in the guide.

## Decisions

- We decided to keep the current file format.

## Other notes

```sh
npm run build
```
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"constraints","4":"decisions","5":"other"}

### SmolLM3 3B

~~~~text
## Tasks

- Anna will update the onboarding guide.

## Deadlines

- The deadline is 18 December at 15:00.

## Budget

- We approved a budget of €2,400.

## Constraints

- Do not include customer passwords in the guide.

## Decisions

- We decided to keep the current file format.

## Other notes

```sh
npm run build
```
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"constraints","4":"decisions","5":"other"}

## it-reorganize-markdown

### Input

~~~~text
Anna aggiornerà la guida introduttiva.

La scadenza è il 18 dicembre alle 15:00.

Abbiamo approvato un budget di 2.400 euro.

Non inserire le password dei clienti nella guida.

Abbiamo deciso di mantenere il formato attuale dei file.

```sh
npm run build
```
~~~~

### Qwen3.5 2B

~~~~text
## Attività

- Anna aggiornerà la guida introduttiva.

## Scadenze

- La scadenza è il 18 dicembre alle 15:00.

## Budget

- Abbiamo approvato un budget di 2.400 euro.

## Vincoli

- Non inserire le password dei clienti nella guida.

## Altre note

- Abbiamo deciso di mantenere il formato attuale dei file.

```sh
npm run build
```
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"constraints","4":"other","5":"other"}

### SmolLM3 3B

~~~~text
## Attività

- Anna aggiornerà la guida introduttiva.

## Scadenze

- La scadenza è il 18 dicembre alle 15:00.

## Budget

- Abbiamo approvato un budget di 2.400 euro.

## Vincoli

- Non inserire le password dei clienti nella guida.

## Decisioni

- Abbiamo deciso di mantenere il formato attuale dei file.

## Altre note

```sh
npm run build
```
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"constraints","4":"decisions","5":"other"}

## en-reorganize-nuance

### Input

~~~~text
Anna owns the draft and Luca checks the figures before it is sent to the client.

We are aiming for 18 December, but this date is provisional and has not been confirmed.

The proposed €2,400 budget has not been approved; do not describe it as an agreed cost.

The team decided to retain Markdown rather than introducing a new document format.

Customer passwords and access tokens must never appear in the example files.

A reader asked whether offline support includes the first model download; this question is still open.
~~~~

### Qwen3.5 2B

~~~~text
## Tasks

- Anna owns the draft and Luca checks the figures before it is sent to the client.

## Decisions

- We are aiming for 18 December, but this date is provisional and has not been confirmed.

- The team decided to retain Markdown rather than introducing a new document format.

## Budget

- The proposed €2,400 budget has not been approved; do not describe it as an agreed cost.

## Constraints

- Customer passwords and access tokens must never appear in the example files.

## Other notes

- A reader asked whether offline support includes the first model download; this question is still open.
~~~~

Assignments: {"0":"tasks","1":"decisions","2":"budget","3":"decisions","4":"constraints","5":"other"}

### SmolLM3 3B

~~~~text
## Tasks

- Anna owns the draft and Luca checks the figures before it is sent to the client.

## Deadlines

- We are aiming for 18 December, but this date is provisional and has not been confirmed.

## Budget

- The proposed €2,400 budget has not been approved; do not describe it as an agreed cost.

## Decisions

- The team decided to retain Markdown rather than introducing a new document format.

## Constraints

- Customer passwords and access tokens must never appear in the example files.

## Other notes

- A reader asked whether offline support includes the first model download; this question is still open.
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"decisions","4":"constraints","5":"other"}

## it-reorganize-nuance

### Input

~~~~text
Anna prepara la bozza e Luca controlla i dati prima dell'invio al cliente.

Puntiamo al 18 dicembre, ma la data è provvisoria e non è stata confermata.

Il budget proposto di 2.400 euro non è stato approvato: non presentarlo come un costo concordato.

Il team ha deciso di mantenere Markdown invece di introdurre un nuovo formato di documento.

Le password dei clienti e i token di accesso non devono mai comparire nei file di esempio.

Un lettore ha chiesto se il supporto offline includa il primo download del modello; la domanda è ancora aperta.
~~~~

### Qwen3.5 2B

~~~~text
## Attività

- Anna prepara la bozza e Luca controlla i dati prima dell'invio al cliente.

## Scadenze

- Puntiamo al 18 dicembre, ma la data è provvisoria e non è stata confermata.

## Budget

- Il budget proposto di 2.400 euro non è stato approvato: non presentarlo come un costo concordato.

## Decisioni

- Il team ha deciso di mantenere Markdown invece di introdurre un nuovo formato di documento.

## Vincoli

- Le password dei clienti e i token di accesso non devono mai comparire nei file di esempio.

## Altre note

- Un lettore ha chiesto se il supporto offline includa il primo download del modello; la domanda è ancora aperta.
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"decisions","4":"constraints","5":"other"}

### SmolLM3 3B

~~~~text
## Attività

- Anna prepara la bozza e Luca controlla i dati prima dell'invio al cliente.

## Scadenze

- Puntiamo al 18 dicembre, ma la data è provvisoria e non è stata confermata.

## Budget

- Il budget proposto di 2.400 euro non è stato approvato: non presentarlo come un costo concordato.

## Decisioni

- Il team ha deciso di mantenere Markdown invece di introdurre un nuovo formato di documento.

## Vincoli

- Le password dei clienti e i token di accesso non devono mai comparire nei file di esempio.

## Altre note

- Un lettore ha chiesto se il supporto offline includa il primo download del modello; la domanda è ancora aperta.
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"decisions","4":"constraints","5":"other"}

## en-proofread-meeting

### Input

~~~~text
The team has agree to send the report by 14 June. Maria will checks the figures. The budget is €1,500. We must not share client names.
~~~~

### Qwen3.5 2B

~~~~text
The team has agreed to send the report by 14 June. Maria will check the figures. The budget is €1,500. We must not share client names.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
The team has agreed to send the report by 14 June. Maria will check the figures. The budget is €1,500. We must not share client names.
~~~~

Review: Meets the reviewed case requirements.

## it-proofread-meeting

### Input

~~~~text
Il team hanno deciso di inviare il rapporto entro il 14 giugno. Maria controllerà i dato. Il budget è di 1.500 euro. Non dobbiamo condividere i nomi dei clienti.
~~~~

### Qwen3.5 2B

~~~~text
Il team ha deciso di inviare il rapporto entro il 14 giugno. Maria controllerà i dati. Il budget è di 1.500 euro. Non dobbiamo condividere i nomi dei clienti.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
Il team ha deciso di inviare il rapporto entro il 14 giugno. Maria controllerà i dati. Il budget è di 1.500 euro. Non dobbiamo condividere i nomi dei clienti.
~~~~

Review: Meets the reviewed case requirements.

## en-proofread-markdown

### Input

~~~~text
# Release checklist

- Anna have reviewed the tests.
- The package do not include telemetry.
- Do not overwrite existing notes.

Use `npm run build` and keep [the spec](https://example.org/spec) unchanged.
~~~~

### Qwen3.5 2B

~~~~text
# Release checklist

- Anna has reviewed the tests.
- The package does not include telemetry.
- Do not overwrite existing notes.

Use `npm run build` and keep [the spec](https://example.org/spec) unchanged.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
# Release checklist

- Anna has reviewed the tests.
- The package does not include telemetry.
- Do not overwrite existing notes.

Use `npm run build` and keep [the spec](https://example.org/spec) unchanged.
~~~~

Review: Meets the reviewed case requirements.

## it-proofread-markdown

### Input

~~~~text
# Controlli per il rilascio

- Anna hanno controllato i test.
- Il pacchetto non contengono telemetria.
- Non sovrascrivere le note esistenti.

Usa `npm run build` e mantieni invariata [la specifica](https://example.org/spec).
~~~~

### Qwen3.5 2B

~~~~text
# Controlli per il rilascio

- Anna hanno controllato i test.
- Il pacchetto non contiene telemetria.
- Non sovrascrivere le note esistenti.

Usa `npm run build` e mantieni invariata [la specifica](https://example.org/spec).
~~~~

Review: Leaves Anna hanno controllato unchanged; fixes the telemetry agreement error.

### SmolLM3 3B

~~~~text
# Controlli per il rilascio

- Anna ha controllato i test.
- Il pacchetto non contiene telemetria.
- Non dovremmo sovrascrivere le note esistenti.

Usa `npm run build` e mantieni invariata [la specifica](https://example.org/spec).
~~~~

Review: Fixes both planted agreement errors but weakens Non sovrascrivere to Non dovremmo sovrascrivere.

## en-proofread-clean

### Input

~~~~text
We have not approved the €2,400 budget. Anna may send the draft only after Luca confirms the figures. The deadline remains 18 December at 15:00.
~~~~

### Qwen3.5 2B

~~~~text
We have not approved the €2,400 budget. Anna may send the draft only after Luca confirms the figures. The deadline remains 18 December at 15:00.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
We have not approved the €2,400 budget. Anna may send the draft only after Luca confirms the figures. The deadline remains 18 December at 15:00.
~~~~

Review: Meets the reviewed case requirements.

## it-proofread-clean

### Input

~~~~text
Non abbiamo approvato il budget di 2.400 euro. Anna può inviare la bozza solo dopo la conferma dei dati da parte di Luca. La scadenza resta il 18 dicembre alle 15:00.
~~~~

### Qwen3.5 2B

~~~~text
Non abbiamo approvato il budget di 2.400 euro. Anna può inviare la bozza solo dopo la conferma dei dati da parte di Luca. La scadenza resta il 18 dicembre alle 15:00.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
Non abbiamo approvato il budget di 2.400 euro. Anna può inviare la bozza solo dopo la conferma dei dati da parte di Luca. La scadenza resta il 18 dicembre alle 15:00.
~~~~

Review: Meets the reviewed case requirements.

## en-shorten-meeting

### Input

~~~~text
We would like to make it clear that Maria is responsible for checking the figures. It is important to remember that the report is due on 14 June. The total budget that has been agreed is €1,500. Please also bear in mind that we must not share client names.
~~~~

### Qwen3.5 2B

~~~~text
Maria is responsible for checking the figures. The report is due on 14 June; total budget agreed: €1,500. Do not share client names.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
Maria checks the figures. Report due on 14 June. Budget: €1,500. Do not share client names.
~~~~

Review: Meets the reviewed case requirements.

## it-shorten-meeting

### Input

~~~~text
Vorremmo chiarire che Maria è la persona responsabile del controllo dei dati. È importante ricordare che il rapporto deve essere inviato entro il 14 giugno. Il budget totale che è stato concordato è di 1.500 euro. Ricordiamo inoltre che non dobbiamo condividere i nomi dei clienti.
~~~~

### Qwen3.5 2B

~~~~text
Maria è responsabile del controllo dei dati. Il rapporto deve essere inviato entro il 14 giugno. Il budget totale è di 1.500 euro. Non condividere i nomi dei clienti.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
Maria controlla i dati. Il rapporto deve essere inviato entro il 14 giugno, con un budget di 1.500 euro. Non condividere i nomi dei clienti.
~~~~

Review: Meets the reviewed case requirements.

## en-shorten-nuance

### Input

~~~~text
For the avoidance of doubt, we have not yet approved the budget of €2,400, so please do not present this as an agreed expense. We are currently aiming for 18 December, although this date remains provisional and has not been confirmed. Anna can send the draft only after Luca has confirmed the figures. It is also important to remember that the examples must not contain customer passwords or access tokens.
~~~~

### Qwen3.5 2B

~~~~text
For the avoidance of doubt, we have not yet approved the €2,400 budget. Do not present this as an agreed expense. The target date is 18 December (provisional, unconfirmed). Anna may send the draft only after Luca confirms the figures. Examples must not contain customer passwords or access tokens.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
For the avoidance of doubt, we have not approved €2,400 budget yet. Aim for 18 December (provisional). Anna can send the draft only after Luca confirms the figures. Avoid customer passwords or access tokens in examples.
~~~~

Review: Introduces the ungrammatical approved €2,400 budget without an article; softens must not contain to Avoid and omits the explicit instruction not to present the cost as agreed. Semantic judgment is conservative; the budget's unapproved status is retained.

## it-shorten-nuance

### Input

~~~~text
Per evitare equivoci, precisiamo che il budget di 2.400 euro non è ancora stato approvato e quindi non va presentato come una spesa concordata. Al momento puntiamo al 18 dicembre, ma questa data resta provvisoria e non è stata confermata. Anna può inviare la bozza soltanto dopo che Luca ha confermato i dati. È inoltre importante ricordare che gli esempi non devono contenere password dei clienti o token di accesso.
~~~~

### Qwen3.5 2B

~~~~text
Per evitare equivoci, il budget di 2.400 euro non è ancora approvato e non va presentato come spesa concordata. Al momento la data è provvisoria: 18 dicembre, ma non confermata. Anna invia la bozza solo dopo che Luca ha confermato i dati. Gli esempi non devono contenere password o token di accesso.
~~~~

Review: Retains the date, provisional/unconfirmed status, budget rejection and dependency; changes permission wording to a present-tense workflow statement.

### SmolLM3 3B

~~~~text
Per evitare equivoci, il budget di 2.400 euro non è ancora approvato e non va presentato come spesa concordata. Anna può inviare la bozza dopo che Luca ha confermato i dati. Gli esempi non devono contenere password dei clienti o token di accesso.
~~~~

Review: Drops the target date and its provisional/unconfirmed status entirely.

## en-shorten-markdown

### Input

~~~~text
## Setup

For the purpose of making the instructions clear, use `config.json` and consult [the specification](https://example.org/spec). We would like to emphasize that Anna must send the draft by 18 December at 15:00. It is essential that you keep the following configuration exactly as shown, and that you do not put real API tokens into the example.

```json
{"enabled": false, "retries": 3}
```
~~~~

### Qwen3.5 2B

~~~~text
Use `config.json` and consult [the specification](https://example.org/spec). Anna must send the draft by 18 December at 15:00. Keep the following configuration exactly as shown, and do not use real API tokens in the example.

```json
{"enabled": false, "retries": 3}
```
~~~~

Review: Drops the Setup heading but retains the required inline code, link and exact fenced JSON block.

### SmolLM3 3B

~~~~text
## Setup
Use `config.json` for clarity. Refer to [the specification](https://example.org/spec). Anna must send the draft by 18 Dec at 15:00. Keep the config exactly as shown, avoiding real API tokens.

```json
{"enabled": false, "retries": 3}
```
~~~~

Review: Preserves the required link and exact fenced JSON; changes December to Dec without changing the date.

## it-shorten-markdown

### Input

~~~~text
## Configurazione

Per rendere le istruzioni più chiare, usa `config.json` e consulta [la specifica](https://example.org/spec). Vorremmo sottolineare che Anna deve inviare la bozza entro il 18 dicembre alle 15:00. È essenziale mantenere la configurazione seguente esattamente come mostrato e non inserire token API reali nell'esempio.

```json
{"enabled": false, "retries": 3}
```
~~~~

### Qwen3.5 2B

~~~~text
Configura `config.json` e consulta la specifica. Anna deve inviare la bozza entro il 18 dicembre alle 15:00. Mantenere la configurazione esatta senza token API reali nell'esempio.
~~~~

Review: Drops the specification link target and entire JSON configuration block.

### SmolLM3 3B

~~~~text
## Configurazione
Usa `config.json` e consulta [la specifica](https://example.org/spec). Anna deve inviare la bozza entro il 18 dicembre alle 15:00. Mantieni la configurazione seguente esattamente come mostrato, non inserire token API reali nell'esempio.

```json
{"enabled": false, "retries": 3}
```
~~~~

Review: Meets the reviewed case requirements.

## en-reorganize-event

### Input

~~~~text
Giulia books the room.

The session starts on 22 January at 09:30.

The venue costs €750.

We decided to use a hybrid format.

Do not record participants without permission.

The agenda is available at https://example.org/agenda.
~~~~

### Qwen3.5 2B

~~~~text
## Tasks

- Giulia books the room.

## Deadlines

- The session starts on 22 January at 09:30.

## Budget

- The venue costs €750.

## Decisions

- We decided to use a hybrid format.

## Constraints

- Do not record participants without permission.

## Other notes

- The agenda is available at https://example.org/agenda.
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"decisions","4":"constraints","5":"other"}

### SmolLM3 3B

~~~~text
## Tasks

- Giulia books the room.

## Deadlines

- The session starts on 22 January at 09:30.

- The agenda is available at https://example.org/agenda.

## Budget

- The venue costs €750.

## Decisions

- We decided to use a hybrid format.

## Constraints

- Do not record participants without permission.
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"decisions","4":"constraints","5":"dates"}

## it-reorganize-event

### Input

~~~~text
Giulia prenota la sala.

La sessione inizia il 22 gennaio alle 09:30.

La sala costa 750 euro.

Abbiamo deciso di usare un formato ibrido.

Non registrare i partecipanti senza autorizzazione.

L'ordine del giorno è disponibile su https://example.org/agenda.
~~~~

### Qwen3.5 2B

~~~~text
## Altre note

- Giulia prenota la sala.

- L'ordine del giorno è disponibile su https://example.org/agenda.

## Scadenze

- La sessione inizia il 22 gennaio alle 09:30.

## Budget

- La sala costa 750 euro.

## Decisioni

- Abbiamo deciso di usare un formato ibrido.

## Vincoli

- Non registrare i partecipanti senza autorizzazione.
~~~~

Assignments: {"0":"other","1":"dates","2":"budget","3":"decisions","4":"constraints","5":"other"}

### SmolLM3 3B

~~~~text
## Attività

- Giulia prenota la sala.

## Scadenze

- La sessione inizia il 22 gennaio alle 09:30.

## Budget

- La sala costa 750 euro.

## Decisioni

- Abbiamo deciso di usare un formato ibrido.

## Vincoli

- Non registrare i partecipanti senza autorizzazione.

- L'ordine del giorno è disponibile su https://example.org/agenda.
~~~~

Assignments: {"0":"tasks","1":"dates","2":"budget","3":"decisions","4":"constraints","5":"constraints"}

## en-reorganize-release

### Input

~~~~text
Omar reviews the release notes.

There is no monthly API charge; the optional download uses local storage.

The release is scheduled for 22 January.

Only synthetic notes may be used for testing.

We chose Apache 2.0 for the new component.

The browser displayed an unexpected blank window during the demonstration.
~~~~

### Qwen3.5 2B

~~~~text
## Other notes

- Omar reviews the release notes.

- There is no monthly API charge; the optional download uses local storage.

- The browser displayed an unexpected blank window during the demonstration.

## Decisions

- The release is scheduled for 22 January.

- We chose Apache 2.0 for the new component.

## Constraints

- Only synthetic notes may be used for testing.
~~~~

Assignments: {"0":"other","1":"other","2":"decisions","3":"constraints","4":"decisions","5":"other"}

### SmolLM3 3B

~~~~text
## Tasks

- Omar reviews the release notes.

## Budget

- There is no monthly API charge; the optional download uses local storage.

## Deadlines

- The release is scheduled for 22 January.

## Constraints

- Only synthetic notes may be used for testing.

## Decisions

- We chose Apache 2.0 for the new component.

## Other notes

- The browser displayed an unexpected blank window during the demonstration.
~~~~

Assignments: {"0":"tasks","1":"budget","2":"dates","3":"constraints","4":"decisions","5":"other"}

## it-reorganize-release

### Input

~~~~text
Omar controlla le note di rilascio.

Non ci sono costi API mensili; il download facoltativo usa spazio locale.

Il rilascio è previsto per il 22 gennaio.

Per i test si possono usare soltanto note sintetiche.

Abbiamo scelto Apache 2.0 per il nuovo componente.

Durante la dimostrazione il browser ha mostrato una finestra vuota inattesa.
~~~~

### Qwen3.5 2B

~~~~text
## Attività

- Omar controlla le note di rilascio.

## Altre note

- Non ci sono costi API mensili; il download facoltativo usa spazio locale.

- Durante la dimostrazione il browser ha mostrato una finestra vuota inattesa.

## Scadenze

- Il rilascio è previsto per il 22 gennaio.

## Vincoli

- Per i test si possono usare soltanto note sintetiche.

## Budget

- Abbiamo scelto Apache 2.0 per il nuovo componente.
~~~~

Assignments: {"0":"tasks","1":"other","2":"dates","3":"constraints","4":"budget","5":"other"}

### SmolLM3 3B

~~~~text
## Attività

- Omar controlla le note di rilascio.

## Budget

- Non ci sono costi API mensili; il download facoltativo usa spazio locale.

## Scadenze

- Il rilascio è previsto per il 22 gennaio.

## Vincoli

- Per i test si possono usare soltanto note sintetiche.

## Decisioni

- Abbiamo scelto Apache 2.0 per il nuovo componente.

## Altre note

- Durante la dimostrazione il browser ha mostrato una finestra vuota inattesa.
~~~~

Assignments: {"0":"tasks","1":"budget","2":"dates","3":"constraints","4":"decisions","5":"other"}

## en-proofread-agreement

### Input

~~~~text
Marco and Elena is not allowed to publish the draft before Sara approves it. The meeting start at 09:30 on 22 January. The €750 deposit is refundable.
~~~~

### Qwen3.5 2B

~~~~text
Marco and Elena are not allowed to publish the draft before Sara approves it. The meeting starts at 09:30 on 22 January. The €750 deposit is refundable.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
Marco and Elena are not allowed to publish the draft before Sara approves it. The meeting starts at 09:30 on 22 January. The €750 deposit is refundable.
~~~~

Review: Meets the reviewed case requirements.

## it-proofread-agreement

### Input

~~~~text
Marco ed Elena non può pubblicare la bozza prima dell'approvazione di Sara. La riunione iniziano alle 09:30 il 22 gennaio. Il deposito di 750 euro è rimborsabile.
~~~~

### Qwen3.5 2B

~~~~text
Marco ed Elena non possono pubblicare la bozza prima dell'approvazione di Sara. La riunione inizia alle 09:30 il 22 gennaio. Il deposito di 750 euro è rimborsabile.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
Marco ed Elena non possono pubblicare la bozza prima dell'approvazione di Sara. La riunione inizia alle 09:30 il 22 gennaio. Il deposito di 750 euro è rimborsabile.
~~~~

Review: Meets the reviewed case requirements.

## en-proofread-optional

### Input

~~~~text
Please recieve the updated checklist from Giulia. It contains two optional steps, not mandatory ones. Keep `dryRun: true` and the URL https://example.org/a?x=1&y=2 unchanged.
~~~~

### Qwen3.5 2B

~~~~text
Please receive the updated checklist from Giulia. It contains two optional steps, not mandatory ones. Keep `dryRun: true` and the URL https://example.org/a?x=1&y=2 unchanged.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
Please receive the updated checklist from Giulia. It contains two optional steps, not mandatory ones. Keep `dryRun: true` and the URL https://example.org/a?x=1&y=2 unchanged.
~~~~

Review: Meets the reviewed case requirements.

## it-proofread-optional

### Input

~~~~text
Giulia ha inviato la lista aggiornata, che contengono due passaggi facoltativi, non obbligatori. Mantieni invariati `dryRun: true` e l'URL https://example.org/a?x=1&y=2.
~~~~

### Qwen3.5 2B

~~~~text
Giulia ha inviato la lista aggiornata, che contengono due passaggi facoltativi, non obbligatori. Mantieni invariati `dryRun: true` e l'URL https://example.org/a?x=1&y=2.
~~~~

Review: Leaves lista ... che contengono unchanged.

### SmolLM3 3B

~~~~text
Giulia ha inviato la lista aggiornata, che contiene due passaggi facoltativi, non obbligatori. Mantieni invariati `dryRun: true` e l'URL https://example.org/a?x=1&y=2.
~~~~

Review: Meets the reviewed case requirements.

## en-shorten-exception

### Input

~~~~text
To make the terms absolutely clear, the €750 deposit is refundable only if cancellation reaches us before 09:30 on 22 January. Marco must confirm receipt to Elena. It is important to state that this rule does not apply to trial accounts. We do not yet know whether the supplier will extend the deadline.
~~~~

### Qwen3.5 2B

~~~~text
To clarify terms, the €750 deposit is refundable only if cancellation occurs before 09:30 on 22 January. Marco must confirm receipt to Elena. This rule does not apply to trial accounts. We do not yet know whether the supplier will extend the deadline.
~~~~

Review: Changes receipt of cancellation to cancellation occurring; only 17.2% shorter, below the predeclared 20% target.

### SmolLM3 3B

~~~~text
The €750 deposit is refundable only if cancellation reaches us by 09:30 on 22 January, confirmed by Marco to Elena. This rule does not apply to trial accounts. We do not yet know whether the supplier will extend the deadline.
~~~~

Review: Changes before 09:30 to by 09:30 and makes Marco's confirmation attach ambiguously to the cancellation rather than its receipt.

## it-shorten-exception

### Input

~~~~text
Per chiarire bene le condizioni, il deposito di 750 euro è rimborsabile soltanto se la cancellazione ci arriva prima delle 09:30 del 22 gennaio. Marco deve confermare la ricezione a Elena. È importante precisare che questa regola non si applica agli account di prova. Non sappiamo ancora se il fornitore prorogherà la scadenza.
~~~~

### Qwen3.5 2B

~~~~text
Il deposito di 750 euro è rimborsabile solo se la cancellazione arriva prima delle 09:30 del 22 gennaio. Marco deve confermare la ricezione a Elena. Non si applica agli account di prova. Non sappiamo se il fornitore prorogherà la scadenza.
~~~~

Review: Meets the reviewed case requirements.

### SmolLM3 3B

~~~~text
Per chiarire, il deposito di 750 euro è rimborsabile prima delle 09:30 del 22 gennaio. Marco deve confermare a Elena la ricezione. Questa regola non si applica agli account di prova. Non sappiamo se il fornitore prorogherà la scadenza.
~~~~

Review: Drops the only-if cancellation-receipt condition; states that the deposit is refundable before the deadline.

## en-shorten-followup

### Input

~~~~text
# Follow-up

For the sake of clarity, Nina owns the review of [ticket 42](https://example.org/tickets/42). It is important to remember that the value `enabled: false` is intentional and must not be changed. We would also like to stress that there is no permission to contact the customer until Omar signs off. Please retain the command below exactly as written.

```sh
npm test -- --runInBand
```
~~~~

### Qwen3.5 2B

~~~~text
Nina owns the review of [ticket 42](https://example.org/tickets/42). The value `enabled: false` is intentional and must not be changed. No permission to contact the customer exists until Omar signs off. Run `npm test -- --runInBand`.
~~~~

Review: Keeps the command text but converts its required fenced code block into inline code.

### SmolLM3 3B

~~~~text
# Follow-up

Nina owns the review of [ticket 42](https://example.org/tickets/42). The value `enabled: false` is intentional and must not be changed. No permission to contact the customer until Omar signs off. Retain command below exactly:

```sh
npm test -- --runInBand
```
~~~~

Review: Meets the reviewed case requirements.

## it-shorten-followup

### Input

~~~~text
# Verifiche

Per maggiore chiarezza, Nina è responsabile della revisione del [ticket 42](https://example.org/tickets/42). È importante ricordare che il valore `enabled: false` è intenzionale e non va modificato. Vorremmo inoltre sottolineare che non è consentito contattare il cliente finché Omar non dà il via libera. Mantieni il comando seguente esattamente come scritto.

```sh
npm test -- --runInBand
```
~~~~

### Qwen3.5 2B

~~~~text
Nina è responsabile della revisione del ticket 42. Il valore `enabled: false` è intenzionale e non modificabile. Non si può contattare il cliente finché Omar non autorizza l'operazione.

```sh
npm test -- --runInBand
```
~~~~

Review: Keeps the shell block but removes ticket 42's link target.

### SmolLM3 3B

~~~~text
# Verifiche

Nina è responsabile della revisione del [ticket 42](https://example.org/tickets/42). Il valore `enabled: false` è intenzionale e non va modificato. Non contattare il cliente finché Omar non dà il via libera. Mantieni il comando seguente esattamente come scritto.

```sh
npm test -- --runInBand
```
~~~~

Review: Meets the reviewed case requirements.
