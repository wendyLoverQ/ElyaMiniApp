import {items} from './catches.js';
function renderCatch(i){
 const ink='#392d39',ivory='#fff5ca',ice='#c2ffff',gold='url(#brass)',ocean='url(#jade)',ruby='url(#ruby)',steel='url(#silver)',body='url(#body)',fin='url(#fin)'
 const path=(d,fill='none',stroke=ink,w=1.65)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>'
 const line=(d,c=ivory,w=1)=>path(d,'none',c,w)
 const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const glow=(x,y,r=1)=>'<g transform="translate('+x+' '+y+') scale('+r+')">'+path('M0 -10Q1 -1 7 0Q1 1 0 10Q-1 1 -7 0Q-1 -1 0 -10',ivory,'#e5ac50',.65)+'</g>'
 const repeat=(n,fn)=>Array.from({length:n},(_,j)=>fn(j)).join('')
 const gradient=(id,list,x=0)=>'<linearGradient id="'+id+'" x2="'+x+'" y2="1">'+list.split(' ').map((c,j,a)=>'<stop offset="'+j/(a.length-1)+'" stop-color="#'+c+'"/>').join('')+'</linearGradient>'
 let defs=gradient('brass','8b412d f9b553 fff2a6 d88d34 8d461e f9b952',.54)+gradient('jade','16264c 14777b 4ee0c7 afffee',.83)+gradient('ruby','f99569 d44341 8b243a 581e36',.36)+gradient('silver','536582 bedadb fffff4 7394aa 445979',.65)+gradient('hide','c57b42 975335 62332b 392938',.7)
 let s=''
 if(i<12){
 const [palette,fins,shape,tail,x,y]=[
 ['31524c 739d84 d1d8ae fff3cd','af692e f0c568 fff4ba','M13 51Q23 40 46 38Q71 36 111 48L111 55Q68 67 40 65Q21 63 13 51Z','M104 49Q120 46 137 34L129 50L138 66Q116 60 104 55Z',26,50],
 ['293c46 6a9177 c6b77d ffe2a6','2e5d55 89aa6b f6c175','M13 54Q39 13 77 28Q91 33 111 46L110 56Q54 96 13 54Z','M98 46Q120 47 137 25Q137 41 129 50Q140 58 136 77Q120 60 98 58Z',29,48],
 ['aa6846 f4ddbc fffbea f3b984','e96839 ffbe78 fff3ce','M9 49C25 24 55 20 82 34Q101 46 114 45L113 54C86 59 41 88 9 49Z','M104 45Q113 26 141 26Q138 41 124 49Q141 55 137 78Q114 72 103 54Z',24,45],
 ['234651 589691 b6c39b fff1cc','813445 ee8971 f9c789','M7 53Q15 37 40 34C64 30 99 45 117 44L118 54Q83 67 40 67Q17 65 7 53Z','M108 45L137 30L131 48L139 66L109 55Z',21,47],
 ['202a47 435775 869e9d dbdbb8','283850 47707e 9ad0bb','M10 49Q17 32 48 34Q90 41 116 49L117 56Q79 71 35 68Q10 66 10 49Z','M108 48Q138 22 138 52T108 57Z',25,47],
 ['953433 f47b31 ffaa49 ffe598','6d263b e54e2c f8b24c','M20 49Q41 12 76 26Q91 32 104 45L105 54Q80 80 49 74Q28 68 20 49Z','M98 43Q124 13 136 34Q129 48 137 63Q130 85 99 56Z',38,45],
 ['41508c 74c1d0 c4fff5 e6d2fa','5646a2 78c3eb f2ffff','M23 49Q43 13 68 14Q90 17 108 48Q94 74 65 82Q37 77 23 49Z','M95 48L131 16Q124 42 117 49L132 81L97 58Z',38,45],
 ['202054 513796 5597c7 f5e7fc','332078 8746bb fe727b ffcd92','M12 43Q29 21 57 34Q70 39 86 42L84 55Q37 77 12 43Z','M75 42C88 14 123 7 139 22Q131 33 142 40Q132 50 140 62Q130 81 116 77Q111 89 93 73L76 53Z',25,41],
 ['191637 383777 9961a9 ef9086','15234a 287684 7dedc6','M17 57C17 26 58 11 85 34L107 51Q83 86 43 78Q20 74 17 57Z','M97 46L127 29Q121 48 135 66L99 59Z',38,43],
 ['213867 45739b 78c3d0 e5ffff','4f629c 88c7e8 f6fffa','M4 58L31 43Q65 27 111 46L118 54Q83 69 40 62L25 55Z','M104 47Q118 42 141 17L130 46L138 59L108 54Z',32,49],
 ['151941 29478a 477fbc 99eff2','3b3272 6c7ed4 90faff','M11 50C10 19 48 13 72 32Q103 57 114 30C120 70 73 84 35 71Q12 68 11 50Z','M106 39Q87 33 84 10Q103 10 114 27Q122 9 140 11Q135 31 110 40Z',28,47],
 ['9c3020 e88728 ffdb67 fff5c5','8f2129 df4d26 ffc34b','M9 43L25 30C58 16 65 63 90 55Q105 51 110 37L119 45C106 81 79 82 55 61Q38 46 23 52L12 49Z','M105 46Q103 25 134 10L127 32L141 31Q137 54 109 55Z',26,40]
 ][i]
 defs+=gradient('body',palette)+gradient('fin',fins,.35)+'<clipPath id="skin"><path d="'+shape+'"/></clipPath><clipPath id="tail"><path d="'+tail+'"/></clipPath>'
 s+=path(tail,fin)+'<g clip-path="url(#tail)" opacity=".55">'+repeat(11,j=>line('M'+(i===7?76:103)+' 50Q114 '+(28+j*4)+' 144 '+(9+j*7),j%2?ivory:ink,.85))+'</g>'
 if(i!==10&&i!==11){
 const top=[30,11,15,20,20,14,4,6,14,15][i]
 s+=path('M42 41Q56 '+top+' 78 '+top+'Q74 '+(top+8)+' 94 46Z',fin)
 s+=repeat(5,j=>line('M'+(51+j*6)+' 41L'+(62+j*3)+' '+(top+5),ivory,.8))
 s+=path(i===7?'M34 52Q45 89 92 85Q78 69 82 51Z':'M57 58Q69 81 91 77L84 56Z',fin)
 }
 s+=path(shape,body)+'<g clip-path="url(#skin)">'
 if(![8,10].includes(i))s+=repeat(5,j=>repeat(10,k=>'<g opacity=".36">'+line('M'+(42+k*7+j%2*3.5)+' '+(32+j*7)+'q7 3 0 7',ivory,.86)+'</g>'))
 s+=[
 line('M11 50Q65 55 116 51','#345550',3)+line('M25 49Q72 53 116 49','#ffdc81',1.3),
 repeat(6,j=>path('M'+(38+j*11)+' 22l5 3 -1 22 -4 -9Z','#375953','none')),
 path('M9 44Q29 24 38 33T55 44Q58 55 41 56Q28 67 25 54ZM62 23Q92 34 87 42T68 52Q56 54 65 36ZM83 66Q80 45 109 48L110 57Z','#ed572c','none')+path('M33 21Q59 18 54 37L46 43L38 36ZM71 53Q78 52 81 66L62 70Z','#373740','none'),
 line('M13 55Q60 48 118 51','#d85b68',6)+repeat(29,j=>dot(29+(j*17)%79,35+(j*11)%16,.65+j%3*.34,ink)),
 repeat(12,j=>dot(31+j*6,42+Math.sin(j)*3,1.45,'#a1cba9')),
 line('M53 17Q40 45 64 80M87 22Q71 49 91 73',ink,15)+line('M53 17Q40 45 64 80M87 22Q71 49 91 73',ivory,11),
 path('M69 24Q52 54 89 55Q69 75 55 55T69 24',ivory,'#daf8ff')+glow(82,37,.6),
 repeat(7,j=>line('M25 47Q56 '+(21+j*8)+' 89 '+(44+j*2),j%2?'#fb968a':'#81edfa',1.35)),
 repeat(8,j=>dot(52+j*6,40+Math.cos(j)*5,1.8,ice)),
 repeat(8,j=>path('M'+(42+j*8)+' 43l5 -6 5 6 -5 5Z',steel,'#365f82',.8)),
 path('M9 53Q57 78 114 47L113 90H13Z','#ace7ee','none')+repeat(7,j=>line('M'+(21+j*6)+' 57q6 19 26 24','#6190aa'))+repeat(16,j=>dot(28+j*4,26+j*17%27,.9,ice))+glow(54,36,.79)+glow(77,47,.56),
 line('M18 47Q44 37 68 62Q88 82 117 46',ivory,3)+repeat(9,j=>path('M'+(40+j*7)+' '+(39+Math.sin(j*.4)*22)+'l5 -4 4 5 -5 4Z',gold,'#b05828',.8))
 ][i]
 s+='<path d="M12 61Q46 85 117 53" fill="none" stroke="#fffde2" stroke-width="6" opacity=".48"/></g>'+line(shape,ink,1.65)
 if(![6,8,11].includes(i)){
 const px=x+16,py=y+7
 s+='<g transform="translate('+px+' '+py+')">'+path('M0 0Q9 -5 25 11Q10 18 0 0Z',fin)+line('M3 0L21 11M4 4L15 11',ivory,.8)+'</g>'
 }
 s+=line('M'+(x+9)+' '+(y-5)+'q6 7 0 13',ink,1.1)+dot(x,y,6.7,ink)+dot(x,y,5.6,'#ffc961')+dot(x-.6,y-.3,4.3,'#191d32')+dot(x-2,y-2,1.95,'white')+dot(x+1,y+2,1,ice)
 s+=[
 line('M15 53l7 1',ink),
 path('M62 32Q46 23 56 16Q68 13 62 32M62 32Q62 13 75 22Q75 31 62 32','#ffb9ba','#b95161',1),
 line('M13 53Q4 65 20 68M18 56Q14 76 33 69','#914931',1.4),
 line('M9 54Q15 57 26 54',ink,1.4),
 line('M15 56Q-1 63 9 79M23 59Q3 81 38 85M19 58Q50 87 68 65',ink,1.8),
 path('M23 37L56 39Q56 57 39 55Q27 54 23 37Z',ocean,ink,2.4)+line('M31 47l6 -6M36 50l9 -9')+path('M21 30Q36 14 56 27L75 29Q40 38 21 30Z',gold),
 glow(100,25)+glow(87,68,.7)+line('M44 64Q56 90 97 86',ice,1.6),
 repeat(4,j=>line('M45 58Q57 '+(76+j*4)+' '+(73+j*6)+' '+(77+j*2),'#f7ae9d',1.3)),
 line('M62 27Q42 -5 18 22',ink,2.4)+dot(18,22,10,'#5ddbc4')+dot(18,22,6,ivory)+path('M18 55Q33 65 59 55Q36 85 18 55Z',ink)+path('M23 58L29 66L31 60L36 68L42 59L48 64L52 58',ivory,'none'),
 path('M35 39L45 22L51 34L61 12L69 34L78 24L89 39Z',steel,'#3e5c78')+glow(62,18,.8),
 line('M14 54Q26 61 38 53',ink,1.8)+glow(80,17,.85),
 path('M30 31L27 13L41 26L52 12L51 29L65 19L57 37Z',gold)+line('M11 47Q3 83 43 72Q48 66 39 65M16 50Q15 87 55 81','#be5827',1.7)+glow(107,66)
 ][i]
 }else{
 s=relic(i)
 }
 return '<svg width="576" height="384" viewBox="0 0 146 96" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round"><defs>'+defs+'</defs>'+s+'</svg>'
 function relic(id){
  return relicArt(id,{path,line,dot,glow,repeat,ink,ivory,ice,gold,ocean,ruby,steel})
 }
}
function relicArt(i,{path:p,line:l,dot:d,glow,repeat,ink,ivory,ice,gold,ocean,ruby,steel}){
 const gem=(x,y)=>d(x,y,7,ink)+d(x,y,6,gold)+d(x,y,4,ocean)+d(x-1,y-1,1.5,ice)
 const leather='url(#hide)'
 switch(i){
 case 12:return p('M13 25L66 32L125 14L136 69L77 87L21 81Z',ruby)+p('M15 23Q36 12 68 27Q91 8 123 11L132 62L75 82L22 74Z',gold)+p('M17 19Q40 11 69 27Q95 4 123 10L130 58Q105 54 75 77Q50 61 24 69Z',ivory)+l('M69 28L75 76M28 28Q47 24 59 32M30 55L61 58','#a27844',1.4)+repeat(5,j=>l('M31 '+(33+4*j)+'q11 -2 '+(21+j*7%11)+' 3','#a57853',.9))+p('M100 42C73 33 87 18 98 26C109 7 123 25 100 42Z',ruby)+l('M84 54L118 44M87 58L107 51','#b56b4e')+p('M62 24L68 27L74 88L68 83L64 90Z',ruby)+p('M111 51Q129 67 115 70Q105 68 111 51',ocean)+glow(117,62,.5)
 case 13:return p('M41 16L88 19L80 42Q78 54 108 54Q127 52 128 75Q112 87 35 79L36 60Z',leather)+p('M34 69Q71 80 128 69L130 80Q94 90 34 81Z',ink)+p('M34 11L91 14L90 29L32 25Z',leather)+p('M38 11Q53 3 89 14Q70 19 38 11Z',ink)+p('M46 12L51 3L75 6L73 14Z',ivory)+l('M56 7l12 2','#a45b35')+l('M42 32L79 36M40 38L78 42',ink,4)+p('M48 30L65 31L64 45L47 43ZM52 34L51 39L60 40L61 35Z',gold)+repeat(4,j=>l('M'+(70+j*6)+' '+(44+4*j)+'l10 -3m-10 0l8 6','#f3c081',2))+l('M41 64Q57 57 63 72M96 68Q100 53 113 60','#e39e66',1.6)+p('M38 61Q16 59 20 40Q38 42 38 61M38 61Q35 40 47 44Q54 55 38 61',ocean)
 case 14:return p('M17 37L70 9L129 30L131 77L24 85Z',leather)+p('M36 61L31 17L102 6L111 63Z',ivory)+l('M43 25L92 17M44 31L85 25M46 38L95 31M46 43L66 40','#785551',1.3)+p('M17 37L75 58L129 30L131 77L24 85Z','#e4b875')+p('M24 84L62 53L79 60L92 51L131 77Z','#ffdda1')+l('M29 78L57 56M99 54L124 74','#ae663b')+p('M74 57L60 86L70 82L76 92L80 56M80 57L95 83L99 74L108 75L88 53',ruby)+d(78,55,15,'#732533')+d(78,55,12,ruby)+d(78,55,9,'#9d2737')+glow(78,55,.83)+p('M102 43Q100 13 136 7L124 20L130 20L114 34L120 33Z',ocean)+l('M97 54L127 15',ivory,1.6)
 case 15:return p('M52 15H91V29Q120 41 108 76Q99 93 48 83Q21 46 52 29Z',ocean)+p('M46 8Q70 1 96 8L92 20H51Z',leather)+p('M46 18L98 16L98 25L46 27Z',gold)+p('M64 31Q49 60 89 59Q79 80 57 65Q42 47 64 31Z',gold,'#f5d87c')+glow(84,40)+glow(96,52,.52)+glow(69,48,.4)+l('M47 39Q36 49 44 68M53 77Q80 85 99 74',ice,2.6)+l('M50 23Q103 37 109 22Q117 17 112 13Q104 7 92 24L117 48','#ae623d',2)+gem(117,51)
 case 16:return p('M42 58L95 9L94 23L111 15L109 28L126 25L61 71Z',steel)+p('M48 59L106 20L97 33L119 28L57 69Z','#65849a')+l('M51 60L97 31M89 21L75 35',ice,2.1)+l('M76 31L78 38L70 42L71 47',ink)+p('M18 77L48 51L63 65L32 90Z',leather)+repeat(4,j=>l('M'+(26+j*5)+' '+(72-j*4)+'l10 11','#d89548',2))+p('M22 33L37 34L54 49L79 72L83 88L65 79L57 65L33 49Z',gold)+l('M29 37L48 53M62 65L77 80',ivory,2)+gem(53,59)+gem(24,81)+glow(104,33,.73)
 case 17:return '<g transform="rotate(-16 72 49)">'+p('M73 17A34 35 0 1 0 74 17ZM73 30A22 24 0 1 1 72 30Z',gold)+l('M45 48Q44 79 76 80M95 43Q101 62 84 74',ivory,2)+p('M40 19L62 23L75 16L104 19L96 39L73 46L49 38Z',gold)+p('M50 20L60 8L83 7L95 20L73 41Z',ocean)+p('M50 20L64 17L73 41L86 17L95 20L73 41Z','#2696a6','none')+l('M50 20L95 20M60 8L66 20L73 40L82 20L83 7M66 20L72 9L82 20',ice,1.3)+glow(88,14,.73)+glow(46,62,.65)+'</g>'
 case 18:return p('M11 88L86 21L99 33Z',gold)+l('M23 79L87 29',ivory,1.2)+p('M70 38Q50 8 113 8L98 18L123 14L96 35L135 24Q130 42 111 47L120 50Q91 62 70 38Z',ocean)+l('M75 34L102 14M82 35L110 21M94 42L126 31M99 47L114 46',gold,2)+p('M63 38Q75 15 89 28L99 39L81 37L68 47Z',ink)+d(77,31,2,ivory)+gem(85,42)+l('M83 48Q76 78 106 76M90 47L113 65',gold,2)+repeat(5,j=>d(84+j*5,57+j*4,2.3,ivory))+gem(112,68)+p('M106 73Q119 88 109 91Q95 89 106 73Z',ruby)+glow(101,28,.64)
 case 19:return d(72,16,13,ink)+d(72,16,10,gold)+d(72,16,5,'#66352a')+d(72,77,13,leather)+p('M28 72Q42 64 42 45Q42 21 72 21Q101 21 102 46Q102 63 118 72Z',gold)+p('M44 43Q71 48 100 43L104 58Q74 64 40 58Z',ocean)+repeat(6,j=>p('M'+(45+j*9)+' 51l4 -4 4 5 -4 4Z',gold,'#72422c',.7))+p('M28 68Q74 74 117 68L123 78Q76 85 22 78Z',gold)+l('M48 38Q56 27 69 28M32 74L78 77',ivory,2)+p('M87 19Q108 1 125 21L102 22L121 43L104 38Z',ruby)+p('M45 62l9 -3 6 3 8 -1 -5 6 -15 -1Z','#549788','none')+glow(87,34,.7)
 }
}
export const illustrations=items.map((_,i)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(renderCatch(i)))
export function art(i){return '<img alt="" src="'+illustrations[i]+'">'}
