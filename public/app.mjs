import { emptyGame, addPerson, removePerson, renamePerson, startGame, drawPerson, chooseGift, stealGift, keepGift, canSteal, validateGame, MAX_STEALS } from './engine.mjs';

const KEY = 'amigo-ladrao-v1';
const app = document.querySelector('#app');
const modal = document.querySelector('#dialog');
const backup = document.querySelector('#backup-input');
const toast = document.querySelector('#toast');
let game = emptyGame(), undo = [], toastTimer, installEvent = null, storageOK = true;
try {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    const saved = JSON.parse(raw);
    game = validateGame(saved.game);
    undo = Array.isArray(saved.undo) ? saved.undo.map(validateGame) : [];
  }
} catch { storageOK = false; }
const esc = value => String(value ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const nameOf = id => game.people.find(p => p.id === id)?.name || '';
const giftName = g => g.label || 'Presente #' + g.id;
const initials = name => name.split(/\s+/).slice(0,2).map(n => Array.from(n)[0]?.toUpperCase() || '').join('');
const notify = (message, error=false) => {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.className = 'show' + (error ? ' error' : '');
  toastTimer = setTimeout(() => toast.className = '', 4200);
};
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({game, undo})); storageOK = true; }
  catch { storageOK = false; notify('Não foi possível salvar no navegador. Exporte um backup.', true); }
}
function commit(next, remember=true) {
  validateGame(next);
  if (remember) undo.push(game);
  if (undo.length > 120) undo.shift();
  game = next;
  save();
  render();
}
function run(action) {
  try { action(); } catch (err) { notify(err.message || 'Não foi possível concluir a ação.',true); }
}
function showDialog(title, body, actions) {
  if (modal.open) modal.close();
  modal.innerHTML = '<h2 id="dialog-title">'+esc(title)+'</h2>'+body+'<div class="dialog-actions">'+actions+'</div>';
  modal.showModal();
}
function confirmAction(title, description, label, cb, danger=false) {
  showDialog(title, '<p>'+esc(description)+'</p>', '<button class="btn outline" data-close>Cancelar</button><button class="btn '+(danger?'danger':'primary')+'" id="accept">'+esc(label)+'</button>');
  modal.querySelector('#accept').addEventListener('click', () => { modal.close(); run(cb); });
}
function renderSetup() {
  const n = game.people.length;
  return `
  <section class="hero"><div><div class="hero-kicker">🎄 Natal em família</div><h1>Que comece a<br>brincadeira!</h1><p>Cadastre os participantes e deixe o sorteio com a gente.</p></div><div class="hero-gift" aria-hidden="true">🎁</div></section>
  <div class="grid"><div class="stack">
    <section class="card">
      <div class="card-head"><div><h2>Participantes</h2><p class="sub">Adicione apenas os nomes de quem vai jogar.</p></div><span class="count">${n} ${n===1?'pessoa':'pessoas'}</span></div>
      <form id="person-form" class="form"><input id="person-name" name="name" type="text" placeholder="Nome do participante" aria-label="Nome do participante" maxlength="80" required autocomplete="off"><button class="btn" type="submit">＋ Adicionar</button></form>
      ${n ? '<ul class="list">'+game.people.map(p=>`<li class="person"><span class="avatar" aria-hidden="true">${esc(initials(p.name))}</span><span class="name">${esc(p.name)}</span><button class="mini" data-action="edit" data-id="${esc(p.id)}" aria-label="Editar ${esc(p.name)}">Editar</button><button class="mini" data-action="remove" data-id="${esc(p.id)}" aria-label="Remover ${esc(p.name)}">✕</button></li>`).join('')+'</ul>' : '<div class="empty"><span class="empty-icon">👥</span>Nenhum participante ainda.<br>Adicione o primeiro nome para começar.</div>'}
      <div class="start-area"><button class="btn primary full" data-action="start" ${n < 2?'disabled':''}>🎲 Iniciar brincadeira</button><p class="notice"><span aria-hidden="true">💾</span>${storageOK?'Os dados são salvos neste dispositivo.':'Armazenamento indisponível. Use backup.'} ${n<2?'São necessárias pelo menos duas pessoas.':''}</p></div>
    </section>
  </div><div class="stack">
    <section class="card"><h2>Como jogar</h2><ul class="rule-list">
      <li><span class="rule-icon">🎲</span><div><b>Sorteie uma pessoa</b>O aplicativo escolhe quem joga, sem repetir nomes.</div></li>
      <li><span class="rule-icon">🎁</span><div><b>Escolha ou roube</b>O participante pega um presente da mesa ou de outra pessoa.</div></li>
      <li><span class="rule-icon">🔄</span><div><b>Quem perdeu joga</b>A pessoa roubada escolhe outro presente. Não vale recuperar o mesmo imediatamente.</div></li>
      <li><span class="rule-icon">🔒</span><div><b>Até três roubos</b>No terceiro roubo, o presente fica definitivamente com quem o roubou.</div></li>
      <li><span class="rule-icon">🔁</span><div><b>Rodada final</b>Com todos sorteados, o primeiro pode roubar outra vez, entregando o seu presente a quem perdeu. A pessoa roubada também pode roubar, e assim por diante, até alguém decidir ficar com o presente ou não sobrar presente para roubar.</div></li>
    </ul></section>
  </div></div>`;
}
function renderGifts(){
  if (!game.gifts.length) return '<div class="empty"><span class="empty-icon">🎁</span>Os presentes aparecerão aqui durante a brincadeira.</div>';
  return '<div class="gift-list">'+game.gifts.map(g=>{
    const locked = g.steals === MAX_STEALS;
    const blocked = g.id === game.blockedGift;
    const mine = game.phase==='final' && g.owner === game.current;
    const button = locked ? '<span class="lock">🔒 Definitivo</span>' :
      mine ? '<span class="lock mine">Seu presente</span>' :
      blocked && (game.phase==='action' || game.phase==='final') ? '<span class="lock">Não agora</span>' :
      canSteal(game,g) ? `<button class="btn small primary" data-action="steal" data-id="${g.id}">Roubar</button>` : '';
    return `<div class="gift ${locked?'locked-gift':''}"><div class="gift-icon" aria-hidden="true">${locked?'🔒':'🎁'}</div><div class="gift-data"><strong>${esc(giftName(g))}</strong><span>Com ${esc(nameOf(g.owner))}</span><div class="steals" aria-label="${g.steals} de 3 roubos">${Array.from({length:3},(_,i)=>'<i class="'+(i<g.steals?'on':'')+'"></i>').join('')} ${g.steals}/3 roubos</div></div>${button}</div>`;
  }).join('')+'</div>';
}
function renderGame(){
  const n = game.people.length, resolved = game.gifts.length, pct = Math.round(resolved/n*100);
  const locked = game.gifts.filter(g=>g.steals === MAX_STEALS).length;
  let turn = '';
  if (game.phase === 'draw') {
    turn = `<section class="card action-card"><div class="turn-label">PRÓXIMO SORTEIO</div><h1 class="turn-name small">Quem vai jogar?</h1><p class="sub">Restam ${game.remaining.length} ${game.remaining.length===1?'participante':'participantes'} para sortear.</p><div class="action-buttons"><button class="btn primary full" data-action="draw">🎲 Sortear próximo participante</button></div></section>`;
  } else if (game.phase === 'action') {
    turn = `<section class="card action-card draw-effect"><div class="turn-label">${game.blockedGift?'FOI ROUBADO(A) · SUA VEZ':'PESSOA SORTEADA · SUA VEZ'}</div><h1 class="turn-name">${esc(nameOf(game.current))}</h1><p class="sub">${game.blockedGift?'Escolha um presente da mesa ou roube outro permitido.':'Escolha um presente da mesa ou roube de alguém.'}</p><div class="action-buttons"><button class="btn primary full" data-action="pick">🎁 Escolher presente da mesa</button></div></section>`;
  } else if (game.phase === 'final') {
    const own = game.gifts.find(g=>g.owner===game.current);
    turn = `<section class="card action-card draw-effect"><div class="turn-label">RODADA FINAL · ${game.blockedGift?'FOI ROUBADO(A) · ':''}SUA VEZ</div><h1 class="turn-name">${esc(nameOf(game.current))}</h1><p class="sub">Você está com <strong>${esc(giftName(own))}</strong>. Pode roubar um presente não bloqueado e entregar o seu a quem perdeu, ou ficar com ele e encerrar a brincadeira.</p><div class="action-buttons"><button class="btn primary full" data-action="keep">✋ Ficar com meu presente e encerrar</button></div></section>`;
  } else {
    turn = `<section class="card action-card done"><div class="celebrate" aria-hidden="true">🎉</div><div class="turn-label">BRINCADEIRA ENCERRADA</div><h1 class="turn-name small">Todo mundo presenteado!</h1><p class="sub">Os ${n} participantes terminaram com um presente. Confira a lista final e guarde a lembrança da ceia.</p><div class="action-buttons"><button class="btn full" data-action="new-game">Jogar novamente</button></div></section>`;
  }
  return `
  <section class="card progress-card"><div><h2>${game.phase==='done'?'Partida finalizada':game.phase==='final'?'Rodada final':'Brincadeira em andamento'}</h2><p class="sub">${resolved} de ${n} pessoas com presente</p></div><span class="count">${pct}%</span><div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Progresso da brincadeira"><div class="progress-fill" style="width:${pct}%"></div></div></section>
  <div class="stats"><div class="stat"><strong>${n}</strong><span>Participantes</span></div><div class="stat"><strong>${n-resolved}</strong><span>Na mesa</span></div><div class="stat"><strong>${locked}</strong><span>Definitivos</span></div></div>
  <div class="grid"><div class="stack">${turn}
    <section class="card"><div class="card-head"><div><h2>Presentes</h2><p class="sub">${game.phase==='done'?'Resultado final':game.phase==='action'||game.phase==='final'?'Toque em Roubar para escolher um presente.':'Confira quem está com cada presente.'}</p></div><span class="count">${resolved}</span></div>${renderGifts()}</section>
  </div><div class="stack">
    <section class="card"><h2>Histórico da partida</h2><p class="sub">Sorteios, escolhas e roubos.</p><div class="history" style="margin-top:16px">${game.log.length ? [...game.log].reverse().map(l=>'<div class="history-row"><span class="history-icon">'+({draw:'🎲',pick:'🎁',steal:'🔄',final:'🔁',end:'🏁'}[l.type])+'</span><span>'+esc(l.text)+'</span></div>').join('') : '<div class="empty">As jogadas aparecerão aqui.</div>'}</div></section>
    ${game.remaining.length?'<section class="card"><div class="card-head"><h2>Aguardando sorteio</h2><span class="count">'+game.remaining.length+'</span></div><div class="history">'+game.remaining.map(id=>'<div class="history-row">'+esc(nameOf(id))+'</div>').join('')+'</div></section>':''}
    <div class="footer-row"><button class="btn outline" data-action="undo" ${!undo.length?'disabled':''}>↶ Desfazer última ação</button></div>
    <p class="notice"><span>💾</span>${storageOK?'Partida salva neste dispositivo.':'Salvamento indisponível; exporte um backup.'}</p>
  </div></div>`;
}
function render(){app.innerHTML = game.phase === 'setup' ? renderSetup() : renderGame();}
function exportBackup() {
  const blob=new Blob([JSON.stringify({game,undo},null,2)], {type:'application/json'});
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download='amigo-ladrao-backup.json'; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000); notify('Backup gerado.');
}
function showMenu(){
  showDialog('Opções', '<div class="menu-list">'+
  '<button class="btn outline" data-menu="install">📲 Instalar no celular</button>'+
  '<button class="btn outline" data-menu="export">⬇ Exportar backup</button>'+
  '<button class="btn outline" data-menu="import">⬆ Restaurar backup</button>'+
  (game.phase!=='setup'?'<button class="btn outline" data-menu="restart">↻ Reiniciar partida (manter nomes)</button>':'')+
  '<button class="btn danger" data-menu="clear">Apagar todos os dados</button>'+
  '</div><p class="notice">Os participantes e a partida ficam apenas neste navegador. Use o backup para transferi-los a outro dispositivo.</p>', '<button class="btn" data-close>Fechar</button>');
}
app.addEventListener('submit',e=>{
  if(e.target.id!=='person-form')return;
  e.preventDefault();
  run(()=>{commit(addPerson(game,new FormData(e.target).get('name')), false); document.querySelector('#person-name').focus();});
});
app.addEventListener('click', e=>{
  const button=e.target.closest('[data-action]'); if(!button || button.disabled)return;
  const id=button.dataset.id;
  run(()=>{
    switch(button.dataset.action){
      case 'remove': {
        const person=game.people.find(p=>p.id===id);
        if(person) confirmAction('Remover participante?', 'Remover '+person.name+' da lista?','Remover',()=>commit(removePerson(game,id),false),true);
        break;
      }
      case 'edit':{
        showDialog('Editar participante','<form id="edit-form"><label for="edit-name">Nome</label><input id="edit-name" name="name" maxlength="80" required value="'+esc(nameOf(id))+'"></form>','<button class="btn outline" data-close>Cancelar</button><button class="btn" type="submit" form="edit-form">Salvar</button>');
        modal.querySelector('#edit-form').addEventListener('submit',ev=>{ev.preventDefault();run(()=>{const next=renamePerson(game,id,new FormData(ev.target).get('name'));modal.close();commit(next,false);});});
        break;
      }
      case 'start': undo=[];commit(startGame(game),false);break;
      case 'draw': commit(drawPerson(game)); window.scrollTo({top:0,behavior:'smooth'});break;
      case 'pick': {
        showDialog('Escolher presente da mesa','<p>Confirme o presente escolhido por <strong>'+esc(nameOf(game.current))+'</strong>. Se quiser, dê um nome para identificá-lo.</p><form id="gift-form"><label for="gift-name">Nome do presente (opcional)</label><input id="gift-name" name="label" maxlength="80" placeholder="Presente #'+(game.gifts.length+1)+'"></form>','<button class="btn outline" data-close>Cancelar</button><button class="btn primary" form="gift-form" type="submit">Confirmar</button>');
        modal.querySelector('#gift-form').addEventListener('submit',ev=>{ev.preventDefault();run(()=>{const next=chooseGift(game,new FormData(ev.target).get('label'));modal.close();commit(next);});});
        break;
      }
      case 'steal': {
        const gift=game.gifts.find(g=>g.id===Number(id));
        if(!gift||!canSteal(game,gift))throw Error('Esse presente não pode ser roubado.');
        const own=game.phase==='final'?game.gifts.find(g=>g.owner===game.current):null;
        confirmAction('Confirmar roubo?',nameOf(game.current)+' vai roubar '+giftName(gift)+' de '+nameOf(gift.owner)+'.'+(own?' '+nameOf(gift.owner)+' fica com '+giftName(own)+'.':'')+(gift.steals===2?' Este será o terceiro roubo: o presente ficará bloqueado.':''),'Roubar',()=>{commit(stealGift(game,gift.id));window.scrollTo({top:0,behavior:'smooth'});});
        break;
      }
      case 'keep': confirmAction('Encerrar a brincadeira?', nameOf(game.current)+' vai ficar com o presente atual e a rodada final termina.','Encerrar',()=>commit(keepGift(game)));break;
      case 'undo': if(undo.length)confirmAction('Desfazer última ação?', 'A partida voltará ao estado anterior.','Desfazer',()=>{game=undo.pop();save();render();notify('Última ação desfeita.');});break;
      case 'new-game': confirmAction('Nova partida?', 'Os participantes serão mantidos, mas a partida atual será apagada.','Nova partida',()=>{undo=[];commit(emptyGame(game.people),false);});break;
    }
  });
});
document.querySelector('#menu-btn').addEventListener('click',showMenu);
modal.addEventListener('click', e=>{
  if(e.target.closest('[data-close]')) {modal.close();return;}
  const button=e.target.closest('[data-menu]'); if(!button)return;
  modal.close();
  switch(button.dataset.menu){
    case 'export':exportBackup();break;
    case 'import':backup.value='';backup.click();break;
    case 'restart':confirmAction('Reiniciar partida?','O histórico e os presentes serão apagados. Os participantes permanecerão cadastrados.','Reiniciar',()=>{undo=[];commit(emptyGame(game.people),false);},true);break;
    case 'clear':confirmAction('Apagar todos os dados?','Esta ação apaga a lista, a partida e o histórico neste dispositivo. Exporte um backup antes, se necessário.','Apagar',()=>{undo=[];commit(emptyGame(),false);},true);break;
    case 'install':
      if(installEvent){installEvent.prompt();installEvent.userChoice.finally(()=>installEvent=null);}
      else showDialog('Instalar no celular','<p><b>iPhone:</b> abra no Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.</p><p><b>Android:</b> abra no Chrome, toque no menu ⋮ e em Instalar app ou Adicionar à tela inicial.</p><p>Se o atalho já estiver instalado, basta abrir pelo ícone.</p>','<button class="btn" data-close>Entendi</button>');
      break;
  }
});
backup.addEventListener('change', async ()=>{
  try{
    const file=backup.files?.[0];if(!file)return;
    if(file.size>20*1024*1024)throw Error('O arquivo é grande demais.');
    const contents=JSON.parse(await file.text());
    const restored=validateGame(contents.game);
    const restoredUndo=Array.isArray(contents.undo)?contents.undo.slice(-120).map(validateGame):[];
    confirmAction('Restaurar partida?', 'O backup substituirá o estado atual deste dispositivo.','Restaurar',()=>{game=restored;undo=restoredUndo;save();render();notify('Backup restaurado.');});
  }catch(err){notify('Não foi possível restaurar: '+err.message,true);}
});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event;});
window.addEventListener('storage',event=>{
  if(event.key!==KEY || !event.newValue)return;
  try{const data=JSON.parse(event.newValue);game=validateGame(data.game);undo=Array.isArray(data.undo)?data.undo.map(validateGame):[];render();notify('Partida atualizada em outra aba.');}catch{}
});
render();
if(!storageOK)notify('Não foi possível recuperar os dados salvos.',true);
if('serviceWorker' in navigator && location.protocol!=='file:') navigator.serviceWorker.register('./sw.js').catch(()=>{});
