import { useId, useState } from 'react';
import { AnimatePresence, m, type Variants } from 'motion/react';
import { ArrowRight, Cog, Mail, Map as IconeMapa, Route, Smartphone, Table2, Users, Wrench, X, type LucideIcon } from 'lucide-react';
import { consultas, GRUPOS } from '../../content/consultas';
import { intencoes, type Intencao } from '../../content/intencoes';
import { useEstado } from '../../state/estado';
import { dur, ease, trSai } from '../../styles/movimento';
import { CampoDescobrir } from '../busca/CampoDescobrir';
import { useIrPara, useIrParaAba } from '../busca/navegar';
import { Botao } from '../ui/Botao';
import { Icone } from '../ui/Icone';
import { NomeTabela } from '../ui/NomeTabela';
import { Termo } from '../ui/Termo';
import './inicio.css';

const ICONE_ASSUNTO: Record<Intencao['assunto'], LucideIcon> = { email: Mail, jornadas: Route, base: Users, automacoes: Cog, celular: Smartphone };

/** A pessoa pode dispensar a faixa "Como funciona"; a escolha fica neste navegador. */
const CHAVE_FAIXA = 'dataviews:como-funciona';
const faixaDispensada = () => { try { return localStorage.getItem(CHAVE_FAIXA) === 'dispensada'; } catch { return false; } };
const guardarFaixa = (dispensada: boolean) => { try { if (dispensada) localStorage.setItem(CHAVE_FAIXA, 'dispensada'); else localStorage.removeItem(CHAVE_FAIXA); } catch { /* sem armazenamento: vale só nesta visita */ } };

/** Cartões entram um depois do outro, curto: só opacidade e 8px de subida. O MotionConfig já desliga o movimento para quem pede. */
const lista: Variants = { mostra: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } } };
const cartao: Variants = {
  oculto: { opacity: 0, y: 8 },
  mostra: { opacity: 1, y: 0, transition: { duration: dur.media, ease: ease.entra } },
};

export function Inicio() {
  const { despachar } = useEstado();
  const irPara = useIrPara();
  const irParaAba = useIrParaAba();
  const idTitulo = useId();
  const [faixaFechada, setFaixaFechada] = useState(faixaDispensada);
  const dispensar = (valor: boolean) => { setFaixaFechada(valor); guardarFaixa(valor); };

  return (
    <div className="inicio">
      <section className="inicio-topo" aria-labelledby={idTitulo}>
        <h2 id={idTitulo} className="inicio-titulo">O que você quer descobrir?</h2>
        <CampoDescobrir idRotulo={idTitulo} />
        <p className="inicio-promessa">
          Este site não acessa o Marketing Cloud. Ele escreve a consulta para você colar lá.
          {faixaFechada && <> <Botao variante="texto" className="inicio-ver-como" onClick={() => dispensar(false)}>Ver como funciona</Botao></>}
        </p>
      </section>

      <AnimatePresence initial={false}>
        {!faixaFechada && (
          <m.section
            key="faixa" className="como-funciona" aria-labelledby="como-funciona-titulo"
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto', transition: { duration: dur.media, ease: ease.entra } }}
            exit={{ opacity: 0, height: 0, transition: trSai }}
          >
            <div className="como-funciona-miolo">
              <div className="como-funciona-cabeca">
                <h3 id="como-funciona-titulo">Como funciona</h3>
                <button type="button" className="botao botao-texto como-funciona-fechar" onClick={() => dispensar(true)}>
                  <Icone de={X} /> Dispensar
                </button>
              </div>
              <ol className="como-funciona-passos">
                <li><span className="passo-numero" aria-hidden="true">1</span> <span><strong>Escolha uma pergunta.</strong> Ou use a busca acima.</span></li>
                <li><span className="passo-numero" aria-hidden="true">2</span> <span><strong>Ajuste período e nomes.</strong> O texto da consulta muda na hora.</span></li>
                <li><span className="passo-numero" aria-hidden="true">3</span> <span><strong>Copie e cole no Automation Studio.</strong> Lá você roda e guarda o resultado numa <Termo id="dataExtension" />.</span></li>
              </ol>
            </div>
          </m.section>
        )}
      </AnimatePresence>

      <section className="inicio-assuntos" aria-label="Perguntas por assunto">
        <m.ul className="cartoes" variants={lista} initial="oculto" animate="mostra">
          {intencoes.map((i) => {
            const outras = consultas.filter((q) => q.grupo === i.assunto).length - 1;
            const nomeAssunto = GRUPOS.find((g) => g.id === i.assunto)!.nome;
            const href = i.alvo.tipo === 'pronta' ? `#prontas/${i.alvo.id}` : '#prontas';
            return (
              <m.li key={i.id} variants={cartao} className="cartao-item">
                <a
                  className="cartao" href={href}
                  onClick={(e) => { e.preventDefault(); if (i.alvo.tipo === 'pronta') irPara({ tipo: 'pergunta', id: i.alvo.id }); }}
                >
                  <span className="cartao-assunto"><Icone de={ICONE_ASSUNTO[i.assunto]} /> {nomeAssunto}</span>
                  <span className="cartao-titulo">{i.titulo}</span>
                  <span className="cartao-tabelas">{i.tabelas.map((t, n) => <span key={t}>{n > 0 && ' · '}<NomeTabela id={t} /></span>)}</span>
                  <span className="cartao-seta" aria-hidden="true"><Icone de={ArrowRight} /></span>
                </a>
                {outras > 0 && (
                  <button type="button" className="cartao-mais" onClick={() => irParaAba('prontas')}>
                    + {outras} {outras === 1 ? 'pergunta' : 'perguntas'} de {nomeAssunto.toLowerCase()}
                  </button>
                )}
              </m.li>
            );
          })}
        </m.ul>
      </section>

      <section className="inicio-saidas" aria-label="Outros caminhos">
        <h3>Não achou?</h3>
        <div className="saidas-botoes">
          <Botao icone={Table2} onClick={() => irParaAba('tabelas')}>Entender uma tabela</Botao>
          <Botao icone={Wrench} onClick={() => despachar({ tipo: 'abrir-painel', painel: 'consulta' })}>Montar minha própria consulta</Botao>
          <Botao icone={IconeMapa} onClick={() => irParaAba('diagrama')}>Ver o mapa</Botao>
        </div>
      </section>
    </div>
  );
}
