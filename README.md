# fun-with-dinosaurs

**Dino Explorer** is a picture quiz for kids about where the dinosaurs lived on Earth. It's built on a database of 81 dinosaurs organized by the places their fossils were found.

## Play

Open `index.html` in any modern browser. Double-clicking it works; you don't need a server or an internet connection.

### Game modes
| Mode | You see | You pick |
| --- | --- | --- |
| ❓ Guess the dino! *(default)* | A big picture of a mystery dinosaur, with where it lived and what it ate | Its name, from a shuffled list of dinosaur names |
| 🌍 Where did it live? | A big picture of a dinosaur, with clues | The continent it lived on |
| 🦕 Who lived here? | A country's flag and name | The dinosaur, from picture cards |
| ⛏️ Fossil hunter | A big picture of a dinosaur | The country where its fossils were dug up |
| 🎲 Surprise me! | A random mix of all four | |

In **Guess the dino!**, 🥚 Easy mixes in names of dinosaurs with a very different body shape and gives a hint (what the name means). 🔥 T. rex hard mixes in look-alikes, like other two-legged hunters or other long necks.

**Settings:** the player's name · 5, 10 or 20 questions · 🥚 Easy (3 choices), 🦖 Medium (4) or 🔥 T. rex hard (6, with wrong answers from the same continent) · which continents to explore.

**Kid-friendly extras:**
- Big, colorful dinosaur pictures.
- An egg trail that hatches 🐣 for every right answer.
- Cheers that use the player's name, plus streaks, celebration bursts and happy sounds. The sounds can be switched off with the 🔊 button.
- A fact card after every question, with sizes compared to school buses, cars or kids.
- A rank and stars at the end (Dino Egg → Baby Raptor → Dino Ranger → T. rex Champion), a "Dinos you found" collection, and a review of the ones you missed.

You can also answer with the number keys **1–6**. The **Dino Book** tab is a picture gallery of every dinosaur that you can filter and search.

### English / Español
The game starts in English. The **🇺🇸 / 🇲🇽 Español** switch in the top bar changes the whole game to Spanish, and you can flip it at any time, even in the middle of a question. In Spanish:
- All instructions, buttons, questions, cheers and results are in Spanish.
- Dinosaur names use their Spanish forms (Tiranosaurio rex, Tricerátops, Estegosaurio, Velocirraptor…).
- Name meanings, fun facts, dig sites, continents, countries and time periods are translated.

The Dino Book search finds dinosaurs by their English or Spanish name. The game remembers the language you picked last time.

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

### Translations

`data/translations/es.json` holds the Spanish text for the data: each dinosaur's `name`, `meaning`, `site` and `fact` (by `id`), plus the names of continents, countries and periods. The game's own words (instructions, buttons, messages) live in the `STRINGS` table at the top of `game.js`. To add another language, add a file like `es.json` and a matching `STRINGS` entry.

## Pictures

The dinosaur pictures are freely licensed paleoart from [Wikimedia Commons](https://commons.wikimedia.org/). They are saved in `images/dinos/`, so the game works offline.

- Most of them (56 of 81) come from a matching "TD" series of side-view restorations with see-through backgrounds, nearly all by **TotalDino**.
- The rest are hand-picked life restorations.

`data/images.json` records each picture's source file, artist and license. The game shows that credit under every picture in the fact cards and the Dino Book. Pictures with a see-through background stand in a little sky-and-grass scene; the others get a white photo frame.

To change a picture, set the Commons file name in `OVERRIDES` in `scripts/fetch_images.py` and run (needs internet):

```sh
python3 scripts/fetch_images.py --only spinosaurus
python3 scripts/build_data.py
```

The fetch script downloads the picture, shrinks it to 640 px wide with macOS's built-in `sips`, and checks whether its background is see-through.

## Editing the data

After changing `data/dinosaurs.json`, `data/images.json` or a translation file, run:

```sh
python3 scripts/build_data.py
```

The script checks the data:
- no duplicate IDs;
- every country listed in the table, and each country's continent included in the dinosaur's continents;
- valid periods and diets, and `mya` in the right order;
- every picture file present;
- every dinosaur, continent, country and period translated.

Then it regenerates `data/dinosaurs.js`, the copy the game loads. That copy exists because browsers don't let a page `fetch()` a local JSON file when you open it from disk.

## Files
```
index.html               game, results and Dino Book
styles.css
game.js                  question generation, game flow, sounds, Dino Book
data/dinosaurs.json      the database (edit this)
data/images.json         picture credits and sizes (written by fetch_images.py)
data/translations/es.json  Spanish names, meanings, facts and place names
data/dinosaurs.js        generated copy for the browser (don't edit)
images/dinos/            one picture per dinosaur
scripts/build_data.py    validator + generator
scripts/fetch_images.py  picture finder/downloader
```
