'use strict';

// Study plates use the card's paint order (1–5), independent of the chosen brand.
// Focus is the subject's x/y in the illustration and the width to show, in percent.
// On a traditional 12-step wheel, 0 = red, 4 = yellow, 8 = blue.
// Each [paint, sector] is an artist's reading of a hue family, not a paint formula.
const studies = {
  1: {focus:[69,28,64], wheel:[[1,8],[5,2]]},
  2: {focus:[37,33,76], wheel:[[1,0],[4,2],[5,4]]},
  3: {focus:[56,36,78], tonal:true},
  4: {focus:[66,39,68], wheel:[[1,9],[2,8],[5,7]]},
  5: {focus:[34,32,62], swap:[2,5]},
  6: {focus:[57,45,75], wheel:[[1,10],[5,4]]},
  7: {focus:[28,42,61], mute:5},
  8: {focus:[52,34,86], wheel:[[3,0],[2,1],[4,2]]},
  9: {focus:[54,29,86], wheel:[[2,6],[5,0]]},
 10: {focus:[51,69,86], swap:[1,5]},
 11: {focus:[55,57,73], value:true},
 12: {focus:[52,37,75], value:true},
 13: {focus:[55,53,88], wheel:[[4,3],[5,4],[1,5],[2,6]]},
 14: {focus:[62,43,70], effect:'patina'},
 15: {focus:[50,24,91], wheel:[[2,8],[4,7],[5,6]]},
 16: {focus:[59,55,82], value:true},
 17: {focus:[55,30,65], value:true},
 18: {focus:[59,34,70], wheel:[[2,10],[3,8],[5,7]]},
 19: {focus:[55,45,86], wheel:[[1,0],[5,4],[4,8]]},
 20: {focus:[62,41,78], wheel:[[1,10],[4,6],[5,2]]},
 21: {focus:[56,32,76], value:true},
 22: {focus:[41,26,72], swap:[2,5]},
 23: {focus:[57,30,64], swap:[3,5]},
 24: {focus:[50,36,80], wheel:[[1,10],[2,8],[4,7]]},
 25: {focus:[46,58,90], swap:[1,5]},
 26: {focus:[51,38,86], tonal:true},
 27: {focus:[54,31,72], wheel:[[2,0],[3,2],[4,4]]},
 28: {focus:[51,27,95], mute:5},
 29: {focus:[53,48,83], value:true},
 30: {focus:[50,42,98], wheel:[[1,11],[2,0],[3,2],[4,4]]},
 31: {focus:[43,47,95], mute:5},
 32: {focus:[56,44,68], value:true},
 33: {focus:[43,27,66], wheel:[[2,8],[5,2]]},
 34: {focus:[51,37,94], wheel:[[2,1],[3,3],[4,4]]},
 35: {focus:[62,31,71], wheel:[[2,4],[5,10]]},
 36: {focus:[55,48,94], swap:[1,3]},
 37: {focus:[51,68,84], mute:5},
 38: {focus:[52,39,77], swap:[1,5]},
 39: {focus:[49,44,86], tonal:true},
 40: {focus:[49,31,81], wheel:[[1,11],[2,0],[3,1],[5,2]]},
 41: {focus:[57,49,90], effect:'range'},
 42: {focus:[54,34,94], wheel:[[1,8],[3,0],[4,4]]},
 43: {focus:[48,48,94], wheel:[[2,10],[4,4]]},
 44: {focus:[65,39,78], wheel:[[2,6],[4,0]]},
 45: {focus:[51,36,88], value:true, effect:'compress'},
 46: {focus:[50,37,98], wheel:[[2,8],[3,2]]},
 47: {focus:[49,54,79], value:true},
 48: {focus:[60,53,88], effect:'haze'},
 49: {focus:[56,36,84], wheel:[[1,1],[3,7]]},
 50: {focus:[51,41,67], effect:'soften'},
 51: {focus:[42,40,72], wheel:[[1,6],[3,7],[2,8]]},
 52: {focus:[47,59,81], value:true},
 53: {focus:[52,40,80], effect:'range'},
 54: {focus:[55,46,90], swap:[2,4]},
 55: {focus:[47,77,84], effect:'bounce'},
 56: {focus:[60,37,89], effect:'haze'},
 57: {focus:[51,57,78], swap:[2,3]},
 58: {focus:[47,33,86], wheel:[[1,10],[2,6],[3,2]]},
 59: {focus:[51,49,92], effect:'range'},
 60: {focus:[55,59,95], tonal:true},
 61: {focus:[46,39,84], value:true},
 62: {focus:[53,46,98], effect:'haze'},
 63: {focus:[57,26,67], effect:'soften'},
 64: {focus:[67,58,65], mute:5},
 65: {focus:[47,37,93], wheel:[[2,8],[3,2],[1,0],[5,6]], pairs:true},
 66: {focus:[58,50,77], effect:'bounce'},
 67: {focus:[48,48,96], effect:'range'},
 68: {focus:[56,39,87], wheel:[[5,3],[3,8],[1,10]]},
 69: {focus:[64,35,85], mute:5},
 70: {focus:[48,44,95], effect:'soften'},
 71: {focus:[47,39,73], mute:5},
 72: {focus:[48,28,87], tonal:true},
 73: {focus:[57,44,87], effect:'bounce'},
 74: {focus:[50,33,72], effect:'range'},
 75: {focus:[50,48,99], swap:[1,3]},
 76: {focus:[45,29,84], mute:3},
 77: {focus:[48,44,96], wheel:[[1,1],[4,7],[2,10],[5,4]], pairs:true},
 78: {focus:[52,43,81], mute:5},
 79: {focus:[40,38,87], wheel:[[1,4],[2,10]]},
 80: {focus:[51,47,99], effect:'haze'}
};

