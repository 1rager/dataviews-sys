/** Página só para testes e revisão visual dos componentes de ui/ (rota /amostra-ui.html). Não faz parte do app. */
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
import '@fontsource/atkinson-hyperlegible-mono/latin-400.css';
import '@fontsource/atkinson-hyperlegible-mono/latin-700.css';
import { LazyMotion, MotionConfig } from 'motion/react';
import { domAnimation } from '../../styles/movimento';
import '../../styles/movimento.css';
import '../../styles/base.css';
import { Botao } from './Botao';
import { ChipTabela } from './ChipTabela';
import { Gaveta } from './Gaveta';
import { ItemPresenca, Presenca } from './Presenca';
import { Quadro } from './Quadro';
import { Termo } from './Termo';
import { Copy } from 'lucide-react';

function Amostra() {
  const [gaveta, setGaveta] = useState(false);
  const [chips, setChips] = useState(['_Open', '_Sent']);
  return (
    <main style={{ padding: 24, display: 'grid', gap: 16, maxWidth: 720 }}>
      <h1>Amostra</h1>
      <p>Uma <Termo id="juncao" /> liga tabelas pelo <Termo id="subscriberKey" /> de cada pessoa.</p>
      <p>Fora do popover <button type="button">Outro botão</button></p>
      <div style={{ display: 'flex', gap: 8 }}>
        <Botao variante="principal">GERAR QUERY</Botao>
        <Botao icone={Copy}>Copiar de novo</Botao>
        <Botao variante="texto">Texto</Botao>
        <Botao disabled>Desabilitado</Botao>
      </div>
      <Quadro titulo="Antes de usar">Confira o período.</Quadro>
      <Quadro tipo="cuidado" titulo="Cuidado">Dado pessoal.</Quadro>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Presenca>
          {chips.map((c) => (
            <ItemPresenca key={c} como="span">
              <ChipTabela nome={c === '_Open' ? 'Aberturas' : 'Envios'} tecnico={c} aoRemover={() => setChips(chips.filter((x) => x !== c))} />
            </ItemPresenca>
          ))}
        </Presenca>
      </div>
      <Botao onClick={() => setGaveta(true)}>Abrir gaveta</Botao>
      <Gaveta aberta={gaveta} aoFechar={() => setGaveta(false)} titulo="Minha consulta" modal>
        <p>Conteúdo da gaveta.</p>
        <Botao>Dentro</Botao>
      </Gaveta>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict><Amostra /></LazyMotion>
    </MotionConfig>
  </StrictMode>,
);
