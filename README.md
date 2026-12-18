# Data Views do Marketing Cloud

Site que explica as **system data views** do Salesforce Marketing Cloud Engagement (SFMC) para quem não é técnico e **monta consultas SQL** a partir das tabelas escolhidas. A interface é toda em português do Brasil.

O site **não se conecta ao Marketing Cloud**: ele só gera o texto da consulta para copiar e colar numa SQL Query Activity do Automation Studio.

---

## O que dá para fazer

| Aba | Para quê |
| --- | --- |
| **Início** | Ponto de partida. Responde "o que você quer descobrir?" com cartões de intenção, exemplos clicáveis e busca. |
| **Perguntas prontas** | Consultas comuns já escritas, como "Quem abriu os emails de uma jornada?". Você preenche os campos (jornada, dias) e copia. |
| **Tabelas** | Lista e detalhe de cada data view: para que serve, o que cada campo traz (com o tipo em português), com quais tabelas se liga e os cuidados. |
| **Mapa** | **Bancada**: escolha tabelas numa prateleira, veja-as no centro e as ligações aparecem entre elas, inclusive as tabelas de ponte. Tem pan, zoom, enquadramento automático e detalhes ao passar o mouse nas ligações. O botão **Ver mapa completo** mostra todas as tabelas. |
| **Cuidados** | Cruzamentos entre tabelas e armadilhas comuns: retenção, fuso horário, BU, aberturas estimadas etc. |
| **Minha consulta** | Gaveta que monta o SQL em três passos: escolher tabelas, refinar (campos, período por tabela, nome da jornada, email) e gerar. Diz também como criar a Data Extension de destino. |

Outros recursos:
- **Busca global**: `⌘K`, `Ctrl+K` ou `/`.
- **Glossário**: termos como BU, JobID e Data Extension abrem uma explicação ao clicar.
- **Tema** Automático, Claro ou Escuro.

### Catálogo

O conteúdo vem de `data/catalog.json`, com 9 famílias:

| Item | Quantidade |
| --- | --- |
| Data views | 38 |
| Campos | 490 |
| Ligações entre tabelas | 70 |

As 9 famílias são: Assinantes; Envio e engajamento (email); Jornadas; Automações; Endereços; Mobile (SMS e Mobile Connect); Chat (WhatsApp e LINE); Push; e Rastreamento.

Cada view e cada ligação traz os links das fontes. Itens sem confirmação oficial aparecem com os selos **Parcial** ou **A confirmar**.

---

## Requisitos

- Node.js 22.12 ou mais novo.
- npm.

## Rodar localmente

```bash
npm install
npm run dev
```

Abra o endereço que o Vite mostrar, normalmente http://localhost:5173.

## Gerar a versão para publicar

```bash
npm run build     # checa os tipos e gera dist/
npm run preview   # serve dist/ em http://localhost:4173 para conferir
```

A pasta `dist/` é um **site estático**, com caminhos relativos. Pode ser publicado em qualquer servidor ou subpasta, sem backend.

### Na Cloudflare

O `wrangler.jsonc` publica `dist/` como site estático (Workers Static Assets), sem código de Worker:

```bash
npm run build
npx wrangler deploy
```

Os cabeçalhos de segurança (CSP, HSTS e outros) ficam em `public/_headers` e vão junto no build. O CSP libera o script inline de tema do `index.html` pelo hash: se esse script mudar, recalcule o hash.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Checagem de tipos (`tsc`) e build de produção |
| `npm run preview` | Serve o build na porta 4173 |
| `npm run catalogo` | Valida o catálogo: campos, ligações e pendências |

Para listar o que ainda está a confirmar no catálogo: `node scripts/validar-catalogo.mjs --pendencias`.

> Os testes automatizados (Vitest e Playwright) e a documentação interna ficam fora deste repositório. Os scripts `test`, `e2e` e `verificar` do `package.json` só funcionam no ambiente de desenvolvimento original.

---

## Tecnologia

