import type { ThemeId } from '../model';
import type { SampleScene } from './filmFrames';

// Shot cards are intentionally keyed to each edited picture sequence, not an arbitrary album.
type Card=[heading:string,kind:NonNullable<SampleScene['kind']>,seconds:number,line:string,x:number,y:number];
export const filmScripts:Partial<Record<ThemeId,{title:string;closing:string;shots:Card[]}>>={
  'night-radio': { title:"新宿，听见请回答", closing:"「听见了。开头那两下，是你吧？」", shots:[
    ["红灯亮了","chapter",3,"嗒、嗒。这里是新宿，听见请回答。",0.66,0.6],
    ["上下两拍","detail",3.25,"桥上的车先起拍，桥下的鞋跟接住了。",0.53,0.58],
    ["一条蓝线","reveal",2.6,"调小车声。沿着蓝灯，往里听。",0.52,0.55],
    ["灯笼下","spread",3.35,"这一声笑，想原样留给你。",0.56,0.47],
    ["站台留白","chapter",3.85,"先别说话。风比车早到。",0.68,0.5],
    ["黄色声轨","reveal",4.05,"今晚的点歌，是两列车擦肩。",0.52,0.49],
  ] },
  'mist-notebook': { title:"雾里量山", closing:"看得最近的地方，我停得最久。", shots:[
    ["山脊上的路","reveal",3.7,"顺着右手边的路，目光先到了雪线。",0.47,0.49],
    ["花丛里的弯","chapter",3.25,"走到这道弯，被几朵紫花拦住。",0.48,0.57],
    ["山腰起雾","detail",3.55,"一层、两层。第三道山脊藏进雾里。",0.47,0.53],
    ["一张小网","spread",4.65,"顺着一滴露水，读完了一整张网。",0.42,0.51],
    ["林间漏光","chapter",3.65,"停一会儿。光从树干之间漏下来。",0.72,0.47],
    ["峰顶的余光","reveal",4.2,"再抬眼，天边只剩下一线橙。",0.5,0.37],
  ] },
  'wedding-cinema': { title:"在掌声之前", closing:"下次牵手，还是这条路。", shots:[
    ["留一条路","chapter",3.5,"椅子很直，我却总往你那边偏。",0.54,0.42],
    ["花束有点重","detail",2.8,"把花换到左手，右手留给你。",0.48,0.35],
    ["掌心","spread",4.1,"两枚戒指轻轻一碰。只有我们听见。",0.54,0.57],
    ["偷偷绕远","reveal",3.6,"掌声还没停，你就拉我绕了个远。",0.76,0.6],
    ["长桌尽头","chapter",4,"「趁没人，先分个面包吧？」",0.5,0.52],
  ] },
  'pocket-memory-os': { title:"雨停了再走", closing:"「好。」", shots:[
    ["下雨了","chapter",2.8,"带伞没？我正好顺路。",0.36,0.48],
    ["靠窗第二桌","detail",3.3,"你家在反方向吧？我给你留了座。",0.45,0.56],
    ["碰个杯","reveal",3.1,"好吧。其实想跟你喝杯咖啡。",0.5,0.47],
    ["最后一个牛角包","spread",2.7,"掰一半给我。酥的那头归我。",0.5,0.42],
    ["雨停了","reveal",4.2,"空出来的手，能给我牵一下吗？",0.54,0.57],
  ] },
  'polaroid-desk': { title:"错过那班黄电车", closing:"回去的上坡，我们等到了车。", shots:[
    ["差了三步","reveal",3.1,"按下快门时，车开走了。",0.45,0.6],
    ["桃子色的门牌","chapter",2.8,"记住这扇门，回来往左拐。",0.42,0.51],
    ["肉桂多一点","detail",3,"你咬掉酥边，圆心还烫着。",0.46,0.51],
    ["别回头","spread",3.9,"你问屋顶拍清没。我对焦的是你。",0.47,0.5],
    ["桥下的蓝","chapter",3.5,"等到桥下的蓝，一寸寸暗下去。",0.5,0.54],
  ] },
  'travel-passport': { title:"这张票坐到海边", closing:"那一格，正好画下一整条海岸线。", shots:[
    ["出发，蓝屋顶","chapter",3.3,"站前的蓝屋顶，来不及画完。",0.42,0.32],
    ["有个空位","detail",3.1,"谁先看见海，谁就敲一下窗。",0.54,0.49],
    ["到站后往海边走","reveal",3.45,"咚，咚。原来海有这么多种蓝。",0.54,0.47],
    ["走到对岸","spread",4.05,"回头看，沙滩已经细成一条线。",0.43,0.48],
    ["再等一班车","reveal",3.9,"等太阳彻底落下去，再赶下一班。",0.53,0.57],
  ] },
  'kyoto-minimal': { title:"水边，枫叶慢慢红", closing:"四月的叶子，刚好盖住秋天的池塘。", shots:[
    ["青枫","chapter",3.1,"下雨了。最细的枝条探到水面。",0.37,0.4],
    ["盛水","detail",3.25,"石头凹下去的地方，盛着一汪天。",0.47,0.53],
    ["初红","spread",3.6,"瀑布还是白的，树已先红了。",0.74,0.37],
    ["倒影","reveal",3.95,"风一停，红叶在水里又长了一遍。",0.48,0.57],
  ] },
  'editorial-gallery': { title:"莫奈的时钟", closing:"这座钟，走过了几个季节？", shots:[
    ["夏末，影子还很长","chapter",3.8,"先看草地上那条长长的影子。",0.47,0.57],
    ["秋日将尽","detail",3.4,"房子淡了，麦垛还裹着一层暖红。",0.68,0.48],
    ["雪后的阴天","spread",4.15,"一夜之间，雪盖住了另一座。",0.32,0.45],
    ["日落，雪地泛蓝","reveal",4,"蓝色从远山走到了麦垛脚下。",0.43,0.53],
  ] },
  'magic-book': { title:"口袋里的海", closing:"海没有跟来。口袋里只剩潮声。", shots:[
    ["菊石的暗门","chapter",3.3,"沿着壳里的旋梯，我听见海。",0.51,0.49],
    ["一颗星指五条路","spread",3.7,"海星指了五条路。我挑了朝月亮的。",0.5,0.5],
    ["借一把水母伞","detail",3.3,"透明的伞开合，托着船浮上去。",0.42,0.49],
    ["水面下的烟花","reveal",3.8,"水面下的烟花，一点声音也没有。",0.5,0.5],
  ] },
  'vintage-gazette': { title:"电报里少了两秒", closing:"哪两秒，落在了电报线上？", shots:[
    ["自行车铺的后间","chapter",3.5,"从自行车铺后间的一把锉刀开始。",0.37,0.46],
    ["一扇敞开的棚门","spread",3.8,"六年后，棚门里躺着整面机翼。",0.5,0.52],
    ["离地的十二秒","reveal",3.5,"弟弟离地十二秒。哥哥在右边跑。",0.56,0.54],
    ["请看圈里的 57","detail",4.4,"第四次飞了五十九秒。电报写着五十七。",0.54,0.59],
  ] },
  'field-atlas': { title:"黄石的两种白", closing:"一处的白在升起，一处的白在落下。", shots:[
    ["一圈橙边","chapter",3.4,"先找橙色的边，再看水往哪儿走。",0.49,0.42],
    ["热气升起来","detail",3.15,"蒸汽升起来，擦掉了半排树。",0.49,0.37],
    ["云压得很低","reveal",3.6,"山坡上那几粒深色的点在慢慢移动。",0.51,0.82],
    ["雪落在角尖旁","detail",3.7,"它转过头。白雪已经落了一背。",0.61,0.44],
  ] },
  'film-darkroom': { title:"机车库里的一束光", closing:"最后一点光，停在他的镜片上。", shots:[
    ["蒸汽里的蓝","chapter",3.4,"白汽挤出一小片蓝天。",0.54,0.39],
    ["斜过来的绿光","reveal",3.2,"高窗漏下绿光，右下角亮起火苗。",0.64,0.58],
    ["摘下面罩","spread",3.7,"面罩摘下来，脸和手从暗里浮出。",0.5,0.38],
    ["一副圆眼镜","detail",3.8,"再靠近一点，看洛根的眼镜。",0.49,0.44],
  ] },
  'photo-duet': { title:"等山换一束光", closing:"还是这座山，换了另一束光。", shots:[
    ["光还在山尖","reveal",3.3,"天快黑了，远处还留着一抹粉。",0.5,0.44],
    ["光爬上了崖壁","detail",3.35,"橙色爬上左边的峭壁。",0.35,0.45],
    ["云在头顶","chapter",3.25,"云在头顶。深谷就在脚下。",0.5,0.46],
    ["云在脚下","spread",3.8,"云把深谷填满，右边多出一个人。",0.83,0.43],
  ] },
  'comic-studio': { title:"谁偷了我的午饭？", closing:"「可我一共就埋了一颗！」", shots:[
    ["报案","reveal",3,"「谁看见我埋的榛子了？」",0.6,0.33],
    ["探头","detail",2.5,"「嘘！那边有动静。」",0.48,0.46],
    ["沙沙沙","chapter",2.8,"「看我干吗？我在梳毛！」",0.31,0.35],
    ["咔嚓！","spread",3.2,"「我、我就尝了一颗……」",0.66,0.47],
  ] },
  'vinyl-record': { title:"请把这次笑场留下", closing:"后来，我总比你早半拍笑出来。", shots:[
    ["起拍","reveal",2.9,"你拨了两下弦，朝我点点头。",0.54,0.5],
    ["破功","detail",3.3,"唱到我的名字，你笑出了声。",0.51,0.46],
    ["回放","chapter",3.3,"「剪掉吗？」我俩一起摇头。",0.5,0.53],
    ["落针","spread",3.5,"唱针一落，我就开始等那声笑。",0.41,0.46],
  ] },
  'holo-collector': { title:"星云图鉴：第一套", closing:"再翻一张，夜空还没有边。", shots:[
    ["螺旋星云 · 虹膜","reveal",3,"虹膜边缘，红色的尾巴向外散开。",0.42,0.48],
    ["环状星云 · 山茶","detail",3.2,"亮环外，藏着一层淡淡的花瓣。",0.5,0.49],
    ["三叶星云 · 火种","chapter",3.2,"金色的云里，新星正悄悄诞生。",0.58,0.64],
    ["蜘蛛星云 · 丝网","spread",3.5,"蓝色的网，兜住一团炽热的红。",0.33,0.6],
  ] },
  'time-capsule': { title:"十年后，再冲这一卷", closing:"明天还走老路吗？", shots:[
    ["那台旧相机","reveal",3.2,"那年夏天，我们封好最后一卷。",0.45,0.4],
    ["开盒","detail",3,"十年到了。今天，拆盒冲洗。",0.54,0.49],
    ["倒数第二张","chapter",3.3,"倒数第二张，你的车停在林子里。",0.54,0.44],
    ["最后一张","spread",3.8,"最后一张，是你在湖边等我。",0.35,0.47],
  ] },
  'graduation-diploma': { title:"绕远一点，好吗", closing:"说好明天见。第二天，我们都来了。", shots:[
    ["别急着摘帽子","reveal",3.45,"流苏扫到鼻尖。我知道，是你。",0.42,0.79],
    ["再绕圆顶一圈","chapter",3.4,"又到圆顶。你故意把地图拿反。",0.5,0.46],
    ["第七朵花","spread",4.15,"我数到第七朵，听见你也在数。",0.5,0.37],
    ["十分钟的路","detail",3.75,"十分钟的路，今天走了三遍。",0.5,0.56],
  ] },
  'oriental-romance': { title:"喜轿过门", closing:"门里门外，喜字成双。", shots:[
    ["上妆","chapter",3.45,"理好衣襟，别让绣线勾住流苏。",0.49,0.39],
    ["迎亲","reveal",3.35,"人还没到，鼓点先转过街角。",0.56,0.33],
    ["落轿","detail",3.6,"帘子掀起半边。双手还放在膝上。",0.38,0.49],
    ["成双","spread",3.9,"门边一个囍。红柱那头，还有一个。",0.24,0.51],
  ] },
};

