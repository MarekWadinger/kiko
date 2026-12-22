// Public-domain Slovak songs. Sources: see the src field of each.
// "‿" joins a one-letter preposition to the next syllable (v‿tom), because they are sung on one note.
// Every verse is written out on its melody, following the songbook's repeat signs and /: :/ marks.
const KOSALOVA = 'https://www.unipo.sk/sites/default/files/content/78432/Spevnik-Kosalova_0.pdf';
const BALCAROVA = 'https://www.unipo.sk/public/media/20174/Balcarova-Cas_radosti.pdf';

// [notes, words] pairs, one per lyric line -> {notes, words}.
// A one-element entry, BREATH or BREATH3, is a bar's rest after the line before it: a breath between verses.
// A whole bar keeps the accompaniment on the beat in the verses after it.
const BREATH = ['r:4'], BREATH3 = ['r:3'];
const sung = (...entries) => {
  const lines = [];
  for (const l of entries) {
    if (l.length === 1) lines[lines.length - 1] = [`${lines.at(-1)[0]} ${l[0]}`, lines.at(-1)[1]];
    else lines.push(l);
  }
  return { notes: lines.map((l) => l[0]).join(' '), words: lines.map((l) => l[1]).join(' / ') };
};

// Išla sova na tanec
const SOVA_A = 'F4:0.5 F4:0.5 F4:0.5 F4:0.5 F4:0.5 F4:0.5 Bb4:1 Ab4:0.5 Gb4:0.5 F4:0.5 Eb4:0.5 F4:1 F4:1';
const SOVA_B = 'Eb4:0.5 Eb4:0.5 Eb4:0.5 Eb4:0.5 Eb4:0.5 Eb4:0.5 F4:1 Eb4:0.5 Eb4:0.5 Db4:0.5 C4:0.5 Bb3:1 Bb3:1';
// Pec nám spadla
const PEC_A = 'G4:0.5 E4:0.5 E4:0.5 E4:0.5 G4:0.5 E4:0.5 E4:0.5 E4:0.5 G4:0.5 G4:0.5 A4:0.5 G4:0.5 G4:0.5 F4:0.5 F4:1';
const PEC_B = 'F4:0.5 D4:0.5 D4:0.5 D4:0.5 F4:0.5 D4:0.5 D4:0.5 D4:0.5 F4:0.5 F4:0.5 G4:0.5 F4:0.5 F4:0.5 E4:0.5 E4:1';
// Kohútik jarabý
const KOH_A = 'C4:0.5 D4:0.5 E4:1 F4:1 F4:0.5 F4:0.5 F4:0.5 E4:0.5 D4:1 E4:1 E4:0.5 E4:0.5';
const KOH_B = 'E4:0.5 D4:0.5 C4:1 D4:1 D4:0.5 D4:0.5 D4:0.5 E4:0.5 D4:1 C4:1 C4:0.5 C4:0.5';
// Bude zima, bude mráz
const ZIMA_A = 'C4:0.5 F4:0.5 F4:0.5 F4:0.5 G4:0.5 A4:0.5 F4:1 G4:0.5 A4:0.5 Bb4:0.5 Bb4:0.5 Bb4:0.5 A4:0.5 G4:1';
const ZIMA_B = 'G4:0.5 F4:0.5 E4:0.5 F4:0.5 E4:0.5 D4:0.5 C4:1 C4:0.5 F4:0.5 F4:0.5 F4:0.5 G4:0.5 E4:0.5 F4:1';
// Kukulienka: verse, then the refrain sung twice
const KUK_A = 'Bb4:1 C5:1 Bb4:1 Ab4:1 G4:0.5 Ab4:0.5 Bb4:1 Eb4:1 r:1 Ab4:1 G4:1 F4:1 Eb4:1 D4:0.5 Eb4:0.5 F4:1 Bb3:1 r:1';
const KUK_R1 = 'G4:0.5 Ab4:0.5 Bb4:0.5 r:0.5 Eb4:0.5 F4:0.5 G4:0.5 r:0.5 Bb4:0.5 Ab4:0.5 G4:0.5 F4:0.5 Eb4:0.5 F4:0.5 G4:0.5 r:0.5';
const KUK_R2 = 'G4:0.5 Ab4:0.5 Bb4:0.5 r:0.5 Eb4:0.5 F4:0.5 G4:1 Bb4:0.5 Ab4:0.5 G4:0.5 F4:0.5 Eb4:0.5 Eb4:0.5 Eb4:0.5 r:0.5';
const KUK_REF = [[KUK_R1, 'Ha-ja-jaj, ku-ku-ku, se-de-la som na bu-ku,'], [KUK_R2, 'ha-ja-jaj, ku-ku-ku, se-de-la som na bu-ku.']];

