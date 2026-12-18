# Hra-kocky

Kocková hra so šiestimi kockami pre 1 až 6 hráčov (aj v tímoch) na jednom telefóne.
Webová aplikácia (PWA) v čistom HTML, CSS a JavaScripte, bez frameworku a bez kompilácie.

## Spustenie

Aplikácia potrebuje bežať cez webový server (kvôli ES modulom a service workeru).
V priečinku projektu spusti napríklad:

```
npx serve .
```

alebo

```
python -m http.server 8000
```

a otvor `http://localhost:8000`.

Inštalácia na plochu, offline režim a hod zatrasením fungujú, keď aplikácia beží cez **https**
(napríklad na GitHub Pages: Settings → Pages → Deploy from a branch → `main` / root).

## Testy hernej logiky

Vyžaduje Node.js 18 alebo novší, nič sa neinštaluje.

```
npm test
```

## Štruktúra

```
index.html               jediná stránka, obrazovky sa prepínajú v nej
manifest.webmanifest     inštalácia na plochu
sw.js                    service worker (offline) – pri novej verzii zvýš VERSION
css/styles.css           tmavý dizajn, kocky, animácie
icons/                   ikony aplikácie

js/logic/                čistá herná logika bez UI (testovaná)
  scoring.js             bodovanie – hodnoty v tabuľke SCORING
  turn.js                stavový automat jedného ťahu
  game.js                hráči, tímy, poradie, kolá, koniec hry, remíza
  ai.js                  počítačový súper
  random.js              generátor hodov (testy, vypnuté animácie)

js/ui/
  dice-table.js          3D kocky, pohár, fyzika hodu
  rules.js               text pravidiel
js/device/
  sound.js               zvuky (Web Audio) a vibrácie
  motion.js              hod zatrasením
js/storage.js            uloženie rozohranej hry (localStorage)
js/app.js                obrazovky a prepojenie s logikou

tests/                   testy logiky (node --test)
```

## Pravidlá v skratke

- Bodovanie z jedného hodu: 1 = 10, 5 = 5, trojica = číslo × 10 (jednotky 100),
  štvorica = trojica × 2, pätica = trojica × 3, postupka 1–6 = 200, šestica rovnakých = okamžitá výhra.
- Po každom hode si hráč odloží aspoň jednu bodujúcu kocku. Ak bodujú všetky kocky na stole, musí odložiť všetky.
- Prvá sada: na zápis treba aspoň 30 bodov, na ich získanie sú 3 hody.
- Po využití všetkých 6 kociek pokračuje hráč povinne novou sadou; pred zápisom z nej musí odložiť aspoň 3 kocky.
- Nulový hod = strata všetkých bodov z ťahu.
- Keď niekto dosiahne cieľ (500–2000), kolo sa dohrá. Pri remíze: prijať remízu alebo kolo navyše pre všetkých.

Úplné pravidlá sú priamo v aplikácii (Pravidlá hry).