// Relative luminance from sRGB, then CIE L* with a D65 reference white.
// These are estimates for the screen swatches, not measurements of dried paint.
function lightness(hex){
 const [r,g,b]=hex.slice(1).match(/../g);
 const linear=pair=>{
  const v=parseInt(pair,16)/255;
  return v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
 };
 const y=.2126*linear(r)+.7152*linear(g)+.0722*linear(b);
 return y>216/24389 ? 116*Math.cbrt(y)-16 : y*24389/27;
}

function neutral(L){
 const y=L>8 ? ((L+16)/116)**3 : L*27/24389;
 const v=y<=.0031308 ? y*12.92 : 1.055*y**(1/2.4)-.055;
 return '#'+Math.round(v*255).toString(16).padStart(2,'0').repeat(3);
}

// Full artwork pixel counts, grouped by CIE L* in five-unit bins.
// These represent the composition, not the proportions of paint to use.
const histograms = {
  41: [2, 6, 35, 154, 508, 1198, 2259, 3809, 5111, 6694, 8408, 10827, 16574, 31478, 50418, 60776, 58346, 45162, 36088, 33028],
  53: [10156, 35429, 51733, 52373, 42137, 36263, 24870, 16939, 15071, 16015, 16711, 16394, 12776, 9077, 5211, 3118, 2199, 2160, 1828, 421],
  59: [97, 100, 77, 137, 321, 818, 1542, 2772, 6793, 21195, 37735, 56230, 50409, 52523, 51334, 35658, 31114, 18299, 3705, 22],
  67: [3, 76, 930, 4499, 6625, 7416, 9249, 12116, 15269, 18987, 22922, 25817, 27819, 32006, 34615, 43573, 58403, 38917, 11577, 62],
  74: [36726, 93503, 35306, 27550, 24326, 22987, 20239, 19157, 16155, 13769, 11455, 9767, 8555, 7885, 6973, 6522, 4902, 2734, 1385, 985]
};

function histogramPlot(counts){
 const peak=Math.max(...counts);
 const bars=counts.map((n,i)=>{
  const h=56*n/peak;
  return `<rect x="${8+i*8}" y="${80-h}" width="7" height="${h}" rx="1" fill="#eac27c"/>
   <rect x="${8+i*8}" y="84" width="8" height="6" fill="${neutral(2.5+i*5)}"/>`;
 }).join('');
 return `<g fill="#edca85" font-family="DM,sans-serif" font-size="13">
  <text x="88" y="16" text-anchor="middle">${t.art} · L*</text>${bars}
  <text x="8" y="105">0</text><text x="88" y="105" text-anchor="middle">50</text>
  <text x="168" y="105" text-anchor="end">100</text></g>`;
}

