// CC0 1.0. Local editorial labels; original titles and credits in src/music/CREDITS.md.
export const licensedSongs = {
  'chills': { name:'街角放空', tag:'慵懒爵士', group:'城市', title:'Chills', artist:'Holizna', seconds:40 },
  'wednesday-night-funk-fusion': { name:'星期三夜游', tag:'放克律动', group:'城市', title:'Wednesday Night [Funk Fusion]', artist:'Zane Little Music', seconds:39.2 },
  'emotional-piano-0': { name:'窗前来信', tag:'轻柔琴音', group:'温柔', title:'Emotional Piano', artist:'Centurion_of_war', seconds:38.4 },
  'a-small-fire-will-do-calming-loop': { name:'篝火未熄', tag:'原声吉他', group:'温柔', title:'A Small Fire Will Do (Calming Loop)', artist:'Cal McEachern', seconds:31.76 },
  'calm-ambient-2-synthwave-15k': { name:'星海漫游', tag:'合成氛围', group:'电影', title:'Calm Ambient 2 (Synthwave 15k)', artist:'The Cynic Project', seconds:48 },
  'apple-cider': { name:'苹果汽水', tag:'俏皮流行', group:'轻快', title:'Apple Cider', artist:'Zane Little Music', seconds:36.36 },
  'happy-beat': { name:'晴天拍子', tag:'轻快节拍', group:'轻快', title:'Happy Beat', artist:'burabotti', seconds:32 },
  'at-home-orchestral': { name:'回家的路', tag:'温暖管弦', group:'电影', title:'At Home - Orchestral', artist:'Wolfgang_', seconds:45 },
  'city-loop-0': { name:'穿城而过', tag:'都市跳拍', group:'城市', title:'City Loop', artist:'wipics', seconds:56.32 },
  'regret-short-emotional-piano': { name:'泛黄的合照', tag:'怀旧钢琴', group:'温柔', title:'Regret - Short Emotional Piano', artist:'Wolfgang_', seconds:47.88 },
  'beautiful-forest-orchestra': { name:'林间奇遇', tag:'奇幻交响', group:'电影', title:'Beautiful Forest [Orchestra]', artist:'nene', seconds:48 },
  'our-expanse': { name:'向地平线', tag:'开阔远行', group:'电影', title:'Our expanse', artist:'bobjt', seconds:50.52 },
  'shine-blitz': { name:'闪烁派对', tag:'电子舞曲', group:'轻快', title:'Shine Blitz', artist:'Chris Murphy', seconds:41.14 },
} as const;

export type SongKey = keyof typeof licensedSongs;
export const songKeys = Object.keys(licensedSongs) as SongKey[];
export const isSong = (key: string): key is SongKey => Object.hasOwn(licensedSongs,key);
export const musicTitles = Object.fromEntries(songKeys.map(key => [key,licensedSongs[key].name])) as Record<SongKey,string>;
