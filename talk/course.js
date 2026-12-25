// The two courses, Slovak and English, with one structure: 8 units, the same lesson kinds, and
// lesson ids prefixed by the course ("sk:3.2"), so each course keeps its own stars. Content is in
// the course's language; UI text around it goes through t() in app.js.
// Tongue twisters marked trad are traditional; every other sentence was written for this app.

// One lesson. kind: warm (timed and guided; its sound steps are checked by ear, see warmcheck.js) | say (words and sentences) | pairs (minimal
// pairs) | twister | read | free (a minute of free speech on one of the
// items as a prompt, scored by analyzer.js). goal: what the score weighs, see scoreTake in speech.js.
const L = (id, kind, title, desc, items, goal = {}) => ({ id, kind, title, desc, items, goal });
// Lessons also get, from SK_HOW and EN_HOW below, a how card {place, feel, listen, mistake} and
// usually a mouth diagram key, one of MOUTHS.
export const MOUTHS = ['open', 'spread', 'round', 'lips', 'tip', 'back', 's', 'sh', 'soft', 'th', 'v', 'w', 'r', 'l'];
// A warm-up step: what to do, for how long, the parrot's move (an action of <kiko-bird>), and the
// sound warmcheck.js listens for ('trill' | 'bursts' | 'hum' | 'vowels'); a silent step has none.
const W = (text, sec, move, check) => ({ text, sec, move, check });

const SK_WARM = {
  lips: [
    W('Úsmev, potom našpúlené pery: i – u, i – u.', 10, 'nod', 'vowels'),
    W('Frkajte perami ako koník: brrrr.', 10, 'shake', 'trill'),
    W('Nafúknite líca a prehadzujte vzduch zľava doprava.', 8, 'flap'),
    W('Pošlite pusu na koniec miestnosti: pú, pú, pú.', 10, 'wave', 'bursts'),
  ],
  tongue: [
    W('Krúžte jazykom po zuboch, trikrát každým smerom.', 10, 'spin'),
    W('Špičkou jazyka sa skúste dotknúť nosa a potom brady.', 8, 'nod'),
    W('Cvakajte jazykom ako kopytá koňa: klap, klap, klap.', 10, 'hop', 'bursts'),
    W('Rýchlo za sebou: la-la-la, ta-ta-ta, ka-ka-ka.', 10, 'dance', 'bursts'),
  ],
  jaw: [
    W('Krúživo si masírujte žuvacie svaly pred ušami.', 10, 'nod'),
    W('Poriadne zívnite, ústa dokorán.', 8, 'flap'),
    W('Pomaly vydychujte na sss, kým vám stačí dych.', 12, 'shake'),
    W('Hmkajte so zatvorenými ústami: mmm. Pery vám jemne brnia.', 10, 'dance', 'hum'),
  ],
};
const EN_WARM = {
  lips: [
    W('Smile wide, then pucker: ee – oo, ee – oo.', 10, 'nod', 'vowels'),
    W('Blow through loose lips like a horse: brrrr.', 10, 'shake', 'trill'),
    W('Puff out your cheeks and push the air from left to right.', 8, 'flap'),
    W('Blow a kiss to the back of the room: poo, poo, poo.', 10, 'wave', 'bursts'),
  ],
  tongue: [
    W('Circle your tongue around your teeth, three times each way.', 10, 'spin'),
    W('Reach the tip of your tongue up to your nose, then down to your chin.', 8, 'nod'),
    W('Click your tongue like a trotting horse: clop, clop, clop.', 10, 'hop', 'bursts'),
    W('Fast, one after another: la-la-la, ta-ta-ta, ka-ka-ka.', 10, 'dance', 'bursts'),
  ],
  jaw: [
    W('Massage the chewing muscles in front of your ears in small circles.', 10, 'nod'),
    W('Yawn fully, mouth wide open.', 8, 'flap'),
    W('Breathe out slowly on sss for as long as your breath lasts.', 12, 'shake'),
    W('Hum with your lips closed: mmm. Feel them buzz.', 10, 'dance', 'hum'),
  ],
};
const warmAll = (w) => [w.lips[1], w.lips[3], w.tongue[0], w.tongue[3], w.jaw[1], w.jaw[3]];

// Traditional tongue twisters, and some practice sentences in the same spirit written for the app.
// alts: how a recogniser may write a word (digits for a number).
export const TWISTERS = {
  sk: [
    { id: 'strc', text: 'Strč prst skrz krk.', trad: true },
    { id: 'dvor', text: 'Na dvore je tráva, na tráve je drevo, nesekaj drevo na tráve na dvore.', trad: true },
    { id: 'datel', text: 'Kŕdeľ ďatľov učí koňa ďobať.', trad: true },
    { id: 'karol', text: 'Karol ukradol Kláre korále, Klára ukradla Karolovi klarinet.', trad: true },
    { id: 'strieb', text: 'Tristotridsaťtri strieborných striekačiek striekalo cez tristotridsaťtri strieborných striech.', trad: true, alts: { 333: 'tristotridsaťtri' } },
    { id: 'syk', text: 'Šesť sýkoriek sušilo seno pri sušiarni.' },
    { id: 'tava', text: 'Ťava ťahá ťažký voz do ďalekej dediny.' },
    { id: 'zaba', text: 'Žaba žuje žltú žihľavu.' },
    { id: 'krt', text: 'Krt vŕta v tvrdej zemi.' },
    { id: 'cup', text: 'Cupkali cez cestu cudzie čierne mačiatka.' },
  ],
  en: [
    { id: 'lorry', text: 'Red lorry, yellow lorry.', trad: true },
    { id: 'shells', text: 'She sells seashells by the seashore.', trad: true },
    { id: 'piper', text: 'Peter Piper picked a peck of pickled peppers.', trad: true },
    { id: 'york', text: 'Unique New York.', trad: true },
    { id: 'wood', text: 'How much wood would a woodchuck chuck if a woodchuck could chuck wood?', trad: true },
    { id: 'betty', text: 'Betty Botter bought some butter, but she said the butter\'s bitter.', trad: true },
    { id: 'sheik', text: 'The sixth sick sheik\'s sixth sheep\'s sick.', trad: true },
    { id: 'toy', text: 'Toy boat, toy boat, toy boat.', trad: true },
    { id: 'thin', text: 'Thirty thin thistles think the theatre is thrilling.' },
    { id: 'vw', text: 'Vera waves very warmly at wet wolves.' },
  ],
};
const tw = (lang, id) => TWISTERS[lang].find((x) => x.id === id);
// Rising speed, in syllables a second; each level asks for the words to be right first (need).
export const TW_LEVELS = [3, 4, 5, 6];
const twGoal = (rate, reps = 1) => ({ rate, mode: 'min', need: 0.7, reps });
const twItem = (lang, id) => ({ text: tw(lang, id).text, alts: tw(lang, id).alts, trad: tw(lang, id).trad });

