import { blankAlbum, defaults, effects, emptyCamera, emptyStory, filters, fontNames, hexColor, newId, passwordOK, safeAudio, safeImage, scenes, themeIds, dateValue } from '../model';
import { clipBytes, restoreClip } from './moments';
import type { Album, Photo } from '../model';

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const string = (value: unknown, limit = 24000) => typeof value === 'string' ? value.slice(0, limit) : '';
const choice = <T extends string>(value: unknown, choices: readonly T[], fallback: T) =>
  choices.find(entry => entry === value) ?? fallback;
const dimension = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.max(1, Math.min(30000, value)) : 1;
function strings<T extends Record<string, string>>(keys: T, raw: unknown): T {
  const data = record(raw);
  return Object.fromEntries(Object.keys(keys).map(key => [key, string(data[key])])) as T;
}

export function projectJSON(album: Album) {
  return JSON.stringify({ format: 'lumina-project', version: 1, album });
}

export async function importProject(file: File): Promise<Album> {
  const input = record(JSON.parse(await file.text()));
  const data = record(input.album);
  if (input.format !== 'lumina-project' || input.version !== 1 || !Array.isArray(data.photos)) {
    throw new Error('无法识别工程格式。请选择工坊导出的 .lumina.json 文件。');
  }
  const album = blankAlbum(string(data.name) || '导入画册');
  const { lock, ...textFields } = emptyStory;
  const story = { ...strings(textFields, data.story), lock: record(data.story).lock === true };
  story.startDate = dateValue(story.startDate).slice(0, 10);
  story.eventDate = dateValue(story.eventDate).slice(0, 10);
  if (!passwordOK(story.password)) { story.password = ''; story.lock = false; }
  album.story = story;
  album.theme = choice(data.theme, themeIds, album.theme);
  const writing=record(data.writing);
  if(writing.mode==='template'||writing.mode==='manual'||writing.mode==='none'){
    album.writing={mode:writing.mode,voice:writing.voice===1?1:0};
  }
  const mood = record(data.atmosphere);
  album.atmosphere = {
    filter: choice(mood.filter, Object.keys(filters) as (keyof typeof filters)[], defaults.filter),
    font: choice(mood.font, Object.keys(fontNames) as (keyof typeof fontNames)[], defaults.font),
    musicVolume: typeof mood.musicVolume==='number' && Number.isFinite(mood.musicVolume) ? Math.max(0, Math.min(1,mood.musicVolume)) : .65,
    music: choice(mood.music, ['off', 'local', ...Object.keys(scenes) as (keyof typeof scenes)[]] as const, 'off'),
    accent: hexColor(mood.accent) ? mood.accent : '', grain: mood.grain === true,
    effect: choice(mood.effect, Object.keys(effects) as (keyof typeof effects)[], defaults.effect),
    slideshow: typeof mood.slideshow === 'boolean' ? mood.slideshow : defaults.slideshow,
    audio: safeAudio(mood.audio) ? mood.audio : '', audioName: string(mood.audioName, 256),
  };
  if (album.atmosphere.music === 'local' && !album.atmosphere.audio) album.atmosphere.music = 'off';
  album.photos = data.photos.map((row, index): Photo => {
    const photo = record(row);
    if (!safeImage(photo.src)) throw new Error('第 ' + (index + 1) + ' 张照片的内嵌图像无法识别。');
    const id = newId();
    if (!album.coverId && photo.id === data.coverId) album.coverId = id;
    return {
      id, src: photo.src, thumb: safeImage(photo.thumb) ? photo.thumb : photo.src,
      width: dimension(photo.width), height: dimension(photo.height),
      color: hexColor(photo.color) ? photo.color : '#b5a58f',
      title: string(photo.title), place: string(photo.place), date: dateValue(string(photo.date)),
      ...(typeof photo.suggestedTitle==='boolean'?{suggestedTitle:photo.suggestedTitle}:{}),
      ...(typeof photo.suggestedCaption==='boolean'?{suggestedCaption:photo.suggestedCaption}:{}),
      caption: string(photo.caption), secret: string(photo.secret), camera: strings(emptyCamera, photo.camera),
    };
  });
  let used = 0;
  for (const [index,row] of data.photos.entries()) {
    const raw = record(row).clip;
    if (raw === undefined) continue;
    try {
      const clip = await restoreClip(raw, used);
      album.photos[index].clip = clip;
      used += clipBytes(clip);
    } catch (reason) {
      throw new Error('第 ' + (index+1) + ' 张照片的动态瞬间：' + (reason instanceof Error ? reason.message : '视频无法读取。'));
    }
  }
  album.coverId ||= album.photos[0]?.id ?? '';
  return album;
}
