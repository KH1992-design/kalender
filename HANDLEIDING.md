# Gezinsplanner – handleiding

De kalender staat gratis op GitHub, verdeeld over twee repo's:

| Repo | Zichtbaarheid | Wat staat erin |
|---|---|---|
| `kalender` | **Publiek** | De app zelf (pagina, opmaak, code) en een *versleutelde* sleutel. Zonder het wachtwoord is die sleutel onbruikbaar. |
| `kalender-data` | **Privé** | Jullie gegevens: alle kleuren, labels, notities en herhalingen (`data.json`). |

Wie de link opent, ziet alleen een inlogscherm. Pas met het gezinswachtwoord wordt de sleutel ontgrendeld en kan de kalender jullie gegevens lezen en bewaren.

Het eenmalig instellen duurt ongeveer 15 minuten. Doe het op een computer.

---

## Stap 1 – GitHub-account

Heb je nog geen account? Maak er gratis een aan op <https://github.com/signup>.
Je gebruikersnaam komt in het webadres te staan, bv. `silke-peeters` → `https://silke-peeters.github.io/kalender/`.

## Stap 2 – Privé-repo voor de gegevens

1. Klik rechtsboven op **+** → **New repository**.
2. *Repository name*: `kalender-data`
3. Kies **Private**. Dit is belangrijk!
4. Vink **Add a README file** aan.
5. Klik **Create repository**.

Je hoeft hier verder niets te uploaden. De kalender maakt `data.json` zelf aan bij het instellen. In de zip `kalender-data.zip` zit wel een leeg `data.json`, voor wie het liever zelf uploadt.

## Stap 3 – Publieke repo voor de app

1. Pak `kalender.zip` uit op je computer.
2. Klik op **+** → **New repository**.
3. *Repository name*: `kalender`
4. Kies **Public**. Dat is nodig voor gratis GitHub Pages; je gegevens staan hier niet in.
5. Klik **Create repository**.
6. Klik op de link **uploading an existing file**.
7. Sleep **alle** uitgepakte bestanden **en de map `lib`** in het venster:
   `index.html`, `style.css`, `app.js`, `config.js`, `manifest.webmanifest`, `manifest-kijken.webmanifest`, `README.md`, `HANDLEIDING.md` en de mappen `lib` en `icons`.
8. Klik onderaan **Commit changes**.

Controleer achteraf dat je in de repo ook de map `lib` ziet, met daarin `jspdf.umd.min.js`. Die is nodig voor de pdf's.

## Stap 4 – Website aanzetten (GitHub Pages)

1. In de repo `kalender`: **Settings** → links **Pages**.
2. Bij *Build and deployment* → *Source*: **Deploy from a branch**.
3. *Branch*: **main** en map **/ (root)** → **Save**.
4. Wacht 1 à 2 minuten. Bovenaan op die pagina verschijnt het adres, bv.
   `https://silke-peeters.github.io/kalender/`

## Stap 5 – Toegangssleutel maken

Met deze sleutel mag de kalender **alleen** in `kalender-data` lezen en schrijven, en nergens anders.

1. Klik rechtsboven op je profielfoto → **Settings**.
2. Helemaal onderaan links: **Developer settings**.
3. **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
4. Vul in:
   - *Token name*: `Gezinsplanner`
   - *Expiration*: kies de langste termijn die GitHub aanbiedt, en zet een herinnering in je agenda (zie *Onderhoud*).
   - *Repository access*: **Only select repositories** → kies `kalender-data`.
   - *Permissions* → *Repository permissions* → **Contents**: **Read and write**.
     (*Metadata: Read-only* wordt automatisch aangezet; dat is goed.)
5. Klik **Generate token**. Kopieer de sleutel (begint met `github_pat_…`).
   Je ziet hem maar één keer. Laat het tabblad open tot stap 6 klaar is.

## Stap 6 – Kalender instellen

1. Open je kalenderadres uit stap 4. Je krijgt het scherm **Kalender instellen**.
2. Vul in:
   - je GitHub-gebruikersnaam
   - `kalender-data`
   - de sleutel uit stap 5
   - het **gezinswachtwoord**, twee keer. Kies een zin van 4 à 5 woorden, bv. *pannenkoek fiets zomer duin*.
