import test from 'node:test';
import assert from 'node:assert/strict';
import {addPerson,emptyGame,removePerson,renamePerson,startGame,drawPerson,chooseGift,stealGift,canSteal,validateGame} from '../public/engine.mjs';
function setup(n=5) {let g=emptyGame();for(let i=1;i<=n;i++)g=addPerson(g,'Pessoa '+i,'p'+i);return g;}
const draw = g=>drawPerson(g,()=>0);
test('cadastro, edição e exclusão; rejeita duplicações',()=>{
 let g=setup(2);assert.throws(()=>addPerson(g,'pessoa 1'),/cadastrado/);
 g=renamePerson(g,'p1','Anderson');assert.equal(g.people[0].name,'Anderson');
 g=removePerson(g,'p2');assert.equal(g.people.length,1);assert.throws(()=>startGame(g));
});
test('40 participantes recebem presentes sem repetição',()=>{
 let g=startGame(setup(40));const drawn=new Set();
 while(g.phase!=='done'){g=draw(g);assert.ok(!drawn.has(g.current));drawn.add(g.current);g=chooseGift(g);assert.doesNotThrow(()=>validateGame(g));}
 assert.equal(drawn.size,40);assert.equal(g.gifts.length,40);assert.equal(new Set(g.gifts.map(x=>x.owner)).size,40);
});
test('roubo transfere presente e vez; terceiro roubo bloqueia',()=>{
 let g=startGame(setup(5));
 g=chooseGift(draw(g),'Caneca'); g=draw(g);g=stealGift(g,1);
 assert.equal(g.current,'p1');assert.equal(g.gifts[0].owner,'p2');assert.equal(g.gifts[0].steals,1);assert.equal(canSteal(g,g.gifts[0]),false);assert.throws(()=>stealGift(g,1));
 g=chooseGift(g);g=draw(g);g=stealGift(g,1);g=chooseGift(g);
 g=draw(g);g=stealGift(g,1);assert.equal(g.gifts[0].steals,3);assert.equal(g.gifts[0].owner,'p4');g=chooseGift(g);
 g=draw(g);assert.equal(canSteal(g,g.gifts[0]),false);assert.throws(()=>stealGift(g,1));g=chooseGift(g);
 assert.equal(g.phase,'done');assert.equal(new Set(g.gifts.map(x=>x.owner)).size,5);assert.doesNotThrow(()=>validateGame(g));
});
test('cadeias de roubo não criam duplicatas ou perdem participantes',()=>{
 for(let trial=0;trial<25;trial++){
  let g=startGame(setup(31));let iterations=0;
  while(g.phase!=='done'){
   if(g.phase==='draw') g=drawPerson(g);
   else {const options=g.gifts.filter(x=>canSteal(g,x));g=options.length&&Math.random()<.8?stealGift(g,options[Math.floor(Math.random()*options.length)].id):chooseGift(g);}
   validateGame(g);assert.ok(++iterations<200);
  }
  assert.equal(g.gifts.length,31);assert.ok(g.gifts.every(x=>x.steals<=3));
 }
});
test('backup inválido é rejeitado',()=>{
 let g=chooseGift(draw(startGame(setup(3))));
 g.gifts[0].steals=4;assert.throws(()=>validateGame(g));assert.throws(()=>validateGame({}));
});
