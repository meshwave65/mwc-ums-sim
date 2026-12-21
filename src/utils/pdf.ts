import type { FinalReport } from '../simulation/types'

type ReportKind = 'executive' | 'technical'

const escapeHtml = (value: unknown): string => String(value ?? '—')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;')

const number = (value: number): string => Number(value ?? 0).toLocaleString('pt-BR')
const brl = (value: number): string => Number(value ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const date = (value: string): string => {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'UTC' }) + ' UTC'
}

function table(headers: string[], rows: unknown[][]): string {
  return `<table><thead><tr>${headers.map((item) => `<th>${escapeHtml(item)}</th>`).join('')}</tr></thead><tbody>${rows.length
    ? rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="${headers.length}" class="empty">Nenhum registro nesta execução.</td></tr>`}</tbody></table>`
}

function page(title: string, content: string): string {
  return `<section class="page"><h2>${escapeHtml(title)}</h2>${content}</section>`
}

function executive(report: FinalReport): string {
  const maxUms = Math.max(1, ...report.users.map((user) => user.ums))
  const kpis: Array<[string, string]> = [
    ['Rodadas', number(report.round)],
    ['Serviços executados', number(report.totals.servicesExecuted)],
    ['Serviços não atendidos', number(report.totals.servicesUnmet)],
    ['UMS reconhecidas', number(report.totals.umsGenerated)],
    ['UMS rejeitadas', number(report.totals.umsRejected)],
    ['MWN geradas', number(report.market.mwcGenerated)],
    ['MWN disponíveis', number(report.market.mwcAvailable)],
    ['MWN reconvertidas', number(report.market.mwcReconverted)],
    ['Operações de reconversão', number(report.market.reconversionCount)],
    ['Volume FIAT', brl(report.market.brlVolume)],
  ]
  const bars = report.users.map((user) => `<div class="bar-row"><span>${escapeHtml(user.id)}</span><div class="bar"><i style="width:${Math.max(0, user.ums / maxUms * 100)}%"></i></div><b>${number(user.ums)} UMS</b></div>`).join('')
  const users = report.users.map((user) => [
    user.id, user.status, number(user.ums), brl(user.brl), number(user.generated), number(user.used),
    number(user.servicesExecuted), number(user.servicesUnmet), number(user.mwcCreated), number(user.mwcUsed),
  ])
  const content = `
    <div class="kpis">${kpis.map(([label, value]) => `<div class="kpi"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join('')}</div>
    <h3>Síntese da execução</h3><ul class="narrative">${report.narrative.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
    <h3>Saldo final de UMS por participante</h3><div class="bars">${bars}</div>
    <h3>Fechamento por participante</h3>${table(['Usuário','Situação','UMS final','FIAT','UMS reconhecidas','UMS utilizadas','Serviços executados','Não atendidos','MWN criadas','MWN usadas'], users)}
    <p class="notice">Referências econômicas configuradas: ${number(report.config.umsPerMwc)} UMS = 1 MWN; referência FIAT de ${brl(report.config.brlPerMwc)} por MWN. Valores e ativos são representações do protótipo.</p>`
  return content
}

function technical(report: FinalReport): string {
  const validations = report.validationRecords ?? []
  const votes = validations.flatMap((record) => (record.votes ?? []).map((vote) => [
    record.id, record.round, record.timestamp, record.requester, record.requestedUms, record.requestedMwn,
    vote.id, vote.nodeType, vote.weight, vote.vote, vote.timestamp, record.validVotes,
    record.approvalWeight, record.rejectionWeight, record.decision,
  ]))
  const checks = validations.flatMap((record) => (record.checks ?? []).map((check) => [
    record.id, record.round, record.requester, check.id, check.passed ? 'APROVADO' : 'REPROVADO', check.message,
  ]))
  const gateway = report.gatewayTransactions.map((tx) => [
    tx.sequence, tx.round, tx.timestamp, tx.type, tx.owner, tx.internalId, tx.identifierReused ? 'SIM' : 'NÃO', tx.umsAmount, tx.mwnAmount, tx.id,
  ])
  const fiat = report.fiatTransactions.map((tx) => [tx.sequence, tx.round, tx.timestamp, tx.type, tx.owner, tx.amount, tx.id])
  const ethTx = report.ethereumTransactions.map((tx) => [
    tx.sequence, tx.round, tx.type, tx.owner, tx.internalId, tx.assetId, tx.from, tx.to ?? tx.holder,
    tx.umsAmount, tx.mwnAmount, tx.gatewayTransactionId, tx.origin?.blockNumber, tx.origin?.blockHash, tx.id,
  ])
  const mwBlocks = report.mwBlockchain.blocks.map((block) => [
    block.index, block.type, block.subject, JSON.stringify(block.state ?? {}), block.timestamp, block.transactions.length,
    block.validator, block.hash, block.previous_hash,
  ])
  const mwTx = report.mwBlockchain.blocks.flatMap((block) => block.transactions.map((tx) => [
    block.index, tx.sequence, tx.type, tx.user, tx.internalId, tx.assetId, tx.umsAmount, tx.count, tx.details, tx.id,
  ]))
  const ethBlocks = report.ethereumChain.blocks.map((block) => [
    block.number, block.type, block.timestamp, block.transactions.length, block.hash, block.previous_hash,
  ])
  const events = report.events.map((event) => [event.round, event.time, event.tone, event.label, event.message])
  const content = `
    <h3>Metadados e configuração</h3>
    ${table(['Campo','Valor'], [
      ['ID da simulação', report.simulationId], ['Início', report.startedAt], ['Geração do relatório', report.generatedAt],
      ['Rodada final', report.round], ['Estado MWBlockchain', report.mwBlockchain.valid ? 'VALID' : 'INVALID'],
      ['Validação MWBlockchain', report.mwBlockchain.validationMessage], ['Estado Ethereum_sim', report.ethereumChain.valid ? 'VALID' : 'INVALID'],
      ['Validação Ethereum_sim', report.ethereumChain.validationMessage],
    ])}
    <h3>Parâmetros econômicos</h3>${table(['Parâmetro','Valor'], [
      ['UMS por MWN', report.config.umsPerMwc], ['Referência BRL por MWN', brl(report.config.brlPerMwc)],
      ['Taxa de validação', report.config.validationRate], ['Semente', report.config.seed],
    ])}
    <h3>Validações UMS → MWN — votos individuais</h3>${table(['Validação','Rodada','Timestamp','Solicitante','UMS solicitadas','MWN solicitadas','Validador','Tipo','Peso','Voto','Timestamp do voto','Votos válidos','Peso favorável','Peso contrário','Decisão'], votes)}
    <h3>Validações materiais</h3>${table(['Validação','Rodada','Solicitante','Critério','Resultado','Detalhe'], checks)}
    <h3>Gateway — MINT/BURN interno</h3>${table(['Seq.','Rodada','Timestamp','Operação','Usuário','ID interno','ID reutilizado','UMS','MWN','TX'], gateway)}
    <h3>Livro FIAT</h3>${table(['Seq.','Rodada','Timestamp','Operação','Usuário','Valor BRL','TX'], fiat)}
    <h3>Ethereum_sim — operações</h3>${table(['Seq.','Rodada','Operação','Usuário','ID interno','ID externo','Origem','Destino/titular','UMS','MWN','Gateway TX','Bloco origem','Hash origem','TX'], ethTx)}
    <h3>MWBlockchain — blocos</h3><p class="integrity">Integridade: ${report.mwBlockchain.valid ? 'VALID' : 'INVALID'} · ${escapeHtml(report.mwBlockchain.validationMessage)}</p>${table(['Bloco','Tipo','Assunto','Estado','Timestamp','Transações','Validador','Hash','Previous hash'], mwBlocks)}
    <h3>MWBlockchain — transações</h3>${table(['Bloco','Seq.','Tipo','Usuário','ID interno','ID externo','UMS','Quantidade','Detalhes','TX'], mwTx)}
    <h3>Ethereum_sim — blocos</h3><p class="integrity">Integridade e validação cruzada: ${report.ethereumChain.valid ? 'VALID' : 'INVALID'} · ${escapeHtml(report.ethereumChain.validationMessage)}</p>${table(['Bloco','Tipo','Timestamp','Operações','Hash','Previous hash'], ethBlocks)}
    <h3>Eventos da simulação</h3>${table(['Rodada','Timestamp','Tipo','Evento','Descrição'], events)}
    <h3>Resumo consolidado</h3>${table(['Indicador','Valor'], [
      ['Serviços solicitados', report.totals.servicesRequested], ['Serviços executados', report.totals.servicesExecuted],
      ['Serviços não atendidos', report.totals.servicesUnmet], ['UMS reconhecidas', report.totals.umsGenerated],
      ['UMS utilizadas', report.totals.umsUsed], ['UMS rejeitadas', report.totals.umsRejected],
      ['MWN geradas', report.market.mwcGenerated], ['MWN reconvertidas', report.market.mwcReconverted],
      ['FIAT gerado', report.market.brlGenerated], ['FIAT reconvertido', report.market.brlReconverted],
    ])}`
  return content
}

export function buildReportHtml(report: FinalReport, kind: ReportKind): string {
  const title = kind === 'executive' ? 'Relatório Executivo' : 'Anexo Técnico'
  const body = kind === 'executive' ? executive(report) : technical(report)
  const orientation = kind === 'executive' ? 'portrait' : 'landscape'
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${title} — ${escapeHtml(report.simulationId)}</title>
  <style>
    @page{size:A4 ${orientation};margin:14mm 12mm 16mm}
    *{box-sizing:border-box}body{font:10px/1.45 Arial,Helvetica,sans-serif;color:#182334;margin:0}
    .cover{border-bottom:3px solid #147fa3;padding:0 0 14px;margin-bottom:18px}
    .brand{font-size:10px;letter-spacing:2px;color:#147fa3;font-weight:bold;text-transform:uppercase}
    h1{font-size:25px;margin:8px 0 4px;color:#10243a}h2{font-size:18px;margin:0 0 12px;color:#10243a}
    h3{font-size:12px;margin:18px 0 7px;padding-bottom:4px;border-bottom:1px solid #d7e0e8;color:#12617d}
    .meta{color:#536477;font-size:9px}.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;margin:14px 0}
    .kpi{border:1px solid #d8e1e9;border-radius:5px;padding:8px;min-height:49px}.kpi span{display:block;color:#5d6b7a;font-size:8px}.kpi strong{display:block;font-size:14px;margin-top:4px;color:#10243a}
    table{border-collapse:collapse;width:100%;font-size:8px;margin:6px 0 14px;table-layout:auto}
    thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}
    th{background:#eaf1f5;color:#16364b;text-align:left;font-weight:bold}
    th,td{border:1px solid #d7e0e8;padding:4px 5px;vertical-align:top;overflow-wrap:anywhere}
    .empty{text-align:center;color:#667788;padding:12px}.narrative{padding-left:18px}.narrative li{margin:5px 0}
    .bars{margin:8px 0 15px}.bar-row{display:grid;grid-template-columns:65px 1fr 95px;gap:8px;align-items:center;margin:5px 0;font-size:9px}
    .bar{height:9px;background:#e7edf2;border-radius:5px;overflow:hidden}.bar i{display:block;height:100%;background:#1685a5}
    .notice{border-left:3px solid #d49a37;padding:8px;background:#fbf6ea;color:#5e4b2c;margin-top:14px}
    .integrity{font-size:9px;color:#42566a;margin:3px 0 8px}.page{break-before:page;page-break-before:always}
    footer{position:fixed;bottom:-10mm;left:0;right:0;border-top:1px solid #d7e0e8;padding-top:4px;color:#718092;font-size:8px}
    @media screen{body{max-width:1100px;margin:24px auto;padding:20px}.page{margin-top:28px}}
  </style></head><body>
  <header class="cover"><div class="brand">NECO · MWN / UMS Simulator</div><h1>${title}</h1>
  <div class="meta">Simulação: ${escapeHtml(report.simulationId)} · Rodada final: ${number(report.round)}<br>
  Início: ${escapeHtml(date(report.startedAt))} · Relatório gerado: ${escapeHtml(date(report.generatedAt))}</div></header>
  ${body}<footer>NECO · MWN / UMS Simulator · ${escapeHtml(report.simulationId)} · Documento gerado automaticamente a partir dos registros da simulação</footer>
  <script>window.addEventListener('load',()=>{window.focus();window.print()})</script></body></html>`
}

export function printReportPdf(report: FinalReport, kind: ReportKind): void {
  const printWindow = window.open('', '_blank', 'noopener,noreferrer')
  if (!printWindow) {
    window.alert('O navegador bloqueou a janela do relatório. Permita pop-ups para este simulador e tente novamente.')
    return
  }
  printWindow.document.open()
  printWindow.document.write(buildReportHtml(report, kind))
  printWindow.document.close()
}
