export const styles = {
  hair: ['髮型', '側束 雙束 圓髻 雙髻 長直 波浪 編辮 鳳尾', '短 中 長 特長'],
  scarf: ['圍巾款式', '尖領 方領 燕尾 圓領 雙尖 披肩 斜領 褶領', '窄版 標準 寬版 加長'],
  coat: ['上衣款式', '輕甲 翼袖 圓肩 肩盾 疊甲 刺肩 燕袖 方肩', '短袖 標準 長袖 寬袖'],
  trim: ['胸飾', '菱晶 盾徽 圓章 星芒 雙翼 花冠 十字 方印', '單墜 雙珠 垂鍊 流蘇'],
  belt: ['腰扣款式', '菱扣 盾扣 圓扣 星扣 翼扣 花扣 十字扣 方扣', '素面 橫紋 雙鉚 鑲嵌'],
  pants: ['褲裝款式', '尖膝 方膝 圓膝 護膝 雙層 尖刺 分岔 寬褶', '短版 標準 長版 加寬'],
  boots: ['靴型', '翻領 直筒 圓口 護脛 疊口 翼靴 雙叉 厚邊', '低筒 中筒 高筒 寬筒']
};
export function styleName(key, i) {
  const [, shapes, cuts] = styles[key];
  return shapes.split(' ')[i % 8] + ' · ' + cuts.split(' ')[i >> 3];
}

// Coordinates are in the original sprite cell, relative to the top centre.
const edges = [
  [[-9,0],[0,12],[9,0]], [[-10,0],[-10,8],[10,8],[10,0]],
  [[-10,0],[-8,6],[-4,9],[4,9],[8,6],[10,0]],
  [[-10,0],[-8,8],[0,13],[8,8],[10,0]],
  [[-12,0],[-12,6],[-6,5],[-6,10],[6,10],[6,5],[12,6],[12,0]],
  [[-13,-4],[-8,9],[0,6],[8,9],[13,-4]],
  [[-10,0],[-9,12],[0,5],[9,12],[10,0]],
  [[-14,0],[-14,6],[-8,9],[8,9],[14,6],[14,0]]
];
const badges = [
  '0,-11 10,0 0,11 -10,0', '-10,-8 10,-8 8,5 0,11 -8,5',
  '-5,-10 5,-10 10,-5 10,5 5,10 -5,10 -10,5 -10,-5',
  '0,-14 4,-4 13,0 4,4 0,14 -4,4 -13,0 -4,-4',
  '-16,-8 -4,-4 0,-9 4,-4 16,-8 10,3 0,9 -10,3',
  '-11,-6 -4,-3 0,-12 4,-3 11,-6 8,5 0,9 -8,5',
  '-4,-11 4,-11 4,-4 11,-4 11,4 4,4 4,11 -4,11 -4,4 -11,4 -11,-4 -4,-4',
  '-10,-9 10,-9 10,9 -10,9'
].map(shape => shape.split(' ').map(pair => pair.split(',').map(Number)));

