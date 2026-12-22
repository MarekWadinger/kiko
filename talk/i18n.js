// Translations: English is the source text and the key, so the code stays readable and a string
// missing from a dictionary shows in English. Same mechanism as Sing's i18n.js.
// Usage: t('{n} XP to level {level}', { n, level }) and tn(n, '{n} day', '{n} days').
// A key can carry a context before "|" when one English word needs two translations.
// Adding a language: add its code to LANGS, a table like SK below (with its plural rule in
// pluralForm), and a course in course.js; see the README.

export const LANGS = ['sk', 'en'];
// Kiko Sing shares the origin and saves its own language choice; Talk keeps its own.
const KEY = 'talk.lang';

// ?lang= in the URL wins and is remembered; then the saved choice (the landing page saves it too);
// then the browser's languages, where Czech readers get Slovak; else English.
function detect() {
  if (typeof window === 'undefined') return 'en'; // Node: test.mjs checks the English texts
  const asked = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(asked)) {
    try { localStorage.setItem(KEY, asked); } catch { /* private mode: the choice lasts this visit */ }
    return asked;
  }
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (LANGS.includes(saved)) return saved;
  return (navigator.languages ?? [navigator.language]).some((l) => /^(sk|cs)\b/i.test(l)) ? 'sk' : 'en';
}

export const lang = detect();
export const locale = lang === 'sk' ? 'sk-SK' : 'en';
if (typeof document !== 'undefined') document.documentElement.lang = lang;

// Saves the choice and reloads without ?lang=, so the URL can't override it again.
export function setLang(l) {
  localStorage.setItem(KEY, l);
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
export const skForm = (n) => (n === 1 ? 0 : !Number.isInteger(n) || (n >= 2 && n <= 4) ? 1 : 2);

// n picks the form; {n} in the text is the number, formatted for the language.
export function tn(n, one, many, vars = {}) {
  const sk = lang === 'sk' ? SK[one] : undefined;
  const v = { n: num(n, Number.isInteger(n) ? 0 : 1), ...vars };
  if (Array.isArray(sk)) return fill(sk[skForm(Math.abs(n))], v);
  return fill(Math.abs(n) === 1 ? english(one) : english(many), v);
}

// 2.1 -> "2.1" in English, "2,1" in Slovak; 1234 -> "1,234" or "1 234".
export const num = (x, digits = 0) => x.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
// 0.83 -> "83%" or "83 %" (Slovak puts a non-breaking space before %)
export const pct = (x) => (lang === 'sk' ? `${Math.round(x * 100)}\u00a0%` : `${Math.round(x * 100)}%`);
// "2026-12-21" -> "21 Dec" or "21. 12."
export const date = (isoDay, opts) => new Date(`${isoDay}T12:00`).toLocaleDateString(locale, opts);

// Translates the static texts of the page (text nodes, aria-label, title, placeholder) once at startup.
export function translatePage(root = document.body) {
  if (lang === 'en') return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const key = n.nodeValue.trim();
    if (typeof SK[key] === 'string') n.nodeValue = n.nodeValue.replace(key, SK[key]);
  }
  for (const attr of ['aria-label', 'title', 'placeholder'])
    for (const el of root.querySelectorAll(`[${attr}]`)) {
      const sk = SK[el.getAttribute(attr)];
      if (typeof sk === 'string') el.setAttribute(attr, sk);
    }
}

