import { X } from 'lucide-react';
import { Icone } from './Icone';
import './ui.css';

/** Tabela escolhida: nome em português, `dbo.` e nome técnico em mono, e botão de remover (se houver `aoRemover`). */
export function ChipTabela({ nome, tecnico, aoRemover }: { nome: string; tecnico: string; aoRemover?: () => void }) {
  return (
    <span className="chip-tabela">
      <span className="chip-tabela-nome">{nome}</span>
      <span className="chip-tabela-tecnico">dbo.{tecnico}</span>
      {aoRemover && (
        <button type="button" className="chip-tabela-remover" onClick={aoRemover} aria-label={`Remover ${nome} da consulta`}>
          <Icone de={X} tamanho={16} />
        </button>
      )}
    </span>
  );
}
