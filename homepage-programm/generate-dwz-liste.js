// Erzeugt dwz-liste-table.html mit der aktuellen DWZ-Liste unseres Vereins.
//
// Die Daten kommen von der öffentlichen Vereinsseite des Deutschen Schachbunds:
// https://www.schachbund.de/dwz-vereine/70353.html
// (Der alte DeWIS-Export wurde 2026 mit dem neuen Wertungsportal abgeschaltet.)
//
// Benutzung (im Ordner homepage-programm, braucht Node.js 18 oder neuer,
// keine weiteren Pakete):
//
//     node generate-dwz-liste.js
//
// Zum Testen mit einer gespeicherten Seite:
//
//     node generate-dwz-liste.js gespeicherte-seite.html

const fs = require("fs");
const path = require("path");

const ZPS = "70353"; // Vereinsnummer KSV Rochade Göttingen
const QUELLE = `https://www.schachbund.de/dwz-vereine/${ZPS}.html`;
const ZIEL = path.join(__dirname, "dwz-liste-table.html");

function html(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function textAus(zelle) {
    return zelle
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n))
        .replace(/&([a-z]+);/gi, (m, n) => ({ auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß", eacute: "é" }[n] || m))
        .replace(/\s+/g, " ")
        .trim();
}

function zellen(zeile) {
    return [...zeile.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((m) => textAus(m[1]));
}

// Sucht auf der Seite die Tabelle mit der Spalte "DWZ" und liest die Spieler.
// Die Spalten werden über ihre Überschrift erkannt, nicht über ihre Position,
// damit kleine Umbauten der Seite das Skript nicht gleich kaputt machen.
function spielerLesen(seite) {
    const tabellen = [...seite.matchAll(/<table\b[\s\S]*?<\/table>/gi)].map((m) => m[0]);
    for (const t of tabellen) {
        const zeilen = [...t.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)].map((m) => zellen(m[0]));
        const kopfIndex = zeilen.findIndex((z) => z.some((c) => /^DWZ\b/i.test(c)));
        if (kopfIndex === -1) continue;
        const kopf = zeilen[kopfIndex];
        const finde = (re) => kopf.findIndex((c) => re.test(c));
        const iName = finde(/name|spieler|mitglied/i);
        const iDwz = finde(/^DWZ\b/i);
        const iElo = finde(/elo/i);
        const iTitel = finde(/titel/i);
        if (iName === -1) continue;

        return zeilen.slice(kopfIndex + 1)
            .filter((z) => z.length > iName && z[iName])
            .map((z) => {
                let name = z[iName];
                // "Nachname,Vorname" -> "Vorname Nachname"
                if (name.includes(",")) {
                    const [nach, vor] = name.split(",").map((x) => x.trim());
                    name = `${vor} ${nach}`.trim();
                }
                const titel = iTitel !== -1 ? (z[iTitel] || "").trim() : "";
                const dwz = parseInt((z[iDwz] || "").split("-")[0], 10);
                const elo = iElo !== -1 ? parseInt(z[iElo], 10) : NaN;
                return {
                    name: titel && !name.startsWith(titel + " ") ? `${titel} ${name}` : name,
                    nachname: name.split(" ").slice(-1)[0],
                    dwz: dwz > 0 ? dwz : null,
                    elo: elo > 0 ? elo : null,
                };
            });
    }
    const hinweis = /DWZ/i.test(seite)
        ? "Die Seite enthält zwar \"DWZ\", aber keine passende Tabelle. Vielleicht wird die Liste per JavaScript nachgeladen."
        : "Auf der Seite steht nirgends \"DWZ\".";
    throw new Error(`Keine Spielertabelle gefunden (${tabellen.length} Tabelle(n) auf der Seite). ${hinweis}`);
}

function tabelle(spieler) {
    // Höchste DWZ zuerst, Spieler ohne DWZ ans Ende (alphabetisch)
    spieler.sort((a, b) => {
        if (a.dwz !== b.dwz) return (b.dwz || 0) - (a.dwz || 0);
        return a.nachname.localeCompare(b.nachname, "de");
    });

    const zeilen = spieler.map((s, i) => `    <tr>
      <td>${i + 1}.</td>
      <td>${html(s.name)}</td>
      <td>${s.dwz ?? "—"}</td>
      <td>${s.elo ?? "—"}</td>
    </tr>`).join("\n");

    const stand = new Date().toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" });

    return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DWZ Tabelle</title>
<link href="fonts/montserrat.css" rel="stylesheet">
<style>
  body { margin: 0; font-family: 'Montserrat', sans-serif; }
  table.dwz { width: 100%; font-family: 'Montserrat', sans-serif; border-collapse: collapse; }
  table.dwz th, table.dwz td { padding: 0.4em 0.6em; border: 1px solid #ddd; text-align: left; }
  table.dwz th { background-color: #f8f8f8; color: #b40808; font-weight: 600; }
  table.dwz tr:nth-child(even) td { background-color: #f2f2f2; }
  table.dwz tr:hover td { background-color: #ffe0e0; }
  p.quelle { font-size: 0.85em; color: #666; }
  p.quelle a { color: #b40808; }
</style>
</head>
<body>
  <table class="dwz" id="dewisTable">
  <thead>
    <tr>
      <th>Pl.</th>
      <th>Spielername</th>
      <th>DWZ</th>
      <th>Elo</th>
    </tr>
  </thead>
  <tbody>
${zeilen}
  </tbody>
  </table>
  <p class="quelle">Stand: ${stand}. Quelle: <a href="${QUELLE}" target="_blank" rel="noopener">Deutscher Schachbund</a></p>
</body>
</html>
`;
}

(async () => {
    try {
        let seite;
        if (process.argv[2]) {
            seite = fs.readFileSync(process.argv[2], "utf8");
        } else {
            const antwort = await fetch(QUELLE, { headers: { "User-Agent": "Mozilla/5.0 (DWZ-Liste Vereinshomepage)" } });
            if (!antwort.ok) throw new Error(`schachbund.de antwortet mit ${antwort.status} für ${QUELLE}`);
            seite = await antwort.text();
        }
        const spieler = spielerLesen(seite);
        if (spieler.length < 5) {
            throw new Error(`Nur ${spieler.length} Spieler erhalten, das sieht falsch aus. Liste bleibt unverändert.`);
        }
        fs.writeFileSync(ZIEL, tabelle(spieler));
        console.log(`DWZ-Liste aktualisiert: ${spieler.length} Spieler.`);
    } catch (e) {
        console.error("DWZ-Liste nicht aktualisiert: " + e.message);
        process.exit(1);
    }
})();
