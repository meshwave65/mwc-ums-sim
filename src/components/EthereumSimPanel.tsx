import { useMemo, useState } from 'react'
import type { SimulationState } from '../simulation/types'
import { buildEthereumSimChain, validateEthereumSimChain } from '../simulation/ethereumBlockchain'
import { buildBlockchain } from '../simulation/blockchain'
import { ETHEREUM_SIM_CHAIN_ID } from '../simulation/ethereumSim'
import { formatNumber } from '../utils/format'

interface Props { state: SimulationState }

function shortHash(value: string): string { return `${value.slice(0, 10)}…${value.slice(-8)}` }

export function EthereumSimPanel({ state }: Props) {
  const blocks = useMemo(() => buildEthereumSimChain(state), [state])
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null)
  const selected = selectedNumber === null ? null : blocks.find((block) => block.number === selectedNumber) ?? null
  const sourceBlocks = useMemo(() => buildBlockchain(state), [state])
  const validation = validateEthereumSimChain(blocks, sourceBlocks)
  const transactionCount = blocks.reduce((total, block) => total + block.transactions.length, 0)
  const operationLogs = blocks.flatMap((block) => block.transactions.map((transaction) => ({ ...transaction, blockNumber: block.number })))
    .sort((a, b) => a.round - b.round || a.sequence - b.sequence)
  const mintedAmount = state.ethereumTransactions.filter((transaction) => transaction.type === 'MINT').reduce((total, transaction) => total + transaction.mwnAmount, 0)

  return <section className="mw-blockchain-section">
    <div className="section-heading">
      <div><p className="eyebrow eyebrow-amber">Ledger independente · MINT / TRANSFER / BURN</p><h2>Ethereum_sim</h2></div>
      <span className="table-note">validação cruzada com a MWBlockchain</span>
    </div>
    <div className="mw-chain-layout">
      <div className="panel-surface mw-explorer-panel">
        <div className="section-heading compact">
          <div><p className="eyebrow eyebrow-amber">Block explorer</p><h3>Histórico Ethereum_sim</h3></div>
          <span className="event-count">{blocks.length} blocos</span>
        </div>
        <div className="mw-table-wrap">
          <table>
            <thead><tr><th>Block</th><th>Type</th><th>Transactions</th><th>Timestamp</th><th>Hash</th><th>Status</th></tr></thead>
            <tbody>
              {blocks.slice().reverse().map((block) => (
                <tr key={block.number} onClick={() => setSelectedNumber(block.number)}>
                  <td><strong>Chain {block.number}</strong><small>{block.type}</small></td>
                  <td>{block.chain}</td>
                  <td>{formatNumber(block.transactions.length)}</td>
                  <td>{new Date(block.timestamp).toLocaleString('pt-BR')}</td>
                  <td className="mw-hash">{shortHash(block.hash)}</td>
                  <td><span className="mw-status is-valid">VALID</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {selected && <div className="mw-detail">
          <p className="eyebrow">Detalhamento · Chain {selected.number}</p>
          <div className="mw-detail-grid">
            <span>timestamp<strong>{new Date(selected.timestamp).toLocaleString('pt-BR')}</strong></span>
            <span>chain_id<strong>{selected.chain_id}</strong></span>
            <span>hash<strong>{shortHash(selected.hash)}</strong></span>
            <span>previous_hash<strong>{shortHash(selected.previous_hash)}</strong></span>
          </div>
          <div className="mw-transactions">
            <b>transactions · operações MWN</b>
            {selected.transactions.length === 0 ? <span>nenhuma transação · bloco Genesis</span> : selected.transactions.map((transaction) => (
              <span key={transaction.id}>
                <em>{transaction.type}</em> · {transaction.owner} · {formatNumber(transaction.mwnAmount)} MWN
                · {formatNumber(transaction.umsAmount)} UMS · {transaction.status} · {transaction.id}
                <small className="mw-origin-reference">Ativo: {transaction.assetId} · titular: {transaction.holder}{transaction.from ? ` · ${transaction.from} → ${transaction.to ?? ''}` : ''}</small>
                {transaction.origin && <small className="mw-origin-reference">
                  Origem: MWBlockchain · {transaction.origin.chainId} · bloco {transaction.origin.blockNumber}
                  <br />Registro: {transaction.origin.transactionId}
                  <br />Hash do bloco: {shortHash(transaction.origin.blockHash)}
                </small>}
                {!transaction.origin && <small className="mw-origin-reference is-missing">Origem Gateway não localizada na MWBlockchain</small>}
              </span>
            ))}
          </div>
        </div>}
        <div className="mw-detail">
          <div className="section-heading compact"><div><p className="eyebrow eyebrow-amber">Auditoria do protocolo</p><h3>Log de ativos · Ethereum_sim</h3></div><span className="event-count">{operationLogs.length} operações</span></div>
          <div className="mw-table-wrap"><table><thead><tr><th>Seq.</th><th>Bloco</th><th>Operação</th><th>Identificador externo</th><th>Usuário</th><th>Origem → destino</th><th>UMS / MWN</th><th>Gateway TX</th></tr></thead><tbody>
            {operationLogs.length === 0 ? <tr><td colSpan={8}>Nenhuma operação MINT, TRANSFER ou BURN registrada nesta simulação.</td></tr> : operationLogs.map((tx) => <tr key={tx.id}>
              <td>{tx.sequence}</td><td>{tx.blockNumber}</td><td><strong>{tx.type}</strong></td><td className="mw-hash">{tx.assetId}</td><td>{tx.owner}</td>
              <td>{tx.from || tx.to ? (tx.from ?? '—') + ' → ' + (tx.to ?? '—') : tx.holder}</td>
              <td>{formatNumber(tx.umsAmount)} UMS / {formatNumber(tx.mwnAmount)} MWN</td><td className="mw-hash">{tx.gatewayTransactionId ?? '—'}</td>
            </tr>)}
          </tbody></table></div>
        </div>
      </div>
      <aside className="panel-surface mw-status-panel">
        <div className="section-heading compact">
          <div><p className="eyebrow eyebrow-amber">Status / validação</p><h3>Integridade das cadeias</h3></div>
          <span className={`mw-chain-dot ${validation.valid ? 'is-valid' : 'is-invalid'}`} />
        </div>
        <div className={`mw-chain-result ${validation.valid ? 'is-valid' : 'is-invalid'}`}>
          <strong>{validation.valid ? 'CHAIN VALID' : 'CHAIN INVALID'}</strong><span>{validation.message}</span>
        </div>
        <div className="mw-metrics">
          <div><span>Blocks</span><strong>{formatNumber(blocks.length)}</strong></div>
          <div><span>Transactions</span><strong>{formatNumber(transactionCount)}</strong></div>
          <div><span>MWN emitted</span><strong>{formatNumber(mintedAmount)}</strong></div>
          <div><span>Hash</span><strong>SHA-256</strong></div>
        </div>
        <div className="mw-anchor">
          <span>CHAIN_ID</span><strong>{ETHEREUM_SIM_CHAIN_ID}</strong>
          <small>cadeia simulada independente da MWBlockchain</small>
        </div>
        <p className="helper-text">A validação confere hashes e encadeamento da Ethereum_sim, valida a MWBlockchain de origem e compara cada operação pelo identificador do ativo, tipo e quantidade. Não representa a rede Ethereum pública.</p>
      </aside>
    </div>
  </section>
}