// Minimal pairs: two words that differ in one sound. In Slovak a voiced consonant at the end of a
// word loses its voice (les and lez both sound [les]), so S–Z pairs keep the sound inside the word.
export const PAIRS = {
  sk: [
    { id: 'dlhe', title: 'Krátke a dlhé', pairs: ['vila – víla', 'pas – pás', 'sud – súd', 'rad – rád'] },
    { id: 'pb', title: 'P a B, T a D', pairs: ['pije – bije', 'pod – bod', 'tom – dom', 'tuší – duší'] },
    { id: 'ss', title: 'S a Š', pairs: ['sál – šál', 'sila – šila', 'kosa – koša'] },
    { id: 'zz', title: 'Z a Ž', pairs: ['koza – koža', 'zať – žať'] },
    { id: 'cc', title: 'C a Č', pairs: ['cap – čap', 'plac – plač', 'pec – peč'] },
    { id: 'sz', title: 'S a Z', pairs: ['sem – zem', 'kosa – koza', 'vosy – vozy'] },
    { id: 'mak', title: 'Tvrdé a mäkké', pairs: ['ty – ti', 'tykať – tikať', 'lyže – liže'] },
  ],
  en: [
    { id: 'ii', title: 'ship – sheep', pairs: ['ship – sheep', 'live – leave', 'fit – feet'] },
    { id: 'uu', title: 'full – fool', pairs: ['full – fool', 'pull – pool', 'look – Luke'] },
    { id: 'ac', title: 'cat – cut', pairs: ['cat – cut', 'bag – bug', 'hat – hut'] },
    { id: 'th', title: 'th – t, th – d', pairs: ['thin – tin', 'three – tree', 'they – day'] },
    { id: 'vw', title: 'v – w', pairs: ['vest – west', 'vine – wine', 'veil – whale'] },
    { id: 'rl', title: 'r – l', pairs: ['right – light', 'rock – lock', 'road – load'] },
    { id: 'ssh', title: 's – sh, z – s', pairs: ['sip – ship', 'sea – she', 'zoo – Sue', 'rise – rice'] },
  ],
};
// One articulation tip per pair, keyed by the pair's text, for PAIRS and the pairs in lessons.
export const PAIR_TIPS = {
  sk: {
    'vila – víla': 'Í držte asi dvakrát dlhšie ako i, ústa sa nemenia.',
    'pas – pás': 'Á pretiahnite, ústa otvorené rovnako ako pri a.',
    'sud – súd': 'Ú držte dlhšie, pery stále zaokrúhlené.',
    'rad – rád': 'Pri rád nechajte á doznieť dvakrát dlhšie.',
    'pije – bije': 'Pri b znejú hlasivky už pred otvorením pier.',
    'pod – bod': 'P je nemé a ostré, b znie od začiatku.',
    'pas – bas': 'Prsty na krku: pri b cítite chvenie, pri p nie.',
    'tom – dom': 'Špička jazyka za hornými zubami, pri d zapnite hlas.',
    'tuší – duší': 'Jazyk na rovnakom mieste, t nemé, d znelé.',
    'sál – šál': 'Pri s pery v úsmeve, pri š jazyk dozadu a pery vyšpúlené.',
    'sila – šila': 'S znie vysoko a ostro, š hlbšie s vyšpúlenými perami.',
    'kosa – koša': 'Pri š stiahnite jazyk dozadu a vyšpúlite pery.',
    'koza – koža': 'Pri ž jazyk dozadu, pery vyšpúlené.',
    'zať – žať': 'Z bzučí vpredu pri zuboch, ž hlbšie s vyšpúlenými perami.',
    'šiť – žiť': 'Rovnaké miesto, pri ž zapnite hlas.',
    'cap – čap': 'C ostro vpredu s úsmevom, č s perami dopredu.',
    'plac – plač': 'Na konci: c ostré pri zuboch, č hlbšie s vyšpúlenými perami.',
    'pec – peč': 'Rozdiel je až na konci: c ostré, č tmavšie.',
    'sem – zem': 'Pri z hlas znie, dlaň na krku cíti chvenie.',
    'kosa – koza': 'Medzi samohláskami s syčí, z bzučí.',
    'vosy – vozy': 'Jazyk na rovnakom mieste, s bez hlasu, z s hlasom.',
    'ty – ti': 'Ty: špička jazyka za zubami. Ti: chrbát jazyka na podnebí, ťi.',
    'tykať – tikať': 'Tvrdé t špičkou jazyka, mäkké ť celou plochou jazyka.',
    'lyže – liže': 'Tvrdé l špičkou jazyka, mäkké ľ chrbtom jazyka na podnebí.',
  },
  en: {
    'ship – sheep': 'Ship is short and relaxed; sheep smiles, tenses and holds the ee.',
    'live – leave': 'Live is short and loose; leave has a long, tense ee.',
    'fit – feet': 'Fit is quick and relaxed; feet smiles and holds.',
    'full – fool': 'Full with loose lips; fool with tightly rounded lips, held longer.',
    'pull – pool': 'Pool rounds the lips and holds the vowel; pull stays short.',
    'look – Luke': 'Luke has round lips and a long oo; look is short.',
    'cat – cut': 'Cat drops the jaw with spread lips; cut is short and central.',
    'bag – bug': 'Bag opens wide and flat; bug is short and relaxed.',
    'hat – hut': 'Hat opens the jaw wide; hut barely opens it.',
    'thin – tin': 'Th: tongue between the teeth, blow. T: tip on the ridge.',
    'three – tree': 'Start three with the tongue between the teeth, not behind them.',
    'they – day': 'They: tongue between the teeth, with voice. Day: tip on the ridge.',
    'then – den': 'Then starts with the tongue on the teeth, den behind them.',
    'vest – west': 'V: top teeth on the lower lip. W: round lips, no teeth.',
    'vine – wine': 'Wine starts like a quick oo, with no teeth on the lip.',
    'veil – whale': 'Veil buzzes on the lip; whale starts with rounded lips.',
    'wet – vet': 'Wet starts with round lips; vet with teeth on the lip.',
    'right – light': 'R: tongue curled back, touching nothing. L: tip on the ridge.',
    'rock – lock': 'R keeps the tongue off the roof; l touches behind the teeth.',
    'road – load': 'Round the lips a little for r; touch the ridge for l.',
    'lead – read': 'L touches the ridge; r glides, with no tap or trill.',
    'sip – ship': 'S: smile, tongue forward. Sh: tongue back, lips pushed out.',
    'sea – she': 'Push the lips forward for she; keep them in a smile for sea.',
    'sort – short': 'Short needs rounded, pushed-out lips from the start.',
    'zoo – Sue': 'Z buzzes with voice; s only hisses.',
    'rise – rice': 'Rise has a longer vowel and ends in a buzzing z.',
    'buzz – bus': 'Buzz has a longer vowel and a buzzing end; bus a short hiss.',
    'pin – bin': 'P lets out a puff you feel on your hand; b has voice, no puff.',
    'pear – bear': 'Pear starts with a puff of air; bear with voice.',
    'pie – buy': 'A puff after p; none after b.',
    'ten – den': 'T is breathy, d is voiced from the start.',
    'tie – die': 'Tie has a puff of air after the t; die has none.',
    'town – down': 'Tip on the ridge for both; add a puff for town.',
    'coat – goat': 'K is followed by a puff of air; g starts with voice.',
    'curl – girl': 'A puff after the k in curl; a voiced start for girl.',
    'these – those': 'Tongue between the teeth for both; only the vowel changes.',
    'then – than': 'The same th; then has e as in bed, than a as in cat.',
    'bet – bed, cap – cab': 'The vowel before d or b is longer; t and p cut it short.',
  },
};
const pairsOf = (lang, id) => PAIRS[lang].find((p) => p.id === id).pairs;
// Lesson items with each pair's tip: ['koza – koža'] -> [{ text: 'koza – koža', tip: 'Pri ž…' }].
const PR = (lang, texts) => texts.map((text) => (PAIR_TIPS[lang][text] ? { text, tip: PAIR_TIPS[lang][text] } : { text }));
export const pairTip = (lang, text) => PAIR_TIPS[lang]?.[text];

// Short passages for reading practice, at a target speed in syllables a second.
export const READINGS = {
  sk: [
    { id: 'rano', title: 'Ráno v parku', rate: 4.5, text: 'Ráno svietilo slnko a v parku bolo plno ľudí. Niekto behal, niekto venčil psa a deti sa hrali pri fontáne.' },
    { id: 'vlak', title: 'Na stanici', rate: 4.5, text: 'Vlak do Košíc meškal desať minút. Cestujúci čakali na nástupišti, pili kávu a pozerali na hodiny.' },
    { id: 'hory', title: 'Výlet do hôr', rate: 4, text: 'Do hôr sme vyrazili skoro ráno. Cesta viedla lesom, popri potoku, až na lúku plnú kvetov.' },
    { id: 'kniznica', title: 'V knižnici', rate: 4, text: 'V knižnici bolo ticho. Na stoloch ležali otvorené knihy a pri okne sedel starý pán s okuliarmi.' },
  ],
  en: [
    { id: 'park', title: 'Morning in the park', rate: 4.5, text: 'The sun was shining and the park was full of people. Some were running, some walked their dogs, and children played by the fountain.' },
    { id: 'train', title: 'At the station', rate: 4.5, text: 'The train to York was ten minutes late. The passengers waited on the platform, drank coffee and kept looking at the clock.' },
    { id: 'hills', title: 'A walk in the hills', rate: 4, text: 'We set off for the hills early in the morning. The path led through the woods, along a stream, and up to a meadow full of flowers.' },
    { id: 'library', title: 'In the library', rate: 4, text: 'The library was quiet. Open books lay on the tables, and an old man with glasses sat by the window.' },
  ],
};

