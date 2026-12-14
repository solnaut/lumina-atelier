import { fillPhoto } from './photoWords';
import { blankAlbum, emptyCamera, emptyStory } from '../model';
import type { Album, ThemeId, Writing } from '../model';

type Words = {label:string;title:string;subtitle:string;intro:string;ending:string};
const say=(label:string,title:string,subtitle:string,intro:string,ending:string):Words=>({label,title,subtitle,intro,ending});

// These are invitations and captions, never invented names, events, dates or places.
// Only these four fields are projected. Names, notes and per-photo text are the author's.
const library:Record<ThemeId,readonly [Words,Words]>={
  'night-radio':[
    say('深夜来信','今晚，沿着灯走','这里是夜行电台。接下来，把频道交给路灯。','收听这一段路，不妨把脚步放轻。听，下一盏灯快亮了。','如果你也刚好在路上，这段夜色就送给你。晚安。'),
    say('城市录音','夜间采样','收录：灯、倒影、回程。','按下录音键。第一轨留给街口，第二轨不剪掉杂音。','最后一轨，静音。让眼睛多听几秒。'),
  ],
  'mist-notebook':[
    say('山中小信','在雾里慢一会儿','不急着看清，先留下一点轮廓。','要是山只肯露出一角，就从这一角开始。再近一点，看看脚边。','先不赶路了。把这一小块安静带回去。'),
    say('观察记录','一座山的三种距离','远望，靠近，停步。','观察方法：用眼睛量一次远近，再用指尖量一片光。','观测到此。空白的部分，留给下一次上山。'),
  ],
  'travel-passport':[
    say('寄给你','捎一段路给你','不用赶车，翻一页就到了。','这张票没有固定的座位。挑一个喜欢的角度，坐到窗边来。','写到这里，才发现最想寄给你的，是沿途那些不起眼的几分钟。'),
    say('漫游指南','不设终点的车票','沿线各站，凭好奇心下车。','使用须知：允许绕路，允许坐过站，也允许在喜欢的一站多留一会儿。','这张票不作废。想出发，翻回第一页。'),
  ],
  'field-atlas':[
    say('拾遗手记','路边的小收藏','没有带走什么，只按了几次快门。','我把目光停过的地方，按站收在这里。你可以从任何一页开始。','还有些东西装不进画册，比如风吹过来的方向。'),
    say('采集指南','沿途样本室','请挑一站，近看标本。','采集工具：眼睛一双。采集对象：那些差点擦肩而过的小事。','归档完成。欢迎回到任意一站，重新发现。'),
  ],
  'wedding-cinema':[
    say('写给我们','从此有了我们','有些时刻，照片比誓词记得更清楚。','我想把郑重的话放轻一点。往后每一个平常的日子，都算数。','许多次以后，再翻到这里，也请牵一下我的手。'),
    say('电影片头','两个人的长镜头','这一场，不喊停。','镜头往后退一点，让笑声、紧张和来不及摆好的手都入画。','片尾不打上「完」。下一场，照常过日子。'),
  ],
  'oriental-romance':[
    say('喜帖','良辰同赏','一笺写喜，两心相照。','请展此卷。把一日欢喜收进纸上，把长久的心意留在日常。','愿相看不厌，愿岁岁有话说。'),
    say('家常话','有喜，想告诉你','把最想说的，包进一个喜字里。','请慢慢翻，不必拘礼。这些画面里的欢喜，想分给你一点。','以后的团圆饭，记得把椅子往近处挪一挪。'),
  ],
  'photo-duet':[
    say('双声部','隔着一条细线','往左一点，往右一点。','两张照片之间，有些东西变了，有些还在原处。把分界线慢慢推过去看看。','线停在哪里都好。两边的时间，都值得留下。'),
    say('观察游戏','找一找，哪里不同','同一双眼睛，两次取景。','先并排看一会儿。再把照片叠起来，从边缘开始找。','最后一处不同，留给下一次翻看的人。'),
  ],
  'comic-studio':[
    say('小剧场','下一格会怎样','先别剧透，再看一格。','请入座。主角不必看镜头，停顿也可以是一句台词。','这一话就到这里。彩蛋呢？说不定在上一格。'),
    say('现场旁白','等一下，倒回去！','把一眨眼的工夫拆开看。','注意画面边上。故事有时不在正中间。','好了，现在把整篇摊开。看看是从哪一格开始好玩的。'),
  ],
  'polaroid-desk':[
    say('桌边便条','先别收桌子','把喜欢的几张摊开，挪到手边。','这儿不用按时间排。你先拿起哪一张，故事就从那里开始。','最喜欢的那张，留在桌上吧。'),
    say('收藏说明','一桌散装回忆','可移动，可翻面，请轻拿轻放。','编号仅供参考。重新摆放，说不定能拼出另一个故事。','收纳方式：不必整齐，找得到就好。'),
  ],
  'editorial-gallery':[
    say('私人展签','眼睛停过的地方','一场只为此刻开放的小展。','把周围的声音放低一点。哪一张先让你停下，就在那儿多站一会儿。','走到出口之前，不妨回头再看一眼。'),
    say('观展练习','留白也占一席','取景之外，还有余地。','先看颜色，再看轮廓。最后，把目光移向两幅作品之间。','请选一幅带在记忆里，不必说明理由。'),
  ],
  'film-darkroom':[
    say('显影札记','慢一点显影','别急着开灯。','让颜色一点一点浮出来。比起拍得准不准，我更在意当时为什么按下快门。','晾干了，收进纸袋。下次再看看，有没有新的发现。'),
    say('冲印单','保留整卷','不裁边，不跳格。','冲印要求：把不够完美的那几格也留下。按顺序看，才知道眼睛去过哪里。','取件提示：请连同底片和余温一起带走。'),
  ],
  'pocket-memory-os':[
    say('未读来信','口袋里有一封信','轻轻划开，收下这一点惦记。','写信有点郑重，发消息又太快。想了想，还是把照片放进来。','不用急着回。哪天想起，就来这里坐一坐。'),
    say('系统通知','已加入常用收藏','这条提醒，不会过期。','本次更新：给容易忘记的细节，留一个随时能打开的入口。','收藏已就位。下次打开，从喜欢的那一张开始。'),
  ],
  'kyoto-minimal':[
    say('随手一页','今天，慢一点','让目光在空白处歇一歇。','没想好写什么。看了一会儿，觉得这一页就这样也很好。','合上之前，再安静一会儿。'),
    say('短诗','风经过页边','一页光，一页静。','近处有细微的纹理。远处，留出一行空。','轻轻翻过。别惊动纸里的风。'),
  ],
  'vintage-gazette':[
    say('特刊社论','值得登报的小事','今日头条，留给平凡时刻。','本刊决定：把通常登不上头版的细枝末节，郑重地印在这里。','截稿时，仍有许多值得记录的小事正在发生。'),
    say('街头号外','号外！请看这一页','限量发行，欢迎传阅。','不必从头读起。先挑一张让你好奇的照片，点开看个究竟。','下期见。若有新鲜事，记得留个位置。'),
  ],
  'graduation-diploma':[
    say('同窗寄语','下课以后，别走太快','这一页，送给并肩走过的日子。','有些告别说起来很短，倒是路上那些闲话，想再听上一遍。','愿你去到更大的地方，仍有兴致说起今天。'),
    say('最后一课','毕业前的最后一道题','题目：你会留下哪一张？','本题没有标准答案。请从相册里，选出你最想带进下一段生活的画面。','交卷之后，记得常联系。'),
  ],
  'vinyl-record':[
    say('唱片内页','把记忆放到唱针下','每张照片，占一条音轨。','听歌时，总有一个小节想倒回去。翻照片的时候也一样。','转到最后一圈，让那一点沙沙声再留几秒。'),
    say('点播台','请从喜欢的那首开始','顺序随意，允许单曲循环。','今天不报歌名。用眼睛选一首，看看会想起什么。','感谢点播。还想再听一遍，就把唱针放回去。'),
  ],
  'magic-book':[
    say('扉页题记','把光夹进书里','请从页角，轻轻翻起。','有些故事放在抽屉里会忘。于是装订起来，等一双愿意慢慢翻的手。','这本书没有最后一页。下次想起，再添一张。'),
    say('借阅卡','一本可以反复借的书','归还日期：随你。','借阅约定：可以跳着读，可以回看，也可以在某一页停很久。','请把书签夹在你最喜欢的那页。'),
  ],
  'holo-collector':[
    say('开包仪式','拆开这一包光','先选一张，再看看背面。','每张卡只收藏一个瞬间。倾斜一下，让藏在边角的光跑出来。','最稀有的是哪一张，只有你知道。'),
    say('交换邀请','这张我想留着','不按稀有度，按舍不得的程度。','如果只能带走一张，你会选哪一张？先别回答，再翻一面。','想了想，这一套还是不拆散了。'),
  ],
  'time-capsule':[
    say('未来来信','给以后打开的人','不知你看到这里时，会先想起什么。','有些画面现在普通得很。想把它们交给时间，看看以后读起来是什么滋味。','读到这里，替现在的我向那时的你问个好。'),
    say('封存记录','这一刻，暂存','把此刻装好，留待重读。','封存内容：几段目光，一点心情，以及尚未写完的部分。','启封以后，欢迎补记一条新的感想。'),
  ],
  'orbit-3d':[
    say('星图','让照片绕一圈','顺着光，慢慢转。','每个瞬间都有自己的轨道。试着换个角度，看它们怎么相遇。','绕了一圈，还是会认出最初的那束光。'),
    say('展台','转到正面来','现在，轮到这一张。','不设置固定起点。让手指决定下一张照片出现的方向。','下一次，从另一边开始转。'),
  ],
  'honor-certificate':[
    say('致意','值得郑重记下','向每一点付出致意。','很多努力不在镜头里。把这里留给一路走来的每一步。','愿你记得走过的路，也期待接下来的路。'),
    say('庆祝','给自己一阵掌声','今天，认真庆祝一下。','暂时把下一件要忙的事放在一边。先看看，自己已经走了多远。','庆祝完了，也请好好休息。'),
  ],
};

