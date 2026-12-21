// Public-domain classics: traditional tunes, or composers and lyricists dead before 1956 (EU life + 70).
// Original-language lyrics only; the later English pop lyrics (e.g. Elvis Presley's) are still in copyright.
// Format as in songs-sk.js; src is the notation each song was transcribed from.
// "‿" joins two syllables sung on one note (Italian/Neapolitan elision: ro‿il, te‿al).

export const CLASSIC_SONGS = [
  // Poulton (d. 1867), Fosdick (d. 1866). 1861 sheet music, song part, page 3; the 4-part chorus repeat is left out.
  { id: 'cl-aura-lea', meter: 4, offset: 1, title: 'Aura Lea', by: 'George R. Poulton, words W. W. Fosdick (1861)', cat: 'classic', bpm: 72, src: 'https://levysheetmusic.mse.jhu.edu/collection/024/002',
    note: 'Tune of Elvis Presley\'s "Love Me Tender"',
    notes: 'D4:0.75 G4:0.25 F#4:0.5 G4:0.5 A4:0.5 E4:0.5 A4:1 G4:0.5 F#4:0.5 E4:0.5 F#4:0.5 G4:1.5 r:0.5 D4:0.75 G4:0.25 F#4:0.5 G4:0.5 A4:0.5 '
      + 'E4:0.5 A4:1 G4:0.5 F#4:0.5 E4:0.5 F#4:0.5 G4:2 B4:0.5 B4:0.5 B4:1 B4:0.5 B4:0.5 B4:1 B4:0.75 A4:0.25 G4:0.5 A4:0.5 B4:2 '
      + 'B4:0.5 B4:0.5 C5:0.75 B4:0.25 A4:0.5 E4:0.5 A4:0.75 A4:0.25 G4:0.25 F#4:0.75 B4:0.75 A4:0.25 G4:1.5 r:0.5',
    words: 'When the Black-bird in the Spring, / on the wil-low tree / sat and rock\'d, I heard him sing, / sing-ing Au-ra Lea. / Au-ra Lea, Au-ra Lea, / maid of gold-en hair; / sun-shine came a-long with thee, / and swal-lows in the air.' },
  // Traditional first verse; Silcher (d. 1860). Swabian dialect as in the source.
  { id: 'cl-muss-i-denn', title: 'Muss i denn', by: 'Swabian folk song, set by Friedrich Silcher (1827)', cat: 'classic', bpm: 80, src: 'https://en.wikipedia.org/wiki/Muss_i_denn',
    note: 'Tune of Elvis Presley\'s "Wooden Heart"',
    notes: 'A4:0.25 B4:0.25 C#5:0.5 C#5:0.25 E5:0.25 D5:0.5 D5:0.25 F#5:0.25 E5:0.5 E5:0.25 D5:0.25 C#5:1 E5:0.5 E5:0.25 D5:0.25 C#5:0.5 C#5:0.25 E5:0.25 '
      + 'D5:0.5 D5:0.5 B4:0.5 E5:0.5 C#5:1 r:0.5 A4:0.25 B4:0.25 C#5:0.5 C#5:0.25 E5:0.25 D5:0.5 D5:0.25 F#5:0.25 E5:0.5 E5:0.25 D5:0.25 C#5:1 '
      + 'E5:0.5 E5:0.25 D5:0.25 C#5:0.5 C#5:0.25 E5:0.25 D5:0.5 D5:0.5 B4:0.5 E5:0.5 C#5:1 r:0.5 A4:0.25 C#5:0.25 B4:0.75 C#5:0.25 D5:0.5 B4:0.5 '
      + 'C#5:0.75 D5:0.25 E5:0.5 E5:0.25 E5:0.25 F#5:0.5 F#5:0.5 A5:0.5 G#5:0.25 F#5:0.25 E5:1 r:0.5 A4:0.25 C#5:0.25 E5:0.5 E5:0.25 F#5:0.25 E5:0.5 '
      + 'E5:0.25 A5:0.25 E5:0.5 E5:0.25 D5:0.25 C#5:1 E5:0.5 E5:0.25 D5:0.25 C#5:0.5 C#5:0.25 E5:0.25 D5:0.5 D5:0.5 B4:0.5 E5:0.5 C#5:1 r:0.5',
    words: 'Muss i denn, muss i denn zum _ Stä-dte-le naus, / Stä-dte-le naus, und _ du, mein Schatz, bleibst hier? / Wenn i komm, wenn i komm, wenn i wie-drum _ komm, / wie-drum _ komm, kehr i ein mein Schatz, bei dir. / Kann i glei\' net all-weil bei dir seyn, / han i doch mein Freud\' an _ dir. / Wenn i komm, wenn i komm, wenn i wie-drum _ komm, / wie-drum _ komm, kehr i ein mein Schatz bei dir.' },
  // E. De Curtis (d. 1937), G. B. De Curtis (d. 1926). Neapolitan verse 1 as spelled in the source.
  { id: 'cl-torna-a-surriento', title: 'Torna a Surriento', by: 'Ernesto De Curtis, words Giambattista De Curtis (1902)', cat: 'classic', bpm: 100, src: 'https://abcnotation.com/tunePage?a=trillian.mit.edu/~jc/music/abc/Italy/TornaASorrentoSong_GA/0000',
    note: 'Tune of Elvis Presley\'s "Surrender"',
    notes: 'G4:0.5 A4:0.5 Bb4:0.5 C5:0.5 D5:0.5 Bb4:0.5 D5:1 D5:2 C5:0.5 D5:0.5 Eb5:0.5 C5:0.5 Eb5:0.5 C5:0.5 G5:1 G5:2 G5:0.5 A5:0.5 '
      + 'Bb5:0.5 A5:0.5 G5:0.5 A5:0.5 D5:1 D5:2 C5:0.5 D5:0.5 C5:0.5 Bb4:0.5 A4:0.5 Bb4:0.5 G4:2 r:1 G5:0.5 F#5:0.5 D5:0.5 E5:0.5 '
      + 'F#5:0.5 D5:0.5 E5:1 E5:2 F#5:0.5 E5:0.5 D5:0.5 E5:0.5 F#5:0.5 D5:0.5 E5:1 E5:2 B4:0.5 C5:0.5 D5:0.5 B4:0.5 A4:0.5 G4:0.5 '
      + 'C5:1 C5:2 D5:0.5 E5:0.5 F#5:0.5 E5:0.5 D5:0.5 F#5:0.5 B4:2 r:1 G5:0.5 F#5:0.5 D5:0.5 E5:0.5 F#5:0.5 D5:0.5 E5:1 E5:2 '
      + 'A5:0.5 G5:0.5 F#5:0.5 G5:0.5 A5:0.5 F#5:0.5 G5:1 G5:2 G5:0.5 A5:0.5 Bb5:0.5 A5:0.5 G5:0.5 A5:0.5 D5:1 D5:2 C5:0.5 D5:0.5 '
      + 'C5:0.5 Bb4:0.5 A4:0.5 Bb4:0.5 G4:2 r:1 G5:0.5 A5:0.5 F#5:1.5 E5:0.5 G5:3 r:0.5 F#5:0.5 G5:0.5 A5:0.5 F#5:0.5 E5:0.5 D5:1 '
      + 'D5:2 C5:1 Eb5:1 G5:1 Bb5:1.5 A5:0.5 G5:1 r:0.5 A5:0.5 F#5:1.5 G5:0.5 G5:2 r:1',
    words: 'Vid\' o ma-re quant\' è bel-lo,‿i-spi-ra tan-tu sen-ti-men-to, / Com-me tu‿a chi tiene a\' men-te, ca sce-ta-to‿\'o faie sun-nà. / Guar-da gua\' chi-stu ciar-di-no; sien-te, sie\' sti sciu-re‿a-ran-ce: / Nu pro-fu-mo‿ac-cus-si fi-no din-to‿\'o co-re se ne va / E tu di-ce:‿"I\' par-to, ad-dio!" t\'al-lun-ta-ne da stu co-re / Da sta ter-ra de l\'am-mo-re tie-ne‿\'o co-re‿\'e nun tur-nà? / Ma nun me las-sà, nun dar-me stu tur-mien-to! / Tor-na‿a Sur-rien-_ to, fam-me cam-pà!' },
  // Cottrau (d. 1879), Cossovich (d. 1911), Neapolitan text Michele Zezza (not used).
  { id: 'cl-santa-lucia', title: 'Santa Lucia', by: 'Teodoro Cottrau, Italian words Enrico Cossovich (1849)', cat: 'classic', bpm: 90, src: 'https://it.wikipedia.org/wiki/Santa_Lucia_(brano_musicale)',
    note: 'Elvis Presley sang it in "Viva Las Vegas"',
    notes: 'F4:1 F4:1.5 Bb4:0.5 Bb4:0.5 A4:0.5 A4:2 Eb4:1 Eb4:1.5 G4:0.5 G4:0.5 F4:0.5 F4:2 D4:1 G4:1.5 F4:0.5 F4:0.5 E4:0.5 Eb4:2 '
      + 'Eb4:1 D4:1 C4:1 G4:1 F4:2 D5:1 C5:1 Bb4:1 A4:0.5 G4:0.5 C5:2 C5:1 Bb4:1 G4:1 E4:0.5 F4:0.5 Bb4:2 D5:0.5 '
      + 'Bb4:0.5 Bb4:0.5 F4:0.5 F4:0.5 D4:0.5 Eb4:0.5 C5:0.5 C5:2 C5:1 G4:1.5 A4:0.5 C5:1 Bb4:1 r:1 D5:1 C5:1 Bb4:1 A4:0.5 '
      + 'G4:0.5 C5:2 C5:1 Bb4:1 G4:1 E4:0.5 F4:0.5 Bb4:2 D5:0.5 Bb4:0.5 Bb4:0.5 F4:0.5 F4:0.5 D4:0.5 Eb4:0.5 C5:0.5 C5:2 C5:1 '
      + 'D5:1.5 C5:0.5 C5:1 Bb4:1 r:1',
    words: 'Sul ma-re luc-ci-ca l\'a-stro d\'ar-gen-_ to; / pla-ci-da è l\'on-da, pro-spe-ro‿il ven-to. / Ve-ni-te‿al-l\'a-gi-le bar-chet-ta mi-_ a! / San-_ ta _ Lu-_ ci-_ a, San-ta Lu-ci-a! / Ve-ni-te‿al-l\'a-gi-le bar-chet-ta mi-_ a! / San-_ ta _ Lu-_ ci-_ a, San-ta Lu-ci-a!' },
  // Weatherly (d. 1929). Words: https://abcnotation.com/tunePage?a=pghardy.net/tunebooks/pgh_songs_tunebook/0006
  { id: 'cl-danny-boy', meter: 4, offset: 1.5, title: 'Danny Boy', by: 'Londonderry Air (Irish traditional), words Frederic Weatherly (1913)', cat: 'classic', bpm: 70, src: 'https://abcnotation.com/tunePage?a=trillian.mit.edu/~jc/music/abc/Ireland/song/0018',
    note: 'Recorded by Elvis Presley (1976)',
    notes: 'F#4:0.5 G4:0.5 A4:0.5 B4:1.5 A4:0.5 B4:0.5 E5:0.5 D5:0.5 B4:0.5 A4:0.5 G4:0.5 E4:1.5 G4:0.5 B4:0.5 C5:0.5 D5:1.5 E5:0.5 D5:0.5 '
      + 'B4:0.5 G4:0.5 B4:0.5 A4:2 r:0.5 F#4:0.5 G4:0.5 A4:0.5 B4:1.5 A4:0.5 B4:0.5 E5:0.5 D5:0.5 B4:0.5 A4:0.5 G4:0.5 E4:1.5 F#4:0.5 '
      + 'G4:0.5 A4:0.5 B4:1.5 C5:0.5 B4:0.5 A4:0.5 G4:0.5 A4:0.5 G4:2 r:0.5 D5:0.5 E5:0.5 F#5:0.5 G5:1.5 F#5:0.5 F#5:0.5 E5:0.5 D5:0.5 '
      + 'E5:0.5 D5:0.5 B4:0.5 G4:1.5 D5:0.5 E5:0.5 F#5:0.5 G5:1.5 F#5:0.5 F#5:0.5 E5:0.5 D5:0.5 B4:0.5 A4:2 r:0.5 D5:0.5 D5:0.5 D5:0.5 '
      + 'B5:1.5 A5:0.5 A5:0.5 G5:0.5 E5:0.5 G5:0.5 D5:0.5 B4:0.5 G4:1.5 F#4:0.5 G4:0.5 A4:0.5 B4:0.5 E5:0.5 D5:0.5 B4:0.5 A4:0.5 G4:0.5 '
      + 'E4:0.5 F#4:0.5 G4:2 r:0.5',
    words: 'Oh, Dan-ny boy, the pipes, the pipes are call-_ ing / from glen to glen, and down the moun-tain side. / The sum-mer\'s gone, and all the ro-ses fall-_ ing, / it\'s you, it\'s you must go and I must bide. / But come ye back when sum-mer\'s in the mea-_ dow, / or when the val-ley\'s hushed and white with snow, / it\'s I\'ll be here in sun-shine or in sha-_ dow, / oh, Dan-ny boy, oh, Dan-ny boy, I love you so!' },
  // Newton (d. 1807); the tune is anonymous.
  { id: 'cl-amazing-grace', meter: 3, offset: 1, chords: 'G:3 G7:3 C:3 G:3 G:3 Em:3 D:3 G:3 G7:3 C:3 G:3 G:3 D7:3 G:3', title: 'Amazing Grace', by: 'Tune "New Britain" (1829), words John Newton (1779)', cat: 'classic', bpm: 80, src: 'https://en.wikipedia.org/wiki/Amazing_Grace',
    note: 'Recorded by Elvis Presley (1971)',
    notes: 'D4:1 G4:2 B4:0.5 G4:0.5 B4:2 A4:1 G4:2 E4:1 D4:2 D4:1 G4:2 B4:0.5 G4:0.5 B4:2 A4:1 D5:2 B4:1 D5:1.5 '
      + 'B4:0.5 D5:0.5 B4:0.5 G4:2 D4:1 E4:1.5 G4:0.5 G4:0.5 E4:0.5 D4:2 D4:1 G4:2 B4:0.5 G4:0.5 B4:2 A4:1 G4:3',
    words: 'A-ma-zing _ grace! How sweet the sound, / that saved a _ wretch like me! / I once _ was _ lost, but now _ am _ found, / was blind, but _ now I see.' },
  // Brahms (d. 1897); verse 1 is the anonymous Wunderhorn text (1808).
  { id: 'cl-wiegenlied', title: 'Wiegenlied (Guten Abend, gut\' Nacht)', by: 'Johannes Brahms (1868), words Des Knaben Wunderhorn', cat: 'classic', bpm: 80, src: 'https://en.wikipedia.org/wiki/Wiegenlied_(Brahms)',
    notes: 'G4:0.5 G4:0.5 Bb4:1.5 G4:0.5 G4:1 Bb4:1 r:1 G4:0.5 Bb4:0.5 Eb5:1 D5:1.5 C5:0.5 C5:1 Bb4:1 F4:0.5 G4:0.5 Ab4:1 F4:1 '
      + 'F4:0.5 G4:0.5 Ab4:1 r:1 F4:0.5 Ab4:0.5 D5:0.5 C5:0.5 Bb4:1 D5:1 Eb5:1 r:1 Eb4:0.5 Eb4:0.5 Eb5:2 C5:0.5 Ab4:0.5 Bb4:2 '
      + 'G4:0.5 Eb4:0.5 Ab4:1 Bb4:1 C5:1 Bb4:2 Eb4:0.5 Eb4:0.5 Eb5:2 C5:0.5 Ab4:0.5 Bb4:2 G4:0.5 Eb4:0.5 Ab4:1 G4:1 F4:1 Eb4:2',
    words: 'Gu-ten A-bend, gut\' Nacht, mit _ Ro-sen be-dacht, _ / mit _ Näg-lein be-_ steckt, schlupf _ un-_ ter die Deck\': / Mor-gen früh, wenn Gott will, wirst du wie-der ge-weckt, / mor-gen früh, wenn Gott will, wirst du wie-der ge-weckt.' },
  // Traditional words and tune as printed by Frank Kidson (d. 1926), not the 1966 "Canticle" version.
  { id: 'cl-scarborough-fair', title: 'Scarborough Fair', by: 'English traditional (Kidson, 1891)', cat: 'classic', bpm: 100, src: 'https://en.wikipedia.org/wiki/Scarborough_Fair_(ballad)',
    notes: 'D4:1 G4:1 G4:1 G4:1 A4:1 B4:1 C5:1 D5:2 D5:1 A4:3 B4:1 B4:1 B4:1 C5:1 B4:1 A4:1 G4:1 G4:1 '
      + 'E4:1 D4:2 D4:1 G4:2 G4:1 A4:1 B4:1 C5:1 D5:1 D5:1 D5:1 A4:2 B4:1 C5:2 C5:1 C5:1 B4:1 A4:1 '
      + 'D4:1 G4:1 G4:1 G4:2',
    words: 'Oh! where are you go-ing? To Scar-bro\' fair, / sa-vour-y sage, _ rose-ma-ry and thyme: / Re-mem-ber me to a lass that lives there, / for once she was _ a true love of mine.' },
  // Traditional; first printed 1881 by Charles E. Pratt as "H. J. Fulmore" (d. 1902).
  { id: 'cl-my-bonnie', title: 'My Bonnie Lies over the Ocean', by: 'Scottish traditional (1881)', cat: 'classic', bpm: 110, src: 'https://en.wikipedia.org/wiki/My_Bonnie_Lies_over_the_Ocean',
    notes: 'D4:1 B4:1 A4:1 G4:1 A4:1 G4:1 E4:1 D4:1 B3:4 D4:1 B4:1 A4:1 G4:1 G4:1 F#4:1 G4:1 A4:5 D4:1 '
      + 'B4:1 A4:1 G4:1 A4:1 G4:1 E4:1 D4:1 B3:4 D4:1 E4:1 A4:1 G4:1 F#4:1 E4:1 F#4:1 G4:5 r:1 D4:3 '
      + 'G4:3 E4:3 A4:3 F#4:1 F#4:1 F#4:1 F#4:1 E4:1 F#4:1 G4:2 A4:1 B4:3 D4:3 G4:3 E4:3 A4:3 F#4:1 F#4:1 '
      + 'F#4:1 F#4:1 E4:1 F#4:1 G4:6',
    words: 'My Bon-nie lies o-ver the o-cean, / my Bon-nie lies o-ver the sea, / my Bon-nie lies o-ver the o-cean, / oh, bring back my Bon-nie to me. / Bring back, bring back, / bring back my Bon-nie to me, to me. / Bring back, bring back, / bring back my Bon-nie to me.' },
  // Foster (d. 1864). Verse 1 and chorus only; minstrel spellings ("Wid", "gwyne") written as "with", "goin'".
  { id: 'cl-oh-susanna', title: 'Oh! Susanna', by: 'Stephen Foster (1848)', cat: 'classic', bpm: 100, src: 'https://fr.wikipedia.org/wiki/Oh!_Susanna_(chanson)',
    notes: 'G4:0.25 A4:0.25 B4:0.5 D5:0.5 D5:0.5 E5:0.5 D5:0.5 B4:0.5 G4:0.75 A4:0.25 B4:0.5 B4:0.5 A4:0.5 G4:0.5 A4:1.5 G4:0.25 A4:0.25 B4:0.5 '
      + 'D5:0.5 D5:0.5 E5:0.5 D5:0.5 B4:0.5 G4:0.75 A4:0.25 B4:0.5 B4:0.5 A4:0.5 A4:0.5 G4:1 r:0.5 G4:0.25 A4:0.25 B4:0.5 D5:0.5 D5:0.75 '
      + 'E5:0.25 D5:0.5 B4:0.5 G4:0.75 A4:0.25 B4:0.5 B4:0.5 A4:0.5 G4:0.5 A4:1 r:0.5 G4:0.25 A4:0.25 B4:0.5 D5:0.5 D5:0.5 E5:0.5 D5:0.5 '
      + 'B4:0.5 G4:0.75 A4:0.25 B4:0.25 B4:0.75 A4:0.75 A4:0.25 G4:1 r:1 C5:1 C5:1 E5:0.5 E5:1 E5:0.5 D5:0.5 D5:0.5 B4:0.5 G4:0.5 '
      + 'A4:1 r:0.5 G4:0.25 A4:0.25 B4:0.5 D5:0.5 D5:0.5 E5:0.5 D5:0.5 B4:0.5 G4:0.5 A4:0.5 B4:0.5 B4:0.5 A4:0.5 A4:0.5 G4:1 r:1',
    words: 'I _ came from A-la-ba-ma, with my ban-jo on my knee, / I\'m _ goin\' to Loui-si-a-na, my _ true love for to see. / It _ rained all night the day I left, the weath-er it was dry, / the _ sun so hot I froze to death, Su-san-na, don\'t you cry. / Oh! Su-san-na, oh don\'t you cry for me, / I\'ve _ come from A-la-ba-ma with my ban-jo on my knee.' },
  // Traditional, anonymous.
  { id: 'cl-saints', title: 'When the Saints Go Marching In', by: 'African-American spiritual', cat: 'classic', bpm: 110, src: 'https://de.wikipedia.org/wiki/When_the_Saints_Go_Marching_In',
    notes: 'r:0.5 C4:0.5 E4:0.5 F4:0.5 G4:2 r:0.5 C4:0.5 E4:0.5 F4:0.5 G4:2 r:0.5 C4:0.5 E4:0.5 F4:0.5 G4:1 E4:1 C4:1 E4:1 '
      + 'D4:2 r:0.5 E4:0.5 E4:0.5 D4:0.5 C4:2 E4:1 G4:1 G4:0.5 F4:1.5 r:1 E4:0.5 F4:0.5 G4:1 E4:1 C4:1 D4:1 C4:2',
    words: 'Oh when the saints go march-ing in, / oh when the saints go march-ing in, / I want to be in that num-ber, / when the saints go march-ing in.' },
  // Denza (d. 1922), Turco (d. 1907). Verse 1 with the chorus echoes, then the refrain.
  { id: 'cl-funiculi', title: 'Funiculì, funiculà', by: 'Luigi Denza, words Peppino Turco (1880)', cat: 'classic', bpm: 140, src: 'https://it.wikipedia.org/wiki/Funicul%C3%AC_funicul%C3%A0',
    notes: 'Bb4:0.5 Eb5:4 Eb5:0.5 D5:1 D5:0.5 Bb4:1 Bb4:0.5 C5:1 C5:0.5 G4:1.5 G4:2.5 G4:0.5 F4:1 Eb4:0.5 Eb4:3.5 r:0.5 G4:0.5 F4:1 '
      + 'Eb4:0.5 Eb4:4 r:0.5 r:1 Bb4:0.5 Eb5:4 Eb5:0.5 D5:1 D5:0.5 Bb4:1 Bb4:0.5 C5:1 C5:0.5 G4:1.5 G4:2.5 G4:0.5 F4:1 Eb4:0.5 '
      + 'Eb4:3.5 r:0.5 G4:0.5 F4:1 Eb4:0.5 Eb4:4 r:0.5 r:1 G4:0.5 G4:4 G4:0.5 A4:1 A4:0.5 G4:1 G4:0.5 A4:1 A4:0.5 G4:1.5 '
      + 'G4:2.5 D4:0.5 D4:1 D4:0.5 D4:3.5 r:0.5 D4:0.5 D4:1 D4:0.5 D4:4 r:0.5 r:1 Bb4:0.5 Bb4:4 Bb4:0.5 C5:1 C5:0.5 Bb4:1 '
      + 'Bb4:0.5 C5:1 C5:0.5 Bb4:1.5 Bb4:2.5 F4:0.5 F4:1 F4:0.5 F4:3.5 r:0.5 F4:0.5 F4:1 F4:0.5 F4:4 r:0.5 r:1.5 D5:1.5 C5:0.5 '
      + 'r:0.5 r:0.5 D5:1.5 C5:0.5 r:0.5 r:0.5 Eb5:1 D5:0.5 C5:1 Eb5:0.5 D5:2.5 r:0.5 D5:1.5 C5:0.5 r:0.5 r:0.5 D5:1.5 C5:0.5 '
      + 'r:0.5 r:0.5 Eb5:1 D5:0.5 C5:1 Eb5:0.5 Bb4:0.5 r:0.5 G4:0.5 G4:1 G4:0.5 G4:1 G4:0.5 G4:1 G4:0.5 G4:1 G4:0.5 G4:1 '
      + 'G4:0.5 G4:1 G4:0.5 G4:1 G4:0.5 Eb5:3 F5:1 Eb5:0.5 C5:1 Eb5:0.5 Bb4:0.5 r:0.5 G4:0.5 G4:1 Ab4:0.5 Bb4:1 Ab4:0.5 G4:1 '
      + 'F4:0.5 Eb4:1 r:0.5 r:1',
    words: 'Ais-sé-ra,‿oje Nan-ni-né, me ne sa-gliet-te, / tu saje ad-dó, tu saje ad-dó / Ad-dó \'stu co-re \'ngra-to cchiù di-spiet-to / far-me nun pò! (Far-me nun pò) / Ad-dó lu fuo-co co-ce, ma si fu-je / te las-sa sta! (Te las-sa sta!) / E nun te cor-re‿ap-pries-so, nun te stru-je / su-lo‿a guar-dà (su-lo‿a guar-dà). / Jam-me, jam-me \'ncop-pa, jam-me jà, / Jam-me, jam-me \'ncop-pa, jam-me jà, / fu-ni-cu-lì, fu-ni-cu-là! / fu-ni-cu-lì, fu-ni-cu-là! / \'ncop-pa, jam-me jà, / fu-ni-cu-lì, fu-ni-cu-là!' },
];
