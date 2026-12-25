// Translations: English is the source text and the key, so the code stays readable and a string
// missing from a dictionary shows in English. Only Slovak so far.
// Usage: t('{n} XP to level {level}', { n, level }) and tn(n, '{n} day', '{n} days').
// A key can carry a context before "|" when one English word needs two translations:
// t('speed|Normal') shows "Normal" in English and "Normálne" in Slovak.

const LANGS = ['sk', 'en'];

// ?lang= in the URL wins and is remembered; then the saved choice (the landing page saves it too);
// then the browser's languages, where Czech readers get Slovak; else English.
function detect() {
  if (typeof window === 'undefined') return 'en'; // Node: test.mjs checks the English texts
  const asked = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(asked)) {
    try { localStorage.setItem('lang', asked); } catch { /* private mode: the choice lasts this visit */ }
    return asked;
  }
  let saved = null;
  try { saved = localStorage.getItem('lang'); } catch { /* storage blocked */ }
  if (LANGS.includes(saved)) return saved;
  return (navigator.languages ?? [navigator.language]).some((l) => /^(sk|cs)\b/i.test(l)) ? 'sk' : 'en';
}

export const lang = detect();
export const locale = lang === 'sk' ? 'sk-SK' : 'en';
if (typeof document !== 'undefined') document.documentElement.lang = lang;

// Saves the choice and reloads without ?lang=, so the URL can't override it again.
export function setLang(l) {
  localStorage.setItem('lang', l);
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  location.replace(u);
}

const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
const english = (key) => key.slice(key.indexOf('|') + 1);

export function t(key, vars = {}) {
  const sk = lang === 'sk' ? SK[key] : undefined;
  return fill(typeof sk === 'string' ? sk : english(key), vars);
}

// Slovak plural forms: 1 deň, 2–4 dni, 0 and 5+ dní. Decimals take the 2–4 form (1,5 minúty).
const skForm = (n) => (n === 1 ? 0 : !Number.isInteger(n) || (n >= 2 && n <= 4) ? 1 : 2);

// n picks the form; {n} in the text is the number, formatted for the language.
export function tn(n, one, many, vars = {}) {
  const sk = lang === 'sk' ? SK[one] : undefined;
  const v = { n: num(n), ...vars };
  if (Array.isArray(sk)) return fill(sk[skForm(Math.abs(n))], v);
  return fill(Math.abs(n) === 1 ? english(one) : english(many), v);
}

// 2.1 -> "2.1" in English, "2,1" in Slovak; 1234 -> "1,234" or "1 234".
export const num = (x, digits = 0) => x.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
// 0.83 -> "83%" or "83 %" (Slovak puts a non-breaking space before %)
export const pct = (x) => (lang === 'sk' ? `${Math.round(x * 100)}\u00a0%` : `${Math.round(x * 100)}%`);
// "2026-12-21" -> "21 Dec 2026" or "21. 12. 2026"
export const date = (isoDay, opts) => new Date(`${isoDay}T12:00`).toLocaleDateString(locale, opts);

// Translates the static texts of the page (text nodes, aria-label and title) once at startup.
export function translatePage(root = document.body) {
  if (lang === 'en') return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const key = n.nodeValue.trim();
    if (typeof SK[key] === 'string') n.nodeValue = n.nodeValue.replace(key, SK[key]);
  }
  for (const attr of ['aria-label', 'title'])
    for (const el of root.querySelectorAll(`[${attr}]`)) {
      const sk = SK[el.getAttribute(attr)];
      if (typeof sk === 'string') el.setAttribute(attr, sk);
    }
}