export const freshAlbum=(theme:ThemeId='wedding-cinema'):Album=>({
  ...blankAlbum(),theme,writing:{mode:'template',voice:0},
});
export const templateWords=(theme:ThemeId,voice:0|1)=>library[theme][voice];
export const currentWriting=(album:Album):Writing=>album.writing??{mode:'manual',voice:0};
const draftKeys=['title','subtitle','intro','ending'] as const;
export const hasDraft=(album:Album)=>draftKeys.some(key=>album.story[key].length>0);
function withWords(album:Album){
  const {title,subtitle,intro,ending}=templateWords(album.theme,currentWriting(album).voice);
  const voice=currentWriting(album).voice;
  return {...album,story:{...album.story,title,subtitle,intro,ending},
    photos:album.photos.map((photo,i)=>fillPhoto(album,photo,i,voice))};
}
export function startFromWords(album:Album):Album{
  return {...withWords(album),writing:{...currentWriting(album),mode:'manual'}};
}
export function displayAlbum(album:Album):Album{
  const {mode}=currentWriting(album);
  if(mode==='manual') return album;
  if(mode==='template') return withWords(album);
  // Strip at the source, not just in CSS: data for the viewer and slides is also shared.
  // Keep the lock, clip identity, photo order and content; no draft, filename or EXIF text.
  const {lock,password}=album.story;
  const stops=new Map<string,number>();
  return {...album,name:'拾光画册',hideCopy:true,story:{...emptyStory,lock,password},
    photos:album.photos.map(photo=>{
      const key=photo.place.trim();
      if(!stops.has(key))stops.set(key,stops.size+1);
      const place=album.theme==='field-atlas'?'第 '+stops.get(key)+' 站':'';
      return {...photo,title:'',date:'',place,caption:'',secret:'',camera:{...emptyCamera}};
    })};
}
