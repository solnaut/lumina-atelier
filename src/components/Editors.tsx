import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, AudioLines, ChevronDown, CircleGauge, ClockArrowDown, GripVertical, ImagePlus, MapPin, Music2, Paintbrush, Star, Trash2, Upload, X } from 'lucide-react';
import { coverOf, dateLabel, effects, filters, fontNames, scenes } from '../model';
import type { Album, Atmosphere, Camera, Photo, Story } from '../model';
import { MomentCard } from './MomentCard';
import { preparePhoto, readAudio } from '../utils/images';

type Edit = (fn: (album: Album) => Album) => void;
type Notify = (text: string) => void;

export function Field({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return <label className={'field' + (wide ? ' wide' : '')}><span>{title}</span>{children}</label>;
}
function line(value: string, change: (value: string) => void, placeholder = '', type = 'text') {
  return <input type={type} value={value} placeholder={placeholder} onChange={event => change(event.target.value)}/>;
}
function block(value: string, change: (value: string) => void, placeholder: string) {
  return <textarea rows={3} value={value} placeholder={placeholder} onChange={event => change(event.target.value)}/>;
}
function Toggle({ label, value, change }: { label: string; value: boolean; change: (value: boolean) => void }) {
  return <label className="toggle-row"><span>{label}</span><input type="checkbox" checked={value} onChange={event => change(event.target.checked)} role="switch"/><i aria-hidden="true"></i></label>;
}

export function PhotoPanel({ album, edit, notify }: { album: Album; edit: Edit; notify: Notify }) {
  const input = useRef<HTMLInputElement>(null);
  const dragged = useRef('');
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState('');
  const [open, setOpen] = useState('');
  const [over, setOver] = useState('');
  const { photos } = album;

  async function add(files: File[]) {
    if (!files.length || uploading) return;
    const prepared: Photo[] = [], failed: string[] = [];
    for (const [index,file] of files.entries()) {
      setUploading('正在整理 ' + (index+1) + ' / ' + files.length);
      try { prepared.push(await preparePhoto(file)); }
      catch { failed.push(file.name); }
    }
    if (prepared.length) {
      edit(item => ({ ...item, photos: [...item.photos,...prepared], coverId: item.coverId || prepared[0].id }));
      setOpen(prepared[0].id);
    }
    if (failed.length) notify('无法打开 ' + failed.slice(0,3).join('、') + (failed.length > 3 ? ' 等 ' + failed.length + ' 张图像' : ''));
    else if (prepared.length) notify('已加入 ' + prepared.length + ' 张照片');
    setUploading('');
  }
  function change(id: string, patch: Partial<Photo>) {
    edit(item => ({ ...item, photos:item.photos.map(photo => photo.id === id ? { ...photo,...patch } : photo) }));
  }
  function move(id: string, index: number) {
    edit(item => {
      const next = [...item.photos], start = next.findIndex(photo => photo.id === id);
      if (start < 0 || index < 0 || index >= next.length || index === start) return item;
      const [photo] = next.splice(start,1);
      next.splice(index,0,photo);
      return { ...item, photos: next };
    });
  }
  function sort() {
    edit(item => ({ ...item, photos:[...item.photos].sort((a,b) => (a.date || '9999').localeCompare(b.date || '9999')) }));
    notify('已按拍摄时间排序，未标注日期的照片排在末尾');
  }
  function remove(id: string) {
    edit(item => {
      const next = item.photos.filter(photo => photo.id !== id);
      return { ...item, photos:next, coverId:item.coverId===id ? next[0]?.id ?? '' : item.coverId };
    });
  }
  return <div className="photo-panel">
    <div className="section-label"><h2>照片素材</h2><span>{photos.length} 张</span></div>
    <input ref={input} type="file" hidden multiple accept="image/*" onChange={event => { void add(Array.from(event.target.files ?? [])); event.target.value = ''; }}/>
    <button type="button" className={'upload-zone'+(dragging ? ' over':'')} disabled={Boolean(uploading)} onClick={() => input.current?.click()}
      onDragOver={event => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); setDragging(true); } }}
      onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); void add(Array.from(event.dataTransfer.files)); }}>
      <ImagePlus size={23} strokeWidth={1.45}/><strong>{uploading || '添加照片'}</strong><small>拖拽到这里，或点击批量选择</small>
    </button>
    {photos.length>0 && <div className="photo-tools"><span>拖动手柄调整顺序</span><button type="button" className="subtle" onClick={sort} disabled={photos.length<2}><ClockArrowDown size={14}/> 按时间排序</button></div>}
    <div className="photo-list">
      {photos.map((photo,index) => <div className={'photo-row' + (over===photo.id ? ' target':'')} key={photo.id}
        onDragOver={event => { if (dragged.current && dragged.current!==photo.id) { event.preventDefault(); setOver(photo.id); } }}
        onDragLeave={() => setOver(current => current===photo.id ? '' : current)}
        onDrop={event => { if (dragged.current) { event.preventDefault(); move(dragged.current,index); dragged.current=''; setOver(''); } }}>
        <div className="photo-summary">
          <span className="grip" draggable onDragStart={event => { dragged.current=photo.id; event.dataTransfer.effectAllowed='move'; event.dataTransfer.setData('text/plain',photo.id); }}
            onDragEnd={() => { dragged.current=''; setOver(''); }} title="拖动调整顺序"><GripVertical size={15}/></span>
          <button type="button" className="photo-detail-trigger" onClick={() => setOpen(open===photo.id?'':photo.id)} aria-expanded={open===photo.id}>
            <img src={photo.thumb} alt=""/><span><strong>{photo.title || '未命名照片'}</strong><small>{photo.clip && '▶ 动态瞬间 · '}{dateLabel(photo.date) || '未标注日期'} {photo.place && ' · '+photo.place}</small></span><ChevronDown size={14}/>
          </button>
          <button className={'icon-button star'+(coverOf(album)?.id===photo.id?' selected':'')} type="button"
            onClick={() => edit(item => ({...item,coverId:photo.id}))} aria-label={coverOf(album)?.id===photo.id?'当前封面':'设为封面'} title="设为封面"><Star size={16}/></button>
        </div>
        {open===photo.id && <div className="photo-editor">
          <div className="field-grid">
            <Field title="标题" wide>{line(photo.title,value => change(photo.id,{title:value}))}</Field>
            <Field title="拍摄日期">{line(photo.date.length===10 ? photo.date+'T00:00' : photo.date,value => change(photo.id,{date:value}),'','datetime-local')}</Field>
            <Field title="地点">{line(photo.place,value => change(photo.id,{place:value}),'拍摄地点')}</Field>
            <Field title="配文" wide>{block(photo.caption,value => change(photo.id,{caption:value}),'记下画面之外的小事')}</Field>
            <Field title="背面悄悄话" wide>{block(photo.secret,value => change(photo.id,{secret:value}),'给相纸背面留一句话')}</Field>
          </div>
          <details className="camera-details"><summary>相机参数与备注</summary><div className="field-grid">
            {(Object.entries({model:'机型',focal:'焦段',aperture:'光圈',shutter:'快门',iso:'ISO',note:'备注'}) as [keyof Camera,string][]).map(([key,name]) =>
              <Field title={name} key={key} wide={key==='model'||key==='note'}>{line(photo.camera[key],value => change(photo.id,{camera:{...photo.camera,[key]:value}}))}</Field>)}
          </div></details>
          <MomentCard photo={photo} photos={photos} change={clip=>change(photo.id,{clip})}/>
          <div className="photo-actions"><button className="subtle" type="button" onClick={() => move(photo.id,index-1)} disabled={index===0} aria-label="上移"><ArrowUp size={15}/></button>
            <button className="subtle" type="button" onClick={() => move(photo.id,index+1)} disabled={index===photos.length-1} aria-label="下移"><ArrowDown size={15}/></button>
            <button className="subtle danger" type="button" onClick={() => remove(photo.id)}><Trash2 size={14}/> 删除照片</button></div>
        </div>}
      </div>)}
    </div>
  </div>;
}

