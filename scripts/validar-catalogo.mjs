// Valida data/catalog.json. Uso: node scripts/validar-catalogo.mjs [--pendencias]
import { readFileSync } from 'node:fs';

const arquivo = new URL('../data/catalog.json', import.meta.url);
const { familias, views, relacoes } = JSON.parse(readFileSync(arquivo, 'utf8'));

const erros = [];
const exigir = (ok, msg) => { if (!ok) erros.push(msg); };
const texto = (v) => typeof v === 'string' && v.trim() !== '';
const repetidos = (lista) => lista.filter((x, i) => lista.indexOf(x) !== i);

const idsFamilias = familias.map((f) => f.id);
repetidos(idsFamilias).forEach((id) => erros.push(`família repetida: ${id}`));
repetidos(views.map((v) => v.id)).forEach((id) => erros.push(`view repetida: ${id}`));
familias.forEach((f) => {
  exigir(texto(f.id) && texto(f.nome), `família sem id ou nome: ${JSON.stringify(f)}`);
  exigir(views.some((v) => v.familia === f.id), `família sem nenhuma view: ${f.id}`);
});

const camposPorView = new Map();
for (const v of views) {
  for (const chave of ['id', 'apelido', 'familia', 'status', 'resumo', 'escopo', 'retencao']) {
    exigir(texto(v[chave]), `${v.id}: falta ${chave}`);
  }
  exigir(idsFamilias.includes(v.familia), `${v.id}: família inexistente "${v.familia}"`);
  exigir(['principal', 'parcial'].includes(v.status), `${v.id}: status inválido "${v.status}"`);
  exigir(Array.isArray(v.fonte) && v.fonte.length > 0, `${v.id}: sem fonte`);
  exigir(Array.isArray(v.campos) && v.campos.length > 0, `${v.id}: sem campos`);
  const nomes = v.campos.map((c) => c.nome);
  repetidos(nomes.map((n) => n.toLowerCase())).forEach((n) => erros.push(`${v.id}: campo repetido ${n}`));
  v.campos.forEach((c) => exigir(texto(c.nome) && texto(c.tipo) && texto(c.descricao), `${v.id}.${c.nome}: campo incompleto`));
  camposPorView.set(v.id, new Set(nomes));
}

const paresDeViews = [];
for (const r of relacoes) {
  const nome = `${r.a} x ${r.b}`;
  exigir(r.a !== r.b, `${nome}: relação da view com ela mesma`);
  exigir(camposPorView.has(r.a), `${nome}: view inexistente ${r.a}`);
  exigir(camposPorView.has(r.b), `${nome}: view inexistente ${r.b}`);
  exigir(Array.isArray(r.pares) && r.pares.length > 0, `${nome}: sem pares de campos`);
  exigir(Array.isArray(r.fonte) && r.fonte.length > 0, `${nome}: sem fonte`);
  for (const [campoA, campoB] of r.pares) {
    exigir(camposPorView.get(r.a)?.has(campoA), `${nome}: ${r.a} não tem o campo ${campoA}`);
    exigir(camposPorView.get(r.b)?.has(campoB), `${nome}: ${r.b} não tem o campo ${campoB}`);
  }
  paresDeViews.push([r.a, r.b].sort().join(' x '));
}
repetidos(paresDeViews).forEach((p) => erros.push(`relação repetida: ${p}`));
const isoladas = views.filter((v) => !relacoes.some((r) => r.a === v.id || r.b === v.id)).map((v) => v.id);

const aConfirmar = (s) => /a confirmar:/i.test(s ?? '');
const pendencias = [
  ...views.flatMap((v) => [
    ...['resumo', 'escopo', 'retencao'].filter((k) => aConfirmar(v[k])).map((k) => `[${k}] ${v.id}: ${v[k]}`),
    ...v.campos.filter((c) => aConfirmar(c.observacao)).map((c) => `[campo] ${v.id}.${c.nome}: ${c.observacao}`),
  ]),
  ...relacoes.filter((r) => aConfirmar(r.observacao)).map((r) => `[relação] ${r.a} x ${r.b}: ${r.observacao}`),
];

console.log(`Views: ${views.length} | Campos: ${views.reduce((n, v) => n + v.campos.length, 0)} | Relações: ${relacoes.length} | A confirmar: ${pendencias.length}`);
for (const f of familias) {
  const doGrupo = views.filter((v) => v.familia === f.id);
  console.log(`  ${f.nome}: ${doGrupo.map((v) => `${v.id} (${v.campos.length}${v.status === 'parcial' ? ', parcial' : ''})`).join(', ')}`);
}
if (isoladas.length) console.log(`  Sem relação com outras views: ${isoladas.join(', ')}`);
if (process.argv.includes('--pendencias')) console.log('\n' + pendencias.join('\n'));
if (erros.length) {
  console.error(`\nCatálogo inválido (${erros.length}):\n- ${erros.join('\n- ')}`);
  process.exit(1);
}
console.log('Catálogo válido.');