function valuePlot(colors,levels){
 const guides=[0,50,100].map(n=>{
  const y=101-n*.64;
  return `<path d="M12 ${y}H164" stroke="#e7d5b7" opacity=".24" stroke-dasharray="2 3"/>`;
 }).join('');
 const bars=colors.map((hex,i)=>{
  const L=levels[i], h=.64*L, x=15+30*i;
  return `<rect x="${x}" y="${101-h}" width="24" height="${h}" rx="2" fill="${hex}" stroke="#fff6" stroke-width=".7"/>
    <text x="${x+12}" y="${96-h}" text-anchor="middle">${Math.round(L)}</text>`;
 }).join('');
 return `<g fill="#efdfbf" font-family="DM,sans-serif" font-size="14"><text x="88" y="16" text-anchor="middle" fill="#efca86" font-size="13">${t.lightness} · L*</text>${guides}${bars}</g>`;
}

function wheelPlot(plan,colors){
 const ring=['#d34249','#de6136','#ee913d','#efb643','#f5d85e','#99bd54','#55a474','#35a6a5','#4485c6','#6569b3','#9665b2','#c5568a'];
 const point=(i,r)=>[88+Math.sin(i*Math.PI/6)*r,56-Math.cos(i*Math.PI/6)*r];
 const arcs=ring.map((hex,i)=>`<path stroke="${hex}" stroke-width="8" stroke-linecap="butt"
  d="M${point(i-.46,46)}A46 46 0 0 1 ${point(i+.46,46)}"/>`).join('');
 const coords=plan.wheel.map(([,i])=>point(i,31));
 const path=plan.pairs ? `M${coords[0]}L${coords[1]}M${coords[2]}L${coords[3]}` :
  'M'+coords.join('L')+(coords.length>2?'Z':'');
 const dots=plan.wheel.map(([p],i)=>`<circle cx="${coords[i][0]}" cy="${coords[i][1]}" r="6.5" stroke="#ffefd2" stroke-width="1.6" fill="${colors[p-1]}"/>`).join('');
 return `<circle cx="88" cy="56" r="31" stroke="#efd39155" stroke-dasharray="1 4"/>
  ${arcs}<path d="${path}" stroke-width="1.6" stroke="#ebd3a1"/>${dots}`;
}