// Prompts for the speech analyzer: a minute of free speech, no text to read.
export const PROMPTS = {
  sk: [
    'Predstavte sa za jednu minútu.',
    'Opíšte miesto, kam sa najradšej vraciate.',
    'Presvedčte nás, aby sme vyskúšali váš koníček.',
    'Porozprávajte nám o knihe alebo filme, ktorý vás zaujal.',
    'Ako vyzerá váš ideálny víkend?',
    'Čo by ste zmenili vo svojom meste, keby ste mohli?',
    'Opíšte človeka, ktorý vás niečo dôležité naučil.',
    'Vysvetlite niekomu, ako sa pripravuje vaše obľúbené jedlo.',
    'Porozprávajte nám o ceste, na ktorú nezabudnete.',
    'Akú zručnosť by ste sa chceli naučiť a prečo?',
    'Prečo sa oplatí ráno vstávať skôr? Alebo neoplatí?',
    'Opíšte svoj bežný pracovný alebo školský deň.',
  ],
  en: [
    'Introduce yourself in one minute.',
    'Describe the place you like to go back to most.',
    'Convince us to try your hobby.',
    'Tell us about a book or film that stayed with you.',
    'What does your perfect weekend look like?',
    'What would you change about your town if you could?',
    'Describe someone who taught you something important.',
    'Explain how to cook your favourite dish.',
    'Tell us about a trip you will never forget.',
    'Which skill would you like to learn, and why?',
    'Is getting up early worth it? Make your case.',
    'Describe an ordinary day at your work or school.',
  ],
};

const SAY = (texts) => texts.map((text) => ({ text }));