// Polite "vy" form. Kiko speaks in the first person but avoids gendered past tenses
// ("nepočul/a som"): it says "nebolo počuť" instead.
// Plural entries list the forms for 1, 2–4 and 5+.
export const SK = {
  // ---------- app.html ----------
  'Kiko Talk': 'Kiko Hovor',
  'Speech recognition': 'Rozpoznávanie reči',
  "To check your words, Kiko Talk uses your browser's speech recognition. In Safari it may send your audio to Apple, in Chrome to Google. Turn it off and only the measures on this device score you: tempo, syllables, loudness, endings and melody.": 'Na kontrolu slov používa Kiko Hovor rozpoznávanie reči vášho prehliadača. V Safari môže posielať zvuk spoločnosti Apple, v Chrome spoločnosti Google. Ak ho vypnete, hodnotia vás len merania priamo v zariadení: tempo, slabiky, hlasitosť, konce viet a melódia.',
  'Check my words with speech recognition': 'Kontrolovať slová rozpoznávaním reči',
  'OK': 'Rozumiem',
  'STREAK': 'SÉRIA',
  'TODAY': 'DNES',
  "Start today's session": 'Začať dnešný tréning',
  'Daily quests': 'Denné úlohy',
  "Today's session · about 8 minutes": 'Dnešný tréning · asi 8 minút',
  'Difficulty': 'Náročnosť',
  'Each lesson earns up to three stars, and one star opens the next.': 'Za každú lekciu získate až tri hviezdy a jedna hviezda otvorí ďalšiu.',
  'Free practice': 'Voľné cvičenie',
  'Exercises': 'Cvičenia',
  'Tongue twisters': 'Jazykolamy',
  'Each one climbs from 3 to 6 syllables a second. A star at one speed opens the next.': 'Každý stúpa od 3 do 6 slabík za sekundu. Hviezda v jednej rýchlosti otvorí ďalšiu.',
  'Minimal pairs': 'Minimálne páry',
  'Two words that differ in one sound. Make the difference clear.': 'Dve slová, ktoré sa líšia jednou hláskou. Nech je rozdiel počuť.',
  'Reading': 'Čítanie',
  'A short passage at a steady pace, with pauses and full endings.': 'Krátky text v pokojnom tempe, s pauzami a plnými koncami viet.',
  'Microphone': 'Mikrofón',
  'Microphone check': 'Skúška mikrofónu',
  'Say a sentence and see what the app hears: loudness, tempo and melody.': 'Povedzte vetu a uvidíte, čo aplikácia počuje: hlasitosť, tempo a melódiu.',
  'Check the microphone': 'Vyskúšať mikrofón',
  'Your progress': 'Váš pokrok',
  'Progress': 'Pokrok',
  'Tiers': 'Stupne',
  'Getting better': 'Zlepšovanie',
  'Badges': 'Odznaky',
  'Settings': 'Nastavenia',
  'Sync with another device': 'Synchronizácia s iným zariadením',
  'Send your progress as a link to yourself (AirDrop or Messages) and open it on your other device. It merges, nothing is lost. Then send it back the same way so both devices match. The link goes only where you send it.': 'Pošlite si pokrok ako odkaz (AirDrop alebo Správy) a otvorte ho na druhom zariadení. Pokrok sa zlúči, nič sa nestratí. Potom ho rovnako pošlite späť, aby sa obe zariadenia zhodovali. Odkaz ide len tam, kam ho pošlete.',
  'Send my progress': 'Poslať môj pokrok',
  'An app on the Home Screen or in the Dock keeps its own progress apart from Safari, so there paste the link instead of opening it.': 'Aplikácia na ploche alebo v Docku má pokrok oddelený od Safari, preto tam odkaz vložte namiesto otvorenia.',
  'Merge': 'Zlúčiť',
  'Backup': 'Záloha',
  'Your progress lives only in this browser. Save a backup file, then open it on your other device to carry your progress over.': 'Váš pokrok je uložený len v tomto prehliadači. Uložte si záložný súbor a otvorte ho na druhom zariadení, ak chcete pokrok preniesť.',
  'Save backup': 'Uložiť zálohu',
  'Restore backup': 'Obnoviť zálohu',
  'Jazyk · Language': 'Jazyk · Language',
  'The app and the course follow the language. Each course keeps its own stars; XP, level and streak are shared.': 'Aplikácia aj kurz sa riadia jazykom. Každý kurz má vlastné hviezdy, XP, úroveň a séria sú spoločné.',
  'Today': 'Dnes',
  'Course': 'Kurz',
  'Diction trainer': 'Tréner dikcie',
  'Speak clearly: diction, pronunciation, tempo and projection,': 'Hovorte zreteľne: dikcia, výslovnosť, tempo a hlas,',
  'a few minutes a day with Kiko.': 'pár minút denne s papagájom Kiko.',
  "Let's talk": 'Poďme hovoriť',
  'Uses your microphone. Your recordings stay on this device.': 'Používa mikrofón. Vaše nahrávky zostávajú v tomto zariadení.',
  'Course language': 'Jazyk kurzu',
  'Sync link': 'Odkaz na synchronizáciu',
  'Paste a sync link': 'Vložte odkaz na synchronizáciu',
  'Close': 'Zavrieť',

  // ---------- app.js ----------
  '{icon} Badge: {name}': '{icon} Odznak: {name}',
  '{icon} New tier: {name}!': '{icon} Nový stupeň: {name}!',
  '🎉 Level {level}: {title}': '🎉 Úroveň {level}: {title}',
  'Getting the microphone ready…': 'Pripravujem mikrofón…',
  // the practice screen: how-to, live level, result and playback
  '{word}: heard “{heard}”': '{word}: bolo počuť „{heard}“',
  '{word}: not heard': '{word}: nebolo počuť',
  '▶ Me': '▶ Ja',
  '▶ Kiko': '▶ Kiko',
  '🐢 Slow': '🐢 Pomaly',
  '▶ Kiko, then me': '▶ Kiko, potom ja',
  'Too quiet: come closer': 'Príliš potichu: poďte bližšie',
  'A little louder': 'Trochu hlasnejšie',
  'Too loud: move back a little': 'Príliš nahlas: trochu sa vzdiaľte',
  'Good level': 'Dobrá hlasitosť',
  'It stops by itself when you go quiet.': 'Keď stíchnete, nahrávanie sa zastaví samo.',
  '■ Stop': '■ Zastaviť',
  '{n} s left': 'ešte {n} s',
  'Intonation': 'Intonácia',
  'Length': 'Dĺžka',
  'More': 'Viac',
  'Scored on': 'Hodnotí sa',
  'good': 'dobre',
  'needs work': 'treba zlepšiť',
  'Tap a coloured word to see what was heard.': 'Ťuknite na farebné slovo a uvidíte, čo bolo počuť.',
  "The word check didn't work this time: this score comes from the sound alone.": 'Kontrola slov tentoraz nevyšla: skóre je len zo zvuku.',
  "The word check didn't work this time.": 'Kontrola slov tentoraz nevyšla.',
  'Details': 'Podrobnosti',
  'Heard: {text}': 'Bolo počuť: {text}',
  "I couldn't hear you.": 'Nebolo vás počuť.',
  'Good! One thing to polish.': 'Dobre! Ešte jedna vec na vylepšenie.',
  'Warm-up done: your mouth is ready to speak.': 'Rozcvička hotová: ústa sú pripravené hovoriť.',
  'Warmed up!': 'Rozcvičené!',
  'Too quiet: come closer and speak up.': 'Príliš potichu: poďte bližšie a hovorte hlasnejšie.',
  'Very loud: move back a little.': 'Veľmi nahlas: trochu sa vzdiaľte.',
  'I can hear you clearly.': 'Počujem vás zreteľne.',
  'Microphone off ({error}). On iPhone: Settings › Apps › Safari › Microphone › Allow, then reopen the app.': 'Mikrofón je vypnutý ({error}). Na iPhone: Nastavenia › Aplikácie › Safari › Mikrofón › Povoliť a potom aplikáciu znova otvorte.',
  'not allowed': 'nepovolený',
  'Speak now…': 'Hovorte…',
  'Done': 'Hotovo',
  'Listening back…': 'Vyhodnocujem…',
  'Words': 'Slová',
  'Syllables': 'Slabiky',
  'Tempo (target {n})': 'Tempo (cieľ {n})',
  'Tempo': 'Tempo',
  '{n} syl/s': '{n} slabiky za sekundu', // n always has one decimal: 4,5 slabiky
  'Ending': 'Doznenie',
  'steady': 'bez poklesu',
  'Loudness': 'Hlasitosť',
  'Melody': 'Melódia',
  '{n} semitones': '{n} poltóna', // n always has one decimal: 5,3 poltóna
  '{n} semitone': ['{n} poltón', '{n} poltóny', '{n} poltónov'],
  'Hiss': 'Ostrosť s/š',
  'Pauses': 'Pauzy',
  'Speech recognition is off: the score comes from the measures on this device.': 'Rozpoznávanie reči je vypnuté: hodnotia vás merania v zariadení.',
  'Listen, then say it clearly.': 'Vypočujte si a povedzte to zreteľne.',
  '🎙️ Speak': '🎙️ Hovoriť',
  '▶ Listen': '▶ Vypočuť',
  'Skip': 'Preskočiť',
  'Next': 'Ďalej',
  'Try again': 'Skúsiť znova',
  'Crystal clear!': 'Krištáľovo čisté!',
  'Good, once more?': 'Dobre, ešte raz?',
  "Let's try again!": 'Skúsme to znova!',
  '55% earns a star. Try again!': 'Hviezdu získate od 55 %. Skúste to znova!',
  'new best!': 'nový rekord!',
  '{icon} New badge: {name}': '{icon} Nový odznak: {name}',
  'Wow, perfect!': 'Paráda, dokonalé!',
  'Nicely spoken!': 'Pekne povedané!',
  'Do what I do!': 'Robte to, čo ja!',
  'Start': 'Začať',
  'Next: {title}': 'Ďalej: {title}',
  'Retry': 'Znova',
  'Warm-up': 'Rozcvička',
  'Drill: {title}': 'Cvičenie: {title}',
  'Tongue twister at {n} syllable a second': ['Jazykolam rýchlosťou {n} slabika za sekundu', 'Jazykolam rýchlosťou {n} slabiky za sekundu', 'Jazykolam rýchlosťou {n} slabík za sekundu'],
  'Reading: {title}': 'Čítanie: {title}',
  'About 8 minutes: a warm-up, two drills, a tongue twister and a reading.': 'Asi 8 minút: rozcvička, dve cvičenia, jazykolam a čítanie.',
  "Ready? Let's warm up first.": 'Pripravení? Najprv sa rozcvičíme.',
  'Session done. See you tomorrow!': 'Tréning je hotový. Uvidíme sa zajtra!',
  'Great work today!': 'Dnes to bola skvelá práca!',
  'Tongue twister': 'Jazykolam',
  '{n} syllable/s': ['{n} slabika/s', '{n} slabiky/s', '{n} slabík/s'],
  'Faster: {n} syllable/s': ['Rýchlejšie: {n} slabika/s', 'Rýchlejšie: {n} slabiky/s', 'Rýchlejšie: {n} slabík/s'],
  'Again': 'Ešte raz',
  'Say any sentence, for example your name and where you live.': 'Povedzte ľubovoľnú vetu, napríklad svoje meno a kde bývate.',
  'Recording': 'Nahrávka',
  'Lv {n}': 'Úr. {n}',
  'Goal done! A tongue twister just for fun?': 'Cieľ splnený! Jeden jazykolam len tak pre radosť?',
  "{n}-day streak! Let's keep it going.": ['{n} deň v sérii! Pokračujme.', '{n} dni v sérii! Pokračujme.', '{n} dní v sérii! Pokračujme.'],
  "Your {n}-day streak ended. Let's start a new one today!": ['Vaša séria sa skončila po {n} dni. Začnime dnes novú!', 'Vaša séria sa skončila po {n} dňoch. Začnime dnes novú!', 'Vaša séria sa skončila po {n} dňoch. Začnime dnes novú!'],
  "Hi, I'm Kiko! Ready to talk?": 'Ahoj, som Kiko! Ideme hovoriť?',
  'Level {level} · {icon} {tier}': 'Úroveň {level} · {icon} {tier}',
  '{n} XP to level {level}': '{n} XP do úrovne {level}',
  '🔥 {n} day': ['🔥 {n} deň', '🔥 {n} dni', '🔥 {n} dní'],
  '🎉 Chest opened. New quests tomorrow!': '🎉 Truhlica otvorená. Nové úlohy zajtra!',
  '🎁 +{n} XP from the chest!': '🎁 +{n} XP z truhlice!',
  '🎁 Open your chest': '🎁 Otvoriť truhlicu',
  '🎁 Finish all three for a chest worth +{n} XP': '🎁 Splňte všetky tri a získate truhlicu za +{n} XP',
  'Daily goal reached. See you tomorrow!': 'Denný cieľ splnený. Uvidíme sa zajtra!',
  'One session reaches the daily goal and keeps your streak alive.': 'Jeden tréning splní denný cieľ a udrží vašu sériu.',
  'Course: {title} →': 'Kurz: {title} →',
  '{n} lesson': ['{n} lekcia', '{n} lekcie', '{n} lekcií'],
  '{n} unit': ['{n} kapitola', '{n} kapitoly', '{n} kapitol'],
  'Slovak diction': 'Slovenská dikcia',
  'English pronunciation': 'Anglická výslovnosť',
  'Unit {n}': 'Kapitola {n}',
  'START': 'ZAČAŤ',
  'Next: {n} syllable a second': ['Ďalej: {n} slabika za sekundu', 'Ďalej: {n} slabiky za sekundu', 'Ďalej: {n} slabík za sekundu'],
  'traditional': 'ľudový',
  'practice sentence': 'cvičná veta',
  '{n} syllable a second': ['{n} slabika za sekundu', '{n} slabiky za sekundu', '{n} slabík za sekundu'],
  'Say it at {n} syllable a second.': ['Povedzte to rýchlosťou {n} slabika za sekundu.', 'Povedzte to rýchlosťou {n} slabiky za sekundu.', 'Povedzte to rýchlosťou {n} slabík za sekundu.'],
  '{n} time in a row': ['{n}-krát za sebou', '{n}-krát za sebou', '{n}-krát za sebou'],
  'One more day to draw a trend.': 'Ešte jeden deň a ukáže sa trend.',
  'No data yet.': 'Zatiaľ žiadne údaje.',
  'Numbers': 'Čísla',
  'Lv {n}+ · {xp} XP': 'Úr. {n}+ · {xp} XP',
  'XP in total': 'XP spolu',
  'day streak · best {best}': ['deň v sérii · najviac {best}', 'dni v sérii · najviac {best}', 'dní v sérii · najviac {best}'],
  'of {n} stars in this course': 'z {n} hviezd v tomto kurze',
  'minute of practice': ['minúta cvičenia', 'minúty cvičenia', 'minút cvičenia'],
  'word said clearly': ['slovo povedané zreteľne', 'slová povedané zreteľne', 'slov povedaných zreteľne'],
  'Score': 'Skóre',
  "Average score of each day's takes. Higher is better.": 'Priemerné skóre pokusov v jednotlivých dňoch. Viac je lepšie.',
  'Words right': 'Správne slová',
  'Share of words the speech recognition understood.': 'Podiel slov, ktorým rozpoznávanie reči rozumelo.',
  'Average syllables a second, without pauses.': 'Priemerný počet slabík za sekundu, bez páuz.',
  'Diamond: the top tier.': 'Diamant: najvyšší stupeň.',
  '{tier}: {goal}': '{tier}: {goal}',
  "Your browser's speech recognition checks each word. In Safari it may send audio to Apple, in Chrome to Google. Off: only the measures on this device score you.": 'Rozpoznávanie reči v prehliadači kontroluje každé slovo. V Safari môže posielať zvuk spoločnosti Apple, v Chrome spoločnosti Google. Keď je vypnuté, hodnotia vás len merania v zariadení.',
  'This browser has no speech recognition, so the measures on this device score you: tempo, syllables, loudness, endings and melody.': 'Tento prehliadač nemá rozpoznávanie reči, preto vás hodnotia merania v zariadení: tempo, slabiky, hlasitosť, konce viet a melódia.',
  'Merged: +{xp} XP, lessons: {lessons}, days: {days}.': 'Zlúčené: +{xp} XP, lekcie: {lessons}, dni: {days}.',
  'Already in sync: nothing new to merge.': 'Už zosynchronizované: nič nové na zlúčenie.',
  'Now send your progress back from this device so both match.': 'Teraz pošlite pokrok späť z tohto zariadenia, aby sa obe zhodovali.',
  'That is not a valid Kiko Talk sync link. Nothing was changed.': 'Toto nie je platný odkaz Kiko Hovor. Nič sa nezmenilo.',
  'Open the link on your other device.': 'Otvorte odkaz na druhom zariadení.',
  'Link copied. Send it to your other device with Messages or AirDrop and open it there.': 'Odkaz je skopírovaný. Pošlite si ho cez Správy alebo AirDrop a otvorte ho na druhom zariadení.',
  'Copy this link to your other device:': 'Skopírujte tento odkaz do druhého zariadenia:',
  'That file is not a Kiko Talk backup.': 'Tento súbor nie je záloha Kiko Hovor.',
  'Merge it with the progress here, or replace this progress with it?': 'Zlúčiť ho s pokrokom tu, alebo ním tento pokrok nahradiť?',
  'Replace': 'Nahradiť',

  // ---------- game.js ----------
  'Fledgling': 'Nováčik',
  'Whisperer': 'Šepkár',
  'Storyteller': 'Rozprávač',
  'Announcer': 'Hlásateľ',
  'Reciter': 'Recitátor',
  'Presenter': 'Moderátor',
  'Speaker': 'Rečník',
  'Actor': 'Herec',
  'Diction master': 'Majster dikcie',
  'Golden voice': 'Zlatý hlas',
  'Student': 'Žiak',
  'Finish {n} lesson': ['Dokončite {n} lekciu', 'Dokončite {n} lekcie', 'Dokončite {n} lekcií'],
  'Warmed up': 'Rozcvičený',
  'Finish {n} Today session': ['Dokončite {n} denný tréning', 'Dokončite {n} denné tréningy', 'Dokončite {n} denných tréningov'],
  'On fire': 'V plameňoch',
  'A {n}-day streak': ['{n} deň v sérii', '{n} dni v sérii', '{n} dní v sérii'],
  'Three stars': 'Tri hviezdy',
  'Three stars on {n} lesson': ['Tri hviezdy v {n} lekcii', 'Tri hviezdy v {n} lekciách', 'Tri hviezdy v {n} lekciách'],
  'Flawless': 'Bez chyby',
  '{n} sentence without a slip': ['{n} veta bez chyby', '{n} vety bez chyby', '{n} viet bez chyby'],
  'Well spoken': 'Výrečný',
  'Say {n} word clearly': ['Povedzte zreteľne {n} slovo', 'Povedzte zreteľne {n} slová', 'Povedzte zreteľne {n} slov'],
  'Twister': 'Krotiteľ jazykolamov',
  'A tongue twister at {n} syllable a second': ['Jazykolam rýchlosťou {n} slabika za sekundu', 'Jazykolam rýchlosťou {n} slabiky za sekundu', 'Jazykolam rýchlosťou {n} slabík za sekundu'],
  'Stamina': 'Vytrvalec',
  'Practise for {n} minute': ['Cvičte {n} minútu', 'Cvičte {n} minúty', 'Cvičte {n} minút'],
  'Rising star': 'Vychádzajúca hviezda',
  'Reach level {n}': ['Dosiahnite úroveň {n}', 'Dosiahnite úroveň {n}', 'Dosiahnite úroveň {n}'],
  'Bronze': 'Bronz',
  'Silver': 'Striebro',
  'Gold': 'Zlato',
  'Platinum': 'Platina',
  'Diamond': 'Diamant',
  'Easy': 'Ľahká',
  'Tempo targets 15% slower.': 'Cieľové tempo o 15 % pomalšie.',
  'Normal': 'Normálna',
  'The standard targets of each lesson.': 'Bežné ciele každej lekcie.',
  'Hard': 'Náročná',
  'Tempo targets 15% faster, 25% more XP.': 'Cieľové tempo o 15 % rýchlejšie, o 25 % viac XP.',
  'Earn 60 XP': 'Získajte 60 XP',
  'Finish 2 lessons': 'Dokončite 2 lekcie',
  'Say 2 tongue twisters': 'Povedzte 2 jazykolamy',
  'Say 40 words clearly': 'Povedzte zreteľne 40 slov',
  'Say 3 sentences without a slip': 'Povedzte 3 vety bez chyby',
  'Do a warm-up': 'Urobte si rozcvičku',
  'Practise for 5 minutes': 'Cvičte 5 minút',

  // ---------- pace.js and skills.js: the pace guide, the breath timer, sounds to work on ----------
  'Pace: {n} syl/s': 'Tempo: {n} slabiky za sekundu',
  'Best today: {n} s': 'Dnes najlepšie: {n} s',
  'Microphone off: the timer runs without measuring your breath.': 'Mikrofón je vypnutý: čas beží, ale dych sa nemeria.',
  'Sounds to work on': 'Hlásky na precvičenie',
  'Finish a few lessons to see which sounds need work.': 'Dokončite pár lekcií a uvidíte, ktoré hlásky treba precvičiť.',
  'Your weakest units over the last 30 days, from the average score of their takes.': 'Vaše najslabšie okruhy za posledných 30 dní podľa priemerného skóre pokusov.',
  '{n} take': ['{n} pokus', '{n} pokusy', '{n} pokusov'],
  'Practise: {title}': 'Precvičiť: {title}',
  'Breath on sss': 'Dych na sss',
  'Longest breath out on sss each day, in seconds. Longer is better.': 'Najdlhší výdych na sss v každom dni, v sekundách. Dlhší je lepší.',

  // ---------- speech.js tips (Kiko avoids gendered past tenses: "bolo počuť") ----------
  'Nothing was heard. Speak up, closer to the microphone.': 'Nebolo nič počuť. Hovorte hlasnejšie a bližšie k mikrofónu.',
  'Accuracy first, then speed: say every word clearly, then speed up.': 'Najprv presne, potom rýchlo: vyslovte zreteľne každé slovo a až potom zrýchlite.',
  "Some words got lost. Say every sound and don't swallow the endings.": 'Niektoré slová sa stratili. Vyslovte každú hlásku a neprehĺtajte koncovky.',
  'Some syllables disappeared: open your mouth on every vowel.': 'Niektoré slabiky zanikli: pri každej samohláske otvorte ústa.',
  'I heard more syllables than the text has: speak smoothly, without stumbling.': 'Bolo počuť viac slabík, ako má text: hovorte plynulo, bez zadrhávania.',
  'A little faster: the target is {n} syllable a second.': ['Trochu rýchlejšie: cieľ je {n} slabika za sekundu.', 'Trochu rýchlejšie: cieľ sú {n} slabiky za sekundu.', 'Trochu rýchlejšie: cieľ je {n} slabík za sekundu.'],
  'A little faster: the target is {n} syllables a second.': 'Trochu rýchlejšie: cieľ je {n} slabík za sekundu.',
  'Slow down: speed must never cost clarity.': 'Spomaľte: rýchlosť nesmie ísť na úkor zreteľnosti.',
  'Your sentence endings faded: keep your breath up to the last syllable.': 'Konce viet ste stíšili: vydržte s dychom až po poslednú slabiku.',
  'Speak louder, from the belly, as if to the back of the room.': 'Hovorte hlasnejšie, aby vás počul aj posledný rad.',
  'Your voice sounded flat: let the melody of the sentence rise and fall.': 'Hlas znel monotónne: nechajte melódiu vety stúpať a klesať.',
  'Your s and sh sounds were weak: teeth together, tongue forward, a sharp stream of air.': 'Sykavky zneli slabo: zuby k sebe, jazyk dopredu a ostrý prúd vzduchu.',
  'The pauses were too long: keep the thread of the sentence.': 'Pauzy boli príliš dlhé: nestrácajte niť.',
  'Pause briefly at commas and full stops, and take a breath.': 'Pri čiarkach a bodkách urobte krátku pauzu a nadýchnite sa.',
  'Excellent: clear, steady and right on target.': 'Výborne: zreteľne, vyrovnane a presne podľa cieľa.',
  // ---------- speech.js: tips and per-part verdicts (n with one decimal for pace and melody) ----------
  'I heard “{heard}” for “{word}”.': 'Bolo počuť „{heard}“ namiesto „{word}“.',
  "I didn't hear “{word}”.": 'Slovo „{word}“ nebolo počuť.',
  'Say the whole text once, at an easy pace.': 'Povedzte celý text raz, pokojným tempom.',
  'Let the question rise on the last word.': 'Na poslednom slove nechajte otázku stúpnuť.',
  'Let the statement settle down on the last word.': 'Na poslednom slove nechajte oznamovaciu vetu klesnúť.',
  'Let {b} buzz: a hand on your throat feels the voice, {a} is only air.': 'Nech {b} znie hlasom: ruka na krku cíti chvenie, {a} je len vzduch.',
  'Sharpen the {a}: teeth together, tongue forward, a thin stream of air.': 'Zaostrite {a}: zuby k sebe, jazyk dopredu, tenký prúd vzduchu.',
  'Make {a} and {b} clearly different: tongue forward and a smile for {a}, tongue back and lips pushed out for {b}.': 'Odlíšte {a} od {b}: pri {a} jazyk vpredu a úsmev, pri {b} jazyk vzadu a pery vyšpúlené.',
  'Words: {n} of {of} right': 'Slová: {n} z {of} správne',
  'Words: recognised, but not clearly ({n} % sure)': 'Slová: rozpoznané, ale nezreteľne (istota {n} %)',
  'Pronunciation not checked: the word check gave nothing': 'Výslovnosť sa neskontrolovala: kontrola slov nič nevrátila',
  'The words came through, but not clearly. Slow down and open your mouth on every vowel.': 'Slová prešli, ale nezreteľne. Spomaľte a pri každej samohláske otvorte ústa.',
  "Listen back with ▶ Kiko, then me: without the word check I can't judge your pronunciation.": 'Vypočujte si ▶ Kiko, potom ja: bez kontroly slov vašu výslovnosť neviem posúdiť.',
  'Pace: {n} syllables a second, aim {aim}': 'Tempo: {n} slabiky za sekundu, cieľ {aim}',
  'Pace: {n} syllables a second, aim at least {aim}': 'Tempo: {n} slabiky za sekundu, cieľ aspoň {aim}',
  'Pace: {n} syllables a second, too fast for {aim}': 'Tempo: {n} slabiky za sekundu, na cieľ {aim} priveľa',
  'Length: about right for the text': 'Dĺžka: primeraná textu',
  'Length: too long for the text': 'Dĺžka: na tento text pridlho',
  'Length: too short for the text': 'Dĺžka: na tento text prikrátko',
  'Ending: steady': 'Doznenie: vyrovnané',
  'Ending: held (−{n} dB)': 'Doznenie: udržané (−{n} dB)',
  'Ending: faded (−{n} dB)': 'Doznenie: zoslablo (−{n} dB)',
  'Loudness: {n} dB above your usual': 'Hlasitosť: o {n} dB nad vaším bežným hlasom',
  'Loudness: {n} dB below your usual': 'Hlasitosť: o {n} dB pod vaším bežným hlasom',
  'Loudness: {n} dBFS': 'Hlasitosť: {n} dBFS',
  'The question rose at the end': 'Otázka na konci stúpla',
  "The question didn't rise at the end": 'Otázka na konci nestúpla',
  'The statement fell at the end': 'Oznamovacia veta na konci klesla',
  "The statement didn't fall at the end": 'Oznamovacia veta na konci neklesla',
  'Melody: lively ({n} semitones)': 'Melódia: živá ({n} poltóna)',
  'Melody: flat ({n} semitones)': 'Melódia: plochá ({n} poltóna)',
  'The hissing sounds were too weak to measure': 'Sykavky boli na meranie príliš slabé',
  'The {a} sounded sharp': '{a} znelo ostro',
  'The {a} sounded dull, closer to {b}': '{a} znelo tupo, skôr ako {b}',
  'The {a} and {b} sounded clearly different': '{a} a {b} zneli jasne odlišne',
  'The {a} and {b} came out swapped': '{a} a {b} sa zamenili',
  'The {a} and {b} sounded alike': '{a} a {b} zneli rovnako',
  'Pauses: one ran too long ({n} s)': 'Pauzy: jedna bola pridlhá ({n} s)',
  'Pauses: {n} of {of} expected': 'Pauzy: {n} z {of} očakávaných',
};