// Polite "vy" form, as on the Slovak landing page. Kiko speaks in the first person but avoids
// past tenses that would give it a gender ("nepočul/a som"): it says "nebolo počuť" instead.
// Plural entries list the forms for 1, 2–4 and 5+.
const SK = {
  // ---------- static page (app.html) ----------
  'Kiko Sing': 'Kiko Spievaj',
  'Sing': 'Spievaj',
  'Difficulty': 'Náročnosť',
  'Two quick steps before you sing': 'Dva rýchle kroky pred spevom',
  'Set up your voice': 'Nastavte si hlas',
  'One minute per device: I tune the microphone to your voice, so every note you sing is heard and scored right.':
    'Stačí minúta na každom zariadení: nastavím mikrofón na váš hlas, aby bol každý tón počuť a správne ohodnotený.',
  'Set up my voice': 'Nastaviť hlas',
  'Find your voice type': 'Zistite svoj hlasový typ',
  "A one-minute range check, so every exercise fits your voice, whether you're a bass or a soprano.":
    'Minútová kontrola rozsahu, aby vám každé cvičenie sedelo, či ste bas, alebo soprán.',
  'Check my range': 'Zmerať rozsah',
  'STREAK': 'SÉRIA',
  'TODAY': 'DNES',
  "Start today's session": 'Začať dnešné cvičenie',
  'Daily quests': 'Denné úlohy',
  "Today's session · about 5 minutes": 'Dnešné cvičenie · asi 5 minút',
  'Sing along': 'Karaoke',
  'Songs': 'Piesne',
  'Every song moves into your range by itself. Sing the words on the bars; every note is scored.':
    'Každá pieseň sa sama posunie do vášho rozsahu. Spievajte text na pruhoch, každý tón sa hodnotí.',
  'Picked for your voice': 'Vybrané pre váš hlas',
  '🎄 Christmas carols': '🎄 Vianočné koledy',
  'Folk and nursery songs': 'Ľudové a detské piesne zo sveta',
  'Classics, and the old tunes behind Elvis hits': 'Klasiky a staré melódie, z ktorých vznikli Elvisove hity',
  "Slovak folk and children's songs": 'Slovenské ľudové a detské piesne',
  '28 lessons · 7 units · 7 carol checkpoints': '28 lekcií · 7 častí · 7 kolied ako míľniky',
  'Your path': 'Vaša cesta',
  'Each lesson earns up to three stars, and one star opens the next. Every unit ends with a carol.':
    'Za každú lekciu získate až tri hviezdy a jedna hviezda otvorí ďalšiu. Každá časť končí koledou.',
  'Free practice': 'Voľný tréning',
  'Practice': 'Tréning',
  'Microphone level': 'Hlasitosť mikrofónu',
  'Lower octave': 'O oktávu nižšie',
  'Higher octave': 'O oktávu vyššie',
  'Sing anything: the line is your pitch, green means in tune. Tap a key to hear it and make it your target; tap it again to clear.':
    'Spievajte čokoľvek: čiara ukazuje výšku vášho hlasu, zelená znamená čisto. Ťuknite na kláves: zaznie a stane sa vaším cieľom. Ďalším ťuknutím cieľ zrušíte.',
  'One minute per device: speaker test for pitch accuracy, the best microphone setting, your softest singing and your hiss. Rerun it if the app stops hearing you.':
    'Minúta pre každé zariadenie: test reproduktora na presnosť výšky tónu, najlepšie nastavenie mikrofónu, váš najtichší spev a syčanie. Zopakujte ho, ak vás aplikácia prestane počuť.',
  'Exercises': 'Cvičenia',
  'Repeat any of them as often as you like.': 'Opakujte ktorékoľvek, koľkokrát chcete.',
  '🌬️ Breath hiss': '🌬️ Dlhé syčanie',
  '🎚️ Calibrate hiss': '🎚️ Kalibrovať syčanie',
  '🎢 Sirens': '🎢 Sirény',
  '🐝 Hum': '🐝 Bzučanie',
  '📏 Steady tone': '📏 Stabilný tón',
  '🪜 Relative steps': '🪜 Kroky podľa sluchu',
  'Weak-note drill': 'Precvičenie slabých tónov',
  '10 notes, picked from the ones you miss most.': '10 tónov vybraných z tých, ktoré vám najčastejšie nevychádzajú.',
  'Start': 'Začať',
  'Warm-up': 'Rozospievanie',
  'Exercise': 'Cvičenie',
  'Tempo': 'Tempo',
  'Slow': 'Pomaly',
  'Medium': 'Stredne',
  'Fast': 'Rýchlo',
  'Play it first': 'Najprv prehrať',
  'Range check': 'Kontrola rozsahu',
  'Your progress': 'Váš pokrok',
  'Progress': 'Pokrok',
  'Tiers': 'Ligy',
  'Getting better': 'Ako sa zlepšujete',
  'Your notes': 'Vaše tóny',
  'How often each note was in tune. Brighter is better; dim notes need work.':
    'Ako často ste daný tón trafili čisto. Čím svetlejší, tým lepšie, tmavé tóny ešte treba precvičiť.',
  'Badges': 'Odznaky',
  'Backup': 'Záloha',
  '{by}. In its original key.': '{by}. V pôvodnej tónine.',
  '{by}. Raised to fit your voice.': '{by}. Posunutá vyššie, aby sedela vášmu hlasu.',
  '{by}. Lowered to fit your voice.': '{by}. Posunutá nižšie, aby sedela vášmu hlasu.',
  '{by}. Raised.': '{by}. Posunutá vyššie.',
  '{by}. Lowered.': '{by}. Posunutá nižšie.',
  'fits your voice': 'sedí vášmu hlasu',
  'high for your voice': 'na váš hlas vysoko',
  'low for your voice': 'na váš hlas nízko',
  'Options': 'Možnosti',
  'Key': 'Tónina',
  'Fit my voice': 'Podľa môjho hlasu',
  'Half step down': 'O poltón nižšie',
  'Half step up': 'O poltón vyššie',
  'Band accompaniment': 'Sprievod kapely',
  'Band instruments:': 'Nástroje kapely:',
  'piano, strings, bass and celesta from the': 'klavír, sláčiky, basa a čelesta z',
  '; drums and sleigh bells from the': '; bicie a rolničky z',
  'All': 'Všetky',
  '🎄 Christmas': '🎄 Vianočné',
  '🌙 Calm': '🌙 Pokojné',
  '🎉 Upbeat': '🎉 Veselé',
  '🧸 Kids': '🧸 Detské',
  '🇸🇰 Slovak': '🇸🇰 Slovenské',
  'Any level': 'Všetky úrovne',
  'Any voice': 'Všetky hlasy',
  'Voice': 'Hlas',
  'you': 'vy',
  'No song matches these filters.': 'Týmto filtrom nezodpovedá žiadna pieseň.',
  'Student': 'Študent',
  'Songbird': 'Slávik',
  'Combo': 'Kombo',
  'Wide range': 'Široký rozsah',
  'Rising star': 'Vychádzajúca hviezda',
  'Finish {n} lessons': 'Dokončite {n} lekcií',
  'Sing {n} song along': ['Zaspievajte si {n} pieseň', 'Zaspievajte si {n} piesne', 'Zaspievajte si {n} piesní'],
  'Sing {n} songs along': ['Zaspievajte si {n} pieseň', 'Zaspievajte si {n} piesne', 'Zaspievajte si {n} piesní'],
  'Finish {n} Today sessions': 'Dokončite {n} denných cvičení',
  'A {n}-day streak': 'Séria {n} dní',
  'Three stars on {n} lessons or songs': 'Tri hviezdy v {n} lekciách alebo piesňach',
  '100% {n} times': '100\u00a0% {n}-krát',
  '{n} in-tune notes in a row': '{n} čistých tónov za sebou',
  'Hiss for {n} seconds': 'Syčte {n}\u00a0sekúnd',
  '{n} ear questions right': '{n} správnych odpovedí v cvičeniach sluchu',
  'A range of {n} half steps': 'Rozsah {n} poltónov',
  'Reach level {n}': 'Dosiahnite úroveň {n}',
  '{tier}: {goal}': '{tier}: {goal}',
  'Diamond: the top tier.': 'Diamant: najvyššia liga.',
  'Your progress lives only in this browser. Save a backup file, then open it on your other device to carry your progress over.': 'Váš pokrok je uložený len v tomto prehliadači. Uložte si zálohu do súboru a otvorte ju na druhom zariadení, aby ste si pokrok preniesli.',
  'Save backup': 'Uložiť zálohu',
  'Restore backup': 'Obnoviť zo zálohy',
  'That file is not a Sing backup.': 'Tento súbor nie je záloha aplikácie Kiko Spievaj.',
  'Sync with another device': 'Synchronizácia s iným zariadením',
  'Send your progress as a link to yourself (AirDrop or Messages) and open it on your other device. It merges, nothing is lost. Then send it back the same way so both devices match. The link goes only where you send it.': 'Pošlite si pokrok ako odkaz (cez AirDrop alebo Správy) a otvorte ho na druhom zariadení. Pokrok sa zlúči, nič sa nestratí. Potom ho rovnako pošlite späť, aby sa obe zariadenia zhodovali. Odkaz ide len tam, kam ho pošlete.',
  'Send my progress': 'Poslať môj pokrok',
  'An app on the Home Screen or in the Dock keeps its own progress apart from Safari, so there paste the link instead of opening it.': 'Aplikácia na ploche alebo v Docku má pokrok oddelený od Safari, preto odkaz neotvárajte, ale vložte doň.',
  'Sync link': 'Odkaz na synchronizáciu',
  'Paste a sync link': 'Vložte odkaz na synchronizáciu',
  'Merge': 'Zlúčiť',
  'Replace': 'Nahradiť',
  'Merged: +{xp} XP, lessons: {lessons}, days: {days}.': 'Zlúčené: +{xp}\u00a0XP, lekcie: {lessons}, dni: {days}.',
  'Already in sync: nothing new to merge.': 'Už je synchronizované, nie je čo zlúčiť.',
  'Now send your progress back from this device so both match.': 'Teraz pošlite pokrok späť z tohto zariadenia, aby sa obe zhodovali.',
  'That is not a valid Sing sync link. Nothing was changed.': 'Toto nie je platný synchronizačný odkaz aplikácie Kiko Spievaj. Nič sa nezmenilo.',
  'This progress was saved by a newer version of Sing. Reload the page to update the app, then try again. Nothing was changed.': 'Tento pokrok uložila novšia verzia aplikácie Kiko Spievaj. Obnovte stránku, aby sa aplikácia aktualizovala, a skúste to znova. Nič sa nezmenilo.',
  'Your progress was saved by a newer version of Sing. Reload the page to update the app. Until then, nothing here is saved.': 'Váš pokrok uložila novšia verzia aplikácie Kiko Spievaj. Obnovte stránku, aby sa aplikácia aktualizovala. Dovtedy sa tu nič neukladá.',
  'Open the link on your other device.': 'Otvorte odkaz na druhom zariadení.',
  'Link copied. Send it to your other device with Messages or AirDrop and open it there.': 'Odkaz je skopírovaný. Pošlite ho na druhé zariadenie cez Správy alebo AirDrop a otvorte ho tam.',
  'Copy this link to your other device:': 'Skopírujte tento odkaz na druhé zariadenie:',
  'Merge it with the progress here, or replace this progress with it?': 'Zlúčiť s pokrokom v tomto zariadení, alebo tunajší pokrok nahradiť?',
  'Today': 'Dnes',
  'Path': 'Kurz',
  'Voice': 'Hlas',
  'Close': 'Zavrieť',
  'Voice trainer': 'Tréner spevu',
  'Find your voice type, train your pitch,': 'Zistite svoj hlasový typ, trénujte čistý spev',
  'and watch yourself get better every day.': 'a sledujte, ako sa každý deň zlepšujete.',
  "Let's sing": 'Začať spievať',
  'Uses your microphone; nothing leaves this device.': 'Používa mikrofón, no nič neopustí vaše zariadenie.',
  'Headphones help. On iPhone, turn off silent mode to hear the notes.': 'So slúchadlami je to lepšie. Na iPhone vypnite tichý režim, inak tóny nebudete počuť.',

  // ---------- buttons ----------
  'OK': 'OK',
  'Done': 'Hotovo',
  'Next': 'Ďalej',
  'Finish': 'Dokončiť',
  'Continue': 'Pokračovať',
  'Retry': 'Znova',
  'Again': 'Ešte raz',
  'Try again': 'Skúsiť znova',
  '↻ Try again': '↻ Skúsiť znova',
  '↻ Play again': '↻ Prehrať znova',
  '↻ Hear it again': '↻ Vypočuť znova',
  'Ready': 'Ideme na to',
  'I stopped': 'Koniec',
  'Got it': 'Rozumiem',
  'Next: {title}': 'Ďalej: {title}',
  'See my voice type': 'Zobraziť môj hlasový typ',
  'Sing it again': 'Zaspievať znova',
  'Copy report': 'Kopírovať hlásenie',

  // ---------- feedback, results, toasts ----------
  'Combo ×{n}': 'Kombo ×{n}',
  '{icon} Badge: {name}': '{icon} Odznak: {name}',
  '{icon} New tier: {name}!': '{icon} Nová liga: {name}!',
  '🎉 Level {level}: {title}': '🎉 Úroveň {level}: {title}',
  'On average {n}¢ off pitch.': 'Priemerná odchýlka od tónu: {n}\u00a0¢.',
  'Mostly {n}¢ flat: lift the pitch a little.': 'Väčšinou o {n}\u00a0¢ nižšie: trochu zdvihnite tón.',
  'Mostly {n}¢ sharp: let the pitch relax down a little.': 'Väčšinou o {n}\u00a0¢ vyššie: nechajte tón trochu klesnúť.',
  'It shows most on the high notes.': 'Najviac je to počuť na vysokých tónoch.',
  'It shows most on the low notes.': 'Najviac je to počuť na nízkych tónoch.',
  'You came in about {s} s late: start right on the bar.': 'Nastúpili ste asi o {s}\u00a0s neskôr: začnite presne so začiatkom pruhu.',
  '60% earns a star. Try again!': 'Hviezdu získate za 60\u00a0%. Skúste to znova!',
  'new best!': 'nový rekord!',
  'Wow, perfect!': 'Paráda, bez chyby!',
  'Nice singing!': 'Pekne zaspievané!',
  'Nice, just a bit sharp.': 'Pekne, len trochu vysoko.',
  'Nice, just a bit flat.': 'Pekne, len trochu nízko.',
  "Let's try again!": 'Skúsme to znova!',
  'Report copied: paste it to me': 'Hlásenie je skopírované: vložte mi ho do správy',
  'Copy failed: select the text instead': 'Kopírovanie zlyhalo: označte text ručne',
  'best {pct}': 'rekord {pct}',

  // ---------- lessons and ear quizzes ----------
  'Your saved range is too narrow for this lesson. Redo the range check in Practice, then come back.':
    'Váš uložený rozsah je na túto lekciu príliš úzky. Zopakujte kontrolu rozsahu v časti Tréning a potom sa vráťte.',
  'Hold {note} steady until its bar ends.': 'Držte tón {note} vyrovnane, kým neskončí jeho pruh.',
  'Listen, then sing it back: {notes}': 'Počúvajte a potom zaspievajte: {notes}',
  'You hear the first note. Sing the rest from the bars.': 'Zaznie len prvý tón. Zvyšok spievajte podľa pruhov.',
  'Is the second note higher or lower?': 'Je druhý tón vyšší, alebo nižší?',
  'Which interval is it?': 'Aký je to interval?',
  '✓ Right.': '✓ Správne.',
  '✗ Not quite.': '✗ Tentoraz nie.',
  'In tune means within {n} cents ({diff}).': 'Čisto znamená do {n}\u00a0centov ({diff}).',
  'Grey bars play first; blue bars are your turn.': 'Sivé pruhy zaznejú najprv, modré spievate vy.',
  'Lower': 'Nižší',
  'Higher': 'Vyšší',
  'It went up {n} half step.': ['Druhý tón bol o {n} poltón vyššie.', 'Druhý tón bol o {n} poltóny vyššie.', 'Druhý tón bol o {n} poltónov vyššie.'],
  'It went down {n} half step.': ['Druhý tón bol o {n} poltón nižšie.', 'Druhý tón bol o {n} poltóny nižšie.', 'Druhý tón bol o {n} poltónov nižšie.'],
  '{name}: think "{song}".': '{name}: ako začiatok piesne „{song}“.',
  'Falling {name}: think "{song}", sung upward.': '{name} nadol: ako začiatok piesne „{song}“, len obrátene.',
  'Minor 2nd': 'Malá sekunda',
  'Major 2nd': 'Veľká sekunda',
  'Minor 3rd': 'Malá tercia',
  'Major 3rd': 'Veľká tercia',
  'Perfect 4th': 'Čistá kvarta',
  'Tritone': 'Tritonus',
  'Perfect 5th': 'Čistá kvinta',
  'Minor 6th': 'Malá sexta',
  'Major 6th': 'Veľká sexta',
  'Minor 7th': 'Malá septima',
  'Major 7th': 'Veľká septima',
  'Octave': 'Oktáva',

  // ---------- today's session ----------
  'Step {i}/{n}': 'Krok {i}/{n}',
  'Session complete 🎉': 'Cvičenie dokončené 🎉',
  "I didn't hear you sing this session, so it earned no bonus XP. Check the microphone in Practice.":
    'V tomto cvičení vás nebolo počuť spievať, preto ste nezískali bonusové XP. Skontrolujte mikrofón v časti Tréning.',
  'Great work. 🔥 {n}-day streak.': ['Výborne! 🔥 {n} deň v rade.', 'Výborne! 🔥 {n} dni v rade.', 'Výborne! 🔥 {n} dní v rade.'],
  'Posture': 'Postoj',
  'Breath': 'Dych',
  'Sirens': 'Sirény',
  'Hum': 'Bzučanie',
  'Cool-down': 'Uvoľnenie',
  'Calibrate hiss': 'Kalibrácia syčania',
  'Getting the microphone ready…': 'Pripravujem mikrofón…',
  'Stay quiet for a moment…': 'Chvíľu buďte ticho…',
  'Hiss "sssss" strongly, then get quieter and quieter. Tap "I stopped" the moment you go silent.':
    'Syčte „sssss“ silno a potom čoraz tichšie. Keď stíchnete, hneď ťuknite na „Koniec“.',
  'Saved: your hiss timer is tuned to you.': 'Uložené: meranie syčania je nastavené na vás.',
  "I couldn't hear where your hiss ends, so I'll use a standard setting. That works fine, and I won't ask again. To try once more, use \"Calibrate hiss\" in Practice.":
    'Nebolo počuť, kde vaše syčanie končí, preto použijem bežné nastavenie. Aj to funguje dobre a už sa nebudem pýtať. Ak to chcete skúsiť znova, použite „Kalibrovať syčanie“ v časti Tréning.',
  'Stand tall, feet hip-width apart, knees soft. Shoulders down, chin level, jaw loose. Roll your shoulders and shake out your arms.':
    'Postavte sa vzpriamene, chodidlá na šírku bokov, kolená mierne pokrčené. Plecia dole, brada rovno, sánka uvoľnená. Pokrúžte plecami a vytraste ruky.',
  'The breath timer needs the microphone. Run the mic check in Practice.': 'Meranie dychu potrebuje mikrofón. Spustite nastavenie hlasu v časti Tréning.',
  'Breathe in low, into your belly and lower back. Keep your shoulders still.': 'Nadýchnite sa nízko, do brucha a spodnej časti chrbta. Plecia nechajte v pokoji.',
  'Now hiss "sssss": slow, even, and as long as you can.': 'Teraz syčte „sssss“: pomaly, rovnomerne a čo najdlhšie.',
  "I couldn't hear the hiss. Next time, hiss a little closer to the microphone.": 'Syčanie nebolo počuť. Nabudúce syčte trochu bližšie pri mikrofóne.',
  'New personal best!': 'Nový osobný rekord!',
  'Trained singers manage 30 seconds or more, and it grows with daily practice.': 'Školení speváci vydržia 30\u00a0sekúnd aj viac a s každodenným cvičením to rastie.',
  'Stopped before you did? Recalibrate with "Calibrate hiss" in Practice, or buzz "zzz" instead.':
    'Meranie skončilo skôr ako vy? Spustite znova „Kalibrovať syčanie“ v časti Tréning alebo namiesto syčania bzučte „zzz“.',
  'Lip trill ("brrr") or hum on "ng", sliding from your lowest note to your highest and back, like a siren. Keep it light, no pushing.':
    'Trilkujte perami („brrr“) alebo bzučte na „ng“ a kĺžte od najnižšieho tónu po najvyšší a späť ako siréna. Zľahka, bez tlačenia.',
  "I didn't catch a clear slide. Go slower at the top and bottom, where you turn around.":
    'Jasné kĺzanie sa nepodarilo zachytiť. Hore a dole, kde sa otáčate, choďte pomalšie.',
  'You covered {n} half step.': ['Prešli ste {n} poltón.', 'Prešli ste {n} poltóny.', 'Prešli ste {n} poltónov.'],
  'Your widest yet!': 'Váš doteraz najširší rozsah!',
  'Hum "mmm" on {note}: lips closed, teeth apart. Feel the buzz on your lips and hold it steady.':
    'Bzučte „mmm“ na tóne {note}: pery zatvorené, zuby od seba. Cíťte vibrovanie na perách a držte tón vyrovnane.',
  '{pct} of the time on {note}.': '{pct} času na tóne {note}.',
  'On average {n}¢ off.': 'Priemerná odchýlka {n}\u00a0¢.',
  "I didn't hear the hum: check the level bar in Practice.": 'Bzučanie nebolo počuť: skontrolujte ukazovateľ hlasitosti v časti Tréning.',
  'Gentle sighs on "ah", sliding from high to low, five times. Then a few soft hums and a sip of water.':
    'Päťkrát jemne vzdychnite na „ah“ a skĺznite zhora nadol. Potom niekoľkokrát potichu zabzučte a napite sa vody.',

  // ---------- steady tone ----------
  'Steady tone': 'Stabilný tón',
  'Keep the beat': 'Udržte rytmus',
  '🥁 Keep the beat': '🥁 Udržte rytmus',
  'Very slow': 'Veľmi pomaly',
  'Tempo': 'Tempo',
  'Sing a short "ta" on every click. After 8 clicks they stop: keep singing "ta" at the same speed for 8 more beats.': 'Na každý úder zaspievajte krátke „ta“. Po 8 úderoch metronóm stíchne: spievajte „ta“ ďalej rovnakým tempom ešte 8 dôb.',
  'Listen: one, two, three, four…': 'Počúvajte: raz, dva, tri, štyri…',
  'Get ready…': 'Pripravte sa…',
  'Sing "ta" with the clicks': 'Spievajte „ta“ s metronómom',
  'Keep going on your own!': 'Pokračujte sami!',
  'I heard too few beats. Sing a clear, short "ta" on each beat, a little louder.': 'Bolo počuť príliš málo dôb. Spievajte zreteľné krátke „ta“ na každú dobu, trochu hlasnejšie.',
  'You held the tempo steady.': 'Tempo ste udržali stabilné.',
  'You sped up to {n} BPM: relax and wait for each beat.': 'Zrýchlili ste na {n}\u00a0BPM: uvoľnite sa a počkajte na každú dobu.',
  'You slowed down to {n} BPM: keep the beat moving forward.': 'Spomalili ste na {n}\u00a0BPM: nebrzdite a držte tempo.',
  'You sang ahead of the beat by {n} ms on average.': 'Spievali ste v priemere o {n}\u00a0ms pred dobou.',
  'You sang behind the beat by {n} ms on average.': 'Spievali ste v priemere o {n}\u00a0ms za dobou.',
  'Beats sung alone: {hits} of {n}, typically {ms} ms off.': 'Doby bez metronómu: {hits} z {n}, zvyčajne o {ms}\u00a0ms vedľa.',
  'Straight tone, steady within ±{n}¢.': 'Rovný tón, stabilný v rozpätí ±{n}\u00a0¢.',
  "A solid base. Vibrato comes by itself once breath and throat are relaxed; don't force it.":
    'Pevný základ. Vibrato príde samo, keď sa uvoľní dych aj hrdlo, nenúťte ho.',
  'Natural vibrato: {rate} waves a second, ±{n}¢.': 'Prirodzené vibrato: {rate}-krát za sekundu, ±{n}\u00a0¢.',
  'A healthy vibrato. For control, try holding the first two seconds straight, then let it in.':
    'Zdravé vibrato. Pre lepšiu kontrolu skúste prvé dve sekundy držať tón rovno a až potom vibrato pustiť.',
  'Fast tremble: {rate} waves a second.': 'Rýchle chvenie: {rate}-krát za sekundu.',
  'Usually tension in the throat or jaw. Drop the jaw, breathe low into the belly and sing a little softer.':
    'Väčšinou ide o napätie v hrdle alebo v sánke. Uvoľnite sánku, dýchajte nízko do brucha a spievajte o niečo tichšie.',
  'Uneven wobble, about ±{n}¢.': 'Nepravidelné kolísanie, asi ±{n}\u00a0¢.',
  'The breath is not steady yet. Do the breath hiss, then hold a lower, softer note.':
    'Dych ešte nie je stabilný. Urobte cvičenie so syčaním a potom držte nižší, tichší tón.',
  'Pick any comfortable note and sing "ah". Hold it as level as a ruler for 6 seconds. Breathe low first.':
    'Vyberte si ľubovoľný pohodlný tón a spievajte „ah“. Držte ho 6 sekúnd rovno ako podľa pravítka. Najprv sa nízko nadýchnite.',
  'Sing now and hold it…': 'Spievajte a držte tón…',
  "I couldn't hear a held note. Sing a little louder, closer to the microphone.": 'Držaný tón nebolo počuť. Spievajte trochu hlasnejšie a bližšie pri mikrofóne.',
  'The pitch sagged {n}¢ over the hold: keep the breath support to the very end.': 'Počas držania tón klesol o {n}\u00a0¢: udržte dychovú oporu až do konca.',
  'The pitch rose {n}¢ over the hold: keep the breath support to the very end.': 'Počas držania tón stúpol o {n}\u00a0¢: udržte dychovú oporu až do konca.',

  // ---------- relative steps ----------
  'Relative steps': 'Kroky podľa sluchu',
  'Do re mi re do': 'Do re mi re do',
  'Up to sol and back': 'Hore po sol a späť',
  'Arpeggio': 'Arpeggio',
  'Down and back': 'Nadol a späť',
  'No reference notes. You pick a starting note, sing a pattern from it, then move the whole pattern up a whole step by ear, like singing a song in a new key.':
    'Bez referenčných tónov. Vyberiete si počiatočný tón, zaspievate z neho vzorec a potom celý vzorec podľa sluchu posuniete o celý tón vyššie, ako keď spievate pieseň v novej tónine.',
  'Pattern': 'Vzorec',
  'Sing any comfortable note on "la" and hold it…': 'Zaspievajte ľubovoľný pohodlný tón na „la“ a držte ho…',
  "I couldn't hear a steady note. Try again a little louder.": 'Stabilný tón nebolo počuť. Skúste to znova trochu hlasnejšie.',
  'Now the same, starting a whole step higher than last time. Find it by ear.': 'Teraz to isté, ale o celý tón vyššie ako minule. Nájdite ho podľa sluchu.',
  'Your note is {note}. Sing {name} from it, following the bars.': 'Váš tón je {note}. Zaspievajte z neho „{name}“ podľa pruhov.',

  // ---------- set up my voice ----------
  'Getting the microphone ready (it needs a few seconds to warm up)…': 'Pripravujem mikrofón (potrebuje pár sekúnd na zahriatie)…',
  'Speaker test: stay quiet while the phone plays {note}…': 'Test reproduktora: buďte ticho, kým telefón hrá tón {note}…',
  'Sing now: a steady "aaah" at normal volume…': 'Teraz spievajte: vyrovnané „aaah“ normálnou hlasitosťou…',
  'Soft singing': 'Tichý spev',
  'This device heard the test notes a little off, so I corrected for it.': 'Toto zariadenie počulo testovacie tóny trochu falošne, teraz je to opravené.',
  'This device hears notes in tune.': 'Toto zariadenie počuje tóny čisto.',
  "This browser can't do the speaker check. That's fine: nothing needs fixing.": 'Tento prehliadač kontrolu reproduktora nezvládne. Nevadí, nič netreba opravovať.',
  "I couldn't hear the test notes (headphones in, or volume down?). That's fine: nothing was changed.":
    'Testovacie tóny nebolo počuť (máte zapojené slúchadlá alebo stlmený zvuk?). Nevadí, nič sa nezmenilo.',
  'I can hear your singing clearly.': 'Váš spev počujem jasne.',
  'The microphone hears almost nothing. Check that nothing covers it, close other apps that use the mic, or try wired headphones with a mic.':
    'Mikrofón takmer nič nezachytáva. Skontrolujte, či ho nič nezakrýva, zatvorte iné aplikácie, ktoré používajú mikrofón, alebo skúste káblové slúchadlá s mikrofónom.',
  'I hear sound but no clear note. Try again a little closer to the microphone. If it keeps happening, send me the "Details for support" from the last screen.':
    'Zvuk počujem, ale jasný tón nie. Skúste to znova trochu bližšie pri mikrofóne. Ak sa to opakuje, pošlite mi „Podrobnosti pre podporu“ z poslednej obrazovky.',
  "I didn't hear a note, so I'll use a standard setting. You can run the setup again and sing a little closer to the microphone.":
    'Tón nebolo počuť, preto použijem bežné nastavenie. Nastavenie môžete spustiť znova a spievať trochu bližšie pri mikrofóne.',
  'Saved: soft singing counts too.': 'Uložené: počíta sa aj tichý spev.',
  'All set ✓': 'Všetko je pripravené ✓',
  'I can hear you clearly.': 'Počujem vás jasne.',
  'Soft singing counts.': 'Tichý spev sa počíta.',
  'Soft singing uses a standard setting.': 'Tichý spev má bežné nastavenie.',
  'Your hiss timer is tuned.': 'Meranie syčania je nastavené.',
  'Your hiss timer uses a standard setting.': 'Meranie syčania má bežné nastavenie.',
  'You can run this again any time from Practice.': 'Kedykoľvek to môžete zopakovať v časti Tréning.',
  'Details for support': 'Podrobnosti pre podporu',
  'Sing "aaah" on a comfortable note, then get softer and softer until you stop. Tap "I stopped" when you go silent.':
    'Spievajte „aaah“ na pohodlnom tóne a potom čoraz tichšie, až kým neprestanete. Keď stíchnete, ťuknite na „Koniec“.',
  "About a minute, once per device. Quiet room, headphones off, phone or laptop at arm's length. First the speaker plays three test notes: stay quiet. Then sing \"aaah\" twice when asked.":
    'Asi minúta, raz pre každé zariadenie. Tichá miestnosť, bez slúchadiel, telefón alebo notebook na dĺžku paže. Najprv reproduktor zahrá tri testovacie tóny: buďte ticho. Potom na výzvu dvakrát zaspievajte „aaah“.',

  // ---------- sing along ----------
  'Guide melody (use headphones for an honest score)': 'Vodiaca melódia (so slúchadlami bude hodnotenie presné)',
  'Guide melody (needs headphones: turn on "I use headphones" in Practice)': 'Vodiaca melódia (len so slúchadlami: zapnite „Používam slúchadlá“ v časti Tréning)',
  'Speed': 'Rýchlosť',
  'speed|Normal': 'Normálne',
  'level|Medium': 'Stredná',
  'Fits your voice': 'Sedí vášmu hlasu',
  'A little too wide for your voice: a stretch goal': 'Na váš hlas trochu široká: cieľ do budúcna',
  'Fits your {n}-half-step range': ['Zmestí sa do vášho rozsahu ({n} poltón)', 'Zmestí sa do vášho rozsahu ({n} poltóny)', 'Zmestí sa do vášho rozsahu ({n} poltónov)'],
  'Needs {n} more half step: a stretch goal': ['Chýba {n} poltón: cieľ do budúcna', 'Chýbajú {n} poltóny: cieľ do budúcna', 'Chýba {n} poltónov: cieľ do budúcna'],
  // the song ladder ('Sing along' is tier 4, translated with the static page)
  'Note by note': 'Tón po tóne',
  'Hum each line': 'Bzučanie po riadkoch',
  'Sing each line': 'Spev po riadkoch',
  'I play a note, you hum it back. Missed it? I play it again.': 'Zahrám tón a vy ho zabzučíte. Netrafili ste? Zahrám ho znova.',
  'I play a line, then wait while you hum it back.': 'Zahrám riadok a počkám, kým ho zabzučíte.',
  'I play a line, then wait while you sing it back with the words.': 'Zahrám riadok a počkám, kým ho zaspievate aj so slovami.',
  'The whole song in time, with the words.': 'Celá pieseň v tempe, so slovami.',
  'Start: {tier}': 'Začať: {tier}',
  'Skip to sing': 'Rovno spievať',
  'Listen, then hum {note} back.': 'Počúvajte a potom zabzučte tón {note}.',
  'Not quite. Listen again and hum {note}.': 'Ešte nie. Počúvajte znova a zabzučte tón {note}.',
  'Skip this note': 'Preskočiť tento tón',
  'Listen…': 'Počúvajte…',
  'Your turn: hum it back.': 'Teraz vy: zabzučte to.',
  'Your turn: sing the words.': 'Teraz vy: zaspievajte to so slovami.',

  // ---------- range check ----------
  'Sing down to your lowest comfortable note and hold it for a second. Try a few times, going a little lower each time.':
    'Spievajte smerom nadol k najnižšiemu tónu, ktorý je vám ešte príjemný, a sekundu ho podržte. Skúste to niekoľkokrát, zakaždým o kúsok nižšie.',
  'Now your highest comfortable note: no straining, no shouting. Hold it for a second.':
    'Teraz najvyšší príjemný tón: bez namáhania a bez kriku. Podržte ho sekundu.',
  'Your range: {lo} to {hi}. That sounds like a {voice}. Exercises now fit it.':
    'Váš rozsah: {lo} až {hi}. Znie to ako {voice}. Cvičenia sa mu odteraz prispôsobia.',
  "I couldn't hear both ends clearly (they need to be at least a fifth apart). Try again, or pick your voice type:":
    'Oba krajné tóny nebolo jasne počuť (musia byť od seba aspoň kvintu). Skúste to znova alebo si vyberte hlasový typ:',
  'Saved: {name}, {lo} to {hi}.': 'Uložené: {name}, {lo} až {hi}.',

  // ---------- free practice ----------
  'Your range is too small for this one: pick a shorter pattern.': 'Na toto cvičenie je váš rozsah príliš malý: vyberte kratší vzorec.',
  'Listen, then sing: {notes}': 'Počúvajte a potom spievajte: {notes}',
  '{pct} in tune.': '{pct} tónov čisto.',
  'Three notes 1-2-3-2-1': 'Tri tóny 1-2-3-2-1',
  'Five-note scale': 'Päťtónová stupnica',
  'Arpeggio 1-3-5-8-5-3-1': 'Arpeggio 1-3-5-8-5-3-1',
  'Thirds 1-3-2-4-3-5-4-2-1': 'Tercie 1-3-2-4-3-5-4-2-1',
  'Minor five': 'Päť tónov v mole',
  'Octave and down': 'Oktáva a nadol',

  // ---------- home, HUD and course map ----------
  'Ear {id}: {title}': 'Sluch {id}: {title}',
  'Lesson {id}: {title}': 'Lekcia {id}: {title}',
  'Lv {n}': 'Úr. {n}',
  'Goal done! Sing a carol just for fun?': 'Cieľ splnený! Zaspievate si koledu len tak pre radosť?',
  "Your {n}-day streak ended. Let's start a new one today!": ['Vaša séria ({n} deň v rade) sa skončila. Začnime dnes novú!', 'Vaša séria ({n} dni v rade) sa skončila. Začnime dnes novú!', 'Vaša séria ({n} dní v rade) sa skončila. Začnime dnes novú!'],
  'A streak freeze saved your {n}-day streak!': ['Zmrazenie série zachránilo vašu sériu ({n} deň v rade)!', 'Zmrazenie série zachránilo vašu sériu ({n} dni v rade)!', 'Zmrazenie série zachránilo vašu sériu ({n} dní v rade)!'],
  '🧊 ×{n} streak freeze': ['🧊 ×{n} zmrazenie série', '🧊 ×{n} zmrazenia série', '🧊 ×{n} zmrazení série'],
  '🧊 Earn a streak freeze every 7 days in a row': '🧊 Každých 7 dní v rade získate zmrazenie série',
  'Day {n}!': 'Deň {n}!',
  'Daily goal reached. Your streak is safe!': 'Denný cieľ je splnený. Vaša séria je v bezpečí!',
  '🧊 You earned a streak freeze.': '🧊 Získali ste zmrazenie série.',
  'Tomorrow: {title}': 'Zajtra: {title}',
  'Beat your best for full XP.': 'Plné XP získate, keď prekonáte svoj rekord.',
  "{n}-day streak! Let's keep it going.": ['{n} deň v rade! Pokračujme.', '{n} dni v rade! Pokračujme.', '{n} dní v rade! Pokračujme.'],
  "Hi, I'm Kiko! Let's sing some carols.": 'Vitajte, som Kiko! Poďme spievať koledy.',
  "Hi, I'm Kiko! Ready to sing?": 'Vitajte, som Kiko! Môžeme spievať?',
  'Level {level} · {icon} {tier}': 'Úroveň {level} · {icon} {tier}',
  '{n} XP to level {level}': 'Ešte {n}\u00a0XP do úrovne {level}',
  '🔥 {n} day': ['🔥 {n} deň', '🔥 {n} dni', '🔥 {n} dní'],
  '🎉 Chest opened. New quests tomorrow!': '🎉 Truhlica otvorená. Nové úlohy budú zajtra!',
  '🎁 +{n} XP from the chest!': '🎁 +{n}\u00a0XP z truhlice!',
  '🎁 Open your chest': '🎁 Otvorte truhlicu',
  '🎁 Finish all three for a chest worth +{n} XP': '🎁 Splňte všetky tri a získate truhlicu s +{n}\u00a0XP',
  'Daily goal reached. See you tomorrow!': 'Denný cieľ splnený. Uvidíme sa zajtra!',
  'One session reaches the daily goal and keeps your streak alive.': 'Jedno cvičenie splní denný cieľ a udrží vašu sériu.',
  'Course: {id} {title} →': 'Kurz: {id} {title} →',
  'Unit {n}': 'Časť {n}',
  'Finish all lessons of this unit first.': 'Najprv dokončite všetky lekcie tejto časti.',
  'START': 'ŠTART',
  'Sing along: {title}': 'Spievajte: {title}',
  'Checkpoint: {title}': 'Míľnik: {title}',

  // ---------- charts ----------
  'One more session to draw a trend.': 'Ešte jedno cvičenie a ukáže sa trend.',
  'No data yet.': 'Zatiaľ žiadne údaje.',
  'Numbers': 'Čísla',
  'In tune': 'Čisto zaspievané',
  "Share of each day's notes sung in tune. Higher is better.": 'Podiel tónov zaspievaných v daný deň čisto. Viac je lepšie.',
  'Pitch error': 'Odchýlka od tónu',
  'Average distance from the target note. Lower is better.': 'Priemerná vzdialenosť od cieľového tónu. Menej je lepšie.',
  'Length of the "sss" hiss in each session.': 'Dĺžka syčania „sss“ pri každom cvičení.',
  'Siren range': 'Rozsah sirén',
  'Half steps covered by your sirens.': 'Koľko poltónov prejdete pri sirénach.',
  '{n} half step': ['{n} poltón', '{n} poltóny', '{n} poltónov'],
  'New badge': ['Nový odznak', 'Nové odznaky', 'Nových odznakov'],
  'How it works': 'Ako to funguje',
  'Lowest so far: {note}': 'Zatiaľ najnižší: {note}',
  'Highest so far: {note}': 'Zatiaľ najvyšší: {note}',

  // ---------- voice page ----------
  'Your range': 'Váš rozsah',
  'Typical {low} range': 'Bežný rozsah: {low}',
  'Original key': 'Pôvodná tónina',
  'Up {n}': 'O {n} vyššie',
  'Down {n}': 'O {n} nižšie',
  'Up {n} half step': ['O {n} poltón vyššie', 'O {n} poltóny vyššie', 'O {n} poltónov vyššie'],
  'Down {n} half step': ['O {n} poltón nižšie', 'O {n} poltóny nižšie', 'O {n} poltónov nižšie'],
  'half step': ['poltón', 'poltóny', 'poltónov'],
  'octave up': 'o oktávu vyššie',
  'octave down': 'o oktávu nižšie',
  'half step more': ['poltón navyše', 'poltóny navyše', 'poltónov navyše'],
  'None of the songs I have data for fits yet. Widen your range with the Sirens and the course.':
    'Zatiaľ nesedí žiadna z piesní, o ktorých mám údaje. Rozšírte si rozsah sirénami a kurzom.',
  'Stretch goals': 'Ciele do budúcna',
  'C4 · middle C': 'C4 · stredné C',
  'You': 'Vy',
  'Typical man': 'Typický muž',
  'Typical woman': 'Typická žena',
  'Singer ranges are full reported ranges, falsetto and whistle notes included, from ':
    'Rozsahy spevákov sú celé uvádzané rozsahy vrátane falzetu a píšťalkového registra, podľa ',
  '. Their songs use far less.': '. Ich piesne využívajú oveľa menej.',
  'Your voice type': 'Váš hlasový typ',
  'You are a {name}': 'Ste {low}',
  'Lowest': 'Najnižší',
  'Highest': 'Najvyšší',
  '{n} octaves': '{n} oktávy',
  'Your range on the piano': 'Váš rozsah na klavíri',
  'Closest to your range': 'Najbližšie k vášmu rozsahu',
  'Singers whose range is most like yours.': 'Speváci, ktorých rozsah sa najviac podobá vášmu.',
  'Your range fits inside': 'Váš rozsah sa zmestí do ich rozsahu',
  'Every note you can sing is within their range.': 'Každý tón, ktorý zaspievate, je aj v ich rozsahu.',
  'Songs that fit your range': 'Piesne pre váš rozsah',
  'Each fits between your lowest and highest note, in the key shown.': 'Každá sa zmestí medzi váš najnižší a najvyšší tón v uvedenej tónine.',
  'Song ranges are the lowest and highest sung notes of the recording, from sheet music via ':
    'Rozsahy piesní sú najnižší a najvyšší spievaný tón nahrávky podľa nôt z ',
  'Redo the range check': 'Zopakovať kontrolu rozsahu',
  'Find your voice': 'Nájdite svoj hlas',
  'Sing your lowest and highest comfortable notes. In a minute you will know your voice type, which singers share your range, and which songs fit you.':
    'Zaspievajte svoj najnižší a najvyšší príjemný tón. O minútu budete poznať svoj hlasový typ, spevákov s podobným rozsahom aj piesne, ktoré vám sedia.',
  'The seven voice types': 'Sedem hlasových typov',
  'Standard comfortable ranges. Trained singers often reach a few half steps beyond them.':
    'Bežné pohodlné rozsahy. Školení speváci často siahnu o pár poltónov ďalej.',
  ' · you': ' · vy',
  'male': 'muži',
  'female': 'ženy',
  'Famous: {famous}': 'Známe hlasy: {famous}',
  'Johnny Cash (bass-baritone), Barry White, Leonard Cohen': 'Johnny Cash (basbarytón), Barry White, Leonard Cohen',

  // ---------- progress page ----------
  'XP in total': 'XP celkom',
  'day streak · best {best}': ['deň v rade · rekord {best}', 'dni v rade · rekord {best}', 'dní v rade · rekord {best}'],
  'of {n} stars': 'z {n} hviezd',
  'minute sung': ['minúta spevu', 'minúty spevu', 'minút spevu'],
  'longest hiss': 'najdlhšie syčanie',
  'Earned {date}': 'Získaný {date}',
  'Now: {lo} to {hi} ({voice}).': 'Teraz: {lo} až {hi} ({voice}).',

  // ---------- engine.js: mic status and verdicts ----------
  'Microphone off ({error}). On iPhone: Settings › Apps › Safari › Microphone › Allow, then reopen the app.':
    'Mikrofón je vypnutý ({error}). Na iPhone: Nastavenia › Aplikácie › Safari › Mikrofón › Povoliť, potom aplikáciu znova otvorte.',
  'not allowed': 'nepovolený',
  'Audio is paused by the system ({state}). Tap anywhere to wake it.': 'Systém pozastavil zvuk ({state}). Ťuknite kamkoľvek a zvuk sa obnoví.',
  'Microphone warming up…': 'Mikrofón sa zahrieva…',
  'The microphone sends pure silence. Close the app fully (swipe it away) and open it again.':
    'Mikrofón posiela úplné ticho. Aplikáciu úplne zatvorte (potiahnutím nahor) a znova ju otvorte.',
  'No mic': 'Bez mik.',
  'Perfect': 'Perfektne',
  'Great': 'Skvele',
  'Good': 'Dobre',
  'Miss': 'Vedľa',

  // ---------- course.js: units, lessons, voice types ----------
  'First notes': 'Prvé tóny',
  'One note': 'Jeden tón',
  'Hear a note, then sing it back. The notes stay close together.': 'Vypočujte si tón a zopakujte ho. Tóny sú blízko seba.',
  'Nearby notes': 'Blízke tóny',
  'A little more distance between the notes.': 'Tóny sú od seba o niečo ďalej.',
  'Hold it': 'Držanie tónu',
  'Hear the note, then hold it steady for three seconds.': 'Vypočujte si tón a potom ho tri sekundy vyrovnane držte.',
  'Across your range': 'Celým rozsahom',
  'Notes from your whole comfortable range.': 'Tóny z celého vášho pohodlného rozsahu.',
  'Steps': 'Kroky',
  'Neighbours': 'Susedné tóny',
  'Two notes a step apart: 1-2-1.': 'Dva tóny vzdialené o stupeň: 1-2-1.',
  'Three notes': 'Tri tóny',
  '1-2-3-2-1, moving up each round.': '1-2-3-2-1, v každom kole o kúsok vyššie.',
  'The classic warm-up: up five notes and back.': 'Klasické rozospievanie: päť tónov hore a späť.',
  'Minor mood': 'Mollová nálada',
  'The same shapes in minor: the third is a half step lower.': 'Tie isté postupy v mole: tercia je o poltón nižšie.',
  'Leaps': 'Skoky',
  'Thirds': 'Tercie',
  'Jump a third and back, major then minor.': 'Skok o terciu a späť, najprv veľkú, potom malú.',
  'Major chord': 'Durový akord',
  'Sing the notes of a chord: 1-3-5-3-1.': 'Zaspievajte tóny akordu: 1-3-5-3-1.',
  'Fifths and octaves': 'Kvinty a oktávy',
  'Bigger jumps. Aim for the top note before you sing it.': 'Väčšie skoky. Horný tón si predstavte skôr, ako ho zaspievate.',
  'Thirds pattern': 'Terciový vzorec',
  '1-3-2-4-3-5-4-2-1: a workout for your ear.': '1-3-2-4-3-5-4-2-1: tréning pre váš sluch.',
  'Control': 'Ovládanie hlasu',
  'Long notes': 'Dlhé tóny',
  'Five seconds per note. Keep the line flat.': 'Päť sekúnd na tón. Čiara má zostať rovná.',
  'Quick scale': 'Rýchla stupnica',
  'The five-note scale, faster.': 'Päťtónová stupnica, rýchlejšie.',
  'Quick arpeggio': 'Rýchle arpeggio',
  '1-3-5-8-5-3-1, light and quick.': '1-3-5-8-5-3-1, zľahka a svižne.',
  'Edges of your range': 'Okraje rozsahu',
  'Hold notes near your lowest and highest. Stay relaxed.': 'Držte tóny blízko svojho najnižšieho a najvyššieho tónu. Zostaňte uvoľnení.',
  'Memory': 'Pamäť',
  'Echo 3': 'Ozvena 3',
  'Hear a short tune, sing it back.': 'Vypočujte si krátku melódiu a zopakujte ju.',
  'Echo 4': 'Ozvena 4',
  'Four-note tunes with small jumps.': 'Štvortónové melódie s malými skokmi.',
  'Echo 5': 'Ozvena 5',
  'Five-note tunes with bigger jumps.': 'Päťtónové melódie s väčšími skokmi.',
  'Sing from the bars': 'Spev podľa pruhov',
  'You hear only the first note. Read the rest from the bars.': 'Zaznie len prvý tón. Zvyšok čítajte z pruhov.',
  'Ear': 'Sluch',
  'Higher or lower?': 'Vyšší, alebo nižší?',
  'Is the second note higher or lower than the first?': 'Je druhý tón vyšší, alebo nižší ako prvý?',
  'Big intervals': 'Veľké intervaly',
  'Major 3rd, 5th and octave.': 'Veľká tercia, čistá kvinta a oktáva.',
  'More intervals': 'Ďalšie intervaly',
  'Six intervals, all rising.': 'Šesť intervalov, všetky stúpajúce.',
  'All intervals': 'Všetky intervaly',
  'All twelve, rising or falling.': 'Všetkých dvanásť, stúpajúce aj klesajúce.',
  'Mastery': 'Majstrovstvo',
  'Pro scale': 'Pro stupnica',
  'Five-note scales at ±15 cents.': 'Päťtónové stupnice s presnosťou ±15\u00a0centov.',
  'Pro arpeggio': 'Pro arpeggio',
  'Arpeggios at ±15 cents.': 'Arpeggiá s presnosťou ±15\u00a0centov.',
  'Pro long notes': 'Pro dlhé tóny',
  'Five steady seconds at ±15 cents.': 'Päť vyrovnaných sekúnd s presnosťou ±15\u00a0centov.',
  'Pro echo': 'Pro ozvena',
  'Five-note tunes with big jumps at ±15 cents.': 'Päťtónové melódie s veľkými skokmi s presnosťou ±15\u00a0centov.',

  'Bass': 'Bas',
  'Baritone': 'Barytón',
  'Tenor': 'Tenor',
  'Countertenor': 'Kontratenor',
  'Contralto': 'Alt',
  'Mezzo-soprano': 'Mezzosoprán',
  'Soprano': 'Soprán',
  'The lowest voice and the floor of every choir. A true bass is rare: most low male voices are bass-baritones.':
    'Najnižší hlas a základ každého zboru. Skutočný bas je vzácny: väčšina nízkych mužských hlasov sú basbarytóny.',
  'The most common male voice: warm in the middle with a solid low end. Most songs written for men sit right in it.':
    'Najčastejší mužský hlas: teplý v strede, s pevnou hĺbkou. Väčšina piesní pre mužov leží práve v ňom.',
  'The high male voice, bright and ringing at the top. Opera gives it most of the leading roles.':
    'Vysoký mužský hlas, jasný a zvučný vo výškach. V opere mu patrí väčšina hlavných úloh.',
  'A man singing in the alto range, mostly with a trained falsetto. Heard above all in Baroque music.':
    'Muž spievajúci v altovom rozsahu, väčšinou vyškoleným falzetom. Počuť ho najmä v barokovej hudbe.',
  'The lowest female voice: dark, rich and rare. It overlaps a lot with a tenor.':
    'Najnižší ženský hlas: tmavý, plný a vzácny. Veľmi sa prekrýva s tenorom.',
  'The middle female voice and the most common one: full in the middle, flexible up high.':
    'Stredný a najčastejší ženský hlas: plný v strede, ohybný vo výškach.',
  'The highest voice: light and bright, with the top notes that carry over an orchestra.':
    'Najvyšší hlas: ľahký a jasný, s výškami, ktoré sa nesú ponad orchester.',

  // ---------- game.js: levels, tiers, badges, difficulty, quests ----------
  'Shower singer': 'Koncert v sprche',
  'Hummer': 'Pobrukovanie',
  'Campfire singer': 'Spev pri táboráku',
  'Choir newbie': 'Nová posila zboru',
  'Chorister': 'Stály hlas zboru',
  'Section lead': 'Opora zboru',
  'Soloist': 'Sólový spev',
  'Lead vocalist': 'Hlavný vokál',
  'Virtuoso': 'Virtuózny hlas',
  'Maestro': 'Maestro',
  'Bronze': 'Bronz',
  'Silver': 'Striebro',
  'Gold': 'Zlato',
  'Platinum': 'Platina',
  'Diamond': 'Diamant',
  'Easy': 'Ľahká',
  'Normal': 'Normálna',
  'Hard': 'Ťažká',
  'Pro': 'Pro',
  'Wider target: within about half a half step counts.': 'Širší cieľ: počíta sa odchýlka približne do polovice poltónu.',
  'The standard targets of each lesson.': 'Štandardné ciele každej lekcie.',
  'Tighter targets, 25% more XP.': 'Prísnejšie ciele, o 25\u00a0% viac XP.',
  'Half the target width, 50% more XP.': 'Polovičná šírka cieľa, o 50\u00a0% viac XP.',
  'First lesson': 'Prvá lekcia',
  'Finish any lesson': 'Dokončite ľubovoľnú lekciu',
  'Warmed up': 'Hlas rozohriaty',
  'Finish a Today session': 'Dokončite denné cvičenie',
  'On fire': 'V ráži',
  'A 3-day streak': '3 dni v rade',
  'One week': 'Celý týždeň',
  'A 7-day streak': '7 dní v rade',
  'Holiday hero': 'Sviatky so spevom',
  'A 14-day streak': '14 dní v rade',
  'Three stars': 'Tri hviezdy',
  'Three stars on a lesson': 'Tri hviezdy za lekciu',
  'Flawless': 'Bez chyby',
  '100% on a lesson': '100\u00a0% v lekcii',
  'Combo ×10': 'Kombo ×10',
  '10 in-tune notes in a row': '10 čistých tónov za sebou',
  'Combo ×25': 'Kombo ×25',
  '25 in-tune notes in a row': '25 čistých tónov za sebou',
  'Long breath': 'Dlhý dych',
  'Hiss for 20 seconds': 'Syčte 20\u00a0sekúnd',
  'Iron lungs': 'Železné pľúca',
  'Hiss for 30 seconds': 'Syčte 30\u00a0sekúnd',
  'Good ear': 'Dobrý sluch',
  '25 ear questions right': '25 správnych odpovedí v cvičeniach sluchu',
  'Octave and a half': 'Oktáva a pol',
  'A range of 18 half steps': 'Rozsah 18 poltónov',
  'Two octaves': 'Dve oktávy',
  'A range of 24 half steps': 'Rozsah 24 poltónov',
  'Reach level 5': 'Dosiahnite úroveň 5',
  'Graduate': 'Kurz zvládnutý',
  'A star on every lesson': 'Hviezda za každú lekciu',
  'Earn 60 XP': 'Získajte 60\u00a0XP',
  'Sing a song': 'Zaspievajte pieseň',
  'Hit 15 Perfect notes': 'Zaspievajte 15 tónov na „Perfektne“',
  'Finish 2 lessons': 'Dokončite 2 lekcie',
  'Hold a steady tone': 'Udržte stabilný tón',
  'Reach a 12-note combo': 'Dosiahnite kombo 12 tónov',
  'Sing for 5 minutes': 'Spievajte 5 minút',

  // ---------- result review, tuner target, demo glides, headphones ----------
  'Listen back': 'Vypočujte si záznam',
  '▶ Reference': '▶ Predloha',
  '▶ You': '▶ Vy',
  '▶ Both': '▶ Oboje',
  'Work on these': 'Na tomto zapracujte',
  'Practise this line': 'Precvičiť tento riadok',
  'Practise this round': 'Precvičiť toto kolo',
  'Practise line {n}': 'Precvičenie: riadok {n}',
  'Practise round {n}': 'Precvičenie: kolo {n}',
  'Line {n}, "{word}": {what}': 'Riadok {n}, „{word}“: {what}',
  'Line {n}, {note}: {what}': 'Riadok {n}, {note}: {what}',
  'Round {n}, {note}: {what}': 'Kolo {n}, {note}: {what}',
  'not heard: sing out': 'nebolo vás počuť: spievajte nahlas',
  '{n}¢ flat: aim higher': 'o {n} ¢ nižšie: mierte vyššie',
  '{n}¢ sharp: aim lower': 'o {n} ¢ vyššie: mierte nižšie',
  '{s} s late: come in right on the bar': 'o {s}\u00a0s neskôr: nastúpte presne so začiatkom pruhu',
  '{n}¢ off on average: hold it steadier': 'priemerne o {n} ¢ vedľa: držte tón pevnejšie',
  'Your turn: sing it back.': 'Teraz vy: zaspievajte to.',
  'Clean: nothing left to fix here.': 'Čisto: tu už nie je čo opravovať.',
  '🎯 {note}: sing it': '🎯 {note}: zaspievajte ho',
  '🎯 {note} · ✓ in tune': '🎯 {note} · ✓ čisto',
  '🎯 {note} · {c}¢ flat: go up': '🎯 {note} · o {c} ¢ nižšie: choďte vyššie',
  '🎯 {note} · {c}¢ sharp: go down': '🎯 {note} · o {c} ¢ vyššie: choďte nižšie',
  '🎯 {note} · {n} half step low: go up': ['🎯 {note} · o {n} poltón nižšie: choďte vyššie', '🎯 {note} · o {n} poltóny nižšie: choďte vyššie', '🎯 {note} · o {n} poltónov nižšie: choďte vyššie'],
  '🎯 {note} · {n} half step high: go down': ['🎯 {note} · o {n} poltón vyššie: choďte nižšie', '🎯 {note} · o {n} poltóny vyššie: choďte nižšie', '🎯 {note} · o {n} poltónov vyššie: choďte nižšie'],
  'Listen first: a siren slides from low to high and back.': 'Najprv počúvajte: siréna sa kĺže zdola nahor a späť.',
  'Listen first: one gentle sigh, from high to low.': 'Najprv počúvajte: jeden jemný povzdych zhora nadol.',
  'Use headphones for honest scores': 'So slúchadlami je hodnotenie presné',
  'Through a speaker the microphone also hears the melody I play and can count it as your singing, so the score comes out too good. With headphones it hears only you. Without them, I leave the melody out while you sing, so only your voice counts.':
    'Cez reproduktor mikrofón počuje aj melódiu, ktorú hrám, a môže ju započítať ako váš spev, takže hodnotenie vyjde lepšie, ako by malo. So slúchadlami počuje len vás. Bez nich počas spevu melódiu vynechám, takže sa počíta len váš hlas.',
  'I use headphones': 'Používam slúchadlá',
  'No headphones': 'Bez slúchadiel',
  'Headphones keep the score honest: through a speaker the microphone hears the guide melody too. Without them the songs leave the melody out while you sing.':
    'So slúchadlami je hodnotenie presné: cez reproduktor mikrofón počuje aj vodiacu melódiu. Bez nich piesne melódiu počas spevu vynechajú.',

  // ---------- song credits and notes (titles and lyrics stay in their own language) ----------
  'Tune "New Britain" (1829), words John Newton (1779)': 'Melódia „New Britain“ (1829), text John Newton (1779)',
  'Traditional, words Sarah Josepha Hale (1830)': 'Ľudová, text Sarah Josepha Hale (1830)',
  'Traditional, words Jane Taylor (1806)': 'Ľudová, text Jane Taylor (1806)',
  'Traditional Welsh, words Thomas Oliphant (1862)': 'Waleská ľudová, text Thomas Oliphant (1862)',
  'Traditional French round': 'Francúzsky ľudový kánon',
  'Traditional English carol': 'Anglická ľudová koleda',
  'Traditional (1852)': 'Ľudová (1852)',
  'Teodoro Cottrau, Italian words Enrico Cossovich (1849)': 'Teodoro Cottrau, taliansky text Enrico Cossovich (1849)',
  'Swabian folk song, set by Friedrich Silcher (1827)': 'Švábska ľudová pieseň v úprave Friedricha Silchera (1827)',
  'Silesian folk tune, words Ernst Anschütz (1824)': 'Sliezska ľudová melódia, text Ernst Anschütz (1824)',
  'Scottish traditional (1881)': 'Škótska ľudová (1881)',
  'Piae Cantiones (1582), words John Mason Neale (1853)': 'Piae Cantiones (1582), text John Mason Neale (1853)',
  'Luigi Denza, words Peppino Turco (1880)': 'Luigi Denza, text Peppino Turco (1880)',
  'Lowell Mason (1839) after Handel, words Isaac Watts (1719)': 'Lowell Mason (1839) podľa Händla, text Isaac Watts (1719)',
  'Londonderry Air (Irish traditional), words Frederic Weatherly (1913)': 'Londonderry Air (írska ľudová), text Frederic Weatherly (1913)',
  'Johannes Brahms (1868), words Des Knaben Wunderhorn': 'Johannes Brahms (1868), text zo zbierky Des Knaben Wunderhorn',
  'George R. Poulton, words W. W. Fosdick (1861)': 'George R. Poulton, text W. W. Fosdick (1861)',
  'Franz Xaver Gruber (1818), words Joseph Mohr, English John Freeman Young': 'Franz Xaver Gruber (1818), text Joseph Mohr, anglický text John Freeman Young',
  'Ernesto De Curtis, words Giambattista De Curtis (1902)': 'Ernesto De Curtis, text Giambattista De Curtis (1902)',
  'English traditional (Kidson, 1891)': 'Anglická ľudová (Kidson, 1891)',
  'Beethoven, words Friedrich Schiller': 'Beethoven, text Friedrich Schiller',
  'African-American spiritual': 'Afroamerický spirituál',
  'Traditional Scottish, words Robert Burns (1788)': 'Škótska ľudová, text Robert Burns (1788)',
  'Traditional French carol': 'Francúzska ľudová koleda',
  'Thoinot Arbeau (1588), words George Woodward': 'Thoinot Arbeau (1588), text George Woodward',
  'James R. Murray (1887), words anonymous': 'James R. Murray (1887), autor textu neznámy',
  'Henry John Gauntlett (1849), words Cecil Frances Alexander': 'Henry John Gauntlett (1849), text Cecil Frances Alexander',
  'Felix Mendelssohn (1840), words Charles Wesley': 'Felix Mendelssohn (1840), text Charles Wesley',
  'John Francis Wade (1751), English Frederick Oakeley (1841)': 'John Francis Wade (1751), anglický text Frederick Oakeley (1841)',
  'Lewis Redner (1868), words Phillips Brooks': 'Lewis Redner (1868), text Phillips Brooks',
  'Words Eduard Ebel (1895), melody anonymous': 'Text Eduard Ebel (1895), autor melódie neznámy',
  'Sicilian hymn tune, words Johannes Daniel Falk (1816) and Heinrich Holzschuher (1826)': 'Sicílska melódia, text Johannes Daniel Falk (1816) a Heinrich Holzschuher (1826)',
  'Words Karl Enslin (1854), melody anonymous (1862)': 'Text Karl Enslin (1854), autor melódie neznámy (1862)',
  'Tune of Elvis Presley\'s "Love Me Tender"': 'Melódia piesne „Love Me Tender“ Elvisa Presleyho',
  'Tune of Elvis Presley\'s "Wooden Heart"': 'Melódia piesne „Wooden Heart“ Elvisa Presleyho',
  'Tune of Elvis Presley\'s "Surrender"': 'Melódia piesne „Surrender“ Elvisa Presleyho',
  'Elvis Presley sang it in "Viva Las Vegas"': 'Elvis Presley ju spieval vo filme „Viva Las Vegas“',
  'Recorded by Elvis Presley (1976)': 'Nahral ju Elvis Presley (1976)',
  'Recorded by Elvis Presley (1971)': 'Nahral ju Elvis Presley (1971)',
};
