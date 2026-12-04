import { useEffect, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { themes } from '../templates';
import type { Album, ThemeId } from '../model';
import { demoThumb, preloadDemoArt } from '../utils/demoContent';

const categories = ['全部','毕业纪念','证书票券','婚恋浪漫','情侣日常','旅行纪实','艺术展览','创意互动','潮玩收藏','摄影纪实'];
const examples: Record<ThemeId, number[]> = {
  'wedding-cinema':[5], 'oriental-romance':[4], 'polaroid-desk':[0,3,4], 'editorial-gallery':[2,6,1],
  'travel-passport':[7], 'orbit-3d':[6,2,0], 'film-darkroom':[2,7,3], 'pocket-memory-os':[4],
  'kyoto-minimal':[1,4,7], 'vintage-gazette':[3,6,0],
  'graduation-diploma':[1], 'honor-certificate':[5], 'vinyl-record':[7],
  'magic-book':[3], 'holo-collector':[2,4,6], 'time-capsule':[2],
};

export function ThemePanel({ album, onTheme }: { album: Album; onTheme: (theme: ThemeId) => void }) {
  const [category,setCategory] = useState('全部');
  const [,loaded] = useState(false);
  useEffect(() => { void preloadDemoArt().then(() => loaded(true)); }, []);
  const options = themes.filter(theme => category === '全部' || theme.category === category);
  return <div className="theme-panel">
    <div className="section-label"><h2>画册风格</h2><span>{options.length} 套</span></div>
    <div className="category-filters" aria-label="风格分类">
      {categories.map(item => <button type="button" key={item} aria-pressed={item===category} onClick={() => setCategory(item)}>{item}</button>)}
    </div>
    <div className="theme-grid">
      {options.map(theme => <button type="button" key={theme.id} data-theme={theme.id} className={'theme-card' + (theme.id===album.theme ? ' active' : '')}
        aria-pressed={theme.id===album.theme} onClick={() => onTheme(theme.id)}>
        <div className={'theme-art art-' + theme.id} aria-hidden="true">
          <div className="mini-layout">
            {examples[theme.id].map((index,i) => <span key={index} className={'mini-picture p'+i}>{demoThumb(index) && <img src={demoThumb(index)} alt=""/>}</span>)}
            <i></i><b>{theme.id === 'oriental-romance' ? '囍' : theme.id === 'vintage-gazette' ? '拾光特刊' : theme.english}</b><em></em>
          </div>
        </div>
        <div className="theme-caption"><strong>{theme.title}</strong><small>{theme.full}</small>
          {theme.id===album.theme && <span className="theme-tick"><Check size={12} strokeWidth={2.2}/></span>}</div>
      </button>)}
    </div>
    <p className="panel-note"><Sparkles size={12}/> 切换风格会保留照片和故事内容</p>
  </div>;
}