// Small diagrams of the surfaces in the illustrations. Geometry stays fixed
// when a paint pair changes so the color decision can be judged in isolation.
function materialPlot(id,colors,changed){
 const [a,b,c,d,e]=colors;
 const path=(fill,shape)=>`<path fill="${fill}" d="${shape}"/>`;
 const line=(stroke,w,shape)=>`<path stroke="${stroke}" stroke-width="${w}" d="${shape}"/>`;
 const dot=(fill,x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
 const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const ground=fill=>`<rect width="176" height="112" fill="${fill}"/>`;
 const bolt=(x,y)=>dot(b,x,y+2,9)+dot(e,x,y,8)+dot(a,x,y+2,7)+line(b,2,`M${x-3} ${y+4}l6 -6`);
 const star=(x,y)=>path(e,`M${x} ${y-8}l1 7 7 1-7 1-1 7-1-7-7-1 7-1Z`);
 const gem=(metal,stone,x,y,r)=>dot(metal,x,y,r+5)+dot('#0c161a',x,y,r+2)+dot(stone,x,y,r)+
  path('#ffffff55',`M${x-r+2} ${y}q${r-1} ${-r*1.7} ${2*r-4} -3l${-r+2} 2Z`)+dot('#fffae5',x-r*.32,y-r*.55,2);
 switch(id){
  // Tonal studies switch from grouped shapes to the measured swatch values.
  case 3: {
   const leaf=(x,y,k,fill)=>path(fill,`M${x} ${y}q${k*5} -14 ${k*28} -15q${-k*7} 17 ${-k*28} 15Z`);
   return ground(a)+path(c,'M42 112L60 0H116L95 39 109 85 158 112Z')+
    times(4,i=>line(a,3,`M${72+9*i} 5q-32 72 12 111`))+
    times(4,i=>times(5,j=>leaf(18+i*45,106-j*18+i%2*14,(j%2?-1:1),j<2?b:d)))+
    leaf(62,38,1,e)+leaf(39,21,1,e)+leaf(90,20,1,e)+leaf(161,53,-1,e);
  }
  case 26:
   return ground(a)+dot(c,138,24,16)+
    times(5,i=>line(b,4+i%3,`M${10+38*i} 111l5 -111m-2 47l-15 -26`))+
    path(d,'M0 101L47 65 72 86 116 71 176 96V112H0Z')+
    path(c,'M35 93Q67 56 89 60L103 39 118 53 103 57 102 89 55 83Z')+
    path(b,'M54 81Q79 86 102 74L98 91Z')+
    line(e,3,'M105 45Q87 41 67 12M92 38Q76 38 49 22M78 26L80 9M101 44L99 20 110 10M99 28L91 16');
  case 39:
   return ground(a)+path(b,'M110 69C27 36 157 35 45 0Q173 12 105 50L137 70Z')+
    path(c,'M31 65Q63 96 146 60Q91 154 31 65Z')+line(c,2,'M31 65L11 0M146 60L165 0')+
    path(e,'M61 72Q42 60 57 34L73 52Q93 39 76 22Q108 37 97 54L118 39Q128 63 107 71Z')+
    path(d,'M77 73Q72 65 87 53L94 72Z');
  case 60:
   return ground(b)+path(a,'M9 5H167V107H9Z')+path(c,'M20 14H156V98H20Z')+
    line(d,3,'M31 27H145V87H31ZM12 9L31 27M145 87L166 106')+
    times(2,i=>line(a,6,`M${28+100*i} 92q44 -53 0 -79`))+
    times(3,i=>dot(e,51+i*36,55+Math.sin(i*3.6)*16,13)+line(c,3,`M${47+i*36} ${54+Math.sin(i*3.6)*16}q10 -7 10 2q-3 5 -11 4`));
  case 72:
   return ground(b)+times(8,i=>path(i%2?a:c,`M${i*27-28} 0h26l20 31 -27 41 29 40h-27l-25 -44 20 -34Z`))+
    line(a,20,'M0 68L176 48')+gem(a,e,56,60,22)+line(d,4,'M85 59L176 48M40 75Q63 90 78 61');  case 5: // Scarf over dunes
   return ground(d)+dot(b,129,36,21)+path(b,'M0 74Q83 22 176 61V112H0Z')+
    path(a,'M0 60Q81 53 176 93V112H0Z')+path(c,'M0 99Q80 53 176 77V112H0Z')+
    path(e,'M0 42C55 4 66 86 136 39L121 59 156 57C97 94 59 23 0 64Z')+
    line('#fff5',1.6,'M0 47C45 16 80 83 129 58');
  case 7: // Sash crossing the ferryman’s ribs
   return ground(c)+times(5,i=>line(b,7,`M28 ${4+23*i}q40 -18 48 10 M112 ${23*i}q35 2 41 19`))+
    path(a,'M52 0Q93 26 122 0L92 43 90 89 74 95 71 41Z')+
    path(e,'M0 64C59 30 105 70 176 17V43C104 94 72 54 0 92Z')+
    path('#39071e66','M0 85Q67 55 129 63Q53 56 0 92Z');
  case 10: // Branching coral
   return ground(a)+path(b,'M0 26Q35 1 82 22T176 18V0H0Z')+
    path(d,'M0 103L55 92 118 96 176 82V112H0Z')+
    line(e,9,'M92 105Q102 74 89 52L92 25 M95 82L57 67 38 43 M86 97L128 64 139 35')+
    line(e,5,'M62 68L63 37 55 29M90 55L112 35V19M128 60L156 51M43 50L20 49M87 38L75 28V13')+
    times(5,i=>dot(c,24+i*13,78+Math.sin(i)*8,2));
  case 14: // A chipped copper lip with a recessed seam
   return ground(a)+path(b,'M0 47H176V61L117 57 85 64 0 59Z')+
    path(e,'M0 40L22 45 53 41 66 47 87 43 119 44 150 41 176 40V48H0Z')+
    times(4,i=>bolt(20+45*i,24))+
    (changed?'':path(c,'M0 55L23 59 31 54 85 60 98 57 141 58 176 54V112H0Z')+
     path(d,'M0 65L28 73 37 61 53 68 68 64 89 81 123 84 146 70 159 75 176 67V99L143 88 127 100 98 89 57 101 43 84 0 96Z')+
     times(38,i=>dot(i%3?d:c,(i*37)%176,60+(i*19)%49,1+i%4)));
  case 22: // Beacon at the cliff edge
   return ground(d)+path(b,'M0 58H176V112H0Z')+
    times(6,i=>line(c,1.5,`M${12+(i*39)%100} ${65+i*8}h${14+i*3}`))+
    path(a,'M0 52L55 56 78 69 68 86 111 112H0Z')+path(c,'M33 58L38 21H55L60 60Z')+
    path(e,'M29 23L46 7 64 23Z M35 41H58V48H35Z')+path(a,'M44 26H50V34H44Z');
  case 23: // Jewel, velvet and pearls
   return ground(a)+path(b,'M0 0Q85 67 176 4V112H0Z')+
    path(c,'M0 0Q91 109 176 0Z')+times(15,i=>dot(d,4+12*i,20+53*Math.sin(i*Math.PI/14),4))+
    gem(a,e,88,76,18);
  case 25: // Crane timbers over the crab's shell
   return ground(e)+dot(d,138,21,15)+path(c,'M0 78Q92 102 176 75V112H0Z')+
    path(b,'M33 23H144V29H33Z M40 20H45V51H40ZM127 17H133V50H127Z')+
    path(a,'M24 76Q35 26 90 34Q137 28 159 76Z M17 86L5 39 20 52 30 35 31 67Z')+
    line(b,4,'M53 71L29 89 17 102M126 70L153 88 171 106')+
    line(d,4,'M28 78L56 82 81 78M104 77L131 81 158 75');
  case 28: // Scarf and sun
   return ground(d)+dot(e,128,30,24)+path(c,'M0 62L43 28 66 52 96 29 176 84V112H0Z')+
    path(b,'M0 76L44 56 98 90 149 65 176 80V112H0Z')+
    path(a,'M47 112Q52 70 76 60L77 50Q76 22 103 40L103 63 128 112Z')+
    path(e,'M108 55C64 92 41 6 0 48L9 52 3 64C36 31 65 99 108 66Z');
  case 31: // Red engines below a floating basilica
   return ground(d)+path(a,'M12 56L49 48 56 12 65 45 78 42 87 3 96 39 124 40 130 16 141 46 165 50Z')+
    path(c,'M12 56L165 50 126 73 51 77Z')+
    times(4,i=>path(e,`M${48+24*i} 72h13l-7 ${21+i%2*13}Z`))+
    line(b,2,'M32 54L149 48M87 37V20');
  case 36: // Racing stripe on a worn fairing
   return ground(b)+path(a,'M0 8H137L176 55V112H0Z')+
    path(c,'M19 0H52L127 112H89Z M59 0H66L141 112H134Z')+
    path(b,'M0 82L176 58V66L0 86Z M134 15L112 17 124 33 150 29Z')+
    times(32,i=>dot(i%3?d:e,(i*43)%176,106-(i*i)%39,1+i%3));
  case 37: // Reflected signal
   return ground(b)+dot(a,83,7,66)+path(c,'M20 0H31L53 42 69 49 40 49ZM99 0L84 17 107 38 78 18Z')+
    path(d,'M0 64H176V112H0Z')+line(c,6,'M0 2Q36 4 22 76M144 0Q123 14 167 75')+
    times(7,i=>line(e,3,`M${52+(i*13)%34} ${68+i*7}h${63-i*8}`));
  case 38: // Drone optics
   return ground(b)+times(18,i=>dot(d,i*43%176,i*23%112,1))+
    line(c,9,'M0 83L34 50H142L176 77')+path(a,'M34 42L54 17H123L143 43 124 85H58Z')+
    line(d,3,'M50 28L56 19H120M116 78L130 57')+gem(c,e,83,55,27);
  case 54: // Full sails
   return ground(b)+path(c,'M0 78Q24 63 70 81T176 75V112H0Z')+
    line(a,3,'M91 89V8M130 80V29')+path(d,'M88 16L33 68Q59 61 85 70Z M97 26Q122 29 127 70L96 67Z M136 39L157 63H134Z')+
    path(e,'M92 7L133 18 92 18Z')+path(a,'M14 71Q75 88 166 70L144 94H42Z');
  case 57: // Silk folds and a blue crescent
   return ground(c)+path('#40221250','M0 17Q91 81 176 27V47Q90 100 0 17M0 52Q95 103 131 95L93 112Z')+
    line(d,7,'M-4 0Q91 95 181 0')+path(e,'M42 30A46 46 0 1 0 134 30Q87 89 42 30Z')+gem(a,b,88,74,17);
  case 64: // Glowing eyes between overlapping plates
   return ground(b)+times(4,i=>path(i%2?c:d,`M${i*26} 112Q${16+i*30} 0 ${66+i*30} 6L${97+i*25} 32V112Z`))+
    path(a,'M54 50L87 68 138 48 150 66 117 112H71Z')+
    line(e,7,'M76 75L89 81M109 81L125 70');
  case 69: // Excavator's toothed claw
   return ground(b)+line(c,25,'M-10 16L91 38 128 15')+line(a,15,'M-10 12L91 34 128 11')+
    path(e,'M80 35L143 17 162 62 128 96 123 76 105 102 100 79 81 99 69 72Z')+
    gem(d,c,97,39,9)+line(c,3,'M84 90L88 86M123 76L129 91');
  case 71: // Parchment around an optical lens
   return ground(c)+times(4,i=>path(i%2?b:a,`M0 ${6+i*27}Q65 ${i*24-14} 176 ${19+i*25}v20Q84 ${22+i*25} 0 ${26+i*26}Z`))+
    gem(d,e,93,57,26);
  case 75: // Foam wakes
   return ground(a)+path(b,'M0 37L141 71 176 69 83 95 0 71Z')+
    line(d,5,'M0 13L76 33M0 78L95 89M30 96L62 93')+
    path(c,'M30 26L89 33 165 72 92 68 33 42Z')+line(b,3,'M63 40V9')+path(e,'M62 9L21 12 62 23Z');
  case 76: // A blue signal across a worn coat
   return ground(a)+path(b,'M28 112L46 48 90 29 137 46 171 112Z')+
    path(d,'M69 36L83 6 115 16 102 42 89 75Z')+line(e,3,'M63 54L88 98 111 52')+
    path(c,'M110 29C70 60 29 6 0 27L12 39 2 51C44 29 58 79 109 47Z');
  case 78: // Reliquary seal
   return ground(a)+path(b,'M7 96V42Q7 10 42 10H134Q169 10 169 42V96Z')+
    path(a,'M16 87V43Q16 18 42 18H134Q160 18 160 43V87Z')+
    line(d,3,'M9 43H166M32 16V93M141 16V93')+gem(b,a,88,51,22)+
    line(e,10,'M88 9V96')+line(c,1.5,'M88 11V94M18 29L28 20M150 19L157 25');

  // A translucent layer behind the foreground compresses distant contrast.
  case 48:
   return ground(e)+dot(d,125,25,19)+path(c,'M0 60L23 34 49 34 62 58 89 40 109 46 146 34 176 35V112H0Z')+
    line(b,4,'M23 36L29 68M49 37V66M159 38L142 78')+
    veil(e,.63)+path(b,'M0 58L176 48V112H142C133 47 42 55 39 112H0Z')+
    times(4,i=>dot(a,80+13*i,45-i,3)+line(a,3,`M${80+13*i} ${48-i}v6`))+
    veil(e,.24)+path(a,'M0 30L19 44 25 73 65 107 121 112H0Z');
  case 56:
   return ground(c)+dot(e,124,29,19)+path(d,'M23 60Q88 -34 153 60V112H23Z')+
    path(e,'M28 62Q88 -24 148 62V112H28Z')+
    times(7,i=>line(b,3,`M${31+19*i} ${58-35*Math.sin(Math.PI*i/6)}V112`))+
    line(b,3,'M25 62H152M25 84H152')+veil(c,.65)+
    path(b,'M0 0H36Q82 48 20 43L39 84 111 112H0ZM176 21L157 42 144 82 105 112H176Z')+
    veil(e,.2)+path(a,'M0 0Q63 5 63 33L15 19Q64 46 42 72L12 44 32 112H0ZM176 43L134 68L162 67Q93 81 101 112H176Z');
  case 62:{
   const pylon=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">`+
    line(a,4,'M-19 92L0 0 19 92M-27 25H27M-21 11H21')+line(a,2,'M-15 72L10 53 -6 29H6L-10 53 15 72M-26 24Q-51 57 -127 44M-22 11Q-61 40 -123 31')+'</g>';
   return ground(d)+path(c,'M0 55L37 31 79 59 120 40 176 69V112H0Z')+
    pylon(28,27,.42)+veil(e,.68)+pylon(77,16,.75)+veil(e,.45)+
    path(e,'M0 79Q24 51 47 77Q79 54 105 89L176 77V112H0Z')+pylon(141,5,1.23);
  }
  case 80:
   return ground(d)+dot(e,115,32,29)+path(c,'M0 21L65 48 176 31V112H0Z')+
    path(b,'M0 15L109 44 176 39V63L0 50Z')+times(8,i=>line(a,4,`M${9+18*i} ${30+3*i}l4 -17`))+
    veil(d,.6)+path(b,'M0 81L104 58 176 82V112H0Z')+veil(c,.32)+
    path(a,'M0 58L64 81 176 109V112H0Z')+
    times(5,i=>line(a,5,`M${14+21*i} ${73+6*i}q0 -57 47 -12`));
  // The emissive surface stays bright. Only nearby, exposed planes receive light.
  case 55:
   return ground(b)+path(c,'M0 0H82L93 26 90 52 63 56 36 29 0 27Z')+
    path(a,'M100 0H119V30H140V59H86V30H100Z')+
    path(e,'M0 89L137 71 176 75 144 85 0 104Z')+
    (changed?'':path(d,'M34 27L65 50 86 47 86 53 62 59Z M86 58L140 53V59H86Z')+
     times(3,i=>line(d,3,`M${49+11*i} ${29+6*i}l10 11`)))+
    line(d,4,'M0 105L145 86 175 76');
  case 66:
   return ground(a)+path(b,'M0 112L20 49 64 7H109L164 79V112Z')+
    path(a,'M51 48L75 13 105 19 126 52Z')+path(c,'M70 36L104 34 96 55 84 60Z')+
    path(c,'M4 112L38 69 61 79 76 112H0ZM172 112L143 72 110 83 107 112Z')+
    (changed?'':path(d,'M39 69L61 78 77 111 58 97ZM144 71L108 83 107 111 128 91ZM77 53L98 46 95 55 84 60Z'))+
    path(e,'M68 71L89 62 108 70 108 94 89 104 68 94Z')+line(d,2,'M68 71L89 81 108 70M89 81V104');
  case 73:
   return ground(b)+path(a,'M0 0H176V13L0 37ZM0 57L38 50V112H0ZM120 33H176V112H120Z')+
    path(d,'M64 23L88 19 93 112H53Z M144 13L155 11V70H145Z')+
    path(e,'M71 28H81L79 107H65Z M148 14H152V62H148Z')+
    path(b,'M0 73L59 63V74L0 89ZM97 55H176V70H97Z')+
    (changed?'':path(d,'M0 73L50 58 59 63 0 79ZM97 55L113 50H176V55ZM38 50L31 56 33 61 38 59Z'));
  // Smooth versus interrupted highlights on three different materials.
  case 50:{
   const stops=changed?[[0,b],[.4,d],[.74,c],[1,a]]:
    [[0,b],[.29,a],[.31,e],[.37,d],[.55,c],[.73,b],[1,a]];
   return ground(a)+`<defs><linearGradient id="ridge" x2="0" y2="1">`+
    stops.map(([offset,color])=>`<stop offset="${offset}" stop-color="${color}"/>`).join('')+
    '</linearGradient></defs>'+times(3,i=>path('url(#ridge)',`M3 ${34+i*36}Q86 ${-26+i*36} 173 ${34+i*36}L148 ${52+i*36}Q88 ${12+i*36} 28 ${52+i*36}Z`))+
    (changed?'':star(85,16)+star(131,58));
  }
  case 63:
   return ground(a)+dot(b,90,68,65)+dot(c,99,61,56)+gem(c,e,35,65,13)+
    (changed?`<defs><radialGradient id="visor" cy=".3"><stop stop-color="${d}" stop-opacity=".8"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>`+dot('url(#visor)',99,61,55):
     path(d,'M56 40Q86 6 135 29L141 41Q93 17 50 54Z')+line(c,4,'M75 38L79 17M101 33L98 15M126 41L119 12'))+
    line(e,2,'M69 96Q112 113 139 76');
  case 70:
   return ground(d)+times(10,i=>{
    const x=14+i%5*37,y=38+Math.sin(i*3.8)*9+Math.floor(i/5)*34;
    return dot(b,x,y,22)+dot(a,x,y,18)+line(b,4,`M${x-12} ${y+7}q10 5 9 -7t14 -5`)+
     (changed?dot('#ffeedd40',x-6,y-8,9):dot(e,x-7,y-9,3)+dot(e,x-1,y-12,1.4));
   })+path(c,'M0 89Q80 104 176 89V112H0Z');
 }
 throw Error('Missing diagram for card '+id);

 function veil(color,opacity){
  return changed?'':`<g opacity="${opacity}">${ground(color)}</g>`;
 }
}

function studyPlate(card,changed){
 const plan=studies[card.number];
 const colors=card.paints.map(([id])=>paints[id].hex);
 const action=plan.effect || (plan.mute?'mute':plan.swap?'swap':'gray');
 const roles=card.roles || card.paints.map(([,role])=>role);
 const values=plan.value || ((plan.wheel || plan.tonal || action==='range') && changed);
 const levels=colors.map(lightness);
 const gray=changed && action==='gray';
 if(gray || (changed && plan.mute)){
  colors.forEach((hex,i)=>{
   if(gray || i+1===plan.mute)colors[i]=neutral(lightness(hex));
  });
 }
 if(changed && plan.swap){
  const [i,j]=plan.swap.map(n=>n-1);
  [colors[i],colors[j]]=[colors[j],colors[i]];
 }
 if(changed && action==='compress'){
  levels.forEach((L,i)=>{
   levels[i]=50+(L-50)*.4;
   colors[i]=neutral(levels[i]);
  });
 }
 let description,plot;
 if(values){
  description=t.lightness+' · '+levels.map((L,i)=>roles[i]+' '+Math.round(L)).join(' · ');
  plot=valuePlot(colors,levels);
 }else if(action==='range'){
  const counts=histograms[card.number];
  const dark=counts.slice(0,10).reduce((a,b)=>a+b);
  description=t.art+' · L* &lt; 50 · '+Math.round(100*dark/counts.reduce((a,b)=>a+b))+'%';
  plot=histogramPlot(counts);
 }else if(plan.wheel){
  description=t.hueWheel+' · '+plan.wheel.map(([i])=>roles[i-1]).join(' · ');
  plot=wheelPlot(plan,colors);
 }else{
  const keys=plan.swap || (plan.mute?[plan.mute]:[1,2,3,4,5]);
  description=keys.map(i=>roles[i-1]).join(' · ');
  plot=materialPlot(card.number,colors,changed);
 }
 const [x,y,width]=plan.focus;
 const crop=`--detail:url('art/${card.number}.webp');--x:${x}%;--y:${y}%;--size:${10000/width}%`;
 const mode=gray?'mono':changed && action==='compress'?'compressed':'';
 return `<span class="plate" aria-hidden="true" title="${description}">
   <span class="detail-crop ${mode}" style="${crop}"></span>
   <svg class="diagram" viewBox="0 0 176 112" focusable="false">${plot}</svg>
  </span>
  <span class="study-switch">${t['study_'+action]}<i aria-hidden="true"></i></span>
  <span class="study-description" id="study-description" aria-hidden="true">${description}</span>`;
}