export function costume(ctx, look, dyes, view, seated) {
  const ink = '#1a1028';
  const color = (slot, light) => 'rgb(' + dyes[slot].map(c => Math.round(c * light)).join(',') + ')';
  const shape = (points, fill, stroke = ink, width = 3) => {
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  function at(x,y,w,h,draw) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(w,h);
    draw();
    ctx.restore();
  }
  const variant = key => look[key + 'Style'];
  const head = [0,-8,-5,0,0][view];
  const near = view === 2;
  const diagonal = view === 1 || view === 3;
  const sides = near ? [1] : [-1,1];
  const hair = variant('hair');
  const type = hair % 8;
  const length = 42 + (hair >> 3) * 26;
  const hairBase = color('hair', 83);
  const hairLight = color('hair', 152);
  function locks() {
    const both = [1,3,4,5].includes(type) && !near;
    for (const sign of both ? [-1,1] : [view >= 3 ? 1 : -1]) {
      at(head + sign * (near ? 52 : 47), type === 2 || type === 3 ? 21 : 53, sign, 1, () => {
        if (type === 2 || type === 3) {
          // Tie the bun to the crown, including the smallest side-view variant.
          shape([[-29,23],[-14,1],[8,-5],[14,14],[-17,31]], hairBase);
          const r = 18 + (hair >> 3) * 5;
          at(10,0,r/10,r/10,()=>shape(badges[2], facets('hair',10), ink, 1.5));
          shape([[-4,-4],[4,-r+5],[16,-r+4],[23,-8],[10,-13]],hairLight, hairBase, 2);
        } else if (type === 6) {
          shape([[-23,-13],[19,-9],[25,8],[7,16],[-20,11]], hairBase);
          for (let i = 0; i < 3 + (hair >> 3); i++) {
            at(19 + (i%2)*7,i*19,1.45,1.4,()=>shape(badges[0], i%2 ? hairLight : hairBase));
          }
        } else {
          const end = type === 7 ? 75 : type === 4 ? 21 : 45;
          const h = length + (type === 4 || type === 5 ? 88 : 0);
          const outline = type === 5 ? [[37,22],[30,45],[47,h*.55],[29,h*.75]] :
            type === 7 ? [[56,-32],[46,-8],[76,-12],[57,12]] : [[31,-9],[end,22]];
          shape([[-22,-19],[10,-20],...outline,[end,h],[end-13,h-18],[end-20,h-6],[-16,28]],facets('hair',36));
          shape([[0,-12],[19,0],[end-6,h*.78],[11,24]],hairLight,hairBase,2);
        }
      });
    }
  }
  function facets(slot, radius) {
    const gradient = ctx.createLinearGradient(-radius, 0, radius, radius / 3);
    for (const [stop, value] of [[0, 65], [.15, 145], [.32, 110], [.5, 165], [.51, 102], [.8, 74], [1, 126]]) {
      gradient.addColorStop(stop, color(slot, value));
    }
    return gradient;
  }
  function panel(slot,x,y,width,height,sign=1) {
    const v=variant(slot), cut=v>>3;
    const w=width*(cut===3 ? 1.24 : 1);
    const h=height*[.71,1,1.36,1.08][cut];
    at(x,y,sign,1,()=>{
      const rim=edges[v%8].map(([a,b])=>[a*w/10,b*h/10]);
      shape([[-w*.6,-8],...rim,[w*.6,-8],[0,-13]],facets(slot,w));
      shape([[-w*.6,-7],[0,-11],[w*.6,-7],[0,-3]],color(slot,168),color(slot,70),2);
      ctx.beginPath();
      for (const [a,b] of rim) ctx.lineTo(a*.86,b*.8-1);
      ctx.strokeStyle=color('trim',177);
      ctx.lineWidth=3;
      ctx.stroke();
    });
  }
  function badge(slot,x,y) {
    const v=variant(slot), cut=v>>3;
    at(x,y,1,1,()=>{
      shape(badges[v%8],facets(slot,10));
      if (slot==='trim') {
        for(let j=0;j<cut;j++) {
          const dx=(j-(cut-1)/2)*8;
          shape([[dx,6],[dx+3,13],[dx,18+(j%2)*5],[dx-3,13]],color(slot,200),ink,2);
        }
      } else if (cut===1) { ctx.fillStyle=ink; ctx.fillRect(-8,-2,16,4); }
      else if (cut===2) { ctx.fillStyle='#ffe1a0'; ctx.fillRect(-7,-2,4,4); ctx.fillRect(3,-2,4,4); }
      else if (cut===3) at(0,0,.55,.55,()=>shape(badges[0],color('trim',180)));
      ctx.fillStyle='#fff0ba';
      ctx.fillRect(-3,-5,4,3);
    });
  }
  function clothes() {
    const front = [0,15,30,-14,0][view];
    for(const sign of sides) {
      const x = near ? -2 : sign*(diagonal ? 47 : 54);
      panel('coat',x,161,20,22,sign);
      // Split tunic panels stay behind the wrists and clear of the knees.
      if (!seated && !near) {
        at(sign * (diagonal ? 29 : 36), 243, sign, 1, () => {
          const cut = variant('coat');
          const span = 13 + (cut >> 3) * 2;
          const hem = edges[cut % 8].map(([a,b]) => [a * span / 10 + 6, 38 + (cut >> 3) * 7 + b * 2]);
          shape([[-10,0], ...hem, [10,0]], facets('coat',span));
          ctx.beginPath();
          for (const [a,b] of hem) ctx.lineTo(a, b-5);
          ctx.strokeStyle=color('trim',200);
          ctx.lineWidth=4;
          ctx.stroke();
        });
      }
      const leg = near ? (seated ? 48 : 4) : sign*(diagonal ? 32 : 39);
      const dx = seated && diagonal ? 18 : 0;
      panel('pants',leg+dx,seated ? 303 : 354,18,18,sign);
      panel('boots',leg+dx,seated ? 337 : 404,21,18,sign);
    }
    panel('scarf',front*.48,141,30,20);
    badge('trim',front,165);
    badge('belt',front,seated ? 231 : 228);
  }
  return { locks, clothes };
}
