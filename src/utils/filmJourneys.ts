import type { ThemeId } from '../model';
import type { FilmCut, FilmTempo } from './filmFrames';

// These are arrangements of two existing cuts. A manual change opts the user
// out of the arrangement; switching back restores it, not a saved movie.
export const travelStyles={
  radio: {
    name:'窗外一站 · 夜行编排',
    detail:'街口分成上下两拍，霓虹在错格里换台，站灯一路退到窗后。只做光影，不会加入声音。',
    acts:['街口','霓虹','归途'],
  },
  mist: {
    name:'私藏手记 · 山雾编排',
    detail:'先看整条山脊，再用圆形取景框靠近细节。最后一页留给远处的光。',
    acts:['望山','入微','小憩'],
  },
} as const;
export type TravelRoute=keyof typeof travelStyles;

export function routeFor(theme:ThemeId,cut:FilmCut):TravelRoute|undefined {
  if (theme==='night-radio' && cut==='voyage') return 'radio';
  if (theme==='mist-notebook' && cut==='journal') return 'mist';
}

export function travelAct(i:number,n:number) {
  return n===2 ? 2*i : n ? Math.floor(3*i/n) : 0;
}

// A single frame in an act always gets a complete composition. Two frames in
// the whole album skip the middle act rather than inventing an empty chapter.
export function travelGroups(n:number) {
  const groups:number[][]=[[],[],[]];
  for (let i=0;i<n;i++) groups[travelAct(i,n)].push(i);
  return groups.filter(group=>group.length);
}

const weights={radio:[[1,.88],[.66,.94],[1.12,1.40]],mist:[[1.18,.92],[1.04,.81],[.88,1.17]]};
const grammar={
  radio:[['chapter','detail'],['reveal','spread'],['chapter','reveal']],
  mist:[['reveal','chapter'],['detail','spread'],['chapter','reveal']],
} as const;

export function travelKind(route:TravelRoute,act:number,part:number) {
  return grammar[route][act][part%2];
}

// Preserve the user's average duration exactly on a 50 ms grid. The Tokyo
// middle accelerates; the mountain study gives more time to still views.
export function travelLengths(route:TravelRoute,groups:number[][],tempo:FilmTempo) {
  const n=groups.reduce((total,g)=>total+g.length,0);
  const beats=groups.flatMap(g=>g.map((i,k)=>weights[route][travelAct(i,n)][k%2]));
  const total=beats.reduce((s,w)=>s+w,0);
  let elapsed=0,previous=0;
  return beats.map(weight=>{
    elapsed+=weight;
    const end=Math.round(elapsed*n*tempo*20/total);
    const length=(end-previous)/20;
    previous=end;
    return length;
  });
}
