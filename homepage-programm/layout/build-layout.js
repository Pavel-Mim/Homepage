// Fügt Kopfzeile, Seitenleiste und Fußzeile aus dem Ordner "layout"
// direkt in alle HTML-Seiten ein.
//
// Nach jeder Änderung an layout/header.html, layout/sidebar.html oder
// layout/footer.html einmal ausführen (im Ordner homepage-programm):
//
//     node layout/build-layout.js
//
// Danach die geänderten Seiten wie gewohnt committen und hochladen.

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const parts = ["header", "sidebar", "footer"];

const snippets = {};
for (const part of parts) {
    snippets[part] = fs.readFileSync(path.join(__dirname, part + ".html"), "utf8").trim();
}

let changed = 0;
for (const file of fs.readdirSync(root)) {
    if (!file.endsWith(".html")) continue;
    const full = path.join(root, file);
    const original = fs.readFileSync(full, "utf8");
    let html = original;

    for (const part of parts) {
        const filled = new RegExp(
            `<div id="${part}">\\s*<!-- layout:${part}\\b[^>]*-->[\\s\\S]*?<!-- /layout:${part} -->\\s*</div>`
        );
        const empty = new RegExp(`<div id="${part}">\\s*</div>`);
        const replacement =
            `<div id="${part}">\n<!-- layout:${part} (wird von layout/build-layout.js erzeugt, hier nicht bearbeiten) -->\n` +
            snippets[part] +
            `\n<!-- /layout:${part} -->\n</div>`;

        if (filled.test(html)) {
            html = html.replace(filled, () => replacement);
        } else if (empty.test(html)) {
            html = html.replace(empty, () => replacement);
        }
    }

    if (html !== original) {
        fs.writeFileSync(full, html);
        changed++;
        console.log("aktualisiert: " + file);
    }
}

console.log(changed + " Seite(n) aktualisiert.");