// kiko: the decorative parrot beside the unit's path, a mood then <kiko-bird> actions or pauses in
// ms, looped with rests. Each one shows the unit's theme: hops for plosives, a poof for hissing.
const SK_UNITS = [
  { icon: '🤸', kiko: ['idle', 'stretch'], title: 'Rozcvička', about: 'Pery, jazyk a čeľusť pripravené na reč.', lessons: [
    L('sk:1.1', 'warm', 'Pery', 'Uvoľnite pery. Kým beží čas, robte to, čo ukazuje papagáj.', SK_WARM.lips),
    L('sk:1.2', 'warm', 'Jazyk', 'Jazyk je hlavný nástroj dikcie: rozhýbte ho.', SK_WARM.tongue),
    L('sk:1.3', 'warm', 'Čeľusť a dych', 'Uvoľnená čeľusť a dlhý výdych dávajú hlasu priestor.', SK_WARM.jaw),
    L('sk:1.4', 'warm', 'Celá rozcvička', 'To najlepšie z pier, jazyka a čeľuste za minútu.', warmAll(SK_WARM)),
  ] },
  { icon: '🔤', kiko: ['talk', 2800], title: 'Samohlásky', about: 'Otvorené, čisté a, e, i, o, u, krátke aj dlhé.', lessons: [
    L('sk:2.1', 'say', 'A, e, i, o, u', 'Čeľusť sa otvára postupne: najviac pri a, menej pri e a o, najmenej pri i a u.', SAY(['A, e, i, o, u.', 'U, o, i, e, a.', 'Ema a Ivo idú do obchodu.', 'Otec Ondrej ochutnal ovocie.'])),
    L('sk:2.2', 'say', 'Dlhé á, é, í, ó, ú', 'Dlhá samohláska trvá asi dvakrát dlhšie ako krátka. Nechajte ju doznieť.', SAY(['Á, é, í, ó, ú.', 'Áno, máme málo času.', 'Mária má rada dlhé prázdniny.', 'Výlet na Kriváň trvá celý deň.'])),
    L('sk:2.3', 'pairs', 'Krátke a dlhé', 'Dĺžka mení význam: vila nie je víla. Povedzte obe slová zreteľne.', PR('sk', pairsOf('sk', 'dlhe'))),
    L('sk:2.4', 'say', 'Otvorené ústa', 'Celé vety s otvorenými samohláskami, až do poslednej slabiky.', SAY(['Na kopci stojí starý mlyn.', 'Ráno sme išli pešo do mesta.', 'Otvorte ústa a hovorte zreteľne.']), { focus: ['end'] }),
  ] },
  { icon: '💥', kiko: ['idle', 'hop', 300, 'hop'], title: 'Výbušné spoluhlásky', about: 'P, b, t, d, k, g: krátke, pevné a čisté.', lessons: [
    L('sk:3.1', 'pairs', 'P a B', 'Pery pevne k sebe, potom krátky výbuch vzduchu. Pri b znejú hlasivky.', PR('sk', ['pije – bije', 'pod – bod', 'pas – bas', 'Peter pečie babke bábovku.'])),
    L('sk:3.2', 'pairs', 'T a D', 'Špička jazyka za hornými zubami, potom ju rýchlo uvoľnite.', PR('sk', ['tom – dom', 'tuší – duší', 'Dedko dal Tomášovi tri tulipány.', 'Do domu prišla teta Dana.'])),
    L('sk:3.3', 'say', 'K a G', 'Zadná časť jazyka sa opiera o podnebie. Výbuch nech je počuť.', SAY(['kohút, gombík, kniha', 'Kamarát Gabo kúpil kilo kávy.', 'Gazda kosí trávu na kopci.'])),
    L('sk:3.4', 'say', 'Konce slov', 'Na konci slova znie znelá spoluhláska ako neznelá: dub [dup], chlieb [chliep]. Krátko, bez pridanej samohlásky.', SAY(['Chlieb, hrad, sneh, dub.', 'Mráz, nôž, hrob, kód.', 'Pod mostom tečie potok.', 'Kto skoro ráno vstáva, tomu Pán Boh dáva.']), { focus: ['end'] }),
  ] },
  { icon: '🐍', kiko: ['idle', 'poof'], title: 'Sykavky', about: 'S, z, c, dz, š, ž, č, dž a ich rozdiely.', lessons: [
    L('sk:4.1', 'pairs', 'S a Š', 'Pri s je jazyk vpredu a pery v úsmeve; pri š sa jazyk stiahne a pery vyšpúlia.', PR('sk', [...pairsOf('sk', 'ss'), 'Sestra suší šaty na slnku.']), { focus: ['sib'] }),
    L('sk:4.2', 'pairs', 'Z a Ž', 'Ako s a š, len so zapnutým hlasom.', PR('sk', ['koza – koža', 'zať – žať', 'šiť – žiť', 'Žaba žuje zelené zrnká.']), { focus: ['sib'] }),
    L('sk:4.3', 'pairs', 'C a Č', 'C je t a s naraz, č je t a š naraz. Krátko a ostro.', PR('sk', [...pairsOf('sk', 'cc'), 'Cestou cez čistinu cupkala líška.']), { focus: ['sib'] }),
    L('sk:4.4', 'say', 'DZ a DŽ', 'Dz a dž sú jedna hláska, nie dve: bryndza, nie bryn-d-za.', SAY(['bryndza, medzi, cudzí', 'džem, džús, džungľa', 'Hádzať kamene do jazera je zábava.', 'Na raňajky mám džem a bryndzu.']), { focus: ['sib'] }),
    L('sk:4.5', 'pairs', 'S a Z', 'Rovnaké miesto, rozdiel je len v hlase: dlaň na krku pocíti chvenie pri z. Na konci slova z znie ako s.', PR('sk', [...pairsOf('sk', 'sz'), 'Zuzka sedí za stolom.']), { focus: ['sib'] }),
  ] },
  { icon: '🪶', kiko: ['idle', 'preen'], title: 'Mäkké spoluhlásky', about: 'Ď, ť, ň, ľ a mäkké de, te, ne, le.', lessons: [
    L('sk:5.1', 'say', 'De, te, ne, le', 'V domácich slovách sa de, te, ne, le, di, ti, ni, li čítajú mäkko: ďe, ťe, ňe, ľe. Tvrdo zostávajú ten, jeden, vtedy, teraz a cudzie slová.', SAY(['de, te, ne, le', 'di, ti, ni, li', 'Deti nesú teplé koláče.', 'Teta Nela letí do Nitry.', 'Ten jeden deň teraz, vtedy nie.'])),
    L('sk:5.2', 'say', 'Ď a Ť', 'Chrbát jazyka sa celou plochou pritlačí k podnebiu.', SAY(['ďateľ, ťava, ďaleko', 'Ťava ťahá ťažký voz.', 'Ďakujem, ďalší, prosím.'])),
    L('sk:5.3', 'say', 'Ň a Ľ', 'Mäkké ň a ľ, nie n a l: kôň, nie kon.', SAY(['ňuňať, kôň, deň', 'ľalia, ľad, kráľ', 'Na poli kvitne ľalia.', 'Kôň sa celý deň pásol na lúke.'])),
    L('sk:5.4', 'pairs', 'Tvrdé a mäkké', 'Po y sa d, t, n, l čítajú tvrdo, po i mäkko: ty a ti znejú inak.', PR('sk', [...pairsOf('sk', 'mak'), 'Ty si dnes dal deťom dyňu.'])),
  ] },
  { icon: '🐺', kiko: ['idle', 'tilt', 600, 'shake'], title: 'Slabikotvorné r, l', about: 'Slová bez samohlások: vlk, krk, vŕba, vĺča.', lessons: [
    L('sk:6.1', 'say', 'R a L', 'R a l nesú slabiku samy: vlk má jednu slabiku, celú na l.', SAY(['vlk, krk, prst', 'smrť, trh, srdce', 'Vlk mlčí v hustom lese.'])),
    L('sk:6.2', 'say', 'Ŕ a Ĺ', 'Dlhé ŕ a ĺ predĺžte ako dlhú samohlásku.', SAY(['vŕba, vĺča, kĺb', 'stĺp, hĺbka, vŕtať', 'Pod vŕbou spí malé vĺča.'])),
    L('sk:6.3', 'say', 'Bez samohlások', 'Každé r a l zreteľne, aj keď okolo nich nie je ani jedna samohláska.', [twItem('sk', 'strc'), twItem('sk', 'krt'), { text: 'Vlk zmrzol v smrekovom lese.' }]),
  ] },
  { icon: '🌀', kiko: ['idle', 'spin'], title: 'Jazykolamy', about: 'Ľudové jazykolamy, z úrovne na úroveň rýchlejšie.', lessons: [
    L('sk:7.1', 'twister', 'Pomaly a presne', 'Najprv presnosť: 3 slabiky za sekundu.', [twItem('sk', 'strc'), twItem('sk', 'dvor')], twGoal(3)),
    L('sk:7.2', 'twister', 'Do tempa', '4 slabiky za sekundu, každé slovo musí byť počuť.', [twItem('sk', 'datel'), twItem('sk', 'karol'), twItem('sk', 'strc')], twGoal(4)),
    L('sk:7.3', 'twister', 'Rýchlo', '5 slabík za sekundu: rýchlosť bežnej živej reči.', [twItem('sk', 'dvor'), twItem('sk', 'datel'), twItem('sk', 'strieb')], twGoal(5)),
    L('sk:7.4', 'twister', 'Majster jazykolamov', 'Dvakrát za sebou, plynulo, 5 slabík za sekundu.', [twItem('sk', 'strc'), twItem('sk', 'karol'), twItem('sk', 'tava')], twGoal(5, 2)),
  ] },
  { icon: '🎙️', kiko: ['happy', 'cheer'], title: 'Prednes', about: 'Tempo, pauzy, hlasitosť a živá intonácia.', lessons: [
    L('sk:8.1', 'read', 'Tempo', 'Čítajte pokojne, asi 4 až 5 slabík za sekundu.', SAY(['Každé ráno chodím do práce pešo cez park.', 'Zajtra ráno odchádza vlak do Košíc.']), { rate: 4.5, mode: 'band' }),
    L('sk:8.2', 'read', 'Pauzy', 'Pri čiarke krátka pauza, pri bodke dlhšia a nádych.', SAY(['Ak prídete včas, stihneme vlak. Ak nie, pôjdeme pešo.', 'Najprv sa nadýchnite, potom hovorte, a nakoniec sa usmejte.']), { focus: ['pause'] }),
    L('sk:8.3', 'read', 'Konce viet', 'Posledné slovo vety je často najdôležitejšie: nestíšte ho.', SAY(['Ďakujem, že ste ma vypočuli až do konca.', 'Každú vetu dopovedzte celým hlasom.']), { focus: ['end'] }),
    L('sk:8.4', 'read', 'Hlasitosť', 'Hovorte, akoby ste chceli, aby vás počul aj posledný rad. Nekričte, oprite hlas o dych.', SAY(['Dobrý deň, vitajte všetci na dnešnom stretnutí!', 'Počujú ma aj v poslednom rade?']), { focus: ['loud', 'end'] }),
    L('sk:8.5', 'read', 'Intonácia', 'Otázka áno – nie stúpa, otázka s kto, kedy, prečo klesá, oznamovacia veta tiež. Nech hlas žije.', SAY(['Prídete zajtra na večeru?', 'Kedy prídete na večeru?', 'To je ale krásny deň!', 'Nie, nie dnes. Zajtra.']), { focus: ['pitch'] }),
    L('sk:8.6', 'free', 'Analýza reči', 'Minúta voľnej reči na tému: tempo, istota, pauzy a stavba.', SAY(PROMPTS.sk), { free: true }),
  ] },
];