// A okolo Levoči: A twice, then B (which closes on A's melody) twice
const LEV_A = 'Bb3:1 D4:1 F4:1 F4:1 G4:0.5 G4:1.5 F4:2 Bb4:1 D4:1 Eb4:0.5 C4:1.5 Bb3:2 Bb3:1 r:1';
const LEV_B = 'Bb4:1 A4:1 G4:1 A4:1 C5:0.5 Bb4:1.5 F4:2 G4:1 A4:1 Bb4:1 F4:1 Eb4:0.5 D4:1.5 C4:2';
const levoca = (a, b, c) => [[LEV_A, a], [LEV_A, a], [LEV_B, b], [LEV_A, c], [LEV_B, b], [LEV_A, c]];
// Na trenčianskom moste: the first line twice (written out in the score), the second half twice
const TRE_A1 = 'Bb3:0.5 Bb3:0.5 Bb3:1 C4:0.5 D4:0.5 Eb4:1 F4:1.5 Eb4:0.5 D4:0.5 C4:1.5 Bb3:2 Bb3:1 r:1';
const TRE_A2 = 'F4:0.5 F4:0.5 F4:1 G4:0.5 A4:0.5 Bb4:1 C5:1.5 Bb4:0.5 A4:0.5 G4:1.5 F4:2 F4:1 r:1';
const TRE_B = 'Bb4:0.5 C5:0.5 Bb4:1 F4:0.5 G4:0.5 F4:1 Eb4:0.5 D4:0.5 C4:1 G4:0.5 G4:1.5 F4:2 r:2';
const trencin = (a, b, c) => [[TRE_A1, a], [TRE_A2, a], [TRE_B, b], [TRE_A1, c], [TRE_B, b], [TRE_A1, c]];
// Spievanky, spievanky
const SPV_A = 'F#4:0.5 E4:0.5 D#4:1 F#4:1 B4:0.5 F#4:0.5 F#4:0.5 E4:0.5 D#4:1 C#4:1 C#4:0.5 C#4:0.5';
const SPV_B = 'C#4:0.5 D#4:0.5 E4:1 G#4:1 G#4:0.5 F#4:0.5 E4:0.5 D#4:0.5 C#4:1 B3:1 B3:0.5 B3:0.5';
// Ej, padá, padá, rosička: A, then B twice. The _9 and _12 variants split the first note
// for a later verse's line with one syllable more than verse 1, as singers do.
const ROS_A1 = 'E4:2 E4:1 F#4:1 G4:2 F#4:2 E4:2 B3:2 E4:2 r:2';
const ROS_A2 = 'G4:2 G4:1 A4:1 B4:2 A4:2 G4:2 D4:2 G4:2 r:2';
const ROS_A2_9 = 'G4:1 G4:1 G4:1 A4:1 B4:2 A4:2 G4:2 D4:2 G4:2 r:2';
const ROS_B1 = 'B4:2 B4:1 C5:1 B4:2 A4:2 B4:1 A4:1 G4:1 F#4:1 E4:2 B3:2';
const ROS_B1_12 = 'B4:1 B4:1 B4:1 C5:1 B4:2 A4:2 B4:1 A4:1 G4:1 F#4:1 E4:2 B3:2';
const ROS_B2 = 'E4:1 E4:2 F#4:1 G4:2 F#4:2 E4:2 B3:2 E4:2 r:2';
const ROS_B2_9 = 'E4:1 E4:1 E4:1 F#4:1 G4:2 F#4:2 E4:2 B3:2 E4:2 r:2';

