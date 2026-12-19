import type { FinalReport } from '../simulation/types'

function download(content: string, filename: string, type: string): void {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function csvCell(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`
}

function mdCell(value: string | number | boolean | undefined | null): string {
  return String(value ?? '—').replaceAll('|', '\\|').replaceAll('\n', ' ')
}

function mdTable(headers: string[], rows: Array<Array<string | number | boolean | undefined | null>>): string {
  return [
    `| ${headers.map(mdCell).join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.map(mdCell).join(' | ')} |`),
  ].join('\n')
}

export function exportReportMarkdown(report: FinalReport): void {
  const mwBlocks = report.mwBlockchain.blocks
  const ethBlocks = report.ethereumChain.blocks
  const gatewayMints = report.gatewayTransactions.filter((tx) => tx.type === 'MINT_INTERNAL')
  const createdInternalIds = gatewayMints.filter((tx) => !tx.identifierReused)
  const reusedInternalIds = gatewayMints.filter((tx) => tx.identifierReused)
  const uniqueInternalIds = new Set(gatewayMints.map((tx) => tx.internalId))
  const validationRecords = report.validationRecords ?? []
  const lines = [
    '# Relatório geral da simulação MWN / UMS',
    '',
    `- **ID da simulação:** ${report.simulationId}`,
    `- **Início:** ${report.startedAt}`,
    `- **Encerramento / geração do relatório:** ${report.finishedAt}`,
    `- **Rodada final:** ${report.round}`,
    '',
    '## 1. Resumo geral',
    '',
    mdTable(['Indicador', 'Resultado'], [
      ['Serviços solicitados', report.totals.servicesRequested],
      ['Serviços executados', report.totals.servicesExecuted],
      ['Serviços não atendidos', report.totals.servicesUnmet],
      ['UMS reconhecidas', report.totals.umsGenerated],
      ['UMS utilizadas', report.totals.umsUsed],
      ['UMS rejeitadas pelo PoUW', report.totals.umsRejected],
      ['MWN geradas', report.market.mwcGenerated],
      ['MWN disponíveis ao final', report.market.mwcAvailable],
      ['MWN reconvertidas', report.market.mwcReconverted],
      ['Operações de reconversão', report.market.reconversionCount],
      ['BRL gerado', report.market.brlGenerated],
      ['BRL reconvertido', report.market.brlReconverted],
      ['Volume BRL', report.market.brlVolume],
    ]),
    '',
    '## 2. Situação final dos usuários',
    '',
    mdTable(['Usuário', 'Perfil inicial', 'Perfil final', 'UMS', 'FIAT (R$)', 'UMS geradas', 'UMS usadas', 'PoUW validados', 'PoUW rejeitados', 'Serviços executados', 'Não atendidos', 'UMS não atendidas', 'MWN criadas', 'MWN usadas', 'Situação'], report.users.map((user) => [
      user.id, user.profile, user.roundProfile, user.ums, user.brl, user.generated, user.used, user.validated, user.invalid,
      user.servicesExecuted, user.servicesUnmet, user.unmetUms, user.mwcCreated, user.mwcUsed, user.status,
    ])),
    '',
    '## 3. Análise consolidada dos resultados',
    '',
    ...report.narrative.map((item) => `- ${item}`),
    '',
    '## 4. Validação das conversões UMS → MWN',
    '',
    'Dois nós reais são selecionados por operação; as outras três posições são ocupadas por validadores virtuais e identificadas abaixo. Cada posição registra voto individual (favorável, contrário, inconclusivo ou sem resposta). A decisão resulta do quórum mínimo de três votos válidos e da comparação dos pesos.',
    '',
    validationRecords.length
      ? [
          mdTable(['ID da validação', 'Rodada', 'Timestamp da operação', 'Solicitante', 'UMS', 'MWN', 'Validador', 'Tipo', 'Peso', 'Voto individual', 'Timestamp do voto', 'Votos válidos', 'Peso favorável', 'Peso contrário', 'Resultado'], validationRecords.flatMap((record) => (record.votes ?? []).map((vote) => [
            record.id, record.round, record.timestamp, record.requester, record.requestedUms, record.requestedMwn,
            vote.id, vote.nodeType === 'real' ? 'REAL' : 'VIRTUAL', vote.weight,
            vote.vote === 'approve' ? 'FAVORÁVEL' : vote.vote === 'reject' ? 'CONTRÁRIO' : vote.vote === 'inconclusive' ? 'INCONCLUSIVO' : 'SEM RESPOSTA',
            vote.timestamp, record.validVotes ?? 0, record.approvalWeight ?? 0, record.rejectionWeight ?? 0, record.decision,
          ]))),
          '',
          '### Verificações materiais',
          '',
          mdTable(['ID da validação', 'Critério', 'Verificação', 'Detalhe'], validationRecords.flatMap((record) => record.checks.map((check) => [
            record.id, check.id, check.passed ? 'APROVADO' : 'REPROVADO', check.message,
          ]))),
        ].join('\\n')
      : 'Nenhuma conversão UMS → MWN foi submetida à validação nesta simulação.',
    '',
    '## 5. Gateway e carteira interna MWN_int',
    '',
    `Total de registros: **${report.gatewayTransactions.length}**`,
    '',
    mdTable(['Controle de IDs internos', 'Quantidade'], [
      ['IDs distintos criados na simulação', uniqueInternalIds.size],
      ['MINTs com ID novo', createdInternalIds.length],
      ['MINTs que reaproveitaram ID', reusedInternalIds.length],
      ['BURNs internos / liberações', report.gatewayTransactions.filter((tx) => tx.type === 'BURN_INTERNAL').length],
    ]),
    '',
    mdTable(['Seq.', 'Rodada', 'Timestamp', 'Operação', 'Usuário', 'ID interno', 'ID reutilizado? (MINT)', 'UMS', 'MWN', 'TX'], report.gatewayTransactions.map((tx) => [
      tx.sequence, tx.round, tx.timestamp, tx.type, tx.owner, tx.internalId,
      tx.type === 'MINT_INTERNAL' ? (tx.identifierReused ? 'SIM' : 'NÃO') : '—',
      tx.umsAmount, tx.mwnAmount, tx.id,
    ])),
    '',
    '### 4.1. Movimentações FIAT',
    '',
    `Total de registros: **${report.fiatTransactions.length}**`,
    '',
    mdTable(['Seq.', 'Rodada', 'Timestamp', 'Operação', 'Usuário', 'Valor (R$)', 'TX'], report.fiatTransactions.map((tx) => [
      tx.sequence, tx.round, tx.timestamp, tx.type, tx.owner, tx.amount, tx.id,
    ])),
    '',
    '## 6. MWBlockchain',
    '',
    `- **CHAIN_ID:** ${report.mwBlockchain.chainId}`,
    `- **Blocos:** ${mwBlocks.length}`,
    `- **Transações:** ${report.mwBlockchain.transactionCount}`,
    `- **Integridade:** ${report.mwBlockchain.valid ? 'VALID' : 'INVALID'} — ${report.mwBlockchain.validationMessage}`,
    '',
    mdTable(['Bloco', 'Tipo', 'Assunto', 'Estado do bloco', 'Timestamp', 'Transações', 'Validator', 'Hash', 'Previous hash', 'Status'], mwBlocks.map((block) => [
      block.index, block.type, block.subject, JSON.stringify(block.state ?? {}), block.timestamp, block.transactions.length, block.validator, block.hash, block.previous_hash,
      report.mwBlockchain.valid ? 'VALID' : 'INVALID',
    ])),
    '',
    '### 6.1. Registros de transações MWBlockchain',
    '',
    mdTable(['Bloco', 'Seq.', 'Tipo', 'Usuário', 'ID interno', 'ID externo', 'UMS', 'Quantidade', 'Detalhes', 'TX'], mwBlocks.flatMap((block) => block.transactions.map((tx) => [
      block.index, tx.sequence, tx.type, tx.user, tx.internalId, tx.assetId, tx.umsAmount, tx.count, tx.details, tx.id,
    ]))),
    '',
    '## 7. Ethereum_sim',
    '',
    `- **CHAIN_ID:** ${report.ethereumChain.chainId}`,
    `- **Blocos:** ${ethBlocks.length}`,
    `- **Operações:** ${report.ethereumChain.transactionCount}`,
    `- **Integridade e validação cruzada:** ${report.ethereumChain.valid ? 'VALID' : 'INVALID'} — ${report.ethereumChain.validationMessage}`,
    '',
    mdTable(['Bloco', 'Tipo', 'Timestamp', 'Operações', 'Hash', 'Previous hash', 'Status'], ethBlocks.map((block) => [
      block.number, block.type, block.timestamp, block.transactions.length, block.hash, block.previous_hash,
      report.ethereumChain.valid ? 'VALID' : 'INVALID',
    ])),
    '',
    '### 7.1. Log de ativos Ethereum_sim',
    '',
    mdTable(['Seq.', 'Rodada', 'Bloco', 'Operação', 'ID interno', 'ID externo', 'Usuário', 'Origem', 'Destino / titular', 'UMS', 'MWN', 'Gateway TX', 'Bloco de origem MWBlockchain', 'Hash de origem', 'TX'], report.ethereumTransactions.map((tx) => [
      tx.sequence, tx.round, ethBlocks.find((block) => block.transactions.some((item) => item.id === tx.id))?.number,
      tx.type, tx.internalId, tx.assetId, tx.owner, tx.from, tx.to ?? tx.holder, tx.umsAmount, tx.mwnAmount, tx.gatewayTransactionId, tx.origin?.blockNumber, tx.origin?.blockHash, tx.id,
    ])),
    '',
    '## 8. Eventos da simulação',
    '',
    `Total de eventos registrados: **${report.events.length}**`,
    '',
    mdTable(['Rodada', 'Timestamp', 'Tipo', 'Evento', 'Descrição'], report.events.map((event) => [
      event.round, event.time, event.tone, event.label, event.message,
    ])),
    '',
    '## 9. Parâmetros econômicos de referência',
    '',
    `- **Conversão:** ${report.config.umsPerMwc.toLocaleString('pt-BR')} UMS = 1 MWN`,
    `- **Referência FIAT:** 1 MWN = R$ ${report.config.brlPerMwc.toFixed(2).replace('.', ',')}`,
    '',
    '---',
    '',
    'Relatório gerado automaticamente pelo motor do MWN / UMS Simulator. Os dados são registros da simulação; não houve análise ou geração de conteúdo por LLM.',
    '',
  ]
  download(lines.join('\n'), `relatorio-${report.simulationId}.md`, 'text/markdown;charset=utf-8')
}

export function exportReportJson(report: FinalReport): void {
  download(JSON.stringify(report, null, 2), `relatorio-mwn-ums-${report.round}.json`, 'application/json;charset=utf-8')
}

export function exportReportCsv(report: FinalReport): void {
  const summary: Array<Array<string | number>> = [
    ['Relatório', 'Simulador MWN / UMS'],
    ['Rodada final', report.round],
    ['Serviços solicitados', report.totals.servicesRequested],
    ['Serviços executados', report.totals.servicesExecuted],
    ['Serviços não atendidos', report.totals.servicesUnmet],
    ['UMS reconhecida', report.totals.umsGenerated],
    ['UMS rejeitada pelo PoUW', report.totals.umsRejected],
    ['MWN disponível', report.market.mwcAvailable],
    ['MWN gerado', report.market.mwcGenerated],
    ['MWN reconvertido', report.market.mwcReconverted],
    ['BRL movimentado', report.market.brlVolume],
    [],
  ]
  const header = ['Usuário', 'Perfil', 'UMS final', 'BRL', 'UMS gerada', 'UMS utilizada', 'PoUW rejeitado', 'Serviços executados', 'Não atendidos', 'UMS não atendida', 'MWN criado', 'MWN usado', 'Status']
  const lines = [...summary.map((row) => row.map(csvCell).join(';')), header.map(csvCell).join(';')]
  report.users.forEach((user) => {
    lines.push([
      user.id, `${user.roundProfile}%`, user.ums, user.brl.toFixed(2).replace('.', ','), user.generated, user.used, user.invalid,
      user.servicesExecuted, user.servicesUnmet, user.unmetUms, user.mwcCreated, user.mwcUsed, user.status,
    ].map(csvCell).join(';'))
  })
  download(`\uFEFF${lines.join('\n')}`, `relatorio-mwn-ums-${report.round}.csv`, 'text/csv;charset=utf-8')
}
