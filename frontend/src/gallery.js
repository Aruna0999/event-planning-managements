import conference from './assets/conference.jpg';
import wedding from './assets/wedding.jpg';
import concert from './assets/concert.jpg';
import gala from './assets/gallery/gala.svg';
import startup from './assets/gallery/startup.svg';
import festival from './assets/gallery/festival.svg';
import birthday from './assets/gallery/birthday.svg';
import other from './assets/gallery/other.svg';

// Built-in pictures the admin can choose from on the event edit page.
export const GALLERY = [
  { key: 'conference', label: 'Conference', src: conference },
  { key: 'wedding', label: 'Wedding', src: wedding },
  { key: 'concert', label: 'Concert', src: concert },
  { key: 'gala', label: 'Gala / Corporate', src: gala },
  { key: 'startup', label: 'Startup / Pitch', src: startup },
  { key: 'festival', label: 'Festival', src: festival },
  { key: 'birthday', label: 'Birthday / Party', src: birthday },
  { key: 'other', label: 'General', src: other },
];

// Picks a suitable picture from the event title and category when none was chosen.
const RULES = [
  [/wedding|marriage|engagement/, 'wedding'],
  [/concert|music|live band|dj/, 'concert'],
  [/gala|corporate|annual|award|dinner/, 'gala'],
  [/startup|pitch|summit|founder|investor/, 'startup'],
  [/festival|cultural|fair|carnival/, 'festival'],
  [/birthday|party|anniversary/, 'birthday'],
  [/conference|tech|seminar|workshop|expo/, 'conference'],
];
export function pictureFor(e) {
  const img = e.image || '';
  if (/^(https?:|data:image)/.test(img)) return img;
  const chosen = GALLERY.find((g) => g.key === img);
  if (chosen) return chosen.src;
  const text = ((e.title || '') + ' ' + (e.category || '')).toLowerCase();
  const rule = RULES.find(([re]) => re.test(text));
  return GALLERY.find((g) => g.key === (rule ? rule[1] : 'other')).src;
}
