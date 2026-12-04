import { blankAlbum, emptyCamera } from '../model';
import type { Album, Photo } from '../model';
import { paintScene } from './demoArt';

export type DemoId = 'coast' | 'vows' | 'grad';
type Painter = (width: number, height: number) => {
  context: CanvasRenderingContext2D;
  encode: (quality: number) => string;
};

const pictures = [
  [1500, 995, '#6e7a7e', '潮汐知道答案', '2026-08-21', '阿那亚 · 北戴河', '那天我们沿着海岸走到天黑。太阳沉下去以前，海面一直亮着。', '走了三年，你还是会等我系好鞋带。'],
  [1020, 1350, '#81825d', '林间的晨光', '2026-08-22', '榆树林', '清晨的树林还带着露水，光从两排树之间慢慢落下来。', '你拍下的那束光，后来一直是我的手机壁纸。'],
  [1430, 945, '#343b50', '把星空借一晚', '2026-08-22', '海岸营地', '帐篷亮起来的时候，银河已经在头顶走了很远。', '你说看见一颗流星，我在看你。'],
  [1100, 1320, '#936d56', '一杯留到最后', '2026-08-23', '海边咖啡馆', '杯子见底了，书却还停在进门的时候。', '风把你写给我的纸条吹进了书里。'],
  [1020, 1380, '#bd8989', '花巷尽头等你', '2026-04-11', '春日花巷', '风穿过街巷，粉色花瓣落在我们走过的石板路上。', '下次花开，我们还在巷口见。'],
  [1250, 1500, '#b38b78', '一束温柔的春天', '2026-04-18', '暮春花房', '我们把春天里最轻的那几朵花绑在一起。', '我抱着花的手一直抖，你悄悄牵住了我。'],
  [1430, 980, '#554959', '灯火一盏一盏', '2026-04-18', '旧城河岸', '婚礼结束后，我们沿着河慢慢走回家。水面上的灯拖得很长。', '你没有换掉那双磨脚的鞋，因为想和我走完这条路。'],
  [1450, 945, '#577370', '公路向海', '2026-08-21', '山海沿路', '拐过那道弯，海一下子出现在车窗外。', '下次出发，还是你选歌，我开车。'],
] as const;

function browserPainter(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  return {
    context: canvas.getContext('2d', { willReadFrequently: true })!,
    encode: (quality: number) => {
      const image = canvas.toDataURL('image/webp', quality);
      return image.startsWith('data:image/webp;') ? image : canvas.toDataURL('image/jpeg', quality);
    },
  };
}