const EN_UNITS = [
  { icon: '🤸', kiko: ['idle', 'stretch'], title: 'Warm-up', about: 'Lips, tongue and jaw, ready to speak.', lessons: [
    L('en:1.1', 'warm', 'Lips', 'Loosen your lips. Copy the parrot while the timer runs.', EN_WARM.lips),
    L('en:1.2', 'warm', 'Tongue', 'The tongue does most of the work in diction: get it moving.', EN_WARM.tongue),
    L('en:1.3', 'warm', 'Jaw and breath', 'A loose jaw and a long breath out give your voice room.', EN_WARM.jaw),
    L('en:1.4', 'warm', 'Full warm-up', 'The best of lips, tongue and jaw in a minute.', warmAll(EN_WARM)),
  ] },
  { icon: '🔤', kiko: ['talk', 2800], title: 'Vowels', about: 'Short and long vowels that change the meaning.', lessons: [
    L('en:2.1', 'pairs', 'ship – sheep', 'Short i is relaxed and quick; long ee is tense, with a smile, and longer.', PR('en', [...pairsOf('en', 'ii'), 'Is this seat free?'])),
    L('en:2.2', 'pairs', 'full – fool', 'Short u with loose lips; long oo with rounded lips, held longer.', PR('en', [...pairsOf('en', 'uu'), 'Would you like some food?'])),
    L('en:2.3', 'pairs', 'cat – cut', 'Cat opens the mouth wide and flat; cut is short and central.', PR('en', [...pairsOf('en', 'ac'), 'The cat ran under the rug.'])),
    L('en:2.4', 'say', 'Open vowels', 'Whole sentences with an open mouth, right to the last syllable.', SAY(['Father parked the car in the dark yard.', 'Open your mouth and speak out clearly.']), { focus: ['end'] }),
  ] },
  { icon: '💥', kiko: ['idle', 'hop', 300, 'hop'], title: 'Plosives and endings', about: 'P, b, t, d, k, g, and endings that don\'t drop.', lessons: [
    L('en:3.1', 'pairs', 'P and B', 'Lips firmly together, then a short burst of air. P has a puff; b is voiced.', PR('en', ['pin – bin', 'pear – bear', 'pie – buy', 'Bob bought a big blue boat.'])),
    L('en:3.2', 'pairs', 'T and D', 'Tongue tip on the ridge behind the top teeth, then release quickly.', PR('en', ['ten – den', 'tie – die', 'town – down', 'Don\'t drop the last letter.'])),
    L('en:3.3', 'pairs', 'K and G', 'The back of the tongue against the palate. Let the burst be heard.', PR('en', ['coat – goat', 'curl – girl', 'Kate kept the good cake.'])),
    L('en:3.4', 'say', 'Final consonants', 'Don\'t drop a final t or d: worked, helped, asked.', SAY(['bet – bed, cap – cab', 'I asked him to start at eight.', 'She worked hard and helped a friend.']), { focus: ['end'] }),
  ] },
  { icon: '👅', kiko: ['think', 2600], title: 'The th sounds', about: 'Think and this: the tongue between the teeth.', lessons: [
    L('en:4.1', 'pairs', 'Think', 'Tongue tip lightly between the teeth and blow: no t, no s, no f.', PR('en', ['think, three, thank you', 'thin – tin', 'three – tree', 'I think three things.'])),
    L('en:4.2', 'pairs', 'This', 'The same place, with voice: this, that, they. Not d, not z.', PR('en', ['this, that, the other', 'they – day', 'then – den', 'This is the thing they wanted.'])),
    L('en:4.3', 'say', 'Both together', 'Switch between voiceless and voiced th without losing them.', SAY(['Thank them for the things they brought.', 'The weather in the north is rather cold.'])),
    L('en:4.4', 'say', 'Th at the end', 'A final th still needs the tongue between the teeth: bath, not bat.', SAY(['bath, with, mouth', 'breathe, smooth, clothe', 'Both of them breathe through the mouth.'])),
    L('en:4.5', 'pairs', 'Th at speed', 'Keep the tongue light and quick, even in fast speech.', PR('en', ['these – those', 'then – than', 'That\'s the third thing this month.'])),
  ] },
  { icon: '🌊', kiko: ['idle', 'bath'], title: 'V and W, R and L', about: 'Sounds that are easy to mix up.', lessons: [
    L('en:5.1', 'pairs', 'V and W', 'V: top teeth on the lower lip. W: round lips, no teeth.', PR('en', [...pairsOf('en', 'vw'), 'Very well, we will visit Vienna.'])),
    L('en:5.2', 'pairs', 'R and L', 'R: the tongue doesn\'t touch anything. L: the tip touches behind the top teeth.', PR('en', [...pairsOf('en', 'rl'), 'Laura really likes red roses.'])),
    L('en:5.3', 'say', 'Mixed', 'All four sounds in sentences.', SAY(['The rain fell lightly on the lawn.', 'We were waiting for a very long while.'])),
    L('en:5.4', 'pairs', 'In a row', 'Switch quickly between v, w, r and l without blurring them.', PR('en', ['wet – vet', 'lead – read', 'Will Ralph really lend Victor a van?'])),
  ] },
  { icon: '🐍', kiko: ['idle', 'poof'], title: 'S, sh, z and clusters', about: 'Clear hissing sounds and heavy consonant groups.', lessons: [
    L('en:6.1', 'pairs', 'S and SH', 'S: tongue forward, smile. Sh: tongue back, lips pushed forward.', PR('en', ['sip – ship', 'sea – she', 'sort – short', 'She sat by the sea.']), { focus: ['sib'] }),
    L('en:6.2', 'pairs', 'Z and S', 'The same place; z buzzes, s hisses. Put a hand on your throat to feel it.', PR('en', ['zoo – Sue', 'rise – rice', 'buzz – bus', 'Zoe sells roses.']), { focus: ['sib'] }),
    L('en:6.3', 'say', 'Clusters', 'Every consonant counts: strengths has all its sounds.', SAY(['strengths, sixths, twelfths', 'texts, asks, months', 'He asks for the sixth text.']), { focus: ['sib'] }),
  ] },
  { icon: '🌀', kiko: ['idle', 'spin'], title: 'Tongue twisters', about: 'Traditional tongue twisters, faster level by level.', lessons: [
    L('en:7.1', 'twister', 'Slow and exact', 'Accuracy first: 3 syllables a second.', [twItem('en', 'lorry'), twItem('en', 'york'), twItem('en', 'toy')], twGoal(3)),
    L('en:7.2', 'twister', 'Up to speed', '4 syllables a second, with every word heard.', [twItem('en', 'shells'), twItem('en', 'piper'), twItem('en', 'lorry')], twGoal(4)),
    L('en:7.3', 'twister', 'Fast', '5 syllables a second: the pace of lively speech.', [twItem('en', 'wood'), twItem('en', 'betty'), twItem('en', 'sheik')], twGoal(5)),
    L('en:7.4', 'twister', 'Twister master', 'Twice in a row, smoothly, at 5 syllables a second.', [twItem('en', 'lorry'), twItem('en', 'shells'), twItem('en', 'york')], twGoal(5, 2)),
  ] },
  { icon: '🎙️', kiko: ['happy', 'cheer'], title: 'Delivery', about: 'Tempo, pauses, projection and lively intonation.', lessons: [
    L('en:8.1', 'read', 'Tempo', 'Read calmly, at about 4 to 5 syllables a second.', SAY(['Every morning I walk to work through the park.', 'The train to Edinburgh leaves early tomorrow.']), { rate: 4.5, mode: 'band' }),
    L('en:8.2', 'read', 'Pauses', 'A short pause at a comma, a longer one and a breath at a full stop.', SAY(['If you come early, we can catch the train. If not, we walk.', 'First breathe in, then speak, and finally smile.']), { focus: ['pause'] }),
    L('en:8.3', 'read', 'Sentence endings', 'The last word is often the most important one: don\'t let it fade.', SAY(['Thank you for listening right to the end.', 'Finish every sentence with your full voice.']), { focus: ['end'] }),
    L('en:8.4', 'read', 'Projection', 'Speak so the back row hears you. Don\'t shout: support the voice with your breath.', SAY(['Good morning, and welcome to today\'s meeting!', 'Can the people at the back hear me?']), { focus: ['loud', 'end'] }),
    L('en:8.5', 'read', 'Intonation', 'A yes/no question rises; a wh-question and a statement fall; an exclamation has energy.', SAY(['Are you coming to dinner tomorrow?', 'When are you coming to dinner?', 'What a beautiful day!', 'No, not today. Tomorrow.']), { focus: ['pitch'] }),
    L('en:8.6', 'free', 'Speech analyzer', 'A minute of free speech on a topic: pace, confidence, pauses and structure.', SAY(PROMPTS.en), { free: true }),
  ] },
];