// Do hory, do lesa, valasi: A, then B (which closes on A's melody) twice
const HORY_A = 'A4:1 F#4:0.5 A4:0.5 G4:1 E4:0.5 G4:0.5 F#4:1 B4:1 A4:2 A4:1 F#4:0.5 A4:0.5 G4:1 E4:0.5 G4:0.5 F#4:1 E4:1 D4:2';
const HORY_B = 'D4:0.5 F#4:0.5 F#4:0.5 A4:0.5 D4:0.5 F#4:0.5 F#4:0.5 E4:0.5 D4:0.5 F#4:0.5 F#4:0.5 A4:0.5 D4:0.5 F#4:0.5 F#4:0.5 E4:0.5';
const hory = (a, b, c) => [[HORY_A, a], [HORY_B, b], [HORY_A, c], [HORY_B, b], [HORY_A, c]];
// Narodil sa Kristus Pán
const NAR_A = 'C4:0.5 D4:0.5 E4:0.5 F#4:0.5 G4:0.5 G4:0.5 G4:1 F#4:0.5 G4:0.5 A4:1 G4:1 r:1';
const NAR_B = 'G4:0.5 G4:0.5 F4:0.5 F4:0.5 E4:0.5 E4:0.5 D4:1 E4:0.5 F4:0.5 E4:0.5 D4:0.5 C4:1 r:1';
const NAR_C = 'E4:0.5 D4:0.5 E4:0.5 F4:0.5 G4:1 C4:1 E4:0.5 D4:0.5 E4:0.5 F4:0.5 G4:1 C4:1 C4:1 A4:1 G4:2 F4:0.5 E4:0.5 D4:1 C4:1 r:1';
const NAR_REF = 'Z‿ži-vo-ta čis-té-ho, z‿ro-du krá-ľov-ské-ho / Kris-tus Pán na-ro-dil sa.';
// Búvaj, Dieťa krásne
const BUV_A = 'G4:0.5 C5:0.5 G4:0.5 E4:0.5 F4:1 D4:1 G4:0.5 C5:0.5 G4:0.5 E4:0.5 F4:1 D4:1';
const BUV_B = 'E4:0.5 E4:0.5 D4:0.5 G4:0.5 F4:0.5 E4:0.5 D4:1 E4:0.5 E4:0.5 D4:0.5 G4:0.5 F4:0.5 E4:0.5 D4:1';
const BUV_C = 'C4:0.5 E4:0.5 G4:0.5 E4:0.5 F4:0.5 A4:0.5 G4:1 C4:0.5 E4:0.5 G4:0.5 E4:0.5 D4:0.5 D4:0.5 C4:1';
const BUV_D = 'C4:0.5 C5:0.5 B4:0.5 A4:0.5 G4:1 r:1 G4:0.5 A4:0.5 F4:0.5 D4:0.5 C4:1 r:1';
const buvaj = (a, b, c, d, e) => [[BUV_A, a], [BUV_B, b], [BUV_C, c], [BUV_A, d], [BUV_D, e]];
// Nesiem vám noviny: A twice, B twice, then C
const NES_A = 'C5:1 C5:0.5 A4:0.5 D5:0.5 Bb4:0.5 C5:1 C5:0.5 A4:0.5 D5:0.5 Bb4:0.5 C5:1 A4:0.5 C5:0.5 G4:0.5 A4:0.5 F4:2 r:1';
const NES_B = 'F4:1 A4:0.5 F4:0.5 A4:0.5 C5:0.5 F4:1 A4:0.5 F4:0.5 G4:0.5 C4:0.5';
const NES_C = 'C5:1 A4:0.5 C5:0.5 G4:0.5 A4:0.5 F4:2 r:1';
const nesiem = (a, b, c, d) => [[NES_A, a], [NES_A, b], [NES_B, c], [NES_B, c], [NES_C, d]];
// Dobrá novina: A twice, then B and C
const DOB_A = 'A4:1 A4:1 B4:1 B4:1 A4:4 F#4:1 A4:1 G4:1 E4:1 D4:4';
const DOB_B = 'F#4:1 A4:1 G4:1 E4:1 F#4:1 F#4:1 E4:1 D4:1 F#4:1 A4:1 G4:1 E4:1 F#4:1 F#4:1 E4:1 D4:1';
const DOB_C = 'F#4:1 D4:1 G4:1 B4:1 A4:4 F#4:1 A4:1 G4:1 E4:1 D4:4';
const dobra = (a, b, c) => [[DOB_A, a], [DOB_A, a], [DOB_B, b], [DOB_C, c]];
// Vstávajte pastieri (6/8): A, B, C in two halves, A, B
const VST_A = 'C4:0.5 C4:0.5 E4:0.5 G4:0.5 G4:0.5 G4:0.5 F#4:0.5 G4:0.5 A4:0.5 G4:1.5';
const VST_B = 'C4:0.5 C4:0.5 E4:0.5 G4:0.5 G4:0.5 G4:0.5 F4:0.5 E4:0.5 D4:0.5 C4:1.5';
const VST_C1 = 'E4:0.5 E4:0.5 D4:0.5 E4:0.5 E4:0.5 F4:0.5', VST_C2 = 'G4:0.5 G4:0.5 F4:0.5 E4:0.5 E4:0.5 D4:0.5';
// The songbook's chords, a bar of C in the breath between verses.
const VST_CHORDS = Array(5).fill('C:3 D7:1.5 G:1.5 C:3 G:1.5 C:1.5 C:3 Em:1.5 G:1.5 C:3 D7:1.5 G7:1.5 C:1.5 Em:1.5 G:1.5 C:1.5').join(' C:3 ');
const vstavajte = (a, b, c1, c2, d, e) => [[VST_A, a], [VST_B, b], [VST_C1, c1], [VST_C2, c2], [VST_A, d], [VST_B, e]];
// Daj, Boh, šťastia tomu domu: A twice, B twice, then C. Verse 2 repeats its second half, as its /: :/ marks say.
const DAJ_A = 'A4:1 B4:1 A4:1 F#4:1 A4:1 F#4:1 E4:1 D4:1';
const DAJ_B = 'F#4:0.5 E4:0.5 F#4:0.5 G4:0.5 A4:1 D4:1';
const DAJ_C = 'A4:1 B4:1 A4:1 F#4:1 A4:1 G4:0.5 F#4:0.5 E4:1 D4:1';
// The songbook's chords: the first half, then the second half (sung twice in verse 2).
const DAJ_CH1 = 'D:4 D:2 A:1 D:1 D:4 Em:2 A:1 D:1', DAJ_CH2 = 'D:2 A:1 D:1 D:1 G:1 A:1 D7:1 G:2 D:2 Em:2 A:1 D:1';
// Prišiel ten čas veselý (3/4, E minor)
const PRI_1 = 'E4:2 E4:1 E4:2 F#4:1 G4:2 G4:1 D4:2', PRI_2 = 'D4:1 G4:2 G4:1 A4:2 F#4:1 G4:6';
const PRI_3 = 'E4:1 G4:1 A4:1 B4:2 A4:1 G4:2 F#4:1 E4:3', PRI_4 = 'B4:1 B4:1 A4:1 G4:2 E4:1 D4:6', PRI_5 = 'A4:1 G4:1 A4:1 G4:2 F#4:1 E4:6';
const prisiel = (a, b, c, d, e) => [[PRI_1, a], [PRI_2, b], [PRI_3, c], [PRI_4, d], [PRI_5, e]];

