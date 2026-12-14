import { useEffect, useState } from 'react';
import { ArrowRight, Check, Music2, Paintbrush, Settings2, Type } from 'lucide-react';
import type { Album, Writing } from '../model';
import { themeMap } from '../templates';
import { currentWriting, hasDraft, startFromWords, templateWords } from '../utils/writing';
import { MoodPanel, StoryPanel, MusicPanel } from './Editors';

type Edit=(update:(album:Album)=>Album)=>void;
type Props={album:Album;edit:Edit;notify:(message:string)=>void;fork:(album:Album)=>Promise<void>};
const modes={template:'模板文案',manual:'自己写',none:'不显示文字'} as const;
const tools=[
  ['words','文案',Type],['music','音乐',Music2],['look','画面',Paintbrush],['more','更多',Settings2],
] as const;

function WritingPanel({album,edit,notify,fork}:Props){
  const {mode,voice}=currentWriting(album);
  const [busy,setBusy]=useState(false);
  const words=templateWords(album.theme,voice);
  const draft=hasDraft(album);
  const change=(patch:Partial<Writing>)=>edit(item=>({...item,writing:{...currentWriting(item),...patch}}));
  async function begin(){
    if(!draft){edit(startFromWords);return}
    setBusy(true);
    try{await fork(startFromWords(album))}
    catch(reason){notify(reason instanceof Error?reason.message:'无法另存，原稿保留在当前作品。')}
    finally{setBusy(false)}
  }
  return <div className="writing-panel">
    <div className="writing-modes" role="group" aria-label="文字方式">
      {(Object.keys(modes) as Writing['mode'][]).map(id=><button key={id} type="button" data-writing={id}
        aria-pressed={mode===id} onClick={()=>change({mode:id})}>{modes[id]}</button>)}
    </div>
    {mode==='template'?<>
      <div className="voice-list" role="group" aria-label={themeMap[album.theme].title+'的两种写法'}>
        {([0,1] as const).map(index=>{
          const item=templateWords(album.theme,index);
          return <button type="button" key={index} data-voice={index} aria-pressed={index===voice} onClick={()=>change({voice:index})}>
            <span>{item.label}{index===voice&&<Check size={16} aria-label="已套用"/>}</span>
            <strong>{item.title}</strong><small>{item.subtitle}</small>
          </button>;
        })}
      </div>
      <details className="voice-details"><summary>读开篇和结尾</summary><p>{words.intro}</p><p>{words.ending}</p></details>
      <button type="button" className="secondary write-from" onClick={()=>void begin()} disabled={busy}>
        {draft?'保留原稿，另存后改':'用这版接着写'}<ArrowRight size={15}/>
      </button>
      <p className="finish-note">{draft?'切回「自己写」就能找回原稿。':'切换文案不会改动单张配文、姓名或署名。'}</p>
    </>:mode==='manual'?<>
      <p className="finish-note">每一项都可以留空。单张配文在「传照片」里改。</p>
      <StoryPanel album={album} edit={edit} section="words"/>
    </>:<div className="quiet-card">
      <strong>让照片自己说话</strong>
      <p>成品不显示标题、配文、落款或拍摄信息，保留翻页等操作。草稿仍在，切回来就能继续编辑。</p>
      {album.story.lock&&<p>彩蛋锁仍生效，解锁提示语也会隐藏。</p>}
    </div>}
  </div>;
}

export function FinishingPanel(props:Props){
  const {album,edit,notify}=props;
  const [tool,setTool]=useState<typeof tools[number][0]>('words');
  const [narrow,setNarrow]=useState(()=>window.matchMedia('(max-width:740px) and (min-height:541px), (max-width:599px)').matches);
  const [expanded,setExpanded]=useState(false);
  useEffect(()=>{
    const query=window.matchMedia('(max-width:740px) and (min-height:541px), (max-width:599px)');
    const update=()=>setNarrow(query.matches);
    query.addEventListener('change',update);
    return ()=>query.removeEventListener('change',update);
  },[]);
  const open=!narrow||expanded;
  return <div className="finish-panel" data-expanded={open}>
    <div className="finish-tools" role="group" aria-label="成品微调">
      {tools.map(([id,name,Icon])=><button type="button" key={id} data-tool={id} aria-pressed={open&&tool===id} aria-expanded={narrow?open&&tool===id:undefined}
        aria-label={name} onClick={()=>{setTool(id);setExpanded(!expanded||tool!==id)}}><Icon size={16}/><span>{name}</span>
        {(id==='music'&&album.atmosphere.music!=='off'||id==='more'&&album.story.lock)&&<i aria-hidden="true"/>}
      </button>)}
    </div>
    {open&&<div className="editor-scroll finishing-scroll" key={tool}>
      {tool==='words'&&<WritingPanel {...props}/>}
      {tool==='music'&&<MusicPanel album={album} edit={edit} notify={notify}/>}
      {tool==='look'&&<MoodPanel album={album} edit={edit} themeAccent={themeMap[album.theme].accent}/>}
      {tool==='more'&&<StoryPanel album={album} edit={edit} section="details"/>}
    </div>}
  </div>;
}
