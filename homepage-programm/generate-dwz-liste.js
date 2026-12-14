// Erzeugt dwz-liste-table.html mit der aktuellen DWZ-Liste unseres Vereins.
//
// Die Daten kommen aus dem offiziellen Export des Deutschen Schachbunds
// (DeWIS), also aus derselben Quelle wie die Seite
// https://www.schachbund.de/dwz-vereine/70353.html
//
// Benutzung (im Ordner homepage-programm, braucht Node.js 18 oder neuer,
// keine weiteren Pakete):
//
//     node generate-dwz-liste.js

const fs = require("fs");
const path = require("path");

const ZPS = "70353"; // Vereinsnummer KSV Rochade Göttingen
const EXPORT = `https://www.schachbund.de/php/dewis/verein.php?zps=${ZPS}&format=csv`;
const QUELLE = `https://www.schachbund.de/dwz-vereine/${ZPS}.html`;
const ZIEL = path.join(__dirname, "dwz-liste-table.html");

function html(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

// Der Export ist meist UTF-8, ältere Antworten waren Latin-1. Beides abfangen.
function dekodieren(bytes) {
    const utf8 = new TextDecoder("utf-8").decode(bytes);
    return utf8.includes("�") ? new TextDecoder("latin1").decode(bytes) : utf8;
}

// Format: id|nachname|vorname|titel|verein|mglnr|status|dwz|dwzindex|turniercode|turnierende|fideid|fideelo|fidetitel
function spielerLesen(text) {
    const zeilen = text.split(/\r?\n/).filter((z) => z.trim() !== "");
    if (zeilen.length === 0 || zeilen[0].startsWith("Fehler")) {
        throw new Error("DeWIS meldet: " + (zeilen[0] || "leere Antwort"));
    }
    const kopf = zeilen[0].split("|");
    const spalte = (name) => {
        const i = kopf.indexOf(name);
        if (i === -1) throw new Error(`Spalte "${name}" fehlt im DeWIS-Export (Kopfzeile: ${zeilen[0]})`);
        return i;
    };
    const iNach = spalte("nachname"), iVor = spalte("vorname"), iDwz = spalte("dwz");
    const iElo = spalte("fideelo"), iTitel = spalte("fidetitel");

    return zeilen.slice(1).map((z) => {
        const f = z.split("|");
        const dwz = parseInt(f[iDwz], 10);
        const elo = parseInt(f[iElo], 10);
        const titel = (f[iTitel] || "").trim();
        const name = `${(f[iVor] || "").trim()} ${(f[iNach] || "").trim()}`.trim();
        return {
            name: titel ? `${titel} ${name}` : name,
            nachname: (f[iNach] || "").trim(),
            dwz: dwz > 0 ? dwz : null,
            elo: elo > 0 ? elo : null,
        };
    });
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
        const url = process.argv[2] || EXPORT; // zweites Argument nur zum Testen
        const antwort = await fetch(url);
        if (!antwort.ok) throw new Error(`schachbund.de antwortet mit ${antwort.status}`);
        const spieler = spielerLesen(dekodieren(new Uint8Array(await antwort.arrayBuffer())));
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