const cached = new Map<number, Omit<Photo, 'id'>>();
let preload: Promise<void> | undefined;
const stored = new Map<number, { src: string; thumb: string }>();
async function readArtwork(index: number, variant: 'full' | 'thumb') {
  const rawBase = typeof import.meta.env?.BASE_URL === 'string' ? import.meta.env.BASE_URL : '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const response = await fetch(`${base}art/${index}-${variant}.webp`);
  if (!response.ok) throw new Error('示例图像暂不可用。');
  const file = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
export function preloadDemoArt() {
  preload ??= Promise.allSettled(pictures.map(async (_, index) => {
    const [src,thumb] = await Promise.all([readArtwork(index,'full'),readArtwork(index,'thumb')]);
    stored.set(index,{src,thumb});
  })).then(() => undefined);
  return preload;
}
export function demoThumb(index: number) {
  return stored.get(index)?.thumb ?? cached.get(index)?.thumb;
}

export function createDemo(kind: DemoId, painter: Painter = browserPainter): Album {
  const wedding = kind === 'vows';
  const graduation = kind === 'grad';
  const album = blankAlbum(graduation ? '盛夏毕业礼 · 2026 届青春纪念' : wedding ? '暮春之约 · 婚恋典藏纪念' : '阿那亚的夏末海风 · 三周年情侣旅行');
  const indices = graduation ? [1, 4, 3, 2, 7] : wedding ? [5, 4, 1, 6] : [0, 7, 1, 2, 3];
  album.photos = indices.map(index => {
    let data = cached.get(index);
    if (!data) {
      const [width, height, color, title, date, place, caption, secret] = pictures[index];
      let images = stored.get(index);
      if (!images) {
        const full = painter(width, height);
        paintScene(full.context, width, height, index);
        const scale = 320 / Math.max(width, height), mw = Math.round(width * scale), mh = Math.round(height * scale);
        const mini = painter(mw, mh);
        paintScene(mini.context, mw, mh, index);
        images = { src: full.encode(.9), thumb: mini.encode(.81) };
      }
      data = { ...images, width, height, color, title, date, place, caption, secret,
        camera: { ...emptyCamera, model: '35mm 影像记录', focal: index % 2 ? '50 mm' : '35 mm',
          aperture: index % 3 ? 'ƒ/2.8' : 'ƒ/5.6', shutter: index % 2 ? '1/125 s' : '1/250 s', iso: index === 2 ? '800' : '200',
          note: '示例参数' } };
      cached.set(index, data);
    }
    return { ...data, camera: { ...data.camera }, id: 'photo-' + index };
  });
  album.coverId = album.photos[0].id;
  if (graduation) {
    const notes = [
      ['早课路上','学院林荫道','入学第一天，我们沿着树影去找教室。','毕业后，再一起走一次这条路吧。'],
      ['绕路看花','校园花径','下课后特意绕远路，只为等这一树花开。','花开的时候记得给我发照片。'],
      ['交稿那天','图书馆窗边','论文交出去的那一刻，冷掉的咖啡也变得很好喝。','辛苦啦，今晚可以早点睡。'],
      ['毕业前夜','草坪放映场','散场以后谁也舍不得先走，我们就坐着等天亮。','下一次见面，再把故事接着讲。'],
      ['沿路有风','毕业旅行','车窗外的晚霞逐渐变淡，大家开始约下一次见面的日子。','到新城市以后，记得报个平安。'],
    ];
    album.photos = album.photos.map((photo,i) => {
      const [title,place,caption,secret] = notes[i];
      return { ...photo,title,place,caption,secret,date:'2026-06-' + (20+i) };
    });
    album.theme = 'graduation-diploma';
    album.atmosphere = { ...album.atmosphere, grain:true, music:'campus', effect:'confetti' };
    album.story = {
      ...album.story, title:'盛夏毕业礼', subtitle:'2026 届青春纪念', nameA:'林予夏',
      institution:'拾光学院', honor:'视觉传达设计 · 2026 届', serialNo:'NO. 2026-LUMINA-061', signature:'拾光学院 · 2026 届同窗',
      startDate:'2022-09-01',eventDate:'2026-06-24',location:'拾光学院',
      intro:'谨纪念林予夏完成视觉传达设计专业的学习。愿你在新的地方继续好奇，继续认真地看身边的人和事。',
      ending:'搬走那天，走廊里只剩行李箱的轱辘声。我们约好了，等校园的树再绿一次，就回来拍一张新合照。\n\n各自珍重，下次见。',
    };
    return album;
  }
  album.theme = wedding ? 'wedding-cinema' : 'travel-passport';
  album.atmosphere = { ...album.atmosphere, grain: true, music: wedding ? 'piano' : 'sea' };
  album.story = {
    ...album.story,
    title: wedding ? '暮春之约' : '阿那亚的夏末海风',
    subtitle: wedding ? '在春天最深处，我们交换一生。' : '三周年，写给海边的一封长信',
    nameA: wedding ? '许知春' : '陈海屿', nameB: wedding ? '林时序' : '沈南风',
    signature: wedding ? '知春 & 时序' : '海屿 & 南风',
    startDate: wedding ? '2023-04-18' : '2023-08-23', eventDate: wedding ? '2027-04-18' : '2027-08-23',
    location: wedding ? '杭州 · 暮春花房' : '秦皇岛 · 北戴河',
    from: wedding ? '上海' : '北京', to: wedding ? '杭州' : '阿那亚', weather: wedding ? '暮春 · 微雨' : '晴 · 东南风',
    intro: wedding
      ? '初见那天，雨下了很久。你把一柄伞推过来，我记住了伞下有点湿的你。三年后，又是春雨将停的午后，我们把两个人的名字写在同一张请柬上。'
      : '三年前，我们第一次一起看海。这个夏天又回到北戴河，还是穿着湿漉漉的鞋，拎着两杯快化完的冰咖啡。我们把这趟路上舍不得忘的小事，夹在这本画册里。',
    ending: wedding
      ? '往后的日子，愿我们把饭吃得慢一点，把话说得更认真一点。春天的名字写在这里，余下的四季，我们慢慢写。'
      : '如果将来有一天，连这趟旅程的日期也想不起来了，就翻开这里。照片里的风会提醒我们，那天真的很快乐。\n\n还要一起去很多次海边。',
    hint: '我们第一次相见那天的月日。',
  };
  return album;
}
