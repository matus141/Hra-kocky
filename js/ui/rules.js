// Text obrazovky s pravidlami.

const row = (k, cells) => `<tr><th scope="row">${k}</th>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;

export const RULES_HTML = `
<article class="card">
  <h3>Cieľ hry</h3>
  <p>Hráči sa striedajú v ťahoch a zbierajú body hodmi šiestimi kockami. Hrá sa do 500, 1000, 1500 alebo 2000 bodov podľa nastavenia.</p>
</article>

<article class="card">
  <h3>Bodovanie</h3>
  <p>Body sa počítajú vždy z kociek jedného hodu.</p>
  <div class="scroll"><table class="pts-table">
    <thead><tr><th></th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th></tr></thead>
    <tbody>
      ${row('1 kocka', [10, 0, 0, 0, 5, 0])}
      ${row('trojica', [100, 20, 30, 40, 50, 60])}
      ${row('štvorica', [200, 40, 60, 80, 100, 120])}
      ${row('pätica', [300, 60, 90, 120, 150, 180])}
    </tbody>
  </table></div>
  <ul>
    <li>Štvorica je dvojnásobok trojice, pätica trojnásobok.</li>
    <li><b>Postupka 1 až 6</b> = 200 bodov a hráč musí hádzať ďalej.</li>
    <li><b>Šestica rovnakých čísel</b> = okamžitá výhra celej hry.</li>
    <li>Kombinácie sa v jednom hode sčítajú, napríklad 1, 1, 1, 5 = 105 bodov.</li>
  </ul>
</article>

<article class="card">
  <h3>Priebeh ťahu</h3>
  <ul>
    <li>Po každom hode si odložíš aspoň jednu bodujúcu kocku. Ktoré si necháš, je na tebe.</li>
    <li>Ďalej hádžeš len zvyšnými kockami.</li>
    <li>Ak bodujú <b>všetky kocky na stole</b>, musíš si odložiť všetky a pokračuješ novou sadou. Zapísať body ani vybrať len niektoré vtedy nemôžeš.</li>
    <li>Ak hod neprinesie žiadne body (<b>nulový hod</b>), prichádzaš o všetky body z ťahu a hrá ďalší hráč.</li>
  </ul>
</article>

<article class="card">
  <h3>Prvá sada: 30 bodov za 3 hody</h3>
  <ul>
    <li>Body si môžeš zapísať, až keď máš v ťahu aspoň <b>30 bodov</b>.</li>
    <li>Na ich získanie máš <b>3 hody</b>. Ak ich po treťom hode nemáš, ťah končí s nulou.</li>
    <li>Ak sa po treťom hode dá 30 bodov dosiahnuť, musíš si vybrať kocky aspoň za toľko bodov.</li>
    <li>Keď máš 30 bodov, môžeš zapísať alebo hádzať ďalej, aj po treťom hode.</li>
  </ul>
</article>

<article class="card">
  <h3>Nová sada kociek</h3>
  <ul>
    <li>Keď odložíš všetkých 6 kociek, dostaneš 6 nových a <b>musíš hádzať ďalej</b>. Body z ťahu ti ostávajú.</li>
    <li>Minimum 30 bodov tu už neplatí, ale pred zápisom musíš z novej sady odložiť aspoň <b>3 kocky</b>, v jednom alebo vo viacerých hodoch.</li>
    <li>Nulový hod aj v novej sade znamená stratu všetkých bodov z ťahu.</li>
    <li>Postupku potvrdzuješ rovnako: novou sadou a aspoň 3 odloženými kockami.</li>
  </ul>
</article>

<article class="card">
  <h3>Koniec hry</h3>
  <ul>
    <li>Keď niekto dosiahne cieľ, kolo sa dohrá do konca. Vyhráva najvyššie skóre.</li>
    <li>Pri remíze sa hráči rozhodnú: prijať remízu, alebo kolo navyše, v ktorom hrajú všetci.</li>
    <li>Na konci hry si môžete dať odvetu s rovnakými hráčmi.</li>
  </ul>
</article>

<article class="card">
  <h3>Hráči a tímy</h3>
  <ul>
    <li>Hrá 1 až 6 hráčov na jednom telefóne. Jeden hráč hrá proti počítaču.</li>
    <li>Pri 4 hráčoch sa dá hrať v 2 tímoch po 2, pri 6 hráčoch v 3 tímoch po 2 alebo v 2 tímoch po 3.</li>
    <li>Tím má spoločné skóre a jeho členovia sa striedajú po kolách.</li>
  </ul>
</article>

<article class="card">
  <h3>Ovládanie</h3>
  <ul>
    <li><b>Hod:</b> podrž tlačidlo – kocky hrkajú v pohári. Pusti ho a kocky vyletia na stôl.</li>
    <li><b>Zatrasenie:</b> po zapnutí ikonou telefónu hore stačí zatriasť telefónom a prestať.</li>
    <li><b>Výber:</b> ťukni na bodujúce kocky (sú označené prerušovaným rámčekom).</li>
  </ul>
</article>
`;