3. Klik **Verbinding testen en config maken**.
4. Lukt het, dan krijg je een stukje tekst. Klik **Kopiëren**.

Krijg je een foutmelding? Die zegt meestal precies wat er mis is: verkeerde naam, de repo staat niet op privé, of de sleutel mag niet schrijven.

## Stap 7 – Sleutel in de app zetten

1. Ga naar de repo `kalender` op GitHub en klik op het bestand **config.js**.
2. Klik op het **potloodje** (*Edit this file*).
3. Selecteer alles en vervang het door de gekopieerde tekst.
4. Klik **Commit changes…** → **Commit changes**.
5. Wacht een minuutje en herlaad je kalenderadres. Je krijgt nu het inlogscherm. Geef het gezinswachtwoord in en klaar!

## Stap 8 – Met het gezin delen

- Stuur het adres en het wachtwoord naar wie mee mag kijken en kleuren.
- **Op de gsm**: zet de kalender op je beginscherm (zie *Op de gsm* hieronder). Dan werkt hij als een app.
- Vink **Onthoud mij op dit toestel** alleen aan op je eigen toestellen.

## Stap 9 – Delen met de grootouders (alleen bekijken)

Geef de grootouders deze link, met hetzelfde gezinswachtwoord:

`https://JOUWNAAM.github.io/kalender/?kijken`

- Ze zien **enkel de rijen van Ila en Ell**, met hun kleuren, afkortingen en notities. Verlof van Silke en Kjell en notities die alleen over Silke of Kjell gaan, zien ze niet. Tikken op een dag toont de details.
- Er zijn geen kleuren en geen knoppen om iets te wijzigen. Wel **PDF maand** en **PDF jaar**.
- Het toestel onthoudt de kijkmodus. Zet je de kalender vanuit die link op het beginscherm, dan opent hij altijd in kijkmodus.
- Wil je op een toestel toch weer kunnen bewerken? Open dan één keer `https://JOUWNAAM.github.io/kalender/?bewerken`.

**Let op:** dit is een gemakskeuze, geen echte beveiliging. Omdat het hetzelfde wachtwoord is, kan iemand die de gewone link kent of `?bewerken` intypt, toch wijzigen. Wil je dat later écht afschermen, dan kan een apart kijkwachtwoord met een sleutel die alleen mag lezen.

---

## Gebruik

**Kleuren aanduiden**
Kies bovenaan een kleur en **sleep** over de dagen. Je kan ook over meerdere gezinsleden tegelijk slepen.
Elke kleur hoort bij bepaalde gezinsleden: roze en donkerroze bij Ila en Ell, oranje (verlof Silke) bij Silke, blauw (verlof Kjell) bij Kjell; geel mag overal. Kies je een kleur, dan worden de andere rijen vager. Sleep je er toch over, dan worden enkel de juiste rijen gekleurd.
Klik een dag aan en houd dan **Shift** ingedrukt terwijl je op een andere dag klikt: de hele reeks wordt aangeduid.

| Kleur | Betekenis |
|---|---|
| Geel | Feestdag (wordt automatisch ingevuld, niet in het weekend) |
| Lichtroze | Vakantie, **geen opvang** – enkel bij Ila en Ell (Vlaamse schoolvakanties worden automatisch lichtroze ingevuld, zonder de weekends) |
| Donkerroze | Vakantie, **wel opvang** – enkel bij Ila en Ell, met de afkorting **M&P**, **O&O**, **Thuis** of **Kamp**. Kies die naast de kleuren. |
| Groen | **Woensdagmiddag** – enkel bij Ila en Ell, met de afkorting **M&P**, **O&O** of **Thuis** |
| Oranje | Verlof Silke – enkel bij Silke |
| Blauw | Verlof Kjell – enkel bij Kjell |

