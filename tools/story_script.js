// The story as a readable script (batch 116, the owner asked for it): node racer/tools/story_script.js > racer/story/SCRIPT.md
// Every chapter in order: scenes (dialogue), what DJ Static and the others say on the radio while you drive, each event (what you race, where, who against, the prize),
// what is said before it, after a win and after a loss, the choice, and the cars you unlock.
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','src','74_story1_script.js'),'utf8');
const ctx={console};vm.createContext(ctx);vm.runInContext(src.replace(/^'use strict';/,'')+'\nthis.STORY_CH=STORY_CH;this.STORY_WHO=STORY_WHO;',ctx);
const W=ctx.STORY_WHO,out=[];const who=w=>(W[w]||{n:w}).n||'';
const lines=(L,h)=>{if(!L||!L.length)return;if(h)out.push('*'+h+'*','');for(const l of L){const o=l[2]||{};if(!l[0]){out.push('> _'+l[1]+'_','');continue}
  out.push('**'+who(l[0])+'**'+(o.r?' (radio)':'')+': '+l[1],'')}};
const TYPE={race:'Race',trial:'Time trial',escape:'Escape the cops',rage:'Takedowns',death:'Race (no rules)'};
out.push('# Nobody\'s Car: the story script','','Generated from the game (`src/74_story1_script.js`). (radio) = heard over the radio while you drive.','');
for(const n in ctx.STORY_CH){const ch=ctx.STORY_CH[n];out.push('## Chapter '+n+': '+ch.name,'');let k=0;
  for(const s of ch.steps){k++;if(s.if||s.ifNot)out.push('_Only if you '+(s.if?'helped Jules':'kept driving')+':_','');
    if(s.k=='scene'){out.push('### Scene'+(s.title?': '+s.title:''),'');lines(s.lines)}
    else if(s.k=='ev'){const d=s.def||{};out.push('### Event: '+(d.name||s.id)+' ('+(TYPE[d.type]||d.type)+')','',
      'Goal: '+s.obj+(s.need=='medal'?' (a medal)':s.need=='win'?' (win)':'')+(d.prize?'. Prize $'+d.prize:'')+(d.lineup?'. Against: '+d.lineup.map(q=>q.name).join(', '):'')+(d.stars?'. Heat: '+d.stars+' stars':''),'');
      lines(s.drive,'On the way (radio)');lines(s.pre,'Before the start');lines(s.winScene&&s.winScene.lines,'Scene after winning');lines(s.win,'After a win');lines(s.lose,'After a loss')}
    else if(s.k=='choice'){out.push('### Choice: '+s.title,'',s.sub,'');for(const o of s.opts)out.push('- '+o.label);out.push('')}
    else if(s.k=='radio'||s.k=='open'){out.push('### Radio','');lines(s.lines)}
    else if(s.k=='unlock')out.push('**Unlocked: '+s.name+'**','');
    else if(s.k=='end')out.push('**END OF CHAPTER: '+s.won+'** Next: '+s.next,'');
    else out.push('('+s.k+')','')}}
process.stdout.write(out.join('\n')+'\n');
