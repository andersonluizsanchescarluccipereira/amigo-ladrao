export const VERSION = 1;
export const MAX_STEALS = 3;
const clone = value => JSON.parse(JSON.stringify(value));
const fail = message => { throw new Error(message); };
export const emptyGame = (people = []) => ({
  version: VERSION,
  people: clone(people), remaining: [], gifts: [], current: null,
  phase: 'setup', blockedGift: null, log: []
});
export const newId = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
const nameOf = (game, id) => game.people.find(p => p.id === id)?.name ?? 'Participante';
export const addPerson = (game, rawName, id = newId()) => {
  if (game.phase !== 'setup') fail('Finalize ou reinicie a partida para cadastrar participantes.');
  const name = String(rawName).trim().replace(/\s+/g, ' ');
  if (!name) fail('Digite um nome.');
  if (name.length > 80) fail('Digite um nome com até 80 caracteres.');
  if (game.people.some(p => p.name.localeCompare(name, 'pt-BR', { sensitivity: 'base' }) === 0))
    fail('Esse nome já está cadastrado. Use um apelido para diferenciar.');
  if (game.people.some(p => p.id === id)) fail('Identificador duplicado.');
  const next = clone(game);
  next.people.push({ id, name });
  return next;
};
export const removePerson = (game, id) => {
  if (game.phase !== 'setup') fail('Não é possível remover participantes durante a partida.');
  const next = clone(game);
  next.people = next.people.filter(p => p.id !== id);
  return next;
};
export const renamePerson = (game, id, rawName) => {
  if (game.phase !== 'setup') fail('Não é possível editar nomes durante a partida.');
  const position = game.people.findIndex(p => p.id === id);
  if (position === -1) fail('Participante não encontrado.');
  const removed = removePerson(game,id);
  const next = addPerson(removed, rawName, id);
  next.people.splice(position,0,next.people.pop());
  return next;
};
export const startGame = game => {
  if (game.phase !== 'setup' || game.people.length < 2) fail('Cadastre pelo menos duas pessoas.');
  const next = emptyGame(game.people);
  next.phase = 'draw';
  next.remaining = next.people.map(p => p.id);
  return next;
};
export const drawPerson = (game, random = Math.random) => {
  if (game.phase !== 'draw' || !game.remaining.length) fail('Não há ninguém para sortear agora.');
  const next = clone(game);
  const index = Math.min(next.remaining.length-1, Math.max(0, Math.floor(random() * next.remaining.length)));
  const [id] = next.remaining.splice(index, 1);
  next.current = id;
  next.phase = 'action';
  next.blockedGift = null;
  next.log.push({ type:'draw', text: nameOf(next,id) + ' foi sorteado(a).' });
  return next;
};
const nextTurn = next => {
  next.current = null;
  next.blockedGift = null;
  next.phase = next.remaining.length ? 'draw' : 'done';
  return next;
};
export const canSteal = (game, gift) =>
  game.phase === 'action' && gift.owner !== game.current && gift.steals < MAX_STEALS && gift.id !== game.blockedGift;
export const chooseGift = (game, rawLabel = '') => {
  if (game.phase !== 'action' || !game.current) fail('Sorteie alguém primeiro.');
  if (game.gifts.length >= game.people.length) fail('Não há mais presentes na mesa.');
  const next = clone(game);
  const id = next.gifts.length + 1;
  const label = String(rawLabel).trim().slice(0,80);
  next.gifts.push({ id, label, owner: next.current, steals: 0 });
  next.log.push({type:'pick', text: nameOf(next,next.current) + ' pegou ' + (label || 'o presente #' + id) + ' da mesa.'});
  return nextTurn(next);
};
export const stealGift = (game,id) => {
  const original = game.gifts.find(g => g.id === id);
  if (!original || !canSteal(game, original)) fail('Esse presente não pode ser roubado agora.');
  const next = clone(game);
  const gift = next.gifts.find(g => g.id === id);
  const victim = gift.owner, thief = next.current;
  gift.owner = thief;
  gift.steals++;
  next.log.push({ type:'steal', text: nameOf(next,thief) + ' roubou ' + (gift.label || 'o presente #' + gift.id) + ' de ' + nameOf(next,victim) + ' (' + gift.steals + '/' + MAX_STEALS + ').' + (gift.steals === MAX_STEALS ? ' Presente bloqueado!' : '') });
  next.current = victim;
  next.blockedGift = id;
  return next;
};
export const validateGame = game => {
  if (!game || game.version !== VERSION || !['setup','draw','action','done'].includes(game.phase) ||
      !Array.isArray(game.people) || !Array.isArray(game.gifts) || !Array.isArray(game.remaining) || !Array.isArray(game.log))
    fail('Arquivo de partida inválido.');
  const ids = new Set();
  for (const p of game.people) {
    if (!p || typeof p.name !== 'string' || !p.name.trim() || p.name.length > 80 || typeof p.id !== 'string' || ids.has(p.id)) fail('Cadastro inválido.');
    ids.add(p.id);
  }
  const remaining = new Set(game.remaining), owners = new Set(), giftIds = new Set();
  if (remaining.size !== game.remaining.length || game.remaining.some(id => !ids.has(id))) fail('Fila inválida.');
  for (const g of game.gifts) {
    if (!g || !Number.isInteger(g.id) || g.id < 1 || g.id > game.gifts.length || giftIds.has(g.id) || !ids.has(g.owner) || owners.has(g.owner) || remaining.has(g.owner) ||
      !Number.isInteger(g.steals) || g.steals < 0 || g.steals > MAX_STEALS || typeof g.label !== 'string' || g.label.length > 80) fail('Presente inválido.');
    owners.add(g.owner); giftIds.add(g.id);
  }
  if (game.phase === 'setup') {
    if (game.gifts.length || game.remaining.length || game.current !== null || game.blockedGift !== null) fail('Cadastro inconsistente.');
  } else {
    if (ids.size < 2) fail('Partida sem participantes suficientes.');
    if (game.phase === 'action') {
      if (!ids.has(game.current) || owners.has(game.current) || remaining.has(game.current) || ids.size !== owners.size + remaining.size + 1) fail('Jogada inconsistente.');
      if (game.blockedGift !== null && !giftIds.has(game.blockedGift)) fail('Bloqueio inválido.');
    } else {
      if (game.current !== null || game.blockedGift !== null || ids.size !== owners.size + remaining.size || (game.phase === 'draw' && !remaining.size) || (game.phase === 'done' && remaining.size)) fail('Partida inconsistente.');
    }
  }
  if (game.log.some(l => !l || typeof l.text !== 'string' || !['draw','pick','steal'].includes(l.type))) fail('Histórico inválido.');
  return clone(game);
};
