# Brötchenrunde

Handy-App für den Haustürvertrieb von Lieferbrötchen: Straße und Hausnummer erfassen, Ergebnis und Notiz festhalten, offene Türen, Kalender und Monatsauswertung.

Reine Web-App ohne Build-Schritt. Läuft über GitHub Pages und lässt sich auf den Home-Bildschirm legen.

- **Daten:** Alle Einträge liegen nur im Speicher des Handys, nicht in diesem Repository. Sicherung und Excel-Tabelle gibt es in der App unter „Mehr“.
- **Adresssuche:** Nominatim von OpenStreetMap, Ersatz ist Photon. Nur auf Antippen, höchstens eine Anfrage pro Sekunde, keine Massenabfragen, keine Autovervollständigung. [Nutzungsregeln](https://operations.osmfoundation.org/policies/nominatim/). Die Dienste stehen in `config.json` und lassen sich dort tauschen oder abschalten.
- **Google-Karte:** Ohne Schlüssel öffnet die Kartenzeile Google Maps. Mit einem Schlüssel für die Maps Embed API in `config.json` erscheint die Karte in der App. Den Schlüssel unbedingt auf die Adresse dieser Seite beschränken.
- **Änderungen:** Bei jeder Änderung `VERSION` in `sw.js` hochzählen, sonst behalten Handys die alte Fassung.

Adressdaten © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright), ODbL. Schrift: Plus Jakarta Sans, SIL Open Font License.