export function StoryPanel({ album, edit }: { album: Album; edit: Edit }) {
  const { story } = album;
  const dateTitles = album.theme === 'time-capsule' ? ['封存日期','启封日期']
    : album.theme === 'graduation-diploma' ? ['入学日期','颁发日期']
    : ['相伴起始日',album.theme === 'honor-certificate' ? '颁发日期' : '婚礼 / 纪念日'];
  const change = (patch: Partial<Story>) => edit(item => ({ ...item, story: { ...item.story,...patch } }));
  return <div>
    <div className="section-label"><h2>故事文字</h2></div>
    <div className="field-grid">
      <Field title="画册标题" wide>{line(story.title,value => change({title:value}),album.name)}</Field>
      <Field title="副标题" wide>{line(story.subtitle,value => change({subtitle:value}),'给这段回忆一个开篇')}</Field>
      <Field title="主角一">{line(story.nameA,value => change({nameA:value}),'姓名')}</Field>
      <Field title="主角二">{line(story.nameB,value => change({nameB:value}),'姓名')}</Field>
      <Field title="署名" wide>{line(story.signature,value => change({signature:value}),'留空时使用主角姓名')}</Field>
      <Field title={dateTitles[0]}>{line(story.startDate,value => change({startDate:value}),'','date')}</Field>
      <Field title={dateTitles[1]}>{line(story.eventDate,value => change({eventDate:value}),'','date')}</Field>
      <Field title="地点">{line(story.location,value => change({location:value}),'城市或场景')}</Field>
      <Field title="天气">{line(story.weather,value => change({weather:value}),'晴、微雨…')}</Field>
      <Field title="出发地">{line(story.from,value => change({from:value}),'旅行起点')}</Field>
      <Field title="目的地">{line(story.to,value => change({to:value}),'旅途终点')}</Field>
      <Field title="开篇寄语" wide>{block(story.intro,value => change({intro:value}),'故事从哪里开始？')}</Field>
      <Field title="落款情书 / 尾页结语" wide>{block(story.ending,value => change({ending:value}),'写下想留给下一次翻阅的话')}</Field>
    </div>
    <fieldset className="ceremony-fields">
      <legend>证书与仪式专属信息</legend>
      <p>适用于毕业证、荣誉证、黑胶与时光胶囊。</p>
      <div className="field-grid">
        <Field title="院校 / 机构" wide>{line(story.institution,value => change({institution:value}),'院校、颁发机构或唱片厂牌')}</Field>
        <Field title="专业 / 荣誉称号" wide>{line(story.honor,value => change({honor:value}),'院系专业、荣誉称号或证件副标')}</Field>
        <Field title="编号" wide>{line(story.serialNo,value => change({serialNo:value}),'证书、唱片或胶囊编号')}</Field>
      </div>
    </fieldset>
    <div className="editor-section"><Toggle label="开启纪念日彩蛋锁" value={story.lock} change={value => change({lock:value})}/>
      {story.lock && <div className="field-grid lock-fields">
        <Field title="纪念日密码" wide><input type="password" value={story.password} inputMode="numeric" maxLength={8} placeholder="4–8 位数字"
          onChange={event => change({password:event.target.value.replace(/\D/g,'').slice(0,8)})}/></Field>
        <Field title="解锁提示语" wide>{line(story.hint,value => change({hint:value}),'哪一天对你们最特别？')}</Field>
      </div>}
    </div>
  </div>;
}

