/* 大根の品種データと抽選。ゲーム（ブラウザ）とサーバー（Cloudflare Workers）の両方で使う */
/* ---- 個体生成 ---- */
/* 文字列から決まる乱数：同じ名前なら必ず同じ大根が生える */
export function hashStr(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19}return h>>>0}
export function seeded(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const SH1=['練馬','三浦','青首','聖護院','白峰','雪見','霜月','冬晴','守口','亀戸','大蔵','辛味'];
export const SH2=['山','錦','海','富士','龍','嵐','丸','花','颯','鳳'];
/* ---- 品種：出現の重み・レア度・形と色 ---- */
export const TIER={B:['ざんねん','tb'],N:['',''],R:['レア','tr'],SR:['超レア','tsr'],SSR:['激レア','r2']};
export const VARIETIES=[
  {id:'aokubi',n:'青首大根',e:'Green-neck Daikon',t:'N',w:220,g:()=>{}},
  {id:'shirokubi',n:'白首大根',e:'White-neck Daikon',t:'N',w:55,g:d=>{d.neck=0}},
  {id:'debu',n:'ぽっちゃり大根',e:'Chubby Daikon',t:'N',w:50,g:(d,r)=>{d.len=r(1.7,2.2);d.thick=r(.68,.8)}},
  {id:'nemuri',n:'ねむり大根',e:'Sleepy Daikon',t:'N',w:45,g:d=>{d.sleepy=true}},
  {id:'doronko',n:'泥んこ大根',e:'Muddy Daikon',t:'N',w:45,g:d=>{d.pattern='dirt'}},
  {id:'nerima',n:'練馬大根',e:'Nerima Daikon',t:'N',w:90,g:(d,r)=>{d.len=r(2.6,3.2);d.thick=r(.32,.44);d.shape='taper';d.neck=.2}},
  {id:'miura',n:'三浦大根',e:'Miura Daikon',t:'N',w:80,g:(d,r)=>{d.len=r(2,2.6);d.thick=r(.56,.7);d.shape='bulge';d.neck=.2}},
  {id:'mini',n:'ミニ大根',e:'Mini Daikon',t:'N',w:70,g:(d,r)=>{d.len=r(1.15,1.5);d.thick=r(.28,.38)}},
  {id:'magari',n:'ひねくれ大根',e:'Crooked Daikon',t:'N',w:70,g:(d,r,rnd)=>{d.bend=(rnd()<.5?-1:1)*r(.7,1)}},
  {id:'chigire',n:'ちぎれ大根',e:'Broken Daikon',t:'B',w:60,g:d=>{d.broken=true;d.len*=.5}},
  {id:'happa',n:'葉っぱだけ',e:'Just Leaves',t:'B',w:30,g:d=>{d.leafOnly=true;d.len=.3;d.thick=.15}},
  {id:'shinabi',n:'しなびた大根',e:'Wilted Daikon',t:'B',w:30,g:(d,r)=>{d.wrinkle=true;d.dense=r(.65,.75);d.skin=0xd9c9a0;d.droop=true}},
  {id:'shogoin',n:'聖護院大根',e:'Shogoin Daikon',t:'R',w:50,g:(d,r)=>{d.len=r(1.25,1.5);d.thick=r(.62,.78);d.shape='round';d.bend*=.2}},
  {id:'beni',n:'紅大根',e:'Red Daikon',t:'R',w:40,g:d=>{d.skin=0xd8364a;d.neck=.25}},
  {id:'murasaki',n:'紫大根',e:'Purple Daikon',t:'R',w:35,g:d=>{d.skin=0x7d3fa0;d.neck=.2}},
  {id:'futamata',n:'二股大根',e:'Two-legged Daikon',t:'R',w:40,g:d=>{d.legs=2}},
  {id:'mojya',n:'もじゃもじゃ大根',e:'Hairy Daikon',t:'R',w:30,g:d=>{d.roots=45}},
  {id:'nejire',n:'ねじれ大根',e:'Twisted Daikon',t:'R',w:30,g:(d,r)=>{d.twist=r(.1,.17)}},
  {id:'kobu',n:'こぶ大根',e:'Bumpy Daikon',t:'R',w:25,g:d=>{d.bumps=true}},
  {id:'futago',n:'双子大根',e:'Twin Daikon',t:'R',w:22,g:d=>{d.twin=true;d.wide=1.45}},
  {id:'buchi',n:'ぶち大根',e:'Spotted Daikon',t:'R',w:25,g:d=>{d.pattern='spots'}},
  {id:'shima',n:'しましま大根',e:'Striped Daikon',t:'R',w:25,g:d=>{d.pattern='stripes'}},
  {id:'kouhaku',n:'紅白大根',e:'Red-and-White Daikon',t:'R',w:22,g:d=>{d.pattern='kouhaku';d.luck=.12}},
  {id:'yukishita',n:'雪下大根',e:'Snow Daikon',t:'R',w:22,g:d=>{d.snow=true;d.neck=.3}},
  {id:'ooba',n:'大葉っぱ大根',e:'Big-leaf Daikon',t:'R',w:22,g:d=>{d.bigLeaf=true}},
  {id:'kuro',n:'黒大根',e:'Black Daikon',t:'SR',w:15,g:(d,r)=>{d.skin=0x2c2622;d.dense=r(1.15,1.3);d.neck=0}},
  {id:'moriguchi',n:'守口大根',e:'Moriguchi Daikon',t:'SR',w:15,g:(d,r)=>{d.len=r(3.6,4.3);d.thick=r(.24,.32);d.shape='taper';d.neck=.15;d.root=.6}},
  {id:'sakurajima',n:'桜島大根',e:'Sakurajima Daikon',t:'SR',w:12,g:(d,r)=>{d.len=r(1.4,1.75);d.thick=r(.82,1);d.shape='round';d.bend*=.2}},
  {id:'hana',n:'花咲き大根',e:'Flowering Daikon',t:'SR',w:12,g:d=>{d.flower=true}},
  {id:'ojisan',n:'おじさん大根',e:'Old Man Daikon',t:'SR',w:10,g:d=>{d.mustache=true}},
  {id:'megane',n:'メガネ大根',e:'Glasses Daikon',t:'SR',w:10,g:d=>{d.glasses=true}},
  {id:'mawashi',n:'まわし大根',e:'Mawashi Daikon',t:'SR',w:10,g:d=>{d.mawashi=0x2b3a67;d.root=.3}},
  {id:'chonmage',n:'ちょんまげ大根',e:'Topknot Daikon',t:'SR',w:9,g:d=>{d.mage=true;d.atk=1.1}},
  {id:'yakou',n:'夜光大根',e:'Glow Daikon',t:'SR',w:9,g:d=>{d.glow=0x29d3c4;d.skin=0xc8fff6;d.neck=0}},
  {id:'radish',n:'ラディッシュ',e:'Radish',t:'SR',w:15,g:(d,r)=>{d.len=r(.95,1.2);d.thick=r(.46,.56);d.shape='round';d.skin=0xd62c4a;d.tip=0xfff6ee;d.neck=0}},
  {id:'mitsumata',n:'三股大根',e:'Three-legged Daikon',t:'SSR',w:5,g:d=>{d.legs=3}},
  {id:'ougon',n:'黄金大根',e:'Golden Daikon',t:'SSR',w:5,g:(d,r)=>{d.gold=true;d.dense=r(1.25,1.4)}},
  {id:'ningen',n:'大根人間',e:'Daikon Man',t:'SSR',w:3,g:d=>{d.legs=2;d.arms=true}},
  {id:'niji',n:'虹色大根',e:'Rainbow Daikon',t:'SSR',w:2,g:d=>{d.rainbow=true}},
  {id:'yokozuna',n:'横綱大根',e:'Yokozuna Daikon',t:'SSR',w:2,g:(d,r)=>{d.mawashi=0x5a2a7a;d.tsuna=true;d.mage=true;d.root=.5;d.atk=1.15;d.thick=r(.58,.7)}},
  {id:'uchu',n:'宇宙大根',e:'Space Daikon',t:'SSR',w:2,g:d=>{d.pattern='stars';d.skin=0x1b2350;d.glow=0x26306e;d.neck=0;d.luck=.2}},
  {id:'suisho',n:'水晶大根',e:'Crystal Daikon',t:'SSR',w:2,g:(d,r)=>{d.crystal=true;d.dense=r(1.3,1.45)}},
  {id:'oni',n:'鬼大根',e:'Demon Daikon',t:'SSR',w:2,g:d=>{d.skin=0xc8322a;d.horns=true;d.angry=true;d.neck=0;d.atk=1.2}}];
export const VBY=Object.fromEntries(VARIETIES.map(v=>[v.id,v])), VW=VARIETIES.reduce((a,v)=>a+v.w,0);
export const vOf=d=>VBY[d.v]||VBY.aokubi;
/* key を渡すとその文字列で毎回同じ大根になる（今日の横綱用） */
export function roll(key,noJunk,random=Math.random){
  const rnd=key?seeded(hashStr('大根:'+key)):random, r=(a,b)=>a+rnd()*(b-a);
  let v;do{let x=rnd()*VW;v=VARIETIES.find(q=>(x-=q.w)<0)||VARIETIES[0]}while(noJunk&&v.id==='happa');
  const d={v:v.id,len:r(1.5,3.2),thick:r(.32,.7),bend:Math.pow(rnd(),2)*(rnd()<.5?-1:1),dense:r(.85,1.15),tint:rnd(),legs:0,neck:.85,shape:'base'};
  v.g(d,r,rnd);
  d.fork=d.legs>=2;
  d.kg=d.len*d.thick*d.thick*1.5*d.dense*(d.legs?1+.06*d.legs:1)*(d.shape==='round'?.8:1)*(d.twin?1.7:1);
  d.seed=rnd()*1e9|0;
  d.name=SH1[rnd()*SH1.length|0]+SH2[rnd()*SH2.length|0];
  return d;
}