// How cards: where the mouth goes, what it feels like, what to listen for, and the usual mistake.
// mouth picks the diagram; delivery and twister lessons have none.
const H = (mouth, place, feel, listen, mistake) => ({ ...(mouth && { mouth }), how: { place, feel, listen, mistake } });
const SK_HOW = {
  'sk:1.1': H('lips', 'Pery voľné, zuby jemne od seba, čeľusť uvoľnená.', 'Pery sa hýbu ľahko a jemne brnia.', 'Frkanie brrr znie rovnomerne, bez prerušenia.', 'Zaťatá čeľusť: nechajte zuby jemne od seba.'),
  'sk:1.2': H('tip', 'Pohyb vedie špička jazyka, čeľusť zostáva v pokoji.', 'Jazyk je pohyblivý, koreň jazyka uvoľnený.', 'La, ta, ka znejú oddelene a rovnako hlasno.', 'Čeľusť pomáha jazyku: držte ju v pokoji, nech pracuje jazyk.'),
  'sk:1.3': H('open', 'Čeľusť voľne visí dole, ramená sú uvoľnené.', 'Dych ide nízko do brucha a bokov, nie do ramien.', 'Sss znie rovnomerne od začiatku do konca.', 'Dvíhanie ramien pri nádychu: dýchajte do brucha a bokov.'),
  'sk:1.4': H(null, 'Pery, jazyk a čeľusť po jednom, potom spolu.', 'Tvár je teplá a uvoľnená, nič netlačí.', 'Hmkanie mmm jemne rezonuje v perách a v nose.', 'Ponáhľanie: každý pohyb urobte celý a pokojne.'),
  'sk:2.1': H('open', 'Najviac otvorte pri a, menej pri e a o, najmenej pri i a u.', 'Pri i sa pery usmejú, pri o a u zaokrúhlia.', 'Päť zreteľne odlišných samohlások, žiadna nesplýva s inou.', 'Rovnako otvorené ústa pri všetkých: pri i a u čeľusť takmer zavrite.'),
  'sk:2.2': H('open', 'Ústa ako pri krátkej samohláske, len ju držte dlhšie.', 'Dlhá samohláska sa počas trvania nemení.', 'Á trvá asi dvakrát dlhšie ako a.', 'Skracovanie dĺžok v rýchlej reči: dĺžku držte aj v tempe.'),
  'sk:2.3': H('open', 'Krátka aj dlhá samohláska majú rovnaké postavenie úst.', 'Pri dlhej samohláske cítite, že dych musí vydržať dlhšie.', 'Vila a víla znejú inak, rozdiel je len v dĺžke.', 'Prízvuk na dlhej slabike: prízvuk ostáva na prvej slabike slova.'),
  'sk:2.4': H('open', 'Pri každej samohláske povoľte čeľusť dole, pery pracujú.', 'Ústa pracujú celou vetou, nielen na začiatku.', 'Posledná slabika znie rovnako zreteľne ako prvá.', 'Hovorenie cez zuby: povoľte čeľusť a nechajte samohlásky vyznieť.'),
  'sk:3.1': H('lips', 'Pery pevne k sebe, vzduch sa za nimi nahromadí.', 'Pri b cítite chvenie v hrdle ešte pred otvorením pier.', 'P je ostré a nemé, b mäkšie a znelé.', 'Prídych po p ako v angličtine: slovenské p je bez prídychu.'),
  'sk:3.2': H('tip', 'Špička jazyka za hornými zubami, na okraji ďasien.', 'Krátky, ľahký dotyk a rýchle pustenie.', 'T je nemé, d znelé, obe krátke a čisté.', 'Jazyk medzi zubami: špička zostáva za zubami.'),
  'sk:3.3': H('back', 'Zadná časť jazyka sa opiera o mäkké podnebie.', 'Výbuch cítite vzadu v ústach, nie na perách.', 'K a g znejú zreteľne aj uprostred slova.', 'Nedopovedané g: hlas zapnite ešte pred výbuchom.'),
  'sk:3.4': H('tip', 'Pred pauzou ukončite slovo neznelou spoluhláskou: dub [dup].', 'Koniec slova je krátky a čistý, hlasivky už nekmitajú.', 'Počuť [chliep, hrat, sňech], ale bez dozvuku.', 'Pridaná samohláska na konci, dube: skončite krátko a ostro.'),
  'sk:4.1': H('s', 'Pri s jazyk vpredu a pery v úsmeve, pri š jazyk dozadu a pery vyšpúlené.', 'Pri s cítite tenký prúd vzduchu na zuboch.', 'S znie vysoko a ostro, š hlbšie a tmavšie.', 'S a š splývajú: preháňajte pohyb pier, úsmev a špúlenie.'),
  'sk:4.2': H('sh', 'Rovnaké miesto ako s a š, len so zapnutým hlasom.', 'Dlaň na krku cíti pri z a ž chvenie.', 'Z bzučí ako včela, ž ako chrobák.', 'Hlas vypnutý v strede hlásky: nech znie počas celého z a ž.'),
  'sk:4.3': H('sh', 'Jazyk sa dotkne ďasien a hneď prejde do s alebo š.', 'Krátke, ostré uvoľnenie, jeden úder.', 'C je ostré a vysoké, č hlbšie s perami dopredu.', 'T a s ako dve hlásky: spojte ich do jedného úderu.'),
  'sk:4.4': H('s', 'Jazyk ako pri c a č, len so zapnutým hlasom.', 'Jeden plynulý pohyb, hlas znie od začiatku.', 'Bryndza má dz ako jednu hlásku, nie d a z.', 'Dz zmenené na z: medzi, nie mezi.'),
  'sk:4.5': H('s', 'Špička jazyka za dolnými zubami, pery v ľahkom úsmeve.', 'Prsty na krku: pri z chvenie, pri s ticho.', 'Sem syčí, zem bzučí.', 'Nasilu znelé z na konci slova: mráz správne znie [mrás].'),
  'sk:5.1': H('soft', 'Pri ďe, ťe, ňe, ľe sa chrbát jazyka opiera o tvrdé podnebie.', 'Mäkká hláska je široký, plochý dotyk, nielen špička.', 'Deti znie [ďeťi], ale ten, jeden, teraz, vtedy tvrdo.', 'Tvrdé [deti] v domácich slovách: správne je [ďeťi].'),
  'sk:5.2': H('soft', 'Špička jazyka za dolnými zubami, chrbát jazyka na podnebí.', 'Dotyk je široký a mäkký, podobne ako pri j.', 'Ď a ť sú jedna hláska, nie d a j.', 'Ďa vyslovené ako dja: spojte to do jedného pohybu.'),
  'sk:5.3': H('soft', 'Pri ň a ľ sa chrbát jazyka pritlačí k tvrdému podnebiu.', 'Ň zvoní v nose, pri ľ prúdi vzduch po bokoch jazyka.', 'Kôň a deň končia mäkko, nie [kon], [den].', 'Tvrdé l namiesto ľ, lalia: pritlačte chrbát jazyka k podnebiu.'),
  'sk:5.4': H('soft', 'Pri ty špička jazyka za zubami, pri ti chrbát jazyka na podnebí.', 'Tvrdá hláska je bodový dotyk, mäkká plošný.', 'Ty a ti, tykať a tikať znejú zreteľne inak.', 'Mäkké ť po y: po y čítame d, t, n, l vždy tvrdo.'),
  'sk:6.1': H('r', 'Pri r špička jazyka kmitá na ďasnách, pri l sa o ne opiera.', 'R a l nesú slabiku ako samohláska: dá sa na nich spievať.', 'Vlk má jednu slabiku, bez vloženého e alebo i.', 'Vložená samohláska, vilk, kirk: zostaňte pri čistom l a r.'),
  'sk:6.2': H('l', 'Jazyk ako pri r a l, len hlásku držte dlhšie.', 'Dlhé ŕ a ĺ cítite ako dlhú samohlásku.', 'Vŕba má dlhé ŕ, krk krátke r.', 'Skrátené ŕ a ĺ: držte ich ako á, asi dvakrát dlhšie.'),
  'sk:6.3': H('r', 'Špička jazyka rýchlo preskakuje medzi r, l a spoluhláskami okolo.', 'Každá slabika sa opiera o svoje r alebo l.', 'Strč prst skrz krk má štyri slabiky a štyri r.', 'Vkladanie samohlások medzi spoluhlásky: zostaňte pri čistom r.'),
  'sk:7.1': H(null, 'Ústa pracujú naplno, každá hláska má svoje miesto.', 'Pokojné tempo, žiadne napätie v čeľusti.', 'Každé slovo je počuť, rytmus je rovnomerný.', 'Zrýchlenie skôr, než sedí presnosť: najprv pomaly a čisto.'),
  'sk:7.2': H(null, 'Jazyk ľahký a rýchly, čeľusť uvoľnená.', 'Slová sa spájajú plynulo, bez zadrhnutia.', 'Mäkké ď a ľ v ďatľoch nestvrdnú ani v tempe.', 'Zadrhnutie v strede: vráťte sa o kúsok, pomalšie, a pokračujte.'),
  'sk:7.3': H(null, 'Pohyby sú menšie, ale stále presné.', 'Hovoríte rýchlo, ale dych je pokojný.', 'Aj v rýchlosti počuť každú spoluhlásku v str a kr.', 'Prehltnuté slabiky: radšej trochu pomalšie, ale celé.'),
  'sk:7.4': H(null, 'Pred druhým opakovaním sa rýchlo nadýchnite nosom.', 'Druhé opakovanie je rovnako ľahké ako prvé.', 'Obe opakovania majú rovnaké tempo a zreteľnosť.', 'Druhé kolo sa rozpadá: rozdeľte si dych na dve časti.'),
  'sk:8.1': H(null, 'Ústa pracujú naplno aj v pokojnom tempe.', 'Pokojný dych, nikam sa neponáhľate.', 'Asi 4 až 5 slabík za sekundu, rovnomerne.', 'Zrýchľovanie ku koncu vety: držte tempo až po bodku.'),
  'sk:8.2': H(null, 'Pri pauze zavrite ústa a nadýchnite sa nosom.', 'Pauza je oddych, nie zaváhanie.', 'Pri čiarke krátke ticho, pri bodke dlhšie.', 'Pauza uprostred súvislého celku: zastavte sa pri interpunkcii.'),
  'sk:8.3': H(null, 'Na posledné slovo si nechajte dosť dychu.', 'Brucho drží dych až do konca vety.', 'Posledné slovo je rovnako hlasné ako prvé.', 'Stíšenie na konci: posledné slovo povedzte celým hlasom.'),
  'sk:8.4': H(null, 'Ústa otvorené, hlas smeruje dopredu, ramená voľné.', 'Hlas sa opiera o dych z brucha, hrdlo je voľné.', 'Hlas je silný, ale nie tvrdý ani krikľavý.', 'Tlačenie z hrdla: silu berte z dychu, nie zo stiahnutého hrdla.'),
  'sk:8.5': H(null, 'Hlas stúpa na konci otázky áno – nie, inak na konci klesá.', 'Melódia je voľná a prirodzená, nie nacvičená.', '„Prídete?“ stúpa, „Kedy prídete?“ klesá.', 'Stúpanie pri každej otázke: s kto, kedy, prečo hlas klesá.'),
  'sk:8.6': H(null, 'Skôr než začnete, pripravte si prvú vetu, dve myšlienky a záver.', 'Hovorte ako s priateľom pri stole: pokojný dych, žiadny zhon.', 'Pauzy medzi myšlienkami, hlas, ktorý stúpa aj klesá, žiadne ehm.', 'Každé ticho vypĺňate slovami ehm či akože: krátka pauza znie istejšie.'),
};
const EN_HOW = {
  'en:1.1': H('lips', 'Lips loose, teeth slightly apart, jaw relaxed.', 'Your lips move easily and tingle a little.', 'The brrrr sounds even, without breaks.', 'A clenched jaw: keep your teeth slightly apart.'),
  'en:1.2': H('tip', 'The tongue tip leads; the jaw stays still.', 'The tongue moves freely, its root relaxed.', 'La, ta, ka sound separate and equally loud.', 'The jaw helping the tongue: keep it still and let the tongue work.'),
  'en:1.3': H('open', 'Let the jaw hang loose, shoulders down.', 'The breath goes low into the belly, not the shoulders.', 'The sss stays even from start to finish.', 'Lifting the shoulders to breathe in: breathe into the belly and sides.'),
  'en:1.4': H(null, 'Lips, tongue and jaw one by one, then together.', 'Your face feels warm and loose; nothing pushes.', 'The hum buzzes gently in your lips and nose.', 'Rushing: do each move fully and calmly.'),
  'en:2.1': H('spread', 'Sheep: smile, tongue high. Ship: lips relaxed, tongue a little lower.', 'Ee feels tense and long; short i feels loose.', 'Sheep is clearly longer than ship.', 'One Slovak i for both: make ship shorter and looser.'),
  'en:2.2': H('round', 'Fool: lips tightly rounded and pushed forward. Full: lips loose.', 'Oo feels tense and long; short u feels relaxed.', 'Fool is clearly longer than full.', 'One Slovak u for both: round and hold fool, relax full.'),
  'en:2.3': H('open', 'Cat: jaw low, lips spread. Cut: jaw half open, tongue central.', 'Cat feels wide and flat; cut short and neutral.', 'Cat is close to Slovak ä, cut to a short, dark a.', 'A Slovak e for cat: open the jaw much wider.'),
  'en:2.4': H('open', 'Drop the jaw on every stressed vowel.', 'Your mouth keeps working right to the last word.', 'The last syllable is as clear as the first.', 'Speaking through the teeth: loosen the jaw and let vowels ring.'),
  'en:3.1': H('lips', 'Lips firmly together; air builds up behind them.', 'P: a puff of air on your hand. B: a buzz in the throat.', 'Pin has a little h after the p; bin has none.', 'A Slovak p without a puff sounds like b: add air.'),
  'en:3.2': H('tip', 'Tongue tip on the ridge behind the top teeth, not on the teeth.', 'A quick, light tap, then a puff of air for t.', 'Ten starts with a breathy t, den with a voiced d.', 'The tip on the teeth, Slovak style: move it up to the ridge.'),
  'en:3.3': H('back', 'The back of the tongue presses on the soft palate.', 'K releases a puff of air; g starts with voice.', 'Coat has a puff, goat a softer, voiced start.', 'No puff after k at the start of a word: let the air out.'),
  'en:3.4': H('tip', 'Finish the word with the tongue firmly on the ridge.', 'The final consonant is short and clean, with no added vowel.', 'The vowel before d is longer than before t: bed, bet.', 'Devoicing as in Slovak, bed as bet: lengthen the vowel before d.'),
  'en:4.1': H('th', 'Tongue tip lightly between the teeth, or just behind the top ones.', 'Air flows gently over the tongue, with no voice.', 'A soft hiss, not t, s or f.', 'Saying t or s: touch the teeth with the tongue and blow.'),
  'en:4.2': H('th', 'The same place as think, tongue between the teeth.', 'Your tongue tickles from the buzz of your voice.', 'This, not dis or zis.', 'Saying d: keep the tongue soft and between the teeth.'),
  'en:4.3': H('th', 'The tongue tip stays between the teeth for both th sounds.', 'Voice on for them and the, off for thank and things.', 'Thank is breathy; them buzzes.', 'Losing a th mid-sentence: slow down and touch the teeth every time.'),
  'en:4.4': H('th', 'At the end, the tongue still goes out between the teeth.', 'Hold the th for a moment before you stop.', 'Bath, not bat; breathe ends with a buzz.', 'Cutting the end to t or f: finish with the tongue on the teeth.'),
  'en:4.5': H('th', 'Just touch the teeth with the tip, then move on fast.', 'A light, quick touch, no pushing.', 'Every th is still there at speed.', 'Th turning to d in fast speech: keep the touch small but real.'),
  'en:5.1': H('v', 'V: top teeth on the lower lip. W: round lips, no teeth.', 'V buzzes on your lip; w is a quick glide from oo.', 'Vest buzzes; west starts like a quick oo.', 'A Slovak v for w: round your lips and keep the teeth away.'),
  'en:5.2': H('r', 'R: tongue tip curled up, touching nothing. L: tip on the ridge.', 'R glides freely; for l the tongue touches.', 'Right has no tap or trill; light has a clear l.', 'Rolling r as in Slovak: keep the tongue off the roof of the mouth.'),
  'en:5.3': H('w', 'Round lips for w, teeth on lip for v, curled tongue for r.', 'Each sound keeps its own mouth shape, even in a sentence.', 'Rain, lawn, were and very each keep their own sound.', 'W blurring into v in fast speech: keep the lips round.'),
  'en:5.4': H('r', 'Switch fast between lips, teeth and tongue tip.', 'Small, quick, precise moves.', 'Wet and vet, lead and read stay clearly apart.', 'Mixing sounds at speed: slow down until each one is clean.'),
  'en:6.1': H('sh', 'S: tongue forward, smile. Sh: tongue back, lips pushed out.', 'S is a thin stream on the teeth; sh fills the mouth.', 'S is high and sharp, sh darker.', 'Sh with flat lips: push your lips forward.'),
  'en:6.2': H('s', 'The tongue is in the same place for z and s.', 'A hand on your throat feels a buzz for z only.', 'Rise has a longer vowel and a buzzing z.', 'Devoicing a final z as in Slovak: rise, not rice.'),
  'en:6.3': H('s', 'Move from one consonant to the next without adding a vowel.', 'The tongue moves in small, precise steps.', 'Strengths has its ng, th and s, all audible.', 'Dropping the th: sixths, not sicks; go slowly first.'),
  'en:7.1': H(null, 'Every sound fully formed, mouth active.', 'A calm pace, no tension in the jaw.', 'Every word heard, an even rhythm.', 'Speeding up before it is accurate: slow and clean first.'),
  'en:7.2': H(null, 'Tongue light and quick, jaw loose.', 'Words link smoothly, without stumbling.', 'S and sh in seashells stay apart.', 'A stumble in the middle: back up a little, slower, and go on.'),
  'en:7.3': H(null, 'Smaller moves, but still precise.', 'Fast speech, calm breath.', 'Even at speed, the w and ch of woodchuck are clear.', 'Swallowed syllables: a little slower, but whole.'),
  'en:7.4': H(null, 'Take a quick breath through the nose before the second round.', 'The second round feels as easy as the first.', 'Both rounds have the same pace and clarity.', 'The second round falls apart: split your breath in two.'),
  'en:8.1': H(null, 'Keep the mouth active at a calm pace.', 'A calm breath; no rush.', 'About 4 to 5 syllables a second, evenly.', 'Speeding up towards the end: keep the pace to the full stop.'),
  'en:8.2': H(null, 'At a pause, close the mouth and breathe in through the nose.', 'A pause is a rest, not a hesitation.', 'A short silence at a comma, a longer one at a full stop.', 'Pausing inside a phrase: stop at the punctuation.'),
  'en:8.3': H(null, 'Save enough breath for the last word.', 'The belly holds the breath to the end of the sentence.', 'The last word is as loud as the first.', 'Fading at the end: say the last word with your full voice.'),
  'en:8.4': H(null, 'Mouth open, voice aimed forward, shoulders loose.', 'The voice rests on breath from the belly; the throat stays free.', 'The voice is strong, but not hard or shouty.', 'Pushing from the throat: take the power from your breath.'),
  'en:8.5': H(null, 'The voice rises at the end of a yes/no question, and falls otherwise.', 'The melody is free and natural, not rehearsed.', 'Are you coming? rises; When are you coming? falls.', 'Rising on every question: with who, when, why the voice falls.'),
  'en:8.6': H(null, 'Before you start, think of an opening sentence, two points and a closing sentence.', 'Talk as if to a friend across the table: calm breath, no rush.', 'Pauses between ideas, a voice that rises and falls, no um.', 'Filling every silence with um or like: a short pause sounds surer.'),
};
for (const [units, how] of [[SK_UNITS, SK_HOW], [EN_UNITS, EN_HOW]]) for (const u of units) for (const l of u.lessons) Object.assign(l, how[l.id]);