export const SK_SONGS = [
  // Children's songs
  { id: 'sk-isla-sova', title: 'Išla sova na tanec', by: 'Slovenská ľudová detská pieseň', cat: 'sk-kids', bpm: 64, src: KOSALOVA + '#page=14',
    ...sung(
      [SOVA_A, 'I-šla so-va na ta-nec, vy-fin-te-ná veľ-mi,'], [SOVA_B, 'pra-ta-la sa po-za pec, pra-ta-la sa dver-mi.'],
      BREATH, [SOVA_A, 'Keď ju vra-bec u-vi-del, hneď ho svr-bí nôž-ka,'], [SOVA_B, 'poď, so-vič-ka, na ta-nec, sko-čí-me si troš-ka.'],
      BREATH, [SOVA_A, 'Tan-čí vra-bec stra-pa-tý, tan-ce sa-mé no-vé,'], [SOVA_B, 'po-stú-pal on na pä-ty mi-lej pa-ni so-ve.'],
      BREATH, [SOVA_A, 'Po-zor, vrab-ček, po-zor daj, ak sa bo-jíš búr-ky,'], [SOVA_B, 'ne-stú-paj mi na pä-ty, a-ni na pa-zúr-ky.'],
      BREATH, [SOVA_A, 'Na-ľa-kal sa ta-neč-ník, že mu zlo-mí kos-ti,'], [SOVA_B, 'nik už so-vu ne-po-jal od tej mr-zu-tos-ti.']) },
  { id: 'sk-pec-nam-spadla', title: 'Pec nám spadla', by: 'Slovenská ľudová detská pieseň', cat: 'sk-kids', bpm: 84, src: KOSALOVA + '#page=16',
    ...sung(
      [PEC_A, 'Pec nám spad-la, pec nám spad-la, kto-že nám ju pos-ta-ví?'], [PEC_B, 'Sta-rý pe-ciar nie je do-ma a mla-dý to ne-spra-ví.'],
      BREATH, [PEC_A, 'Za-vo-lá-me na de-duš-ka, ten má veľ-ké kla-di-vo.'], [PEC_B, 'Buch-ne dva-krát, buch-ne tri-krát a už je to ho-to-vo.'],
      BREATH, [PEC_A, 'O pol-no-ci, o pol-no-ci pri-šlo veľ-ké stra-ši-dlo,'], [PEC_B, 'ma-lo ga-te na špa-gá-te a na no-se le-pi-dlo.'],
      BREATH, [PEC_A, 'Le-pi-dlo sa roz-le-pi-lo a špa-gát sa roz-tr-hol,'], [PEC_B, 'stra-ši-dlo sa na-ľa-ka-lo a už ho viac ne-bo-lo.']) },
  { id: 'sk-kohutik', title: 'Kohútik jarabý', by: 'Slovenská ľudová detská pieseň', cat: 'sk-kids', bpm: 80, src: KOSALOVA + '#page=15',
    ...sung(
      [KOH_A, 'Ko-hú-tik ja-ra-bý, ne-choď do zá-hra-dy,'], [KOH_B, 'po-lá-meš ľa-li-u, po-tom ťa za-bi-jú.'],
      BREATH, [KOH_A, 'A keď ťa za-bi-jú, tak ťa po-cho-va-jú'], [KOH_B, 'do ta-kej zá-hra-dy, kde vtáč-ky spie-va-jú.']) },
  { id: 'sk-bude-zima', title: 'Bude zima, bude mráz', by: 'Slovenská ľudová detská pieseň', cat: 'sk-kids', bpm: 80, src: KOSALOVA + '#page=11',
    ...sung(
      [ZIMA_A, 'Bu-de zi-ma, bu-de mráz, kam sa vtá-čku, kam scho-váš?'], [ZIMA_B, 'Scho-vám sa do ja-vo-ra, tam je mo-ja ko-mo-ra.'],
      BREATH, [ZIMA_A, 'Bu-de zi-ma, bu-de mráz, kam sa vtá-čku, kam scho-váš?'], [ZIMA_B, 'Scho-vám sa do chvo-ji-ny, tam sú mo-je pe-ri-ny.']) },
  { id: 'sk-kukulienka', title: 'Kukulienka, kde si bola', by: 'Slovenská ľudová detská pieseň', cat: 'sk-kids', bpm: 80, src: KOSALOVA + '#page=19',
    ...sung(
      [KUK_A, 'Ku-ku-lien-ka, kde si bo-la, keď tá veľ-ká zi-ma bo-la?'], ...KUK_REF,
      BREATH, [KUK_A, 'Se-de-la som na tom du-be, kde Ja-níč-ko dre-vo rú-be.'], ...KUK_REF,
      BREATH, [KUK_A, 'Se-de-la som na tej láv-ce, kde Ja-níč-ko krp-ce lá-ce.'], ...KUK_REF) },

  // Folk songs
  { id: 'sk-levoca', title: 'Tam okolo Levoči', by: 'Slovenská ľudová pieseň', cat: 'sk-folk', bpm: 92, src: KOSALOVA + '#page=35',
    ...sung(
      ...levoca('Tam o-ko-lo Ľe-vo-či, tam še vo-da to-či.', 'Kte-ra ňe-ma fra-ji-ra, kte-ra ňe-ma fra-ji-ra,', 'kte-ra ňe-ma fra-ji-ra, ta naj do ňej sko-či.'),
      BREATH, ...levoca('A čom bi ja, čom bi ja do vo-di ska-ka-la?', 'Pre jed-ne-ho be-ťa-ra, pre jed-ne-ho be-ťa-ra,', 'pre jed-ne-ho be-ťa-ra ži-vot u-tra-ca-la.'),
      BREATH, ...levoca('A o-ko-lo pod-hra-dza, tam ka-pus-tu sa-dza.', 'Eš-či som ľem ma-ľuč-ka, eš-či som ľem ma-ľuč-ka,', 'eš-či som ľem ma-ľuč-ka, už še o mne va-dza.')) },
  { id: 'sk-trenciansky-most', title: 'Na trenčianskom moste', by: 'Slovenská ľudová pieseň', cat: 'sk-folk', bpm: 84, src: KOSALOVA + '#page=36',
    ...sung(
      ...trencin('Na tren-čian-skom mos-te fi-a-len-ka ras-tie,', 'Ni-kto ju ne-sa-dil, ni-kto ju ne-sa-dil,', 'ni-kto ju ne-sa-dil, sa-ma o-na ras-tie.'),
      BREATH, ...trencin('Keď ja ta-diaľ pôj-dem, po-lie-vať ju bu-dem,', 'a-by mi vo-ňa-la, a-by mi vo-ňa-la,', 'a-by mi vo-ňa-la, keď po-ma-ší-ru-jem.'),
      BREATH, ...trencin('Keď som ma-ší-ro-val, mi-lá ša-ty pra-la', 'v‿stu-de-nej vo-dič-ke, v‿stu-de-nej vo-dič-ke,', 'v‿stu-de-nej vo-dič-ke po ko-le-ná stá-la.'),
      BREATH, ...trencin('Ka-pi-tán sa pý-ta, čo to roz-vo-nia-va.', 'Ru-ža, ka-ra-fi-at, ru-ža, ka-ra-fi-at,', 'ru-ža, ka-ra-fi-at, čo mi mi-lá da-la.')) },
  { id: 'sk-spievanky', title: 'Spievanky, spievanky', by: 'Slovenská ľudová pieseň', cat: 'sk-folk', bpm: 72, src: KOSALOVA + '#page=38',
    ...sung(
      [SPV_A, 'Spie-van-ky, spie-van-ky, kde-že ste sa vza-li,'], [SPV_B, 'či ste z‿ne-ba spa-dli, či ste v‿há-ji rá-stli.'],
      BREATH, [SPV_A, 'Z‿ne-ba sme ne-spad-li, v‿há-ji sme ne-rást-li,'], [SPV_B, 'a-le nás mlá-den-ci a diev-čen-ce naš-li.'],
      BREATH, [SPV_A, 'Za-spie-vaj, slá-vič-ku, v‿ze-le-nom há-jič-ku,'], [SPV_B, 'a ja si za-spie-vam ces-tou po chod-níč-ku.']) },
  { id: 'sk-rosicka', title: 'Ej, padá, padá rosička', by: 'Slovenská ľudová pieseň', cat: 'sk-folk', bpm: 72, src: KOSALOVA + '#page=40',
    ...sung(
      [ROS_A1, 'Ej, pa-dá, pa-dá, ro-sič-ka,'], [ROS_A2, 'spa-li by mo-je o-či-čka.'],
      [ROS_B1, 'Spa-li by mo-je, spa-li by aj tvo-je,'], [ROS_B2, 'spa-li by na-še o-bo-je.'],
      [ROS_B1, 'Spa-li by mo-je, spa-li by aj tvo-je,'], [ROS_B2, 'spa-li by na-še o-bo-je.'],
      BREATH, [ROS_A1, 'Ej, pa-dá, pa-dá lis-to-pad,'], [ROS_A2_9, 'poz-dra-vu-je mi-lú na sto-krát,'],
      [ROS_B1_12, 'poz-dra-vu-je mi-lú, ho-lu-bien-ku si-vú,'], [ROS_B2_9, 'že sa ja ne-vrá-tim nik-dy viac.'],
      [ROS_B1_12, 'poz-dra-vu-je mi-lú, ho-lu-bien-ku si-vú,'], [ROS_B2_9, 'že sa ja ne-vrá-tim nik-dy viac.'],
      BREATH, [ROS_A1, 'Ej, spie-va, spie-va slá-vi-ček,'], [ROS_A2, 'už mi o-di-šiel Ja-ní-ček.'],
      [ROS_B1, 'Za ho-ry, do-ly, sr-dieč-ko ma bo-lí,'], [ROS_B2_9, 'že ma on za-ne-chal v‿ne-vô-li.'],
      [ROS_B1, 'Za ho-ry, do-ly, sr-dieč-ko ma bo-lí,'], [ROS_B2_9, 'že ma on za-ne-chal v‿ne-vô-li.']) },

  // Christmas carols
  { id: 'sk-do-hory', title: 'Do hory, do lesa, valasi', by: 'Slovenská ľudová koleda', cat: 'sk-xmas', bpm: 72, src: BALCAROVA + '#page=36',
    ...sung(
      ...hory('Do ho-ry, do le-sa, va-la-si, či ho-rí v‿tom na-šom sa-la-ši,', 'ra-dosť veľ-ká sa zja-vu-je a ten-to svet po-te-šu-je.', 'Krá-čaj-te, brat-ko-via, k‿ja-slič-kám, a-by ste zja-vi-li všet-ko nám.'),
      BREATH, ...hory('Poč-kaj-te nás, mi-lí brat-ko-via, ne-bes-kí lie-ta-jú du-cho-via.', '„Slá-va Bo-hu!“ pre-spe-vu-jú, po-koj ľu-ďom o-hla-su-jú,', 'vtáč-ko-via pre-krás-ne spie-va-jú a do Bet-le-he-ma vo-la-jú.'),
      BREATH, ...hory('Zro-di-la Pa-nen-ka Die-ťa nám, v‿jas-lič-kách vlo-že-ný le-ží tam.', 'Me-si-á-ša ča-ka-né-ho, Bo-ha na svet vte-le-né-ho,', 'poď-me a ví-taj-me vzne-še-né Die-ťat-ko, le-žia-ce na se-ne.'),
      BREATH, ...hory('Ó, Bo-ží Sy-náč-ku z‿vý-sos-ti, daj-že nám zo svo-jej mi-los-ti,', 'by sme več-ne ťa chvá-li-li, me-no Bo-žie ve-le-bi-li.', 'Žeh-naj nás, dra-hý náš Spa-si-teľ, žia-da-ný náš E-ma-nu-_ el!')) },
  { id: 'sk-narodil-sa', title: 'Narodil sa Kristus Pán', by: 'Slovenská koleda (Cantus Catholici 1655)', cat: 'sk-xmas', bpm: 72, src: BALCAROVA + '#page=42',
    ...sung(
      [NAR_A, 'Na-ro-dil sa Kris-tus Pán: Ve-seľ-me sa!'], [NAR_B, 'Z‿ru-že kvie-tok skvi-tol nám: Ra-duj-me-_ sa!'], [NAR_C, NAR_REF],
      BREATH, [NAR_A, 'Pro-rok-mi nám hlá-sa-ný: Ve-seľ-me sa!'], [NAR_B, 'Na svet nám je pos-la-ný: Ra-duj-me-_ sa!'], [NAR_C, NAR_REF],
      BREATH, [NAR_A, 'Člo-vek je u-či-ne-ný: Ve-seľ-me sa!'], [NAR_B, 'By bol več-ne spa-se-ný: Ra-duj-me-_ sa!'], [NAR_C, NAR_REF],
      BREATH, [NAR_A, 'Bo-žia mi-losť ne-bes-ká: buď vždy s‿na-mi!'], [NAR_B, 'Daj, nech zá-visť dia-bol-ská nás ne-má-_ mi!'],
      [NAR_C, 'Ot-če, pre mi-lé-ho Sy-na, nám da-né-ho, / ó, zmi-luj sa nad na-mi!']) },
  { id: 'sk-buvaj', title: 'Búvaj, Dieťa krásne', by: 'Slovenská ľudová koleda', cat: 'sk-xmas', bpm: 60, src: BALCAROVA + '#page=41',
    ...sung(
      ...buvaj('Bú-vaj, Die-ťa krás-ne, u-lo-že-né v‿jas-le,', 'bú-vaj, bú-vaj, Pa-cho-ľa, mi-los-ti-vé Je-zu-ľa!', 'Bu-de-me ťa ko-lí-sať, a-bys mo-hol do-bre spať,', 'Je-žiš-ku náš mi-lý, a-by sa ti sni-li', 'veľ-mi krás-ne sny, veľ-mi krás-ne sny.'),
      BREATH, ...buvaj('Droz-dy a hr-dlič-ky, chys-taj-te pes-nič-ky,', 'nech sa Die-ťa po-te-ší na tom na-šom sa-la-ši.', 'Spev ško-vrán-ka, slá-vi-ka, k‿to-mu pek-ná mu-zi-ka,', 'my bu-de-me s‿va-mi spie-vať za jas-ľa-mi', 'Sy-nu mi-lé-mu, Sy-nu mi-lé-mu.'),
      BREATH, ...buvaj('Ho-ry, ti-cho buď-te, Die-ťa ne-zo-buď-te,', 'nech si o-no pod-rie-me na sla-me a na se-ne.', 'A vy, mi-lé fi-al-ky, za-vá-ňaj-te do diaľ-ky,', 'za-vej-te mu vô-ne, pá-no-vi na tró-ne,', 'ti-cho, sla-duč-ko, ti-cho, sla-duč-ko.')) },
  { id: 'sk-nesiem', meter: 3, offset: 0, chords: 'F:2 Bb:1 F:2 Bb:1 F:2 C7:1 F:3 F:2 Bb:1 F:2 Bb:1 F:2 C7:1 F:3 F:3 F:2 C7:1 F:3 F:2 C7:1 F:2 C7:1 F:3 F:3 F:2 Bb:1 F:2 Bb:1 F:2 C7:1 F:3 F:2 Bb:1 F:2 Bb:1 F:2 C7:1 F:3 F:3 F:2 C7:1 F:3 F:2 C7:1 F:2 C7:1 F:3 F:3 F:2 Bb:1 F:2 Bb:1 F:2 C7:1 F:3 F:2 Bb:1 F:2 Bb:1 F:2 C7:1 F:3 F:3 F:2 C7:1 F:3 F:2 C7:1 F:2 C7:1 F:3 F:3 F:2 Bb:1 F:2 Bb:1 F:2 C7:1 F:3 F:2 Bb:1 F:2 Bb:1 F:2 C7:1 F:3 F:3 F:2 C7:1 F:3 F:2 C7:1 F:2 C7:1 F:3', title: 'Nesiem vám noviny', by: 'Slovenská ľudová koleda', cat: 'sk-xmas', bpm: 84, src: BALCAROVA + '#page=54',
    ...sung(
      ...nesiem('Ne-siem _ vám _ no-vi-_ ny: _ po-čú-_ vaj-_ te!', 'Ne-siem _ vám _ no-vi-_ ny: _ po-čú-_ vaj-_ te!', 'Čuj-te ich pil-ne, sú ne-o-myl-né,', 'ro-zjí-_ maj-_ te!'),
      BREATH3, ...nesiem('Sy-na _ nám _ zro-di-_ la _ čis-tá-_ Pan-_ na,', 'v‿jas-lič-_ ky _ vlo-ži-_ la _ Kris-ta-_ Pá-_ na,', 'k‿se-be vi-nu-la a za-vi-nu-la', 'po-žeh-_ na-_ ná.'),
      BREATH3, ...nesiem('An-je-_ li _ spa-se-_ nie _ nám zves-_ tu-_ jú', 'a Bo-_ ha _ vte-le-_ nie _ zve-le-_ bu-_ jú,', 'že je zro-de-ný, v‿jas-liach slo-že-ný,', 'o-hla-_ su-_ jú.'),
      BREATH3, ...nesiem('Kres-ťa-_ nia _ pre-mi-_ lí, _ ne-meš-_ kaj-_ me!', 'K‿jas-lič-_ kám _ v‿tej chví-_ li _ pos-pie-_ chaj-_ me!', 'Vy-ku-pi-te-ľa a Spa-si-te-ľa', 'pri-ví-_ taj-_ me!')) },
  { id: 'sk-dobra-novina', title: 'Dobrá novina', by: 'Slovenská ľudová koleda', cat: 'sk-xmas', bpm: 84, src: BALCAROVA + '#page=33',
    ...sung(
      ...dobra('Do-brá no-vi-na, šťast-ná ho-di-na.', 'Čo sa tej-to no-ci sta-lo? Ne-bo sve-tu svet-lo da-lo.', 'Do-brá no-vi-na, šťast-ná ho-di-na.'),
      BREATH, ...dobra('Po-ču-li sme hlas, kto-rý te-šil nás.', 'Slo-vo v‿te-le o pol-no-ci zro-di-lo sa z‿Bo-žej mo-ci.', 'Nám sa zja-vi-lo, by nás spa-si-lo.'),
      BREATH, ...dobra('Jas-nosť spa-ni-lá nás o-svie-ti-la.', 'Žia-ra pad-la na sa-la-še, o-svie-ti-la ho-ry na-še.', 'Do-brá no-vi-na, šťast-ná ho-di-na.')) },
  { id: 'sk-vstavajte', title: 'Vstávajte, pastieri', by: 'Slovenská ľudová koleda (Furdaničova zbierka, 1922)', cat: 'sk-xmas', bpm: 80, meter: 3, offset: 0,
    src: BALCAROVA + '#page=46', chords: VST_CHORDS,
    ...sung(
      ...vstavajte('Vstá-vaj-te, pas-tie-ri, ber-te sa hor,', 'a-ká to no-vi-na, daj-te po-zor!', 'A-ké to záz-ra-ky', 'ja-via sa na ne-bi!',
        'Nik-dy som ne-vi-del, jak som sta-rý,', 'na ne-bi vy-so-kom ta-kej žia-ri.'),
      BREATH3, ...vstavajte('Len sa ma ne-boj-te, pas-tuš-ko-via,', 'pri-chá-dzam k‿vám a-ko an-jel Slo-va,', 'a-by som vám zves-til,', 'že sa vám na-ro-dil',
        'Me-si-áš v‿Bet-lé-me: Je-žiš ma-lý,', 'kto-ré-ho od-dáv-na ste ča-ka-li.'),
      BREATH3, ...vstavajte('Iď-te a náj-de-te Krá-ľa krá-ľov,', 'Je-žiš-ka ma-lé-ho, Pá-na pá-nov:', 'v‿mes-teč-ku Bet-lé-me', 'v‿jas-lič-kách na sla-me',
        'le-ží náš Spa-si-teľ na-ro-de-ný,', 'v‿chu-dob-ných plie-noč-kách po-lo-že-ný.'),
      BREATH3, ...vstavajte('Brat-ko-via, rých-lo sa po-sbe-raj-me,', 'Je-žiš-ka nav-ští-viť ne-meš-kaj-me;', 'k‿ne-mu sa do-stav-me,', 'pek-ne ho ví-taj-me,',
        'čo kto-rý mô-že-me a čo má-me,', 'naj-lep-šie da-ry mu o-dov-zdá-me.'),
      BREATH3, ...vstavajte('Vi-taj, ó, Je-žiš-ku, Spa-si-teľ náš,', 'v‿maš-ta-li zro-de-ný náš Me-si-áš;', 'by si nás po-žeh-nal,', 'do svo-jej slá-vy vzal,',
        'pro-siť ťa chce-me dnes, naj-vyš-ší Pán:', 'Mi-los-ti svo-je vždy u-de-ľuj nám!')) },
  { id: 'sk-daj-boh', title: 'Daj, Boh, šťastia tomu domu', by: 'Slovenská ľudová koleda', cat: 'sk-xmas', bpm: 88, meter: 4, offset: 0, src: BALCAROVA + '#page=32',
    chords: [DAJ_CH1, DAJ_CH2, 'D:4', DAJ_CH1, DAJ_CH2, DAJ_CH2].join(' '),
    ...sung(
      [DAJ_A, 'Daj, Boh, šťas-tia to-mu do-mu,'], [DAJ_A, 'my spie-va-me Pá-nu Bo-hu.'],
      [DAJ_B, 'Die-ťat-ku ma-lé-mu,'], [DAJ_B, 'poď-me všet-ci k‿ne-mu,'], [DAJ_C, 'v‿Bet-le-he-me na-ro-de-né-mu.'],
      BREATH, [DAJ_A, 'Z‿lás-ky ho Boh ku nám po-slal,'], [DAJ_A, 'ži-vot več-ný nám da-ro-val,'],
      [DAJ_B, 'a-by ľu-dia ži-li,'], [DAJ_B, 'Je-ho mi-lo-va-li'], [DAJ_C, 'a Je-ži-ša Krá-ľa si cti-li,'],
      [DAJ_B, 'a-by ľu-dia ži-li,'], [DAJ_B, 'Je-ho mi-lo-va-li'], [DAJ_C, 'a Je-ži-ša Krá-ľa si cti-li.']) },
  { id: 'sk-prisiel', title: 'Prišiel ten čas veselý', by: 'Slovenská koleda (Cantus Catholici 1655)', cat: 'sk-xmas', bpm: 90, meter: 3, offset: 0, src: BALCAROVA + '#page=48',
    ...sung(
      ...prisiel('Pri-šiel ten čas ve-se-lý,', 'pre-veľ-mi ve-se-lý;', 'ra-do-sťou ja-sá svet ce-lý,', 'ne-bo, zem, svet ce-lý;', 'Pá-na sme vi-de-li.'),
      BREATH3, ...prisiel('Pan-na Sy-na po-ča-la,', 'v‿čis-to-te po-ča-la;', 'v‿jas-ky-ni nám ho zro-di-la,', 'v‿Bet-lé-me zro-di-la,', 'Ma-tič-ka pre-mi-lá.'),
      BREATH3, ...prisiel('An-je-li mu spie-va-jú,', 'pre-krás-ne spie-va-jú;', 'pas-tie-rov k‿ne-mu vo-la-jú,', 'všet-_ kých vo-la-jú,', 'Na ne-bi ple-sa-jú.')) },
];
