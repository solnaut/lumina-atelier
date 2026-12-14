import type { Album, Photo, ThemeId } from '../model';

// Short sets breathe: one line at the opening, midpoint and ending, not a repeated
// slogan under every frame. These describe how to read the photographs, not EXIF.
type Beat=readonly [unit:string,opening:string,turn:string,close:string];
const notes:Record<ThemeId,readonly [Beat,Beat]>={
  'night-radio':[
    ['夜信','把音量调小，听夜色靠近。','这一段，留给慢半拍的心事。','晚安，愿回去的路还亮着。'],
    ['音轨','开始采样。','这几秒，保留环境声。','渐弱，留一点底噪。']],
  'mist-notebook':[
    ['山间一页','让眼睛慢慢适应远处。','靠近看，微小也有层次。','走到这里，停一会儿吧。'],
    ['观察点','从画面最远的地方开始。','把视线移到近处。','记录到此，不急着下结论。']],
  'travel-passport':[
    ['沿途','给你留了一个靠窗的位置。','这一站，想多待两分钟。','到站之前，再回头看一眼。'],
    ['停靠','检票完毕，请随意就座。','本次停靠，不限时。','下一站，由你决定。']],
  'field-atlas':[
    ['拾遗','从这里，捡到第一小片记忆。','有些细节，要第二眼才看见。','这一件，也想带给你。'],
    ['样本','观察范围：取景框之内。','请靠近，查看细部。','本次采集，收在这一页。']],
  'wedding-cinema':[
    ['心动','这一个瞬间，想留久一点。','不说话的时候，也听得见你。','往后的每一天，都请多关照。'],
    ['镜头','开场，先别看镜头。','这里不剪，慢慢来。','镜头停下，生活继续。']],
  'oriental-romance':[
    ['喜笺','启卷，见喜。','一帧一念，皆是珍重。','愿有情人，长相看。'],
    ['喜事','这一份，先送给你。','好日子，想多看几眼。','有空常来，一起吃饭。']],
  'comic-studio':[
    ['分镜','嘘，好像有什么要发生。','等等，刚才那一格呢？','咔！这一格先留着。'],
    ['现场','准备好了吗？','暂停！再看一眼这里。','好了，这回看清了。']],
  'photo-duet':[
    ['光影','你先看这一边。','慢慢推过那条线。','合起来，才是一整段时间。'],
    ['取景','请记住第一眼。','从边缘往里找。','找到最小的不同了吗？']],
  'polaroid-desk':[
    ['便条','想把这一张放在最上面。','挪一挪，离我近一点。','好，就摆在这里。'],
    ['藏品','轻拿轻放。','可与旁边一张交换位置。','本件适合长期收藏。']],
  'editorial-gallery':[
    ['展签','先让目光在这里落脚。','换个距离，颜色也会变。','离开前，记一下这幅的样子。'],
    ['练习','第一眼，你注意到什么？','试着忽略画面中心。','闭上眼睛，还记得哪种颜色？']],
  'film-darkroom':[
    ['底片','显影从最浅的一层开始。','别急着评判这一格。','晾在这里，等光慢慢干。'],
    ['片格','起片位置。','保留原有颗粒。','最后一格，请勿裁切。']],
  'pocket-memory-os':[
    ['来信','点开这一封，算我来过。','这句先悄悄夹在中间。','看到这里，记得照顾好自己。'],
    ['收藏','新增了一条收藏。','这一条，稍后再看也不迟。','已读，仍然保留。']],
  'kyoto-minimal':[
    ['随记','这一页，想翻得慢些。','停笔，留一点空。','今天就到这里。'],
    ['短句','光落在纸上。','风，经过一行空白。','余下的，轻轻合上。']],
  'vintage-gazette':[
    ['专栏','今天，让这一幕上头版。','再看一眼，细节里也有新闻。','谨以此页，作为本期结语。'],
    ['快讯','号外，第一张到了！','临时加印一则。','截稿，明天见。']],
  'graduation-diploma':[
    ['留念','这页留给最初的好奇。','有些日子，一起过才好。','再见面时，还坐在一起吧。'],
    ['题目','请选出最想重来的一刻。','附加题：还记得当时的心情吗？','本卷到此，下一页自由作答。']],
  'vinyl-record':[
    ['唱片内页','从这里，放下唱针。','这一小节，想再听一次。','停在最后一点余音里。'],
    ['点播','第一首，送给此刻。','这一首适合循环。','最后一首，留给你。']],
  'magic-book':[
    ['插页','书从这里打开。','忘了页码也不要紧。','把这页轻轻折个角吧。'],
    ['借阅记','从第一页借走一束光。','此页可反复借阅。','请把喜欢的那一页留在心里。']],
  'holo-collector':[
    ['闪卡','这是开包的第一张。','换个角度，看看那一点亮。','让它们一起闪一会儿。'],
    ['交换单','这一张，要不要交换？','有点舍不得了。','决定了，还是留下。']],
  'time-capsule':[
    ['存给以后','许久以后，你会认出这里吗？','这一刻，想请你替我记着。','很高兴，我们又见面了。'],
    ['存档','开始封存。','记录一段容易忘记的细节。','本次存档，待下次读取。']],
  'orbit-3d':[
    ['星轨','第一束光，从这里来。','转一转，换个角度。','又绕回了原点。'],
    ['展位','让第一张转到正面。','请在这里稍停。','本轮展示结束。']],
  'honor-certificate':[
    ['记下','致迈出的第一步。','致不声不响的坚持。','致到达这里的你。'],
    ['庆祝','鼓掌，从这里开始。','再给自己一点时间。','今天，值得好好庆祝。']],
};

export function photoWords(album:Album,index:number,voice:0|1){
  const [unit,first,turn,last]=notes[album.theme][voice];
  const n=album.photos.length;
  return {
    title:unit+' '+String(index+1).padStart(2,'0'),
    caption:index===0?first:index===n-1?last:index===Math.floor(n/2)?turn:'',
  };
}
export function fillPhoto(album:Album,photo:Photo,index:number,voice:0|1):Photo{
  const fallback=photoWords(album,index,voice);
  return {...photo,
    ...(photo.suggestedTitle===true||(!photo.title&&photo.suggestedTitle!==false)?{title:fallback.title,suggestedTitle:true}:{}),
    ...(photo.suggestedCaption===true||(!photo.caption&&photo.suggestedCaption!==false)?{caption:fallback.caption,suggestedCaption:true}:{})};
}
