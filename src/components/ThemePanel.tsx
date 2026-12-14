import { useState } from 'react';
import { Check, Eye, ChevronRight } from 'lucide-react';
import { creationThemes, featuredThemes, themeMap } from '../templates';
import type { Album, ThemeId } from '../model';
import { editionFor, swatch } from '../showcase/catalogue';
import type { Edition } from '../showcase/catalogue';
import { SampleRoom } from '../showcase/SampleRoom';
import { travelGroups } from '../utils/filmJourneys';

const categories = ['全部','本期精选',...new Set(creationThemes.map(theme => theme.category))];
const books = creationThemes.map(theme=>editionFor(theme.id)).filter((book):book is Edition=>!!book);
const travelIds=['night-radio','mist-notebook','travel-passport','field-atlas'] as const;
const journeys=travelIds.map(id=>themeMap[id]);
const travelBooks=travelIds.map(editionFor).filter((book):book is Edition=>!!book);
const approaches:Partial<Record<ThemeId,string>>={
  'night-radio':'拨频 · 街口 → 霓虹 → 归途',
  'mist-notebook':'翻页 · 远望 → 近观 → 停留',
  'travel-passport':'车票 · 出发地与明信片',
  'field-atlas':'采集 · 用地点串成章节',
};
const miniCount:Partial<Record<ThemeId,number>> = {
  'polaroid-desk':3,'editorial-gallery':3,'film-darkroom':3,'kyoto-minimal':3,'vintage-gazette':3,
  'holo-collector':3,'photo-duet':2,'comic-studio':3,'field-atlas':2,'night-radio':2,'mist-notebook':2,
};

export function layoutHint(album: Album) {
  const count = album.photos.length;
  if (album.theme==='night-radio'||album.theme==='mist-notebook') {
    const name=album.theme==='night-radio'?'调频':'翻页';
    const split=travelGroups(count).map(shots=>shots.length);
    return count<2?'按照片顺序分幕。添加到 3 张，就能体验完整三幕。':
      '按顺序分 '+split.length+' 幕（'+split.join(' / ')+' 张）。在「传照片」里调整顺序，'+name+'或左右滑动切幕。';
  }
  if (album.theme==='photo-duet') {
    if (count<2) return '选两张照片就能拖动对照，单张也会完整保留。';
    return '按照片顺序组成 '+Math.floor(count/2)+' 组对照'+(count%2?'，末张单独展示。':'。')+'在「传照片」里调整配对。';
  }
  if (album.theme==='comic-studio') return '横竖照片自动分格。在「传照片」里填写配文，就能生成对白。';
  if (album.theme==='field-atlas') {
    const stops = new Set(album.photos.map(photo => photo.place.trim()).filter(Boolean)).size;
    return (stops?'已识别 '+stops+' 个地点。':'')+'在「传照片」里填写地点，同一地点会收进同一章。';
  }
  return '';
}

export function ThemePanel({ album, onTheme, practice=false }: { album: Album; practice?:boolean; onTheme: (theme: ThemeId) => void }) {
  const [category,setCategory] = useState('全部');
  const [sample,setSample] = useState<Edition>();
  const empty=!album.photos.length;
  const travel=category==='旅行纪实';
  const options = travel ? journeys : category==='本期精选' ? featuredThemes :
    creationThemes.filter(theme => category==='全部' || theme.category===category);
  const current = themeMap[album.theme], hint = layoutHint(album);
  return <div className="theme-panel">
    <div className="shelf-title"><h2 tabIndex={-1}>{empty?'想做一本怎样的画册？':'换个模板看看'}</h2><span>{options.length} 套</span></div>
    <p className="shelf-note">{empty?'点封面看示例。选好模板，只要放进自己的照片就能完成。':practice?'选模板会另开一本，不会带入示例照片。':'点封面看示例。换模板会保留你的照片和手稿。'}</p>
    <div className="category-filters" aria-label="风格分类">
      {categories.map(item => <button type="button" key={item} aria-pressed={item===category} onClick={() => setCategory(item)}>{item}</button>)}
    </div>
    {category==='全部'&&<button type="button" className="trip-collection" data-trip-collection onClick={()=>setCategory('旅行纪实')}>
      <span className="trip-thumbnail" aria-hidden="true">
        {travelBooks.slice(0,2).map(book=><img key={book.id} alt="" src={swatch(book,book.cover)}/>)}
      </span>
      <span><strong>旅行纪实</strong><small>一趟旅行，四种讲法</small></span>
      <span>4 套 <ChevronRight size={15}/></span>
    </button>}
    {travel&&<div className="trip-shelf-heading">
      <strong>一趟旅行，四种讲法</strong>
      <p>想跟着路走，选票根或采集册。想在旅途中换场景，试试电台和观测簿。</p>
    </div>}
    {!creationThemes.includes(current) && <p className="theme-legacy">当前使用经典版「{current.title}」，可继续编辑和导出。想保留原版，建议先复制作品再换风格。</p>}
    {!empty&&hint && <p className="theme-hint" role="status">{hint}</p>}
    <div className="theme-grid">
      {options.map(theme => {
        const book=editionFor(theme.id),active=!empty&&!practice&&theme.id===album.theme;
        const indices=book?[book.cover,...book.photos.map((_,i)=>i).filter(i=>i!==book.cover)].slice(0,miniCount[theme.id]||1):[];
        return <div key={theme.id} className={'sample-tile'+(active?' selected':'')}>
          {book&&<button type="button" className="sample-cover" data-open-sample={theme.id} aria-label={'看示例：'+theme.title+'《'+book.title+'》'} onClick={()=>setSample(book)}>
            <div className={'theme-art art-'+theme.id} aria-hidden="true">
              <div className="mini-layout">{indices.map((n,i)=><span key={n} className={'mini-picture p'+i}><img src={swatch(book,n)} alt=""/></span>)}
                <i></i><b>{theme.id==='oriental-romance'?'囍':theme.id==='vintage-gazette'?'拾光特刊':theme.english}</b><em></em>
              </div>
            </div>
            {featuredThemes.includes(theme)&&<span className="theme-pick">精选</span>}
            <div className="sample-caption"><strong>{theme.title}</strong><small>{book.title}</small></div>
            {travel&&<span className="trip-choice">{approaches[theme.id]}</span>}
            <span className="sample-peek"><Eye size={12}/>看示例</span>
          </button>}
          <button type="button" className={'theme-card'+(active?' active':'')} data-theme={theme.id} aria-pressed={active}
            aria-label={(empty||practice?'用这个模板：':active?'当前模板：':'换成：')+theme.title} title={theme.full}
            onClick={()=>onTheme(theme.id)}>
            {empty||practice?'用这个模板':active?<><Check size={13}/>当前模板</>:'换成这个模板'}
          </button>
        </div>;
      })}
    </div>
    {sample && <SampleRoom initial={sample} books={travel ? travelBooks : books} close={()=>setSample(undefined)}/>}
  </div>;
}
