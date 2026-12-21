// Public-domain Slovak songs. Sources: see the src field of each.
// "‿" joins a one-letter preposition to the next syllable (v‿tom), because they are sung on one note.
const KOSALOVA = 'https://www.unipo.sk/sites/default/files/content/78432/Spevnik-Kosalova_0.pdf';
const BALCAROVA = 'https://www.unipo.sk/public/media/20174/Balcarova-Cas_radosti.pdf';

export const SK_SONGS = [
  // Children's songs
  { id: 'sk-isla-sova', title: 'Išla sova na tanec', by: 'Slovenská ľudová detská pieseň', cat: 'sk-kids', bpm: 80, src: KOSALOVA + '#page=14',
    notes: 'F4:0.5 F4:0.5 F4:0.5 F4:0.5 F4:0.5 F4:0.5 Bb4:1 Ab4:0.5 Gb4:0.5 F4:0.5 Eb4:0.5 F4:1 F4:1 '
      + 'Eb4:0.5 Eb4:0.5 Eb4:0.5 Eb4:0.5 Eb4:0.5 Eb4:0.5 F4:1 Eb4:0.5 Eb4:0.5 Db4:0.5 C4:0.5 Bb3:1 Bb3:1',
    words: 'I-šla so-va na ta-nec, vy-fin-te-ná veľ-mi, / pra-ta-la sa po-za pec, pra-ta-la sa dver-mi.' },
  { id: 'sk-pec-nam-spadla', title: 'Pec nám spadla', by: 'Slovenská ľudová detská pieseň', cat: 'sk-kids', bpm: 110, src: KOSALOVA + '#page=16',
    notes: 'G4:0.5 E4:0.5 E4:0.5 E4:0.5 G4:0.5 E4:0.5 E4:0.5 E4:0.5 G4:0.5 G4:0.5 A4:0.5 G4:0.5 G4:0.5 F4:0.5 F4:1 '
      + 'F4:0.5 D4:0.5 D4:0.5 D4:0.5 F4:0.5 D4:0.5 D4:0.5 D4:0.5 F4:0.5 F4:0.5 G4:0.5 F4:0.5 F4:0.5 E4:0.5 E4:1',
    words: 'Pec nám spad-la, pec nám spad-la, kto-že nám ju pos-ta-ví? / Sta-rý pe-ciar nie je do-ma a mla-dý to ne-spra-ví.' },
  { id: 'sk-kohutik', title: 'Kohútik jarabý', by: 'Slovenská ľudová detská pieseň', cat: 'sk-kids', bpm: 100, src: KOSALOVA + '#page=15',
    notes: 'C4:0.5 D4:0.5 E4:1 F4:1 F4:0.5 F4:0.5 F4:0.5 E4:0.5 D4:1 E4:1 E4:0.5 E4:0.5 '
      + 'E4:0.5 D4:0.5 C4:1 D4:1 D4:0.5 D4:0.5 D4:0.5 E4:0.5 D4:1 C4:1 C4:0.5 C4:0.5',
    words: 'Ko-hú-tik ja-ra-bý, ne-choď do zá-hra-dy, / po-lá-meš ľa-li-u, po-tom ťa za-bi-jú.' },
  { id: 'sk-bude-zima', title: 'Bude zima, bude mráz', by: 'Slovenská ľudová detská pieseň', cat: 'sk-kids', bpm: 100, src: KOSALOVA + '#page=11',
    notes: 'C4:0.5 F4:0.5 F4:0.5 F4:0.5 G4:0.5 A4:0.5 F4:1 G4:0.5 A4:0.5 Bb4:0.5 Bb4:0.5 Bb4:0.5 A4:0.5 G4:1 '
      + 'G4:0.5 F4:0.5 E4:0.5 F4:0.5 E4:0.5 D4:0.5 C4:1 C4:0.5 F4:0.5 F4:0.5 F4:0.5 G4:0.5 E4:0.5 F4:1',
    words: 'Bu-de zi-ma, bu-de mráz, kam sa vtá-čku, kam scho-váš? / Scho-vám sa do ja-vo-ra, tam je mo-ja ko-mo-ra.' },
  { id: 'sk-kukulienka', title: 'Kukulienka, kde si bola', by: 'Slovenská ľudová detská pieseň', cat: 'sk-kids', bpm: 100, src: KOSALOVA + '#page=19',
    notes: 'Bb4:1 C5:1 Bb4:1 Ab4:1 G4:0.5 Ab4:0.5 Bb4:1 Eb4:1 r:1 Ab4:1 G4:1 F4:1 Eb4:1 D4:0.5 Eb4:0.5 F4:1 Bb3:1 r:1 '
      + 'G4:0.5 Ab4:0.5 Bb4:0.5 r:0.5 Eb4:0.5 F4:0.5 G4:0.5 r:0.5 Bb4:0.5 Ab4:0.5 G4:0.5 F4:0.5 Eb4:0.5 F4:0.5 G4:0.5 r:0.5 '
      + 'G4:0.5 Ab4:0.5 Bb4:0.5 r:0.5 Eb4:0.5 F4:0.5 G4:1 Bb4:0.5 Ab4:0.5 G4:0.5 F4:0.5 Eb4:0.5 Eb4:0.5 Eb4:0.5 r:0.5',
    words: 'Ku-ku-lien-ka, kde si bo-la, keď tá veľ-ká zi-ma bo-la? / Ha-ja-jaj, ku-ku-ku, se-de-la som na bu-ku, / ha-ja-jaj, ku-ku-ku, se-de-la som na bu-ku.' },

  // Folk songs
  { id: 'sk-levoca', title: 'Tam okolo Levoči', by: 'Slovenská ľudová pieseň', cat: 'sk-folk', bpm: 120, src: KOSALOVA + '#page=35',
    notes: 'Bb3:1 D4:1 F4:1 F4:1 G4:0.5 G4:1.5 F4:2 Bb4:1 D4:1 Eb4:0.5 C4:1.5 Bb3:2 Bb3:1 r:1 '
      + 'Bb4:1 A4:1 G4:1 A4:1 C5:0.5 Bb4:1.5 F4:2 G4:1 A4:1 Bb4:1 F4:1 Eb4:0.5 D4:1.5 C4:2 '
      + 'Bb3:1 D4:1 F4:1 F4:1 G4:0.5 G4:1.5 F4:2 Bb4:1 D4:1 Eb4:0.5 C4:1.5 Bb3:2 Bb3:1 r:1',
    words: 'Tam o-ko-lo Ľe-vo-či, tam še vo-da to-či. / Kte-ra ňe-ma fra-ji-ra, kte-ra ňe-ma fra-ji-ra, / kte-ra ňe-ma fra-ji-ra, ta naj do ňej sko-či.' },
  { id: 'sk-trenciansky-most', title: 'Na trenčianskom moste', by: 'Slovenská ľudová pieseň', cat: 'sk-folk', bpm: 110, src: KOSALOVA + '#page=36',
    notes: 'Bb3:0.5 Bb3:0.5 Bb3:1 C4:0.5 D4:0.5 Eb4:1 F4:1.5 Eb4:0.5 D4:0.5 C4:1.5 Bb3:2 Bb3:1 r:1 '
      + 'F4:0.5 F4:0.5 F4:1 G4:0.5 A4:0.5 Bb4:1 C5:1.5 Bb4:0.5 A4:0.5 G4:1.5 F4:2 F4:1 r:1 '
      + 'Bb4:0.5 C5:0.5 Bb4:1 F4:0.5 G4:0.5 F4:1 Eb4:0.5 D4:0.5 C4:1 G4:0.5 G4:1.5 F4:2 r:2 '
      + 'Bb3:0.5 Bb3:0.5 Bb3:1 C4:0.5 D4:0.5 Eb4:1 F4:1.5 Eb4:0.5 D4:0.5 C4:1.5 Bb3:2 Bb3:1 r:1',
    words: 'Na tren-čian-skom mos-te fi-a-len-ka ras-tie, / na tren-čian-skom mos-te fi-a-len-ka ras-tie. / Ni-kto ju ne-sa-dil, ni-kto ju ne-sa-dil, / ni-kto ju ne-sa-dil, sa-ma o-na ras-tie.' },
  { id: 'sk-spievanky', title: 'Spievanky, spievanky', by: 'Slovenská ľudová pieseň', cat: 'sk-folk', bpm: 90, src: KOSALOVA + '#page=38',
    notes: 'F#4:0.5 E4:0.5 D#4:1 F#4:1 B4:0.5 F#4:0.5 F#4:0.5 E4:0.5 D#4:1 C#4:1 C#4:0.5 C#4:0.5 '
      + 'C#4:0.5 D#4:0.5 E4:1 G#4:1 G#4:0.5 F#4:0.5 E4:0.5 D#4:0.5 C#4:1 B3:1 B3:0.5 B3:0.5',
    words: 'Spie-van-ky, spie-van-ky, kde-že ste sa vza-li, / či ste z‿ne-ba spa-dli, či ste v‿há-ji rá-stli.' },
  { id: 'sk-rosicka', title: 'Ej, padá, padá rosička', by: 'Slovenská ľudová pieseň', cat: 'sk-folk', bpm: 90, src: KOSALOVA + '#page=40',
    notes: 'E4:2 E4:1 F#4:1 G4:2 F#4:2 E4:2 B3:2 E4:2 r:2 G4:2 G4:1 A4:1 B4:2 A4:2 G4:2 D4:2 G4:2 r:2 '
      + 'B4:2 B4:1 C5:1 B4:2 A4:2 B4:1 A4:1 G4:1 F#4:1 E4:2 B3:2 E4:1 E4:2 F#4:1 G4:2 F#4:2 E4:2 B3:2 E4:2 r:2',
    words: 'Ej, pa-dá, pa-dá, ro-sič-ka, spa-li by mo-je o-či-čka. / Spa-li by mo-je, spa-li by aj tvo-je, / spa-li by na-še o-bo-je.' },

  // Christmas carols
  { id: 'sk-do-hory', title: 'Do hory, do lesa, valasi', by: 'Slovenská ľudová koleda', cat: 'sk-xmas', bpm: 90, src: BALCAROVA + '#page=36',
    notes: 'A4:1 F#4:0.5 A4:0.5 G4:1 E4:0.5 G4:0.5 F#4:1 B4:1 A4:2 A4:1 F#4:0.5 A4:0.5 G4:1 E4:0.5 G4:0.5 F#4:1 E4:1 D4:2 '
      + 'D4:0.5 F#4:0.5 F#4:0.5 A4:0.5 D4:0.5 F#4:0.5 F#4:0.5 E4:0.5 D4:0.5 F#4:0.5 F#4:0.5 A4:0.5 D4:0.5 F#4:0.5 F#4:0.5 E4:0.5 '
      + 'A4:1 F#4:0.5 A4:0.5 G4:1 E4:0.5 G4:0.5 F#4:1 B4:1 A4:2 A4:1 F#4:0.5 A4:0.5 G4:1 E4:0.5 G4:0.5 F#4:1 E4:1 D4:2',
    words: 'Do ho-ry, do le-sa, va-la-si, či ho-rí v‿tom na-šom sa-la-ši, / ra-dosť veľ-ká sa zja-vu-je a ten-to svet po-te-šu-je. / Krá-čaj-te, brat-ko-via, k‿ja-slič-kám, a-by ste zja-vi-li všet-ko nám.' },
  { id: 'sk-narodil-sa', title: 'Narodil sa Kristus Pán', by: 'Slovenská koleda (Cantus Catholici 1655)', cat: 'sk-xmas', bpm: 90, src: BALCAROVA + '#page=42',
    notes: 'C4:0.5 D4:0.5 E4:0.5 F#4:0.5 G4:0.5 G4:0.5 G4:1 F#4:0.5 G4:0.5 A4:1 G4:1 r:1 '
      + 'G4:0.5 G4:0.5 F4:0.5 F4:0.5 E4:0.5 E4:0.5 D4:1 E4:0.5 F4:0.5 E4:0.5 D4:0.5 C4:1 r:1 '
      + 'E4:0.5 D4:0.5 E4:0.5 F4:0.5 G4:1 C4:1 E4:0.5 D4:0.5 E4:0.5 F4:0.5 G4:1 C4:1 C4:1 A4:1 G4:2 F4:0.5 E4:0.5 D4:1 C4:1 r:1',
    words: 'Na-ro-dil sa Kris-tus Pán: Ve-seľ-me sa! / Z‿ru-že kvie-tok skvi-tol nám: Ra-duj-me-_ sa! / Z‿ži-vo-ta čis-té-ho, z‿ro-du krá-ľov-ské-ho / Kris-tus Pán na-ro-dil sa.' },
  { id: 'sk-buvaj', title: 'Búvaj, Dieťa krásne', by: 'Slovenská ľudová koleda', cat: 'sk-xmas', bpm: 70, src: BALCAROVA + '#page=41',
    notes: 'G4:0.5 C5:0.5 G4:0.5 E4:0.5 F4:1 D4:1 G4:0.5 C5:0.5 G4:0.5 E4:0.5 F4:1 D4:1 '
      + 'E4:0.5 E4:0.5 D4:0.5 G4:0.5 F4:0.5 E4:0.5 D4:1 E4:0.5 E4:0.5 D4:0.5 G4:0.5 F4:0.5 E4:0.5 D4:1 '
      + 'C4:0.5 E4:0.5 G4:0.5 E4:0.5 F4:0.5 A4:0.5 G4:1 C4:0.5 E4:0.5 G4:0.5 E4:0.5 D4:0.5 D4:0.5 C4:1 '
      + 'G4:0.5 C5:0.5 G4:0.5 E4:0.5 F4:1 D4:1 G4:0.5 C5:0.5 G4:0.5 E4:0.5 F4:1 D4:1 '
      + 'C4:0.5 C5:0.5 B4:0.5 A4:0.5 G4:1 r:1 G4:0.5 A4:0.5 F4:0.5 D4:0.5 C4:1 r:1',
    words: 'Bú-vaj, Die-ťa krás-ne, u-lo-že-né v‿jas-le, / bú-vaj, bú-vaj, Pa-cho-ľa, mi-los-ti-vé Je-zu-ľa! / Bu-de-me ťa ko-lí-sať, a-bys mo-hol do-bre spať, / Je-žiš-ku náš mi-lý, a-by sa ti sni-li / veľ-mi krás-ne sny, veľ-mi krás-ne sny.' },
  { id: 'sk-nesiem', title: 'Nesiem vám noviny', by: 'Slovenská ľudová koleda', cat: 'sk-xmas', bpm: 110, src: BALCAROVA + '#page=54',
    notes: 'C5:1 C5:0.5 A4:0.5 D5:0.5 Bb4:0.5 C5:1 C5:0.5 A4:0.5 D5:0.5 Bb4:0.5 C5:1 A4:0.5 C5:0.5 G4:0.5 A4:0.5 F4:2 r:1 '
      + 'F4:1 A4:0.5 F4:0.5 A4:0.5 C5:0.5 F4:1 A4:0.5 F4:0.5 G4:0.5 C4:0.5 C5:1 A4:0.5 C5:0.5 G4:0.5 A4:0.5 F4:2 r:1',
    words: 'Ne-siem _ vám _ no-vi-_ ny: _ po-čú-_ vaj-_ te! / Čuj-te ich pil-ne, sú ne-o-myl-né, ro-zjí-_ maj-_ te!' },
  { id: 'sk-dobra-novina', title: 'Dobrá novina', by: 'Slovenská ľudová koleda', cat: 'sk-xmas', bpm: 110, src: BALCAROVA + '#page=33',
    notes: 'A4:1 A4:1 B4:1 B4:1 A4:4 F#4:1 A4:1 G4:1 E4:1 D4:4 F#4:1 A4:1 G4:1 E4:1 F#4:1 F#4:1 E4:1 D4:1 '
      + 'F#4:1 A4:1 G4:1 E4:1 F#4:1 F#4:1 E4:1 D4:1 F#4:1 D4:1 G4:1 B4:1 A4:4 F#4:1 A4:1 G4:1 E4:1 D4:4',
    words: 'Do-brá no-vi-na, šťast-ná ho-di-na. / Čo sa tej-to no-ci sta-lo? Ne-bo sve-tu svet-lo da-lo. / Do-brá no-vi-na, šťast-ná ho-di-na.' },
];