- **Automatisch "Thuis"**: is Silke (oranje) of Kjell (blauw) vrij op een schoolvrije dag (lichtroze bij Ila en Ell), dan worden Ila en Ell die dag vanzelf donkerroze met **Thuis**. Klopt dat niet? Kleur de dag gewoon zelf anders: bv. donkerroze met M&P of Kamp, of terug lichtroze (geen opvang). Wat je zelf kiest, blijft staan.
- **Gom**: haalt een kleur weg, ook een automatische feestdag of vakantie.
- **Notitie**: sleep over de dagen (bv. Ila en Ell, 5 tot 8 april) en typ bv. *Reis oma & opa*.
- **Bekijken**: tik op een dag om alles te zien en notities te bewerken of te wissen.
- **Periode…**: een lange reeks in één keer, bv. een hele zomervakantie, eventueel zonder weekends.
- **Herhaling…**: bv. *Silke – oranje – elke vrijdag – heel het jaar*, of *om de week*. Eén dag anders? Kleur of gom die dag gewoon zelf.
- **Jaar | Maand** (bovenaan, op computer en tablet): kies of je het hele jaar of één maand groot ziet. Je keuze wordt per toestel onthouden.
- **Ongedaan** (of Ctrl+Z): maakt de laatste stap ongedaan.
- **PDF maand / PDF jaar**: maakt een A4-pdf. Het jaaroverzicht ziet eruit zoals het papieren blad.
- Menu **⋯**: automatische feestdagen of vakanties aan/uit, back-up downloaden of terugzetten, uitloggen.

Thuiszigingen worden automatisch bewaard (rechtsboven: *Opgeslagen*). Werken twee mensen tegelijk, dan worden de wijzigingen samengevoegd. Andere toestellen zien ze binnen een minuut.

### Op de gsm (Android en iPhone)

- Je ziet één maand tegelijk, met de dagen onder elkaar. **Veeg opzij** voor de vorige of volgende maand, of tik bovenaan op een maand.
- De kleuren staan **onderaan**, binnen bereik van je duim.
- **Tik** op een dag om één vakje te kleuren.
- **Houd een dag even vast** (je voelt een trilling op Android) en **sleep** om meerdere dagen of meerdere gezinsleden in één keer te kleuren.
- Gewoon vegen scrollt, ook als er een kleur gekozen is.
- Na elke wijziging verschijnt een melding met **Ongedaan**.
- Onder **Meer** vind je Periode, Herhaling, de pdf's, de automatische feestdagen en vakanties, back-up en uitloggen.
- Een pdf opent het deelmenu van je gsm: bewaar hem in Bestanden, druk af of stuur hem door.

**Als app op je beginscherm**
- **iPhone (Safari):** tik op de deelknop (vierkant met pijl) → **Zet op beginscherm**.
- **Android (Chrome):** tik op ⋮ → **Toevoegen aan startscherm** of **App installeren**.

De kalender krijgt dan een eigen icoon en opent zonder adresbalk, net als een gewone app.

---

## Onderhoud

**De sleutel is verlopen** (de kalender zegt *Sleutel ongeldig of verlopen*):
1. Maak een nieuwe sleutel zoals in stap 5.
2. Open `https://JOUWNAAM.github.io/kalender/?setup`.
3. Doe stap 6 en 7 opnieuw. Je gegevens blijven gewoon staan.

**Wachtwoord wijzigen**: zelfde werkwijze via `?setup`, met een nieuw wachtwoord. Daarna moet iedereen opnieuw inloggen.

**Iets teruggaan in de tijd**: elke wijziging staat in de geschiedenis van `kalender-data` (klik op *Commits*). Via het menu **⋯ → Back-up downloaden** bewaar je ook zelf een kopie.

**Namen of kleuren aanpassen**: bovenaan in `app.js` staan `MEMBERS` (gezinsleden) en `COLORS` (kleuren). Bij elke kleur zegt `only` bij wie ze mag en `labels` welke afkortingen erbij horen. Pas die aan via het potloodje op GitHub.

## Veiligheid in het kort

- Publiek zichtbaar: alleen de app-code en een versleuteld blokje tekst (AES-256, sleutel afgeleid van het wachtwoord met 600 000 rondes PBKDF2).
- Jullie gegevens staan in een privé-repo. Alleen jij en de sleutel kunnen erin.
- De sleutel kan alleen aan `kalender-data`, aan niets anders in je GitHub-account.
- Het inlogscherm is openbaar. Een lang wachtwoord (een zin) is dus belangrijk.
- Vermoed je dat het wachtwoord gelekt is? Verwijder de sleutel op GitHub (Settings → Developer settings → Fine-grained tokens) en volg *Wachtwoord wijzigen*.
