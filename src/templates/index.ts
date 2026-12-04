import wedding from './wedding-cinema';
import oriental from './oriental-romance';
import desk from './polaroid-desk';
import gallery from './editorial-gallery';
import travel from './travel-passport';
import orbit from './orbit-3d';
import film from './film-darkroom';
import pocket from './pocket-memory-os';
import kyoto from './kyoto-minimal';
import gazette from './vintage-gazette';
import diploma from './graduation-diploma';
import honor from './honor-certificate';
import vinyl from './vinyl-record';
import book from './magic-book';
import holo from './holo-collector';
import capsule from './time-capsule';
import type { Theme } from './shared/parts';
import type { ThemeId } from '../model';

export const themes: readonly Theme[] = [
  wedding, oriental, desk, gallery, travel, orbit, film, pocket, kyoto, gazette,
  diploma, honor, vinyl, book, holo, capsule,
];
export const themeMap = Object.fromEntries(themes.map(theme => [theme.id, theme])) as Record<ThemeId, Theme>;
