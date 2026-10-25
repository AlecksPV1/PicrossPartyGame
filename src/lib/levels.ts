import { puzzleFromArt, type PicrossPuzzle } from './picross.ts';
import type { PaletteKey } from './palette.ts';

// Classic levels, drawn by hand. Each character is a palette key from
// palette.ts and '.' is an empty cell. Run `npm run check-levels` after editing
// to verify colors contrast and every level is solvable with pure logic.

interface LevelArt {
  slug: string;
  name: string;
  art: string[];
}

const art = (lines: string[]) => lines;

// Draws a shape from a (row, col) => palette key | '.' function.
const draw = (size: number, fn: (r: number, c: number) => PaletteKey | '.') =>
  Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => fn(r, c)).join(''));

const LEVEL_ART: LevelArt[] = [
  // ---------- 5x5 ----------
  { slug: 'corazon', name: 'Corazón', art: art([
    '.R.R.',
    'RKRRR',
    'RRRRR',
    '.RRR.',
    '..R..',
  ]) },
  { slug: 'hongo', name: 'Hongo', art: art([
    '.RRR.',
    'RTRTR',
    'RRRRR',
    '.TTT.',
    '.TTT.',
  ]) },
  { slug: 'arbolito', name: 'Arbolito', art: art([
    '..G..',
    '.GGG.',
    'GGGGG',
    '..W..',
    '.WWW.',
  ]) },
  { slug: 'casita', name: 'Casita', art: art([
    '..R..',
    '.RRR.',
    'RRRRR',
    '.YBY.',
    '.YWY.',
  ]) },
  { slug: 'sol', name: 'Sol', art: art([
    'Y.Y.Y',
    '.OOO.',
    'YOOOY',
    '.OOO.',
    'Y.Y.Y',
  ]) },
  { slug: 'fantasma', name: 'Fantasmita', art: art([
    '.PPP.',
    'PLPLP',
    'PPPPP',
    'PPPPP',
    'P.P.P',
  ]) },
  { slug: 'helado', name: 'Helado', art: art([
    '.KKK.',
    'KKKKK',
    '.TTT.',
    '.TTT.',
    '..T..',
  ]) },
  { slug: 'gatito', name: 'Gatito', art: art([
    'O...O',
    'OOOOO',
    'OLOLO',
    'OOKOO',
    '.OOO.',
  ]) },
  { slug: 'estrella', name: 'Estrella', art: art([
    '..Y..',
    'YYYYY',
    '.YOY.',
    '.Y.Y.',
    'Y...Y',
  ]) },
  { slug: 'cerezas', name: 'Cerezas', art: art([
    '..WGG',
    '.WW..',
    '.W.W.',
    'RR.RR',
    'RR.RR',
  ]) },
  { slug: 'alien', name: 'Alien', art: art([
    'G...G',
    '.GGG.',
    'GLGLG',
    'GGGGG',
    '.G.G.',
  ]) },
  { slug: 'pez', name: 'Pececito', art: art([
    '.....',
    '.CC.C',
    'CLCCC',
    '.CC.C',
    '.....',
  ]) },

  // ---------- 10x10 ----------
  { slug: 'fresa', name: 'Fresa', art: art([
    '...GGGG...',
    '....GG....',
    '..RRRRRR..',
    '.RYRRRRYR.',
    '.RRRRYRRR.',
    '.RRYRRRRR.',
    '..RRRRYR..',
    '..RRRRRR..',
    '...RRRR...',
    '....RR....',
  ]) },
  { slug: 'sandia', name: 'Sandía', art: art([
    'DGGGGGGGGD',
    'DRRRRRRRRD',
    'DRLRRRRLRD',
    '.DRRRLRRD.',
    '.DRRRRRRD.',
    '..DRLRRD..',
    '..DRRRRD..',
    '...DRRD...',
    '...DRRD...',
    '....DD....',
  ]) },
  { slug: 'hongo-grande', name: 'Súper Hongo', art: art([
    '...RRRR...',
    '..RTTRRR..',
    '.RRTTRRTR.',
    'RRRRRRTTRR',
    'RTTRRRRRRR',
    'RRRRRRRRRR',
    '..TTTTTT..',
    '..TLTTLT..',
    '..TTTTTT..',
    '...TTTT...',
  ]) },
  { slug: 'fantasma-pac', name: 'Fantasma Arcade', art: art([
    '...RRRR...',
    '..RRRRRR..',
    '.RRRRRRRR.',
    '.R..RR..R.',
    '.R.BRR.BR.',
    'RRRRRRRRRR',
    'RRRRRRRRRR',
    'RRRRRRRRRR',
    'RRRRRRRRRR',
    'R.RR..RR.R',
  ]) },
  { slug: 'invasor', name: 'Invasor Espacial', art: art([
    '..........',
    '..P....P..',
    '...P..P...',
    '..PPPPPP..',
    '.PP.PP.PP.',
    'PPPPPPPPPP',
    'P.PPPPPP.P',
    'P.P....P.P',
    '...PP.PP..',
    '..........',
  ]) },
  { slug: 'hamburguesa', name: 'Hamburguesa', art: art([
    '...OOOO...',
    '.OOYOOYOO.',
    'OOOOOOOOOO',
    'GGGGGGGGGG',
    'G.GG.GG.GG',
    'RRRRRRRRRR',
    'WWWWWWWWWW',
    'YYWWWYYWWW',
    'OOOOOOOOOO',
    '.OOOOOOOO.',
  ]) },
  { slug: 'dona', name: 'Dona', art: art([
    '...KKKK...',
    '.KKYKKCKK.',
    'KKKKKKKKYK',
    'KCKK..KKKK',
    'KKK....CKK',
    'KKY....KKK',
    'OKKK..KKKO',
    'OOKKKKKKOO',
    '.OOOOOOOO.',
    '...OOOO...',
  ]) },
  { slug: 'cohete', name: 'Cohete', art: art([
    '....RR....',
    '...RRRR...',
    '...AAAA...',
    '...ACCA...',
    '...AAAA...',
    '...AAAA...',
    '..RAAAAR..',
    '.RRAAAARR.',
    '.RROYYORR.',
    '....OO....',
  ]) },
  { slug: 'pinguino', name: 'Pingüino', art: art([
    '...LLLL...',
    '..LLLLLL..',
    '..L.LL.L..',
    '..LLOOLL..',
    '.LLL..LLL.',
    'LLL....LLL',
    'LL......LL',
    '.L......L.',
    '.LL....LL.',
    '..OO..OO..',
  ]) },
  { slug: 'rana', name: 'Rana', art: art([
    '.GGG..GGG.',
    'GG.LGGL.GG',
    'GGGGGGGGGG',
    'GKGGGGGGKG',
    'GGRRRRRRGG',
    '.GGGGGGGG.',
    '..GGGGGG..',
    '.GGGGGGGG.',
    'GGD.GG.DGG',
    'GG..GG..GG',
  ]) },
  { slug: 'cactus', name: 'Cactus', art: art([
    '....KK....',
    '...GGGG...',
    '.G.GGGG...',
    '.G.GGGG.G.',
    '.GGGGGG.G.',
    '...GGGGGG.',
    '...GGGG...',
    '..WWWWWW..',
    '..WWWWWW..',
    '...WWWW...',
  ]) },
  { slug: 'taza', name: 'Taza de Café', art: art([
    '...A..A...',
    '...A..A...',
    '..........',
    '.RRRRRRR..',
    '.RWWWWWRRR',
    '.RRRRRRR.R',
    '.RRRRRRR.R',
    '.RRRRRRRRR',
    '..RRRRR...',
    'YYYYYYYYY.',
  ]) },
  { slug: 'diamante', name: 'Diamante', art: art([
    '..........',
    '..CCCCCC..',
    '.CCBCCBCC.',
    'BBBBBBBBBB',
    '.BCBBBBCB.',
    '..BCBBCB..',
    '...BCCB...',
    '....BB....',
    '..........',
    '..........',
  ]) },
  { slug: 'paleta', name: 'Paleta Helada', art: art([
    '...KKKK...',
    '..KKKKKK..',
    '..KPKKKK..',
    '..KPKKKK..',
    '..PPPPPP..',
    '..PPPPKP..',
    '..PPPPKP..',
    '..PPPPPP..',
    '....TT....',
    '....TT....',
  ]) },
  { slug: 'velero', name: 'Velero', art: art([
    '....W.....',
    '....WR....',
    '...YWRR...',
    '..YYWRRR..',
    '.YYYWRRRR.',
    '....W.....',
    'WWWWWWWWWW',
    '.WWWWWWWW.',
    'CCCCCCCCCC',
    'C.CCC.CCC.',
  ]) },
  { slug: 'pokebola', name: 'Bola de Captura', art: art([
    '...LLLL...',
    '.LLRRRRLL.',
    '.LRRRRRRL.',
    'LRRRRRRRRL',
    'LLLL..LLLL',
    'L...LL...L',
    'L........L',
    '.L......L.',
    '.LL....LL.',
    '...LLLL...',
  ]) },

  // ---------- 15x15 ----------
  { slug: 'gato', name: 'Gato Naranja', art: art([
    '.OO.........OO.',
    '.OOO.......OOO.',
    '.OKOO.....OOKO.',
    '.OKKOOOOOOOKKO.',
    '.OOOOOOOOOOOOO.',
    'OOOOOOOOOOOOOOO',
    'OOOGGOOOOOGGOOO',
    'OOOGLOOOOOGLOOO',
    'OOOOOOOOOOOOOOO',
    'LLOOOOOKOOOOOLL',
    'OOOOOOKKKOOOOOO',
    'LLOOOOOLOOOOOLL',
    '.OOOOOLOLOOOOO.',
    '..OOOOOOOOOOO..',
    '....OOOOOOO....',
  ]) },
  { slug: 'buho', name: 'Búho', art: art([
    '.W...........W.',
    '.WW.........WW.',
    '.WWWWWWWWWWWWW.',
    'WWYYYYWWWYYYYWW',
    'WYYLLYYWYYLLYYW',
    'WYYLLYYOYYLLYYW',
    'WWYYYYOOOYYYYWW',
    'WWWWWWWOWWWWWWW',
    'WWW.........WWW',
    'WW..W..W..W..WW',
    'WW...........WW',
    'WW..W..W..W..WW',
    '.WW.........WW.',
    '..WWWWWWWWWWW..',
    '...OO.....OO...',
  ]) },
  { slug: 'mariposa', name: 'Mariposa', art: art([
    '.....Y...Y.....',
    'PPP...L.L...PPP',
    'PKPP...L...PPKP',
    'PKKPP.LLL.PPKKP',
    'PKYKPPLLLPPKYKP',
    'PKKKKPLLLPKKKKP',
    '.PPPPPLLLPPPPP.',
    '..PPPPLLLPPPP..',
    '.PKKPPLLLPPKKP.',
    'PKYKKPLLLPKKYKP',
    'PKKKPPLLLPPKKKP',
    'PPKPP.LLL.PPKPP',
    '.PPP..LLL..PPP.',
    '.......L.......',
    '...............',
  ]) },
  { slug: 'casa', name: 'Casa de Campo', art: art([
    '...........AA..',
    '.......R...AA..',
    '......RRR..AA..',
    '.....RRRRR.AA..',
    '....RRRRRRRAA..',
    '...RRRRRRRRRA..',
    '..RRRRRRRRRRRR.',
    '.RRRRRRRRRRRRR.',
    'RRRRRRRRRRRRRRR',
    '.YYYYYYYYYYYYY.',
    '.YBBYYYYYYYBBY.',
    '.YBBYYWWWYYBBY.',
    '.YYYYYWWWYYYYY.',
    '.YYYYYWWWYYYYY.',
    'GGGGGGGGGGGGGGG',
  ]) },
  { slug: 'calavera', name: 'Calaverita', art: art([
    'PPPPPPPPPPPPPPP',
    'PPPP.......PPPP',
    'PPP....Y....PPP',
    'PP....YRY....PP',
    'P.KKK.....KKK.P',
    'P.KYK.....KYK.P',
    'P.KKK.....KKK.P',
    'P......L......P',
    'PP....LLL....PP',
    'PPP.........PPP',
    'PPPP.L.L.L.PPPP',
    'PPPPLLLLLLLPPPP',
    'PPPP.L.L.L.PPPP',
    'PPPPP.....PPPPP',
    'PPPPPPPPPPPPPPP',
  ]) },
  { slug: 'arcoiris', name: 'Arcoíris', art: draw(15, (r, c) => {
    const d = Math.hypot(r - 13.5, c - 7);
    const bands: PaletteKey[] = ['R', 'O', 'Y', 'G', 'B', 'P'];
    const band = Math.floor(7.5 - d);
    // Clouds at both feet of the rainbow.
    const cloud = (cr: number, cc: number) => Math.hypot((r - cr) * 1.3, c - cc) < 2.6;
    if (r >= 11 && (cloud(13, 1.5) || cloud(13, 12.5))) return 'A';
    if (band >= 0 && band < bands.length && r <= 13) return bands[band];
    return '.';
  }) },
  { slug: 'pizza', name: 'Pizza', art: draw(15, (r, c) => {
    const half = 7 - r / 2;
    if (Math.abs(c - 7) > half) return '.';
    if (r <= 1) return 'O';
    const pepperoni: [number, number][] = [[4, 4], [4, 10], [8, 7], [11, 6.5]];
    if (pepperoni.some(([pr, pc]) => Math.hypot(r - pr, c - pc) < 1.6)) return 'R';
    if ((r === 6 && c === 9) || (r === 7 && c === 4) || (r === 3 && c === 7)) return 'G';
    return 'Y';
  }) },
  { slug: 'saturno', name: 'Saturno', art: draw(15, (r, c) => {
    const x = c - 7;
    const y = r - 7;
    // Tilted ring.
    const rx = x * 0.94 + y * 0.34;
    const ry = -x * 0.34 + y * 0.94;
    const ring = Math.hypot(rx / 7.2, ry / 2.2);
    const planet = Math.hypot(x, y) < 4.6;
    const ringFront = ring >= 0.78 && ring <= 1 && (ry > 0 || !planet);
    if (ringFront) return 'C';
    if (planet) return (Math.floor(ry + 10) % 3 === 0) ? 'Y' : 'O';
    if ((r * 7 + c * 3) % 17 === 0) return 'Y';
    return 'N';
  }) },
  { slug: 'pez-payaso', name: 'Pez Payaso', art: draw(15, (r, c) => {
    const x = c - 6.5;
    const y = r - 7;
    const body = (x / 5.5) ** 2 + (y / 4.2) ** 2 <= 1;
    const tail = c >= 11 && Math.abs(y) <= (c - 10.5) * 0.9 + 0.5;
    if (body) {
      if (r === 6 && c === 3) return 'L';
      const stripe = [3.5, 7.5].some((s) => Math.abs(c - s - y * 0.15) < 0.75);
      if (stripe) return '.';
      return 'O';
    }
    if (tail) return 'O';
    return 'C';
  }) },
];

export const PREDEFINED_LEVELS: PicrossPuzzle[] = LEVEL_ART.map(({ slug, name, art }) => {
  const size = art.length;
  return puzzleFromArt(`lvl_${size}_${slug}`, name, art);
});
