import { musicTitles } from './utils/musicCatalog';
export const themeIds = [
  'wedding-cinema', 'oriental-romance', 'polaroid-desk', 'editorial-gallery', 'travel-passport',
  'orbit-3d', 'film-darkroom', 'pocket-memory-os', 'kyoto-minimal', 'vintage-gazette',
  'graduation-diploma', 'honor-certificate', 'vinyl-record', 'magic-book', 'holo-collector', 'time-capsule',
  'photo-duet', 'comic-studio', 'field-atlas', 'night-radio', 'mist-notebook',
] as const;
export type ThemeId = typeof themeIds[number];

export const filters = {
  original: ['原片', 'none'],
  fuji: ['富士 NC', 'saturate(.76) contrast(.95) brightness(1.05) hue-rotate(-5deg)'],
  kodak: ['柯达暖金', 'sepia(.25) saturate(1.14) contrast(.96)'],
  bridal: ['柔光婚纱', 'brightness(1.13) contrast(.86) saturate(.79)'],
  air: ['日系空气', 'brightness(1.1) contrast(.81) saturate(.83) hue-rotate(5deg)'],
  mono: ['复古黑白', 'grayscale(1) contrast(1.14)'],
  cinema: ['电影青橙', 'sepia(.19) saturate(1.32) contrast(1.12) hue-rotate(-13deg)'],
} as const;
export type Filter = keyof typeof filters;
export const fontNames = { serif: '典雅衬线', modern: '现代极简', handwritten: '温润手写' } as const;
export const scenes = { ...musicTitles, box: '轻柔八音盒', piano: '午后钢琴琶音', sea: '海浪微风', campus: '毕业晚风钟声' } as const;
export type Scene = keyof typeof scenes;
export const effects = {
  auto: '随主题自动', none: '纯净无特效', stardust: '流光星尘', petals: '漫天花瓣',
  confetti: '鎏金礼花', bokeh: '电影光斑', aurora: '极光流彩',
} as const;
export type Effect = keyof typeof effects;
export type Camera = { model: string; focal: string; aperture: string; shutter: string; iso: string; note: string };
export type MomentClip = { src: string; durationMs: number };
export type Photo = {
  clip?: MomentClip;
  /** true: editable suggestion, false: explicitly edited (even if intentionally blank). */
  suggestedTitle?: boolean; suggestedCaption?: boolean;
  id: string; src: string; thumb: string; width: number; height: number; color: string;
  title: string; date: string; place: string; caption: string; secret: string; camera: Camera;
};
export type Story = {
  title: string; subtitle: string; nameA: string; nameB: string; signature: string; startDate: string; eventDate: string;
  location: string; from: string; to: string; intro: string; ending: string; weather: string;
  institution: string; honor: string; serialNo: string;
  lock: boolean; password: string; hint: string;
};
export type Atmosphere = {
  filter: Filter; font: keyof typeof fontNames; accent: string; grain: boolean;
  effect: Effect; slideshow: boolean;
  musicVolume?: number;
  music: 'off' | 'local' | Scene; audio: string; audioName: string;
};
export type Writing = {mode:'template'|'manual'|'none';voice:0|1};
export type Album = {
  writing?: Writing;
  /** Only present on a derived presentation, never read from an imported project. */
  hideCopy?: boolean;
  id: string; name: string; theme: ThemeId; story: Story; atmosphere: Atmosphere;
  photos: Photo[]; coverId: string; updatedAt: number;
};

export const emptyCamera: Camera = { model: '', focal: '', aperture: '', shutter: '', iso: '', note: '' };
export const emptyStory: Story = {
  title: '', subtitle: '', nameA: '', nameB: '', signature: '', startDate: '', eventDate: '',
  location: '', from: '', to: '', intro: '', ending: '', weather: '', lock: false, password: '', hint: '',
  institution: '', honor: '', serialNo: '',
};
export const defaults: Atmosphere = {
  filter: 'original', font: 'serif', accent: '', grain: false, musicVolume:.65, music: 'off', audio: '', audioName: '',
  effect: 'auto', slideshow: true,
};
export const newId = () => globalThis.crypto.randomUUID();
export const blankAlbum = (name = '未命名画册'): Album => ({
  id: newId(), name, theme: 'wedding-cinema', story: { ...emptyStory }, atmosphere: { ...defaults },
  photos: [], coverId: '', updatedAt: Date.now(),
});
export const coverOf = (album: Album) => album.photos.find(photo => photo.id === album.coverId) ?? album.photos[0];
export const passwordOK = (value: string) => /^\d{4,8}$/.test(value);
export const hexColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
export const dateValue = (value: string) =>
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?)?$/.test(value) && Number.isFinite(Date.parse(value)) ? value : '';
export const dateLabel = (value: string) => dateValue(value).slice(0, 10).replaceAll('-', '.');
export const people = (story: Story) => [story.nameA, story.nameB].filter(Boolean).join(' & ');
export const safeImage = (value: unknown): value is string => typeof value === 'string'
  && /^data:image\/(?:jpeg|png|webp);base64,/.test(value) && /^[A-Za-z0-9+/=]+$/.test(value.slice(value.indexOf(',') + 1));
export const safeAudio = (value: unknown): value is string => typeof value === 'string'
  && /^data:audio\/(?:mpeg|mp4|ogg|wav|wave|x-wav|aac|x-m4a);base64,/.test(value) && /^[A-Za-z0-9+/=]+$/.test(value.slice(value.indexOf(',') + 1));