export const COURSES = {
  sk: { lang: 'sk', asr: 'sk-SK', tts: 'sk', units: SK_UNITS },
  en: { lang: 'en', asr: 'en-US', tts: 'en', units: EN_UNITS },
};
export const courseOf = (lang) => COURSES[lang] ?? COURSES.en;
export const lessonsOf = (lang) => courseOf(lang).units.flatMap((u) => u.lessons);
export const lessonById = (id) => lessonsOf(id.split(':')[0]).find((l) => l.id === id);
export const unitOf = (l) => courseOf(l.id.split(':')[0]).units.find((u) => u.lessons.includes(l));

// A lesson opens once the one before it has a star; the first is always open.
export function unlocked(id, done) {
  const all = lessonsOf(id.split(':')[0]), i = all.findIndex((l) => l.id === id);
  return i === 0 || (i > 0 && (done[all[i - 1].id]?.stars ?? 0) > 0);
}
export const nextLesson = (lang, done, ok = () => true) => lessonsOf(lang).find((l) => ok(l) && !(done[l.id]?.stars)) ?? lessonsOf(lang).at(-1);

// Free-practice records per twister and course, one set of fields per ladder rung i (TW_LEVELS[i]):
// li best stars, pi best score 0..1, ri best rate with the words right, gi takes of 2+ stars (capped
// at 2). All are maxima, so mergeStats's per-field max syncs them.
export const twKey = (lang, id) => `tw:${lang}:${id}`;
// A rung holds after one 3-star take or two 2-star takes: one good take can be luck, two can't.
// A rung starred before personal bests existed (li but no pi) holds, so nobody loses a rung.
export const twHeld = (r, i) => (r?.[`l${i}`] ?? 0) === 3 || (r?.[`g${i}`] ?? 0) >= 2 || ((r?.[`l${i}`] ?? 0) > 0 && r?.[`p${i}`] === undefined);
// The rung a twister is practised at next: the first that doesn't hold yet; rungs below it are open.
export function twLevel(done, lang, id) {
  const r = done[twKey(lang, id)];
  let i = 0;
  while (i < TW_LEVELS.length - 1 && twHeld(r, i)) i++;
  return i;
}
// Books one take at rung i: returns the new record, whether it beat an earlier best score (pb),
// and whether it made the rung hold just now (up). A rate counts only once the words were right.
export function bookTwister(rec = {}, i, { score, stars, rate = null, acc = null }) {
  const k = (f) => `${f}${i}`, out = { ...rec }, before = twHeld(rec, i);
  if (before && (rec[k('g')] ?? 0) < 2 && rec[k('l')] !== 3) out[k('g')] = 2; // keeps an old-style hold
  out[k('l')] = Math.max(rec[k('l')] ?? 0, stars);
  out[k('p')] = Math.max(rec[k('p')] ?? 0, Math.round(score * 1000) / 1000);
  if (stars >= 2) out[k('g')] = Math.min(2, (out[k('g')] ?? 0) + 1);
  if (rate && stars > 0 && (acc === null || acc >= 0.8)) out[k('r')] = Math.max(rec[k('r')] ?? 0, Math.round(rate * 10) / 10);
  return { rec: out, pb: (rec[k('p')] ?? 0) > 0 && out[k('p')] > rec[k('p')], up: !before && twHeld(out, i) };
}

