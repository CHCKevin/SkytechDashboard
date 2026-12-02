// Original miniature RPG model. All visible surfaces are triangles in world space;
// the camera is orthographic and a per-pixel depth buffer resolves occlusion.
function drawModelDemo(canvas, angleDegrees, options = {}) {
  const W = 128, H = 176;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const choice = {
    hair: options.hair === 'long' ? 'long' : 'short',
    hat: ['cap', 'wizard'].includes(options.hat) ? options.hat : 'none',
    outfit: ['green', 'red'].includes(options.outfit) ? options.outfit : 'blue'
  };
  const key = JSON.stringify(choice);
  const cache = drawModelDemo.meshCache || (drawModelDemo.meshCache = new Map());
  let triangles = cache.get(key);
  if (!triangles) {
    triangles = [];
    const C = {
      skin: [238, 190, 151], skinShade: [204, 143, 112],
      hair: [113, 67, 40], hairLight: [151, 95, 55], hairDark: [78, 46, 31],
      cloth: { blue: [62, 112, 170], green: [76, 132, 94], red: [171, 77, 76] }[choice.outfit],
      trim: [233, 219, 177], pants: [65, 63, 83], leather: [91, 58, 37],
      sole: [58, 41, 31], gold: [204, 159, 80], eye: [44, 34, 38], white: [251, 244, 222]
    };
    const tri = (a, b, c, color, emissive = false) => triangles.push({ a, b, c, color, emissive });
    const quad = (a, b, c, d, color, emissive = false) => {
      tri(a, b, c, color, emissive); tri(a, c, d, color, emissive);
    };
    function ellipsoid(center, radius, color, segments = 12, rings = 8, accept = () => true) {
      const p = (t, f) => [
        center[0] + radius[0] * Math.sin(t) * Math.sin(f),
        center[1] + radius[1] * Math.cos(t),
        center[2] + radius[2] * Math.sin(t) * Math.cos(f)
      ];
      for (let j = 0; j < rings; j++) for (let i = 0; i < segments; i++) {
        const t0 = j / rings * Math.PI, t1 = (j + 1) / rings * Math.PI;
        const f0 = i / segments * Math.PI * 2, f1 = (i + 1) / segments * Math.PI * 2;
        if (!accept((t0 + t1) / 2, (f0 + f1) / 2)) continue;
        quad(p(t0, f0), p(t1, f0), p(t1, f1), p(t0, f1), color);
      }
    }
    function box(cx, cy, cz, sx, sy, sz, color) {
      const x0 = cx - sx / 2, x1 = cx + sx / 2;
      const y0 = cy - sy / 2, y1 = cy + sy / 2;
      const z0 = cz - sz / 2, z1 = cz + sz / 2;
      quad([x0,y0,z1], [x1,y0,z1], [x1,y1,z1], [x0,y1,z1], color);
      quad([x1,y0,z0], [x0,y0,z0], [x0,y1,z0], [x1,y1,z0], color);
      quad([x1,y0,z1], [x1,y0,z0], [x1,y1,z0], [x1,y1,z1], color);
      quad([x0,y0,z0], [x0,y0,z1], [x0,y1,z1], [x0,y1,z0], color);
      quad([x0,y1,z1], [x1,y1,z1], [x1,y1,z0], [x0,y1,z0], color);
      quad([x0,y0,z0], [x1,y0,z0], [x1,y0,z1], [x0,y0,z1], color);
    }
    function frustum(cx, y0, y1, cz, rx0, rz0, rx1, rz1, color, n = 12) {
      const ring = (i, y, rx, rz) => {
        const a = i / n * Math.PI * 2;
        return [cx + rx * Math.sin(a), y, cz + rz * Math.cos(a)];
      };
      for (let i = 0; i < n; i++) {
        const a = ring(i, y0, rx0, rz0), b = ring(i + 1, y0, rx0, rz0);
        const c = ring(i + 1, y1, rx1, rz1), d = ring(i, y1, rx1, rz1);
        quad(a, b, c, d, color);
        tri([cx, y1, cz], d, c, color);
        tri([cx, y0, cz], b, a, color);
      }
    }
    function lock(base, tip, radius, color) {
      // A solid tapered clump, with four side faces and a closed base.
      const pts = [
        [base[0]-radius,base[1],base[2]], [base[0],base[1],base[2]+radius],
        [base[0]+radius,base[1],base[2]], [base[0],base[1],base[2]-radius]
      ];
      for (let i=0;i<4;i++) tri(pts[i], pts[(i+1)%4], tip, color);
      quad(pts[3],pts[2],pts[1],pts[0],color);
    }

    // Separate legs and rounded boots, with enough limb length for a standing pose.
    for (const s of [-1, 1]) {
      ellipsoid([s*.19,.78,-.015], [.115,.40,.135], C.pants, 10, 6);
      ellipsoid([s*.19,.27,.075], [.145,.235,.225], C.leather, 10, 6);
      box(s*.19,.085,.09,.275,.07,.39,C.sole);
      frustum(s*.19,.36,.41,.015,.13,.155,.13,.155,C.gold,10);
    }
    // Tunic hem, upper body and cloth sleeves; trim is geometry, not a billboard.
    frustum(0,1.08,1.82,0,.34,.205,.29,.175,C.cloth);
    ellipsoid([0,1.85,0],[.325,.27,.185],C.cloth,12,6);
    frustum(0,1.10,1.16,0,.345,.21,.34,.205,C.trim);
    frustum(0,1.29,1.36,0,.324,.204,.32,.202,C.leather);
    box(0,1.325,.218,.105,.10,.032,C.gold);
    box(0,1.325,.238,.057,.047,.014,C.leather);
    // A satchel makes the back and side silhouettes visibly different.
    box(.25,1.17,-.045,.16,.22,.16,C.leather);
    box(.25,1.24,.043,.18,.045,.028,C.gold);
    for (const s of [-1,1]) {
      ellipsoid([s*.39,1.85,0],[.15,.225,.16],C.cloth,10,6);
      frustum(s*.40,1.65,1.70,.01,.123,.135,.13,.14,C.trim,10);
      ellipsoid([s*.43,1.49,.025],[.10,.235,.105],C.skin,10,6);
      ellipsoid([s*.45,1.26,.045],[.105,.135,.095],C.skin,10,6);
      ellipsoid([s*.375,1.27,.11],[.038,.075,.045],C.skinShade,8,5);
    }
    frustum(0,1.98,2.23,0,.10,.10,.105,.10,C.skin,10);
    // Two folded collar triangles, both front-facing and slightly raised.
    quad([-.18,2.04,.10],[-.02,1.94,.204],[-.07,1.79,.205],[-.23,1.94,.16],C.trim);
    quad([.18,2.04,.10],[.23,1.94,.16],[.07,1.79,.205],[.02,1.94,.204],C.trim);
    box(0,1.69,.19,.026,.34,.018,C.leather);
    for (const y of [1.58,1.74]) ellipsoid([.037,y,.205],[.025,.025,.015],C.gold,8,4);
    // Small jacket seams on the back help show continuous rotation.
    box(0,1.64,-.191,.025,.35,.015,C.trim);

    // Rounded head, ears and facial details live on the +Z side of the head.
    ellipsoid([0,2.60,0],[.465,.50,.385],C.skin,20,14);
    for (const s of [-1,1]) {
      ellipsoid([s*.46,2.58,-.015],[.075,.11,.06],C.skinShade,10,6);
      ellipsoid([s*.463,2.59,.023],[.044,.07,.027],C.skin,8,5);
      ellipsoid([s*.184,2.64,.354],[.092,.124,.035],C.white,14,10);
      ellipsoid([s*.19,2.632,.387],[.052,.096,.020],C.hairDark,12,8);
      ellipsoid([s*.193,2.637,.402],[.028,.074,.012],C.eye,10,8);
      ellipsoid([s*.19-.017,2.685,.414],[.019,.027,.006],C.white,8,5);
      ellipsoid([s*.183,2.785,.354],[.098,.022,.019],C.hairDark,12,4);
    }
    ellipsoid([0,2.48,.377],[.042,.045,.04],C.skin,10,6);
    ellipsoid([0,2.365,.328],[.047,.015,.009],C.skinShade,12,4);

    // Hair cap uses a variable hairline: low over the back, high over the face.
    ellipsoid([0,2.65,-.025],[.49,.50,.405],C.hair,20,12,(t,f)=> {
      const front = Math.cos(f);
      return t < (front > .35 ? 1.12 : front < -.25 ? 1.95 : 1.53);
    });
    // Sculpted fringes and side locks follow the head in all viewing directions.
    for (const [x,y,z,tx,ty,tz,r] of [
      [-.29,2.94,.23,-.26,2.71,.354,.105],[-.13,3.05,.25,-.16,2.76,.385,.13],
      [.055,3.06,.26,.025,2.77,.40,.13],[.23,2.99,.235,.18,2.75,.365,.12],
      [-.41,2.78,.08,-.405,2.40,.11,.11],[.41,2.78,.08,.405,2.40,.11,.11]
    ]) lock([x,y,z],[tx,ty,tz],r,C.hair);
    lock([-.15,3.055,-.08],[-.23,3.20,-.11],.13,C.hairLight);
    if (choice.hair === 'long') {
      // Broad 3D back sections curve inward at the bottom, with separate highlights.
      ellipsoid([0,2.15,-.265],[.43,.70,.15],C.hairDark,14,10);
      for (const s of [-1,1]) {
        ellipsoid([s*.29,2.17,-.245],[.14,.67,.17],C.hair,10,8);
        lock([s*.31,1.80,-.22],[s*.28,1.45,-.18],.11,C.hair);
        ellipsoid([s*.245,2.28,-.392],[.042,.44,.018],C.hairLight,8,6);
      }
    } else {
      for (const s of [-1,1]) lock([s*.29,2.54,-.27],[s*.35,2.25,-.22],.12,C.hairDark);
    }
    if (choice.hat === 'cap') {
      ellipsoid([0,2.91,-.025],[.51,.30,.43],C.cloth,16,8,(t)=>t<Math.PI*.59);
      frustum(0,2.85,2.93,-.02,.515,.435,.515,.435,C.leather,16);
      // Elliptical solid visor projects forward and is visible at side angles.
      ellipsoid([0,2.865,.33],[.47,.035,.29],C.cloth,16,5);
      box(0,3.00,.408,.08,.08,.022,C.gold);
    } else if (choice.hat === 'wizard') {
      ellipsoid([0,2.89,0],[.66,.035,.51],C.cloth,18,5);
      frustum(0,2.91,3.46,-.02,.42,.34,.035,.035,C.cloth,14);
      frustum(0,2.96,3.025,-.02,.386,.31,.35,.28,C.leather,14);
      ellipsoid([0,3.15,.225],[.055,.065,.02],C.gold,8,5);
    }
    cache.set(key, triangles);
  }

  const image = ctx.createImageData(W,H);
  const out = image.data;
  const depth = new Float32Array(W*H).fill(-Infinity);
  const radians = (Number.isFinite(angleDegrees) ? angleDegrees : 0) * Math.PI / 180;
  const cy = Math.cos(radians), sy = Math.sin(radians);
  const pitch = .10, cp = Math.cos(pitch), sp = Math.sin(pitch);
  const scale = 44;
  const transform = p => {
    const x = p[0]*cy+p[2]*sy, z = p[2]*cy-p[0]*sy;
    return [W/2+x*scale, 163-(p[1]*cp-z*sp)*scale, p[1]*sp+z*cp];
  };
  const edge = (a,b,x,y)=>(x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]);
  for (const face of triangles) {
    const a=transform(face.a), b=transform(face.b), c=transform(face.c);
    const area=edge(a,b,c[0],c[1]);
    if (Math.abs(area)<1e-7) continue;
    const u=[b[0]-a[0],-(b[1]-a[1]),(b[2]-a[2])*scale];
    const v=[c[0]-a[0],-(c[1]-a[1]),(c[2]-a[2])*scale];
    let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const length=Math.hypot(...n)||1;
    n=n.map(x=>x/length);
    // Flip the camera-space normal of back-facing double-sided collar surfaces.
    if(n[2]<0) n=n.map(x=>-x);
    const light=Math.max(0, n[0]*-.38+n[1]*.67+n[2]*.63);
    const shade=face.emissive?1:Math.round((.62+light*.38)*16)/16;
    const color=face.color.map(value=>Math.min(255,Math.round(value*shade)));
    const minX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));
    const maxX=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0])));
    const minY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));
    const maxY=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    for(let y=minY;y<=maxY;y++) for(let x=minX;x<=maxX;x++) {
      const wa=edge(b,c,x+.5,y+.5)/area, wb=edge(c,a,x+.5,y+.5)/area, wc=1-wa-wb;
      if(wa<-.00001||wb<-.00001||wc<-.00001) continue;
      const z=wa*a[2]+wb*b[2]+wc*c[2], i=y*W+x;
      if(z<=depth[i]) continue;
      depth[i]=z;
      out[i*4]=color[0];out[i*4+1]=color[1];out[i*4+2]=color[2];out[i*4+3]=255;
    }
  }
  // A one-pixel silhouette outline is applied only into transparent neighbors.
  const alpha=new Uint8Array(W*H);
  for(let i=0;i<alpha.length;i++) alpha[i]=out[i*4+3];
  for(let y=1;y<H-1;y++) for(let x=1;x<W-1;x++) {
    const i=y*W+x;
    if(!alpha[i]&&(alpha[i-1]||alpha[i+1]||alpha[i-W]||alpha[i+W])) {
      out[i*4]=52;out[i*4+1]=37;out[i*4+2]=31;out[i*4+3]=230;
    }
  }
  ctx.putImageData(image,0,0);
  return { angle: ((angleDegrees % 360)+360)%360, triangles: triangles.length, width: W, height: H };
}
