import {items} from './catches.js';

// Claude Code / Claude / claude-ferry-astra-max[1m]: This Mini App owns its game snapshot; only the host storage API persists it.
export const ROD_COSTS=[30,90,180];
export const emptyRiver=()=>({schema:2,log:{},total:0,perfect:0,bestStreak:0,xp:0,spent:0,rod:0,dry:0,last:null});
const integer=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
export function validateRiver(value){
  if(!value||value.schema!==2||!value.log||Array.isArray(value.log)||typeof value.log!=='object')throw Error('RIVER_SAVE_INVALID');
  for(const key of ['total','perfect','bestStreak','xp','spent','dry'])if(!integer(value[key]))throw Error('RIVER_SAVE_INVALID');
  if(!integer(value.rod,3)||value.perfect>value.total||value.bestStreak>value.total||value.dry>value.total||value.spent>value.xp||value.spent!==ROD_COSTS.slice(0,value.rod).reduce((a,b)=>a+b,0))throw Error('RIVER_SAVE_INVALID');
  let total=0;
  for(const [key,entry] of Object.entries(value.log)){
    const i=Number(key);
    if(!integer(i,items.length-1)||String(i)!==key||!entry||!integer(entry.n)||entry.n===0||!integer(entry.best)||!integer(entry.first)||entry.first===0||(i<12?(entry.best<items[i][3]||entry.best>items[i][4]):entry.best!==0))throw Error('RIVER_SAVE_INVALID');
    total+=entry.n;
  }
  if(total!==value.total||(value.last!==null&&(!integer(value.last,items.length-1)||!value.log[value.last])))throw Error('RIVER_SAVE_INVALID');
  return value;
}
export function stamps(state){return [Object.keys(state.log).some(i=>Number(i)<12),Object.keys(state.log).length>=5,state.perfect>=3,state.total>=20,[16,17,18,19].every(i=>state.log[i]),Object.keys(state.log).length===items.length];}
export function campLevel(state){const n=stamps(state).filter(Boolean).length;return n>=6?3:n>=4?2:n>=2?1:0;}
export function chooseCatch(state,event,weather,night){
  const weights=items.map((it,i)=>[36,20,8,3][it[2]]*(state.log[i]?1:2.25+Math.min(state.dry,8)*.55)*(it[5]&&[weather,event,night?'night':''].includes(it[5])?3:1)*(event==='bell'&&i>=16?4:1));
  let remaining=Math.random()*weights.reduce((a,b)=>a+b,0);
  for(let i=0;i<weights.length;i++){remaining-=weights[i];if(remaining<0)return i;}
  throw Error('RIVER_SELECTION_INVALID');
}
export function landedCatch(state,index,perfect,streak,now){
  const item=items[index],old=state.log[index],quality=perfect?.6+Math.random()*.4:Math.min(1,Math.random()+state.rod*.055);
  const grams=index<12?Math.round(item[3]+(item[4]-item[3])*quality):0;
  const earned=[4,7,12,22][item[2]]+(old?0:6)+(perfect?4:0);
  const next={...state,log:{...state.log,[index]:{n:(old?.n||0)+1,best:Math.max(old?.best||0,grams),first:old?.first||now}},total:state.total+1,perfect:state.perfect+Number(perfect),bestStreak:Math.max(state.bestStreak,streak),xp:state.xp+earned,dry:old?state.dry+1:0,last:index};
  return {next,receipt:{index,grams,earned,perfect,fresh:!old,record:!!old&&grams>old.best,stamps:stamps(next).map((yes,i)=>yes&&!stamps(state)[i]?i:-1).filter(i=>i>=0),campGrew:campLevel(next)>campLevel(state)}};
}