const hash = (s) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);

// Today's session, about 4 minutes: a warm-up, two drills, a tongue twister and a reading.
// The same all day and on every device, from the date.
export function dailyPlan(lang, done, dateIso) {
  const c = courseOf(lang), h = hash(dateIso + lang), warm = c.units[0].lessons;
  const drills = lessonsOf(lang).filter((l) => l.kind === 'say' || l.kind === 'pairs');
  const a = drills.find((l) => !(done[l.id]?.stars)) ?? drills[h % drills.length];
  const played = drills.filter((l) => l !== a && done[l.id]?.plays);
  const b = played.length ? played.sort((x, y) => (done[x.id].best - done[y.id].best) || (x.id < y.id ? -1 : 1))[0] : drills[(drills.indexOf(a) + 1) % drills.length];
  const trad = TWISTERS[lang].filter((x) => x.trad), t = trad[h % trad.length];
  const pick = (l, n) => { const k = l.items.length; return Array.from({ length: Math.min(n, k) }, (_, i) => l.items[(h + i) % k]); };
  return [
    { kind: 'warm', title: warm.at(-1).title, steps: warm[h % warm.length].items.slice(0, 3) },
    { kind: 'drill', title: a.title, lesson: a, items: pick(a, 3) },
    { kind: 'drill', title: b.title, lesson: b, items: pick(b, 3) },
    { kind: 'twister', title: t.text, tw: t, rate: TW_LEVELS[twLevel(done, lang, t.id)] },
    { kind: 'read', reading: READINGS[lang][h % READINGS[lang].length] },
  ];
}