export function MoodPanel({ album, edit, notify, themeAccent }: { album: Album; edit: Edit; notify: Notify; themeAccent: string }) {
  const { atmosphere } = album;
  const input = useRef<HTMLInputElement>(null);
  const [drop,setDrop] = useState(false);
  const cover = coverOf(album);
  const change = (patch: Partial<Atmosphere>) => edit(item => ({ ...item,atmosphere:{...item.atmosphere,...patch} }));
  async function addAudio(file?: File) {
    if (!file) return;
    try { const audio = await readAudio(file); change({ audio,audioName:file.name,music:'local' }); notify('已嵌入本地音频'); }
    catch (error) { notify(error instanceof Error ? error.message : '音频导入失败'); }
  }
  return <div>
    <div className="section-label"><h2>影像与声音</h2></div>
    <div className="editor-label"><CircleGauge size={14}/> 电影滤镜</div>
    <div className="filter-grid" aria-label="电影滤镜">
      {(Object.entries(filters) as [keyof typeof filters,readonly [string,string]][]).map(([key,[name,css]])=>
        <button type="button" key={key} aria-pressed={atmosphere.filter===key} onClick={() => change({filter:key})}>
          <span style={{filter:css}}>{cover && <img src={cover.thumb} alt=""/>}</span>{name}
        </button>)}
    </div>
    <div className="editor-section">
      <div className="editor-label"><Paintbrush size={14}/> 色彩与字体</div>
      <div className="accent-row"><Field title="强调色"><input type="color" value={atmosphere.accent || themeAccent} onChange={event => change({accent:event.target.value})}/></Field>
        <button type="button" className="subtle" disabled={!cover} onClick={() => cover && change({accent:cover.color})}>提取封面主色</button>
        {atmosphere.accent && <button className="icon-button" type="button" aria-label="恢复主题强调色" title="恢复主题强调色" onClick={() => change({accent:''})}><X size={14}/></button>}
      </div>
      <Field title="字体氛围"><select value={atmosphere.font} onChange={event => change({font:event.target.value as Atmosphere['font']})}>
        {Object.entries(fontNames).map(([key,name])=><option key={key} value={key}>{name}</option>)}
      </select></Field>
      <Toggle label="胶片颗粒" value={atmosphere.grain} change={value => change({grain:value})}/>
    </div>
    <div className="editor-section">
      <Field title="动态氛围特效"><select value={atmosphere.effect} onChange={event => change({effect:event.target.value as Atmosphere['effect']})}>
        {Object.entries(effects).map(([key,name])=><option key={key} value={key}>{name}</option>)}
      </select></Field>
      <Toggle label="显示电影放映按钮" value={atmosphere.slideshow} change={value => change({slideshow:value})}/>
    </div>
    <div className="editor-section">
      <div className="editor-label"><Music2 size={14}/> 背景音乐</div>
      <Field title="声景"><select value={atmosphere.music} onChange={event => change({music:event.target.value as Atmosphere['music']})}>
        <option value="off">静音</option>{Object.entries(scenes).map(([key,name])=><option key={key} value={key}>{name}</option>)}
        {atmosphere.audio && <option value="local">本地音乐</option>}
      </select></Field>
      <input ref={input} type="file" hidden accept=".mp3,.m4a,.ogg,.wav" onChange={event => { void addAudio(event.target.files?.[0]); event.target.value=''; }}/>
      <button type="button" className={'upload-zone sound-upload'+(drop?' over':'')} onClick={() => input.current?.click()}
        onDragOver={event => { event.preventDefault(); setDrop(true); }} onDragLeave={() => setDrop(false)}
        onDrop={event => { event.preventDefault(); setDrop(false); void addAudio(event.dataTransfer.files[0]); }}>
        {atmosphere.audio ? <AudioLines size={17}/> : <Upload size={17}/>}<span>{atmosphere.audioName || '拖入或选择本地音频'}</span>
        <small>MP3 / M4A / OGG / WAV</small></button>
      {atmosphere.audio && <button className="subtle" type="button" onClick={() => change({audio:'',audioName:'',music:atmosphere.music==='local'?'off':atmosphere.music})}><X size={14}/> 移除本地音频</button>}
      {atmosphere.music!=='off' && <p className="panel-note"><MapPin size={12}/> 点作品预览右下角的音符试听</p>}
    </div>
  </div>;
}