| Parte | Uso |
| --- | --- |
| [React 19](https://react.dev) + [TypeScript](https://www.typescriptlang.org) | Interface |
| [Vite 8](https://vite.dev) | Desenvolvimento e build |
| [@xyflow/react](https://reactflow.dev) | Mapa completo |
| [Motion](https://motion.dev) | Animações: voo dos cartões, gaveta, itens que entram e saem |
| [Base UI](https://base-ui.com) | Componentes acessíveis: gaveta, popover do glossário, busca, recolhíveis |
| [lucide-react](https://lucide.dev) | Ícones |
| Atkinson Hyperlegible Next e Mono | Fontes de leitura fácil, servidas pelo próprio site |

## Estrutura

```
data/catalog.json        Catálogo: views, campos, ligações e fontes
scripts/                 Validador do catálogo
src/
  lib/catalogo.ts        Leitura do catálogo e busca em português
  lib/sql/               Planejador de junções e gerador de SQL (puro, sem DOM)
  state/estado.tsx       Estado global: aba, seleção, consulta, endereço (#)
  content/               Perguntas prontas, cuidados, glossário, campos essenciais
  components/
    inicio/              Página Início
    busca/               Busca global (⌘K)
    ready/               Perguntas prontas
    tables/              Aba Tabelas e categorias recolhíveis
    guide/               Cuidados e cruzamentos
    diagram/             Mapa: bancada (bancada/) e mapa completo
    panel/               Explicação da tabela e gaveta "Minha consulta"
    ui/                  Componentes base: Botao, Gaveta, Termo, Quadro, Presenca…
  styles/                Tokens de cor, tipografia (por papel), espaço e movimento
index.html               Página principal, com o script do tema antes da pintura
amostra-ui.html          Página de amostra dos componentes de interface
```

## Como a consulta é montada

O módulo `src/lib/sql/` transforma a seleção em SQL de forma **determinística**: a mesma seleção gera sempre o mesmo texto.

- **Ligações:** as tabelas se ligam pelo caminho de menor custo no grafo do catálogo. Ligações com mais pares de campos são preferidas, e quando falta uma tabela de ponte ela entra sozinha. Sem caminho entre as tabelas não há SQL; nunca há `CROSS JOIN`.
- **Eventos:** dois ou mais eventos de email (aberturas, cliques, rejeições…) se ligam sempre por `_Sent`, nunca entre si.
- **Período:** cada tabela com data pode ter "Só os últimos N dias". Na tabela principal o filtro vai no `WHERE`; numa tabela juntada vai no `ON`, para o `LEFT JOIN` continuar `LEFT`.
- **Jornada:** o filtro de jornada inclui `_Journey`, pela `_JourneyActivity`, e escapa aspas.
- **Só a primeira vez:** a opção (`IsUnique = 1`) evita repetir a mesma pessoa em tabelas de evento.
- **Proteções e avisos:**
  - campos `Text(max)` saem como `LEFT(campo, 4000)`;
  - tipos diferentes numa ligação recebem `CAST` para `VARCHAR(50)`;
  - email, SMS e jornada na mesma consulta são recusados, porque multiplicam linhas;
  - tabelas que só enxergam a BU em que a consulta roda geram aviso.
- **Nome na tela:** o `dbo.` aparece antes do nome da tabela na tela, mas não entra no SQL.

## Acessibilidade e movimento

- Contraste WCAG AA nos temas claro e escuro.
- Navegação completa por teclado, com foco visível.
- Alvos de toque de 44px.
- Funciona a partir de 360px de largura.
- As animações respeitam `prefers-reduced-motion`: quem pede menos movimento vê trocas diretas.

## Mudar o conteúdo

| O quê | Onde |
| --- | --- |
| Tabelas, campos e ligações | `data/catalog.json` (rode `npm run catalogo` depois) |
| Perguntas prontas | `src/content/consultas.ts` |
| Cruzamentos e cuidados | `src/content/cuidados.ts` |
| Termos do glossário | `src/content/glossario.ts` |
| Campos marcados por padrão em cada tabela | `src/content/essenciais.ts` |

## Limitações

- As consultas geradas **ainda não foram executadas numa conta real do Marketing Cloud**. Revise o SQL antes de usá-lo em produção.
- Itens marcados como **A confirmar** dependem de fontes não oficiais (guias da comunidade) e podem mudar.
- A lista de campos essenciais por tabela é um rascunho e precisa de revisão.

## Fontes

- [Salesforce Help: Data Views](https://help.salesforce.com/s/articleView?id=mktg.mc_as_data_views.htm&type=5) e as páginas de cada view.
- [Guia de System Data Views de Mateusz Dąbrowski](https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/config/system-data-views/), com os guias de Mobile Connect e Mobile Push.
- Salesforce Stack Exchange, o diagrama de Cameron Robert e dataviews.pro, usados só como apoio. Cada item do catálogo traz os links específicos.
