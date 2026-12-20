import test from 'node:test';
import assert from 'node:assert/strict';
import {addPerson,emptyGame,removePerson,renamePerson,startGame,drawPerson,chooseGift,stealGift,keepGift,canSteal,hasSteals,validateGame} from '../public/engine.mjs';
function setup(n=5) {let g=emptyGame();for(let i=1;i<=n;i++)g=addPerson(g,'Pessoa '+i,'p'+i);return g;}
const draw = g=>drawPerson(g,()=>0);
test('cadastro, edição e exclusão; rejeita duplicações',()=>{
 let g=setup(2);assert.throws(()=>addPerson(g,'pessoa 1'),/cadastrado/);
 g=renamePerson(g,'p1','Anderson');assert.equal(g.people[0].name,'Anderson');
 g=removePerson(g,'p2');assert.equal(g.people.length,1);assert.throws(()=>startGame(g));
});
test('40 participantes recebem presentes sem repetição',()=>{
 let g=startGame(setup(40));const drawn=new Set();
 while(g.phase==='draw'){g=draw(g);assert.ok(!drawn.has(g.current));drawn.add(g.current);g=chooseGift(g);assert.doesNotThrow(()=>validateGame(g));}
 assert.equal(g.phase,'final');g=keepGift(g);assert.equal(g.phase,'done');
 assert.equal(drawn.size,40);assert.equal(g.gifts.length,40);assert.equal(new Set(g.gifts.map(x=>x.owner)).size,40);
});
test('roubo transfere presente e vez; terceiro roubo bloqueia',()=>{
 let g=startGame(setup(5));
 g=chooseGift(draw(g),'Caneca'); g=draw(g);g=stealGift(g,1);
 assert.equal(g.current,'p1');assert.equal(g.gifts[0].owner,'p2');assert.equal(g.gifts[0].steals,1);assert.equal(canSteal(g,g.gifts[0]),false);assert.throws(()=>stealGift(g,1));
 g=chooseGift(g);g=draw(g);g=stealGift(g,1);g=chooseGift(g);
 g=draw(g);g=stealGift(g,1);assert.equal(g.gifts[0].steals,3);assert.equal(g.gifts[0].owner,'p4');g=chooseGift(g);
 g=draw(g);assert.equal(canSteal(g,g.gifts[0]),false);assert.throws(()=>stealGift(g,1));g=chooseGift(g);
 assert.equal(g.phase,'final');g=keepGift(g);assert.equal(g.phase,'done');assert.equal(new Set(g.gifts.map(x=>x.owner)).size,5);assert.doesNotThrow(()=>validateGame(g));
});
test('cadeias de roubo não criam duplicatas ou perdem participantes',()=>{
 for(let trial=0;trial<25;trial++){
  let g=startGame(setup(31));let iterations=0;
  while(g.phase!=='done'){
   if(g.phase==='draw') g=drawPerson(g);
   else if(g.phase==='final'){const options=g.gifts.filter(x=>canSteal(g,x));g=Math.random()<.95?stealGift(g,options[Math.floor(Math.random()*options.length)].id):keepGift(g);}
   else {const options=g.gifts.filter(x=>canSteal(g,x));g=options.length&&Math.random()<.8?stealGift(g,options[Math.floor(Math.random()*options.length)].id):chooseGift(g);}
   validateGame(g);assert.equal(new Set(g.gifts.map(x=>x.owner)).size,g.gifts.length);assert.ok(++iterations<400);
  }
  assert.equal(g.gifts.length,31);assert.ok(g.gifts.every(x=>x.steals<=3));
 }
});
test('backup inválido é rejeitado',()=>{
 let g=chooseGift(draw(startGame(setup(3))));
 g.gifts[0].steals=4;assert.throws(()=>validateGame(g));assert.throws(()=>validateGame({}));
});
test('rodada final: primeiro sorteado rouba trocando presente e a vez passa para quem perdeu',()=>{
 let g=startGame(setup(3));
 g=chooseGift(draw(g),'A');g=chooseGift(draw(g),'B');g=chooseGift(draw(g),'C');
 assert.equal(g.phase,'final');assert.equal(g.current,'p1');assert.equal(g.first,'p1');assert.equal(canSteal(g,g.gifts[0]),false);
 g=stealGift(g,2);
 assert.equal(g.gifts[1].owner,'p1');assert.equal(g.gifts[1].steals,1);assert.equal(g.gifts[0].owner,'p2');assert.equal(g.gifts[0].steals,0);
 assert.equal(g.current,'p2');assert.equal(g.phase,'final');assert.equal(canSteal(g,g.gifts[1]),false);
 g=stealGift(g,3);assert.equal(g.current,'p3');assert.equal(g.gifts[2].owner,'p2');assert.equal(g.gifts[0].owner,'p3');
 assert.doesNotThrow(()=>validateGame(g));
 g=keepGift(g);assert.equal(g.phase,'done');assert.equal(g.current,null);assert.throws(()=>keepGift(g));
});
test('rodada final termina quando todos os presentes estão bloqueados',()=>{
 let g=startGame(setup(3));
 g=chooseGift(draw(g));g=chooseGift(draw(g));g=chooseGift(draw(g));
 let steps=0;
 while(g.phase==='final'){const o=g.gifts.find(x=>canSteal(g,x));g=stealGift(g,o.id);validateGame(g);assert.ok(++steps<20);}
 assert.equal(g.phase,'done');assert.equal(hasSteals(g),false);assert.equal(g.log.at(-1).type,'end');
 assert.equal(new Set(g.gifts.map(x=>x.owner)).size,3);
});
test('quem está com presente bloqueado não rouba na rodada final',()=>{
 let g=startGame(setup(3));
 g=chooseGift(draw(g));g=chooseGift(draw(g));g=chooseGift(draw(g));
 g.gifts[0].steals=3;
 assert.equal(canSteal(g,g.gifts[1]),false);assert.equal(hasSteals(g),false);
});
test('partida salva sem primeiro sorteado recupera pelo histórico',()=>{
 let g=chooseGift(draw(startGame(setup(3))));
 delete g.first;
 assert.equal(validateGame(g).first,'p1');
});