// Keep credit lines in the rendered picture as well as the off-screen source list.
export type FilmCredit={work:string;source:string};
export const filmCredits:Partial<Record<ThemeId,FilmCredit[]>>={
  'graduation-diploma': [
    { work:"01   Ninara  /  Oxford University, UK", source:"https://www.flickr.com/photos/ninara/2954025965/" },
    { work:"02   Becks  /  Radcliffe Camera Oxford", source:"https://www.flickr.com/photos/littlemisspurps/7057966979/" },
    { work:"03   veggiefrog  /  Bodleian Library - Divinity College", source:"https://www.flickr.com/photos/72139255@N00/2124556945/" },
    { work:"04   Ninara  /  Oxford University, UK", source:"https://www.flickr.com/photos/ninara/1475318105/" },
  ],
  'oriental-romance': [
    { work:"03   kanegen  /  Traditional Chinese wedding ceremony", source:"https://commons.wikimedia.org/wiki/File:Traditional_Chinese_wedding_ceremony.jpg" },
    { work:"04   kanegen  /  故宮/Forbidden City/故宫", source:"https://commons.wikimedia.org/wiki/File:Forbidden_City_art_collection_pic_6.jpg" },
  ],
  'polaroid-desk': [
    { work:"03   Bex Walton  /  Pastéis de Nata from Manteigaria", source:"https://commons.wikimedia.org/wiki/File:Past%C3%A9is_de_Nata_from_Manteigaria_%2822355379442%29.jpg" },
  ],
};
