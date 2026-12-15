// Elenco unico degli sponsor, usato sia dal feed sia dalla galleria del gruppo "Sponsor".
// ai: true  -> la creatività è generata con l'intelligenza artificiale e va etichettata.
// ai: false -> foto reali (Mercury Auctions).
export interface SponsorAd {
  imageUrl: string;
  url: string;
  label: string;
  ai: boolean;
  weight?: number; // quante volte entra nella rotazione del feed (default 1)
}

function series(prefix: string, url: string, label: string, ai = true, weight = 1): SponsorAd[] {
  return [1, 2, 3].map(n => ({ imageUrl: `/adv-${prefix}${n}.png`, url, label, ai, weight }));
}

export const ADV_GB    = series('gb', 'https://www.gbsrl-studioimmobiliare.it/', 'GB Studio Immobiliare');
export const ADV_GNG   = series('gng', 'mailto:mogideag74@gmail.com', 'G.N.G Agency');
export const ADV_GES   = series('ges', 'https://gescompany.it/', 'GES Company');
export const ADV_MER   = series('mer', 'https://www.mercury-auctions.com/it_it/index/', 'Mercury Auctions', false);
export const ADV_SPIDI = series('spidi', 'https://www.facebook.com/profile.php?id=100077487938941', 'Spidi Costruzioni', true, 2);
export const ADV_CAS   = series('cas', 'https://www.castelliceramiche.it/', 'Castelli Ceramiche');

export const ALL_SPONSORS: SponsorAd[] = [
  ...ADV_CAS, ...ADV_GB, ...ADV_GES, ...ADV_MER, ...ADV_GNG, ...ADV_SPIDI,
];
