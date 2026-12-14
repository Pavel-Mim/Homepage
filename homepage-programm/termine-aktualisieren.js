// Holt die Spieltermine unserer Mannschaften von nsv-online.de und trägt die
// kommenden Spiele in naechste-termine.html ein.
//
// Benutzung (im Ordner homepage-programm, braucht Node.js 18 oder neuer,
// keine weiteren Pakete):
//
//     node termine-aktualisieren.js
//
// Neue Saison oder neue Mannschaft: unten in MANNSCHAFTEN den Link zur
// Mannschaftsseite auf nsv-online.de eintragen. "abschnitt" ist die
// Überschrift des Kastens in naechste-termine.html, in den die Termine sollen.
//
// Einzelne Mannschaft ohne die Liste zu ändern:
//
//     node termine-aktualisieren.js "Jugendbundesliga Nord" https://nsv-online.de/ligen/jbln-2627/m/9013/

const fs = require("fs");
const path = require("path");

const MANNSCHAFTEN = [
    {
        abschnitt: "Jugendbundesliga Nord",
        link: "https://nsv-online.de/ligen/jbln-2627/m/9013/",
        // So erscheint unsere Mannschaft auf der Seite (nsv-online kürzt den Namen ab)
        name: "KSV Rochade Göttingen",
    },
<<<<<<< HEAD
    // {
    //     abschnitt: "Verbandsliga Ost",
    //     link: "https://nsv-online.de/ligen/.../m/.../",
    //     name: "Union Plesse Göttingen 1",
    // },
    // {
    //     abschnitt: "Bezirksklasse Südniedersachsen",
    //     link: "https://nsv-online.de/ligen/.../m/.../",
    //     name: "Union Plesse Göttingen 2",
    // },
=======
    {
        abschnitt: "Verbandsliga Ost",
        link: "https://nsv-online.de/ligen/nsv-2627/m/8777/",
        name: "Union Plesse Göttingen 1",
    },
    {
        abschnitt: "Bezirksklasse Südniedersachsen",
        link: "https://nsv-online.de/ligen/bezirk3-2627/m/8995/",
        name: "Union Plesse Göttingen 2",
    },
>>>>>>> 2b654721f8eb4e50914571ca43199cc4f874652f
];

const SEITE = path.join(__dirname, "naechste-termine.html");

// https://nsv-online.de/ligen/jbln-2627/m/9013/ -> https://nsv-online.de/ligen/jbln-2627/api/teams/9013/
function apiLink(link) {
    const m = link.match(/^(https?:\/\/[^/]+\/ligen\/[^/]+)\/m\/(\d+)/);
    if (!m) {
        throw new Error("Link sieht nicht wie eine Mannschaftsseite aus (…/ligen/<liga>/m/<nummer>/): " + link);
    }
    return `${m[1]}/api/teams/${m[2]}/`;
}

function datumDeutsch(iso) {
    const [j, m, t] = iso.split("-");
    return `${t}.${m}.${j}`;
}

function html(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

async function termineHolen(mannschaft) {
    const antwort = await fetch(apiLink(mannschaft.link));
    if (!antwort.ok) {
        throw new Error(`nsv-online.de antwortet mit ${antwort.status} für ${mannschaft.link}`);
    }
    const daten = await antwort.json();
    // Name aus der Liste oben, sonst den (oft abgekürzten) Namen von nsv-online
    const ausListe = MANNSCHAFTEN.find((m) => m.abschnitt === mannschaft.abschnitt);
    const unserName = mannschaft.name || (ausListe && ausListe.name) || daten.name;

    const spiele = Object.values(daten.pairingsByDivision || {}).flat();
    const heute = new Date().toISOString().slice(0, 10);

    return spiele
        .filter((s) => s.date && s.date >= heute && s.result === undefined)
        .sort((a, b) => a.date.localeCompare(b.date) || a.round - b.round)
        .map((s) => {
            const wir = `<strong>${html(unserName)}</strong>`;
            const gegner = html(s.opponent.name);
            const paarung = s.home ? `${wir} - ${gegner}` : `${gegner} - ${wir}`;
            return `<li>${datumDeutsch(s.date)}: ${paarung}</li>`;
        });
}

function eintragen(seite, abschnitt, zeilen) {
    // Kasten mit der passenden Überschrift finden
    const titel = `<h3>${abschnitt}</h3>`;
    const start = seite.indexOf(titel);
    if (start === -1) {
        throw new Error(`Kein Kasten mit der Überschrift "${abschnitt}" in naechste-termine.html gefunden`);
    }
    const ulStart = seite.indexOf("<ul>", start);
    const ulEnde = seite.indexOf("</ul>", ulStart);
    if (ulStart === -1 || ulEnde === -1) {
        throw new Error(`Im Kasten "${abschnitt}" fehlt die Liste <ul>…</ul>`);
    }

    const einrueckung = "                            ";
    const inhalt = zeilen.length
        ? zeilen.map((z) => einrueckung + z).join("\n")
        : einrueckung + "<li>Keine weiteren Spiele in dieser Saison.</li>";

    let neu =
        seite.slice(0, ulStart) +
        "<ul>\n" +
        einrueckung + "<!-- automatisch von termine-aktualisieren.js eingetragen -->\n" +
        inhalt + "\n" +
        "                        " +
        seite.slice(ulEnde);

    // Den Hinweis "werden hier bald ergänzt" in diesem Kasten entfernen
    const kastenEnde = neu.indexOf("</ul>", start);
    const kasten = neu.slice(start, kastenEnde);
    const ohneHinweis = kasten.replace(/\s*<p class="termine-hinweis">[\s\S]*?<\/p>/, "");
    neu = neu.slice(0, start) + ohneHinweis + neu.slice(kastenEnde);

    return neu;
}

(async () => {
    const liste = process.argv.length >= 4
        ? [{ abschnitt: process.argv[2], link: process.argv[3] }]
        : MANNSCHAFTEN;

    let seite = fs.readFileSync(SEITE, "utf8");
    let fehler = false;

    for (const mannschaft of liste) {
        try {
            const zeilen = await termineHolen(mannschaft);
            seite = eintragen(seite, mannschaft.abschnitt, zeilen);
            console.log(`${mannschaft.abschnitt}: ${zeilen.length} kommende(s) Spiel(e) eingetragen`);
        } catch (e) {
            fehler = true;
            console.error(`${mannschaft.abschnitt}: ${e.message}`);
        }
    }

    fs.writeFileSync(SEITE, seite);
    console.log("naechste-termine.html gespeichert.");
    if (fehler) process.exit(1);
})();
