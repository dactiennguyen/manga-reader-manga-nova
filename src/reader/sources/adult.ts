import type { Genre } from './types';

/** Genre names sites use for adult (18+) works. Manganova never offers them as a filter. */
const ADULT_GENRE = /\b(adult|hentai|smut|mature|ecchi|erotica?|pornographic|porn|yaoi|lolicon|loli|shotacon|shota|r-?18|18\+|sexual|harem ?\(18\+\))\b|18\+/i;

export function isAdultGenre(genre: Pick<Genre, 'id' | 'name'>): boolean {
  return ADULT_GENRE.test(genre.name) || ADULT_GENRE.test(String(genre.id));
}

export function withoutAdultGenres<T extends Pick<Genre, 'id' | 'name'>>(genres: readonly T[]): T[] {
  return genres.filter(genre => !isAdultGenre(genre));
}
