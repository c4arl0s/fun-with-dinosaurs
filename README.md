# fun-with-dinosaurs

Fun with dinosaurs: a database of dinosaurs organized by **where they walked on Earth**, plus a multiple-choice browser game built on top of it.

## Play

Open `index.html` in any modern browser. Double-clicking it works; you don't need a server.

### Game modes
| Mode | You see | You pick |
| --- | --- | --- |
| 🌍 Where did it roam? | A dinosaur, with clues about its name, era and diet | The continent it lived on |
| 🦕 Who roamed here? | A country and continent where fossils were found | The dinosaur |
| ⛏️ Fossil hunter | A dinosaur | The country where its fossils were dug up |
| 🎲 Mixed | A random mix of all three | |

**Settings:** 5, 10 or 20 questions · Easy (3 choices), Normal (4) or Hard (6, with wrong answers from the same continent) · which continents to include.

After each answer you get a fact card about the dinosaur. At the end you see your score, your best streak, your best score for that setup (saved in the browser), and a list of the questions you missed. You can answer with the number keys **1–6**.

The **Explore database** tab shows every record in a table you can filter and search.

## The database

`data/dinosaurs.json` is the source of truth. It has 81 dinosaurs from all 7 continents and 29 countries.

```jsonc
{
  "id": "spinosaurus",
  "name": "Spinosaurus",
  "meaning": "Spine lizard",
  "continents": ["Africa"],
  "countries": ["Egypt", "Morocco"],      // every country must exist in the "countries" table
  "site": "Kem Kem beds, Morocco",          // a famous fossil locality
  "period": "Late Cretaceous",
  "mya": [99, 94],                          // [older, younger], in millions of years ago
  "diet": "Piscivore",                      // Carnivore | Herbivore | Omnivore | Piscivore
  "group": "Theropod",
  "lengthM": 14,
  "fact": "..."
}
```

Locations use **present-day** continents and countries (the land was arranged differently back then). Dates and sizes are approximate.

### Editing the data

After changing `data/dinosaurs.json`, run:

```sh
python3 scripts/build_data.py
```

The script checks the data (no duplicate IDs, every country listed in the table, each country's continent included in the dinosaur's continents, valid periods and diets, `mya` in the right order). Then it regenerates `data/dinosaurs.js`, the copy the game loads. That copy exists because browsers don't let a page `fetch()` a local JSON file when you open it from disk.

## Files
```
index.html             game + database explorer
styles.css
game.js                question generation, game flow, explorer
data/dinosaurs.json    the database (edit this)
data/dinosaurs.js      generated copy for the browser (don't edit)
scripts/build_data.py  validator + generator
```
