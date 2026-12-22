// The two courses, Slovak and English, with one structure: 8 units, the same lesson kinds, and
// lesson ids prefixed by the course ("sk:3.2"), so each course keeps its own stars. Content is in
// the course's language; UI text around it goes through t() in app.js.
// Tongue twisters marked trad are traditional; every other sentence was written for this app.

// One lesson. kind: warm (timed, guided, no scoring) | say (words and sentences) | pairs (minimal
// pairs) | twister | read. goal: what the score weighs, see scoreTake in speech.js.
const L = (id, kind, title, desc, items, goal = {}) => ({ id, kind, title, desc, items, goal });
// A warm-up step: what to do, for how long, and the parrot's move (an action of <kiko-bird>).
const W = (text, sec, move) => ({ text, sec, move });

const SK_WARM = {
  lips: [
    W('Pery do úsmevu a potom do pusy: i – u, i – u.', 20, 'nod'),
    W('Vrčte perami ako koník: brrrr.', 15, 'shake'),
    W('Nafúknite líca a prehadzujte vzduch zľava doprava.', 15, 'flap'),
    W('Pošlite pusu na koniec miestnosti: pú, pú, pú.', 15, 'wave'),
  ],
  tongue: [
    W('Krúžte jazykom po zuboch, päťkrát každým smerom.', 20, 'spin'),
    W('Špičkou jazyka sa skúste dotknúť nosa a potom brady.', 15, 'nod'),
    W('Cvakajte jazykom ako kôň: klap, klap, klap.', 15, 'hop'),
    W('Rýchlo za sebou: la-la-la, ta-ta-ta, ka-ka-ka.', 20, 'dance'),
  ],
  jaw: [
    W('Krúživo si masírujte žuvacie svaly pred ušami.', 20, 'nod'),
    W('Naplno zívnite s otvorenými ústami.', 10, 'flap'),
    W('Pomaly vydychujte na sss, kým vám stačí dych.', 20, 'shake'),
    W('Hmkajte so zatvorenými ústami: mmm. Pery vám jemne brnia.', 15, 'dance'),
  ],
};
const EN_WARM = {
  lips: [
    W('Smile wide, then pucker: ee – oo, ee – oo.', 20, 'nod'),
    W('Blow through loose lips like a horse: brrrr.', 15, 'shake'),
    W('Puff out your cheeks and push the air from left to right.', 15, 'flap'),
    W('Blow a kiss to the back of the room: poo, poo, poo.', 15, 'wave'),
  ],
  tongue: [
    W('Circle your tongue around your teeth, five times each way.', 20, 'spin'),
    W('Reach the tip of your tongue up to your nose, then down to your chin.', 15, 'nod'),
    W('Click your tongue like a trotting horse: clop, clop, clop.', 15, 'hop'),
    W('Fast, one after another: la-la-la, ta-ta-ta, ka-ka-ka.', 20, 'dance'),
  ],
  jaw: [
    W('Massage the chewing muscles in front of your ears in small circles.', 20, 'nod'),
    W('Yawn fully, mouth wide open.', 10, 'flap'),
    W('Breathe out slowly on sss for as long as your breath lasts.', 20, 'shake'),
    W('Hum with your lips closed: mmm. Feel them buzz.', 15, 'dance'),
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

export const PAIRS = {
  sk: [
    { id: 'dlhe', title: 'Krátke a dlhé', pairs: ['vila – víla', 'pas – pás', 'sud – súd', 'rad – rád'] },
    { id: 'pb', title: 'P a B, T a D', pairs: ['pije – bije', 'pod – bod', 'tom – dom', 'tuší – duší'] },
    { id: 'ss', title: 'S a Š', pairs: ['sál – šál', 'sila – šila', 'kosa – koša'] },
    { id: 'zz', title: 'Z a Ž', pairs: ['koza – koža', 'zrno – žrno'] },
    { id: 'cc', title: 'C a Č', pairs: ['cap – čap', 'plac – plač', 'pec – peč'] },
    { id: 'sz', title: 'S a Z', pairs: ['sem – zem', 'kosa – koza', 'les – lez'] },
    { id: 'mak', title: 'Tvrdé a mäkké', pairs: ['ty – ti', 'dyňa – diera', 'lyže – líce'] },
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
const pairsOf = (lang, id) => PAIRS[lang].find((p) => p.id === id).pairs;

// Short passages for reading practice, at a target speed in syllables a second.
export const READINGS = {
  sk: [
    { id: 'rano', title: 'Ráno v parku', rate: 4.5, text: 'Ráno svietilo slnko a v parku bolo plno ľudí. Niekto behal, niekto venčil psa a deti sa hrali pri fontáne.' },
    { id: 'vlak', title: 'Na stanici', rate: 4.5, text: 'Vlak do Košíc mal meškanie desať minút. Cestujúci čakali na nástupišti, pili kávu a pozerali na hodiny.' },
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

const SAY = (texts) => texts.map((text) => ({ text }));

// kiko: the decorative parrot beside the unit's path, a mood then <kiko-bird> actions or pauses in
// ms, looped with rests. Each one shows the unit's theme: hops for plosives, a poof for hissing.
const SK_UNITS = [
  { icon: '🤸', kiko: ['idle', 'stretch'], title: 'Rozcvička', about: 'Pery, jazyk a čeľusť pripravené na reč.', lessons: [
    L('sk:1.1', 'warm', 'Pery', 'Uvoľnite pery. Robte to, čo ukazuje papagáj, kým beží čas.', SK_WARM.lips),
    L('sk:1.2', 'warm', 'Jazyk', 'Jazyk je hlavný nástroj dikcie: rozhýbte ho.', SK_WARM.tongue),
    L('sk:1.3', 'warm', 'Čeľusť a dych', 'Uvoľnená čeľusť a dlhý výdych dávajú hlasu priestor.', SK_WARM.jaw),
    L('sk:1.4', 'warm', 'Celá rozcvička', 'To najlepšie z pier, jazyka a čeľuste za dve minúty.', warmAll(SK_WARM)),
  ] },
  { icon: '🔤', kiko: ['talk', 2800], title: 'Samohlásky', about: 'Otvorené, čisté a, e, i, o, u, krátke aj dlhé.', lessons: [
    L('sk:2.1', 'say', 'A, e, i, o, u', 'Pri každej samohláske otvorte ústa naplno. Čeľusť nech pracuje.', SAY(['A, e, i, o, u.', 'U, o, i, e, a.', 'Ema a Ivo idú do obchodu.', 'Otec Ondrej ochutnal ovocie.'])),
    L('sk:2.2', 'say', 'Dlhé á, é, í, ó, ú', 'Dlhá samohláska trvá asi dvakrát dlhšie ako krátka. Nechajte ju doznieť.', SAY(['Á, é, í, ó, ú.', 'Áno, máme málo času.', 'Mária má rada dlhé prázdniny.', 'Výlet na Kriváň trvá celý deň.'])),
    L('sk:2.3', 'pairs', 'Krátke a dlhé', 'Dĺžka mení význam: vila nie je víla. Povedzte obe slová zreteľne.', SAY(pairsOf('sk', 'dlhe'))),
    L('sk:2.4', 'say', 'Otvorené ústa', 'Celé vety s otvorenými samohláskami, až do poslednej slabiky.', SAY(['Na kopci stojí starý mlyn.', 'Ráno sme išli pešo do mesta.', 'Otvorte ústa a hovorte zreteľne.']), { focus: ['end'] }),
  ] },
  { icon: '💥', kiko: ['idle', 'hop', 300, 'hop'], title: 'Výbušné spoluhlásky', about: 'P, b, t, d, k, g: krátke, pevné a čisté.', lessons: [
    L('sk:3.1', 'pairs', 'P a B', 'Pery pevne k sebe, potom krátky výbuch vzduchu. Pri b znejú hlasivky.', SAY(['pije – bije', 'pod – bod', 'pas – bas', 'Peter pečie babke bábovku.'])),
    L('sk:3.2', 'pairs', 'T a D', 'Špička jazyka za hornými zubami, rýchlo pustiť.', SAY(['tom – dom', 'tuší – duší', 'Dedko dal Tomášovi tri tulipány.', 'Do domu prišla teta Dana.'])),
    L('sk:3.3', 'say', 'K a G', 'Zadná časť jazyka sa opiera o podnebie. Výbuch nech je počuť.', SAY(['kohút, gombík, kniha', 'Kamarát Gabo kúpil kilo kávy.', 'Gazda kosí trávu na kopci.'])),
    L('sk:3.4', 'say', 'Pevné konce slov', 'Posledná spoluhláska patrí k slovu: nepohltnite ju.', SAY(['Chlieb, hrad, sneh, dub.', 'Pod mostom tečie potok.', 'Kto skoro ráno vstáva, tomu Pán Boh dáva.']), { focus: ['end'] }),
  ] },
  { icon: '🐍', kiko: ['idle', 'poof'], title: 'Sykavky', about: 'S, z, c, dz, š, ž, č, dž a ich rozdiely.', lessons: [
    L('sk:4.1', 'pairs', 'S a Š', 'Pri s je jazyk vpredu a pery v úsmeve; pri š sa jazyk stiahne a pery vyšpúlia.', SAY([...pairsOf('sk', 'ss'), 'Sestra suší šaty na slnku.']), { focus: ['sib'] }),
    L('sk:4.2', 'pairs', 'Z a Ž', 'Ako s a š, len so znejúcim hlasom.', SAY(['koza – koža', 'zrno – žrno', 'šiť – žiť', 'Žaba žuje zelené zrnká.']), { focus: ['sib'] }),
    L('sk:4.3', 'pairs', 'C a Č', 'C je t a s naraz, č je t a š naraz. Krátko a ostro.', SAY([...pairsOf('sk', 'cc'), 'Cestou cez čistinu cupkala líška.']), { focus: ['sib'] }),
    L('sk:4.4', 'say', 'DZ a DŽ', 'Dz a dž sú jedna hláska, nie dve: bryndza, nie bryn-d-za.', SAY(['bryndza, medzi, cudzí', 'džem, džús, džungľa', 'Hádzať kamene do jazera je zábava.', 'Na raňajky mám džem a bryndzu.']), { focus: ['sib'] }),
    L('sk:4.5', 'pairs', 'S a Z', 'Rovnaké miesto, rozdiel je len v hlase: dlaň na krku pocíti chvenie pri z.', SAY([...pairsOf('sk', 'sz'), 'Zuzka sedí za stolom.']), { focus: ['sib'] }),
  ] },
  { icon: '🪶', kiko: ['idle', 'preen'], title: 'Mäkké spoluhlásky', about: 'Ď, ť, ň, ľ a mäkké de, te, ne, le.', lessons: [
    L('sk:5.1', 'say', 'De, te, ne, le', 'V domácich slovách sa de, te, ne, le, di, ti, ni, li čítajú mäkko: ďe, ťe, ňe, ľe.', SAY(['de, te, ne, le', 'di, ti, ni, li', 'Deti nesú teplé koláče.', 'Teta Nela letí do Nitry.'])),
    L('sk:5.2', 'say', 'Ď a Ť', 'Chrbát jazyka sa celou plochou pritlačí k podnebiu.', SAY(['ďateľ, ťava, ďaleko', 'Ťava ťahá ťažký voz.', 'Ďakujem, ďalší, prosím.'])),
    L('sk:5.3', 'say', 'Ň a Ľ', 'Mäkké ň a ľ, nie n a l: kôň, nie kon.', SAY(['ňuňať, kôň, deň', 'ľalia, ľad, kráľ', 'Na poli kvitne ľalia.', 'Kôň sa celý deň pásol na lúke.'])),
    L('sk:5.4', 'pairs', 'Tvrdé a mäkké', 'Y znamená tvrdo, i mäkko: ty a ti znejú inak.', SAY([...pairsOf('sk', 'mak'), 'Ty si dnes dal deťom dyňu.'])),
  ] },
  { icon: '🐺', kiko: ['idle', 'tilt', 600, 'shake'], title: 'Slabikotvorné r, l', about: 'Slová bez samohlások: vlk, krk, vŕba, vĺča.', lessons: [
    L('sk:6.1', 'say', 'R a L', 'R a l nesú slabiku samy: vlk má jednu slabiku, celú na l.', SAY(['vlk, krk, prst', 'smrť, trh, srdce', 'Vlk mlčí v hustom lese.'])),
    L('sk:6.2', 'say', 'Ŕ a Ĺ', 'Dlhé ŕ a ĺ držte dlhšie, ako samohlásku.', SAY(['vŕba, vĺča, kĺb', 'stĺp, žltý, štvrť', 'Pod vŕbou spí malé vĺča.'])),
    L('sk:6.3', 'say', 'Bez samohlások', 'Každé r a l zreteľne, aj keď okolo nich nie je ani jedna samohláska.', [twItem('sk', 'strc'), twItem('sk', 'krt'), { text: 'Vlk zmrzol v smrekovom lese.' }]),
  ] },
  { icon: '🌀', kiko: ['idle', 'spin'], title: 'Jazykolamy', about: 'Ľudové jazykolamy, z úrovne na úroveň rýchlejšie.', lessons: [
    L('sk:7.1', 'twister', 'Pomaly a presne', 'Najprv presnosť: 3 slabiky za sekundu.', [twItem('sk', 'strc'), twItem('sk', 'dvor')], twGoal(3)),
    L('sk:7.2', 'twister', 'Do tempa', '4 slabiky za sekundu, každé slovo musí byť počuť.', [twItem('sk', 'datel'), twItem('sk', 'karol'), twItem('sk', 'strc')], twGoal(4)),
    L('sk:7.3', 'twister', 'Rýchlo', '5 slabík za sekundu: rýchlosť bežnej živej reči.', [twItem('sk', 'dvor'), twItem('sk', 'datel'), twItem('sk', 'strieb')], twGoal(5)),
    L('sk:7.4', 'twister', 'Majster jazykolamov', 'Dvakrát za sebou, plynulo, 5 slabík za sekundu.', [twItem('sk', 'strc'), twItem('sk', 'karol'), twItem('sk', 'tava')], twGoal(5, 2)),
  ] },
  { icon: '🎙️', kiko: ['happy', 'cheer'], title: 'Prednes', about: 'Tempo, pauzy, hlasitosť a živá intonácia.', lessons: [
    L('sk:8.1', 'read', 'Tempo', 'Čítajte pokojne, asi 4 až 5 slabík za sekundu.', SAY(['Každé ráno chodím do práce peši cez park.', 'Zajtra ráno odchádza vlak do Košíc.']), { rate: 4.5, mode: 'band' }),
    L('sk:8.2', 'read', 'Pauzy', 'Pri čiarke krátka pauza, pri bodke dlhšia a nádych.', SAY(['Ak prídete včas, stihneme vlak. Ak nie, pôjdeme pešo.', 'Najprv sa nadýchnite, potom hovorte, a nakoniec sa usmejte.']), { focus: ['pause'] }),
    L('sk:8.3', 'read', 'Konce viet', 'Posledné slovo vety je často najdôležitejšie: nestíšte ho.', SAY(['Ďakujem, že ste ma vypočuli až do konca.', 'Každú vetu dopovedzte celým hlasom.']), { focus: ['end'] }),
    L('sk:8.4', 'read', 'Hlasitosť', 'Hovorte, akoby ste chceli, aby vás počul aj posledný rad. Nekričte, oprite hlas o dych.', SAY(['Dobrý deň, vitajte všetci na dnešnom stretnutí!', 'Počujú ma aj v poslednom rade?']), { focus: ['loud', 'end'] }),
    L('sk:8.5', 'read', 'Intonácia', 'Otázka stúpa, zvolanie má energiu, oznamovacia veta klesá. Nech hlas žije.', SAY(['Prídete zajtra na večeru?', 'To je ale krásny deň!', 'Nie, nie dnes. Zajtra.']), { focus: ['pitch'] }),
  ] },
];

const EN_UNITS = [
  { icon: '🤸', kiko: ['idle', 'stretch'], title: 'Warm-up', about: 'Lips, tongue and jaw, ready to speak.', lessons: [
    L('en:1.1', 'warm', 'Lips', 'Loosen your lips. Copy the parrot while the timer runs.', EN_WARM.lips),
    L('en:1.2', 'warm', 'Tongue', 'The tongue does most of the work in diction: get it moving.', EN_WARM.tongue),
    L('en:1.3', 'warm', 'Jaw and breath', 'A loose jaw and a long breath out give your voice room.', EN_WARM.jaw),
    L('en:1.4', 'warm', 'Full warm-up', 'The best of lips, tongue and jaw in two minutes.', warmAll(EN_WARM)),
  ] },
  { icon: '🔤', kiko: ['talk', 2800], title: 'Vowels', about: 'Short and long vowels that change the meaning.', lessons: [
    L('en:2.1', 'pairs', 'ship – sheep', 'Short i is relaxed and quick; long ee is tense, with a smile, and longer.', SAY([...pairsOf('en', 'ii'), 'Is this seat free?'])),
    L('en:2.2', 'pairs', 'full – fool', 'Short u with loose lips; long oo with rounded lips, held longer.', SAY([...pairsOf('en', 'uu'), 'Would you like some food?'])),
    L('en:2.3', 'pairs', 'cat – cut', 'Cat opens the mouth wide and flat; cut is short and central.', SAY([...pairsOf('en', 'ac'), 'The cat ran under the rug.'])),
    L('en:2.4', 'say', 'Open vowels', 'Whole sentences with an open mouth, right to the last syllable.', SAY(['Father parked the car in the dark yard.', 'Open your mouth and speak out clearly.']), { focus: ['end'] }),
  ] },
  { icon: '💥', kiko: ['idle', 'hop', 300, 'hop'], title: 'Plosives and endings', about: 'P, b, t, d, k, g, and endings that don\'t drop.', lessons: [
    L('en:3.1', 'pairs', 'P and B', 'Lips firmly together, then a short burst of air. P has a puff; b is voiced.', SAY(['pin – bin', 'pear – bear', 'pie – buy', 'Bob bought a big blue boat.'])),
    L('en:3.2', 'pairs', 'T and D', 'Tongue tip behind the top teeth, then release quickly.', SAY(['ten – den', 'tie – die', 'town – down', 'Don\'t drop the last letter.'])),
    L('en:3.3', 'pairs', 'K and G', 'The back of the tongue against the palate. Let the burst be heard.', SAY(['coat – goat', 'curl – girl', 'Kate kept the good cake.'])),
    L('en:3.4', 'say', 'Final consonants', 'Don\'t drop a final t or d: worked, helped, asked.', SAY(['bet – bed, cap – cab', 'I asked him to start at eight.', 'She worked hard and helped a friend.']), { focus: ['end'] }),
  ] },
  { icon: '👅', kiko: ['think', 2600], title: 'The th sounds', about: 'Think and this: the tongue between the teeth.', lessons: [
    L('en:4.1', 'pairs', 'Think', 'Tongue tip lightly between the teeth and blow: no t, no s, no f.', SAY(['think, three, thank you', 'thin – tin', 'three – tree', 'I think three things.'])),
    L('en:4.2', 'pairs', 'This', 'The same place, with voice: this, that, they. Not d, not z.', SAY(['this, that, the other', 'they – day', 'then – den', 'This is the thing they wanted.'])),
    L('en:4.3', 'say', 'Both together', 'Switch between voiceless and voiced th without losing them.', SAY(['Thank them for the things they brought.', 'The weather in the north is rather cold.'])),
    L('en:4.4', 'say', 'Th at the end', 'A final th still needs the tongue between the teeth: bath, not bat.', SAY(['bath, with, mouth', 'breathe, smooth, clothe', 'Both of them breathe through the mouth.'])),
    L('en:4.5', 'pairs', 'Th at speed', 'Keep the tongue light and quick, even in fast speech.', SAY(['these – those', 'then – than', 'That\'s the third thing this month.'])),
  ] },
  { icon: '🌊', kiko: ['idle', 'bath'], title: 'V and W, R and L', about: 'Sounds that are easy to mix up.', lessons: [
    L('en:5.1', 'pairs', 'V and W', 'V: top teeth on the lower lip. W: round lips, no teeth.', SAY([...pairsOf('en', 'vw'), 'Very well, we will visit Vienna.'])),
    L('en:5.2', 'pairs', 'R and L', 'R: the tongue doesn\'t touch anything. L: the tip touches behind the top teeth.', SAY([...pairsOf('en', 'rl'), 'Laura really likes red roses.'])),
    L('en:5.3', 'say', 'Mixed', 'All four sounds in sentences.', SAY(['The rain fell lightly on the lawn.', 'We were waiting for a very long while.'])),
    L('en:5.4', 'pairs', 'In a row', 'Switch quickly between v, w, r and l without blurring them.', SAY(['wet – vet', 'lead – read', 'Will Ralph really lend Victor a van?'])),
  ] },
  { icon: '🐍', kiko: ['idle', 'poof'], title: 'S, sh, z and clusters', about: 'Clear hissing sounds and heavy consonant groups.', lessons: [
    L('en:6.1', 'pairs', 'S and SH', 'S: tongue forward, smile. Sh: tongue back, lips pushed forward.', SAY(['sip – ship', 'sea – she', 'sort – short', 'She sat by the sea.']), { focus: ['sib'] }),
    L('en:6.2', 'pairs', 'Z and S', 'The same place; z buzzes, s hisses. Put a hand on your throat to feel it.', SAY(['zoo – Sue', 'rise – rice', 'buzz – bus', 'Zoe sells roses.']), { focus: ['sib'] }),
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
    L('en:8.5', 'read', 'Intonation', 'A question rises, an exclamation has energy, a statement falls. Keep the voice alive.', SAY(['Are you coming to dinner tomorrow?', 'What a beautiful day!', 'No, not today. Tomorrow.']), { focus: ['pitch'] }),
  ] },
];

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

// Free-practice records: best stars at each twister level, keyed per course.
export const twKey = (lang, id) => `tw:${lang}:${id}`;
// The level a twister is practised at next: one above the highest level with a star.
export function twLevel(done, lang, id) {
  const r = done[twKey(lang, id)];
  const passed = TW_LEVELS.filter((_, i) => (r?.[`l${i}`] ?? 0) > 0).length;
  return Math.min(passed, TW_LEVELS.length - 1);
}

const hash = (s) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);

// Today's session, about 8 minutes: a warm-up, two drills, a tongue twister and a reading.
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
