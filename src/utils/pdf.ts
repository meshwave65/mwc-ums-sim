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

function svgBars(title: string, rows: Array<{label:string;value:number;color?:string}>, unit: string): string {
  const max = Math.max(1, ...rows.map(row => row.value))
  const bars = rows.map((row, i) => { const y = 30 + i * 30; const w = row.value / max * 450; return '<text x="4" y="' + (y+13) + '" class="bar-label">' + escapeHtml(row.label) + '</text><rect x="125" y="' + y + '" width="450" height="18" rx="4" fill="#edf2f6"/><rect x="125" y="' + y + '" width="' + w + '" height="18" rx="4" fill="' + (row.color || '#1685a5') + '"/><text x="585" y="' + (y+13) + '" class="bar-value">' + number(row.value) + ' ' + escapeHtml(unit) + '</text>' }).join('')
  return '<figure><figcaption>' + escapeHtml(title) + '</figcaption><svg viewBox="0 0 700 ' + Math.max(80, rows.length*30+40) + '" role="img" aria-label="' + escapeHtml(title) + '">' + bars + '</svg></figure>'
}

function svgLine(title: string, values: number[], unit: string, round: number): string {
  const max = Math.max(1, ...values)
  const pts = values.map((v,i) => (58 + (values.length < 2 ? 0 : i*620/(values.length-1))) + ',' + (18 + 160 - v/max*160)).join(' ')
  return '<figure><figcaption>' + escapeHtml(title) + '</figcaption><svg viewBox="0 0 710 220" role="img" aria-label="' + escapeHtml(title) + '"><g class="grid"><line x1="58" y1="18" x2="678" y2="18"/><line x1="58" y1="98" x2="678" y2="98"/><line x1="58" y1="178" x2="678" y2="178"/></g><text x="4" y="23" class="axis-label">' + number(max) + ' ' + escapeHtml(unit) + '</text><text x="4" y="103" class="axis-label">' + number(max/2) + '</text><polyline points="' + pts + '" fill="none" stroke="#087fa7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><text x="58" y="207" class="axis-label">Rodada 1</text><text x="678" y="207" text-anchor="end" class="axis-label">Rodada ' + number(round) + '</text></svg></figure>'
}

function svgDonut(title: string, available: number, reconverted: number, generated: number): string {
  const total = available + reconverted
  const radius = 66
  const circumference = 2 * Math.PI * radius
  const availableLength = total > 0 ? circumference * available / total : 0
  const reconvertedLength = total > 0 ? circumference * reconverted / total : 0
  const availablePct = total > 0 ? (available / total * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '0'
  const reconvertedPct = total > 0 ? (reconverted / total * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '0'
  return '<figure class="donut-figure"><figcaption>' + escapeHtml(title) + '</figcaption><div class="donut-layout"><svg viewBox="0 0 220 190" role="img" aria-label="' + escapeHtml(title) + '"><g transform="translate(110 91) rotate(-90)"><circle r="' + radius + '" fill="none" stroke="#e8edf1" stroke-width="24"/><circle r="' + radius + '" fill="none" stroke="#16a6a0" stroke-width="24" stroke-dasharray="' + availableLength + ' ' + (circumference - availableLength) + '"/><circle r="' + radius + '" fill="none" stroke="#e18a58" stroke-width="24" stroke-dasharray="' + reconvertedLength + ' ' + (circumference - reconvertedLength) + '" stroke-dashoffset="-' + availableLength + '"/></g><text x="110" y="86" text-anchor="middle" class="donut-total">' + number(generated) + '</text><text x="110" y="105" text-anchor="middle" class="donut-unit">MWN geradas</text></svg><div class="donut-legend"><div><i class="donut-swatch available"></i><span>Disponíveis</span><b>' + number(available) + '</b><small>' + availablePct + '%</small></div><div><i class="donut-swatch reconverted"></i><span>Reconvertidas</span><b>' + number(reconverted) + '</b><small>' + reconvertedPct + '%</small></div><p>Distribuição do total gerado até o encerramento da simulação.</p></div></div></figure>'
}

function executive(report: FinalReport): string {
  const history = report.history ?? []
  const cumulative = history.map(item => item.totals.umsGenerated)
  const users = report.users.map(user => [user.id, number(user.ums), brl(user.brl), number(user.mwcCreated), user.status])
  const bars = report.users.map(user => ({label:user.id,value:user.ums,color:user.status === 'SUPERÁVIT' ? '#199b72' : user.status === 'DÉFICIT' ? '#d65c5c' : '#1685a5'}))
  const generated = report.users.map(user => ({label:user.id,value:user.generated,color:'#1685a5'}))
  const used = report.users.map(user => ({label:user.id,value:user.used,color:'#e19a36'}))
  const profiles = report.users.map(user => ({label:user.id,value:user.roundProfile,color:'#5a83b8'}))
  const gateway = report.gatewayTransactions
  const mints = gateway.filter(tx => tx.type === 'MINT_INTERNAL')
  const burns = gateway.filter(tx => tx.type === 'BURN_INTERNAL')
  const serviceRate = report.totals.servicesRequested ? report.totals.servicesExecuted / report.totals.servicesRequested * 100 : 0
  const page = (content:string) => '<section class="page">' + content + '</section>'
  const kpis = [['Serviços executados',number(report.totals.servicesExecuted)],['Taxa de atendimento',serviceRate.toLocaleString('pt-BR',{maximumFractionDigits:2}) + '%'],['UMS reconhecidas',number(report.totals.umsGenerated)],['Integridade MWBlockchain',report.mwBlockchain.valid?'VALID':'INVALID']]
  return [
    page('<div class="cover-page"><div class="brand-lockup"><img src="https://github.com/meshwave65/newsite/blob/main/src/assets/neco_logo.png?raw=true" alt="NECO" /></div><div class="cover-rule"></div><p class="eyebrow">MWN / UMS SIMULATOR</p><h1>Relatório Executivo</h1><h2>Simulação MWN / UMS</h2><p class="cover-id">' + escapeHtml(report.simulationId) + '</p><p>Rodada final: <b>' + number(report.round) + '</b> · Execução: ' + escapeHtml(date(report.finishedAt)) + '</p><div class="cover-summary"><b>VISÃO GERAL</b><p>A simulação processou ' + number(report.totals.servicesRequested) + ' serviços solicitados, executou ' + number(report.totals.servicesExecuted) + ', reconheceu ' + number(report.totals.umsGenerated) + ' UMS por PoUW e registrou integridade ' + (report.mwBlockchain.valid?'válida':'não validada') + ' na MWBlockchain.</p></div><div class="cover-footer">BE THE NETWORK · www.neco.net.br</div></div>'),
    page('<h2>Sumário</h2><ol class="toc"><li>1 · Sumário executivo <b>3</b></li><li>2 · Indicadores operacionais <b>3–4</b></li><li>3 · Distribuição entre usuários <b>5</b></li><li>4 · Gateway e carteira interna MWN_int <b>6</b></li><li>5 · MWBlockchain e integridade <b>7</b></li><li>6 · Auditoria e parâmetros de referência <b>8</b></li></ol><p class="toc-note">Relatório gerado automaticamente a partir dos registros da simulação. Todos os valores compartilham o mesmo simulation_id.</p>'),
    page('<h2>1 · Sumário executivo</h2><p class="lead">A execução observou <b>' + number(report.totals.servicesRequested) + ' serviços solicitados</b>, com taxa de atendimento de <b>' + serviceRate.toLocaleString('pt-BR',{maximumFractionDigits:2}) + '%</b>. Foram reconhecidas <b>' + number(report.totals.umsGenerated) + ' UMS</b> após PoUW e ' + number(report.totals.umsRejected) + ' UMS foram rejeitadas.</p><div class="kpis">' + kpis.map(([k,v])=>'<div class="kpi"><span>'+k+'</span><b>'+v+'</b></div>').join('') + '</div><h2>2 · Indicadores operacionais</h2><h3>2.1 Atendimento da demanda</h3>' + table(['Indicador','Resultado','Leitura'],[['Serviços solicitados',number(report.totals.servicesRequested),'Demanda total observada'],['Serviços executados',number(report.totals.servicesExecuted),report.totals.servicesUnmet===0?'Atendimento integral':'Atendimento parcial'],['Serviços não atendidos',number(report.totals.servicesUnmet),'Demanda sem atendimento'],['UMS reconhecidas',number(report.totals.umsGenerated),'Produção reconhecida após PoUW'],['UMS rejeitadas',number(report.totals.umsRejected),'Registros rejeitados pelo mecanismo']]) + '<p class="interpretation">' + (report.totals.servicesUnmet===0?'Não houve perda operacional por falta de atendimento nesta execução.':number(report.totals.servicesUnmet)+' solicitações permaneceram sem atendimento.') + '</p>'),
    page('<h2>2.2 Produção, uso e conversão</h2>' + svgLine('Figura 1 · Evolução acumulada das UMS reconhecidas',cumulative,'UMS',report.round) + '<div class="two-col"><div><h3>Produção e utilização</h3>' + table(['Indicador','UMS'],[['Reconhecidas',number(report.totals.umsGenerated)],['Utilizadas em serviços',number(report.totals.umsUsed)],['Rejeitadas',number(report.totals.umsRejected)]]) + '</div><div><h3>Balanço econômico</h3>' + table(['Indicador','Resultado'],[['MWN geradas',number(report.market.mwcGenerated)],['MWN disponíveis',number(report.market.mwcAvailable)],['MWN reconvertidas',number(report.market.mwcReconverted)],['Operações de reconversão',number(report.market.reconversionCount)],['Volume FIAT',brl(report.market.brlVolume)]]) + svgDonut('Figura 2 · Destino das MWN geradas',report.market.mwcAvailable,report.market.mwcReconverted,report.market.mwcGenerated) + '<p class="note">Referência configurada: '+number(report.config.umsPerMwc)+' UMS = 1 MWN; referência FIAT de '+brl(report.config.brlPerMwc)+' por MWN. Não representa garantia de preço externo.</p>'),
    page('<h2>3 · Distribuição entre usuários</h2><h3>3.1 Saldo final de UMS</h3>' + svgBars('Figura 3 · Saldo final de UMS por usuário',bars,'UMS') + '<h3>3.2 Produção e consumo</h3>' + svgBars('Figura 4 · UMS reconhecidas por participante',generated,'UMS') + svgBars('Figura 5 · UMS utilizadas por participante',used,'UMS') + '<h3>3.3 Perfil final</h3>' + svgBars('Figura 6 · Perfil final por participante',profiles,'pontos') + '<p class="small-note">O perfil corresponde ao campo roundProfile registrado no fechamento, não é inferido a partir do saldo de UMS.</p>' + table(['Usuário','UMS finais','FIAT (R$)','MWN criadas','Situação'],users)),
    page('<h2>4 · Gateway e carteira interna MWN_int</h2><p class="lead">O Gateway registrou <b>'+number(gateway.length)+' eventos</b>, sendo '+number(mints.length)+' operações MINT interno e '+number(burns.length)+' BURNs internos/liberações.</p>' + table(['Controle','Quantidade'],[['Total de registros',number(gateway.length)],['MINTs internos',number(mints.length)],['BURNs internos / liberações',number(burns.length)],['IDs distintos criados',number(new Set(mints.map(tx=>tx.internalId)).size)],['MINTs com ID novo',number(mints.filter(tx=>!tx.identifierReused).length)],['MINTs com ID reaproveitado',number(mints.filter(tx=>tx.identifierReused).length)],['Movimentações FIAT',number(report.fiatTransactions.length)]]) + '<h3>Reconversão</h3><p>'+number(report.market.reconversionCount)+' operações de reconversão foram registradas, consumindo '+number(report.market.mwcReconverted)+' MWN.</p>' + table(['Indicador','Valor'],[['MWN geradas',number(report.market.mwcGenerated)],['MWN reconvertidas',number(report.market.mwcReconverted)],['Saldo disponível',number(report.market.mwcAvailable)],['FIAT gerado',brl(report.market.brlGenerated)],['FIAT reconvertido',brl(report.market.brlReconverted)]])),
    page('<h2>5 · MWBlockchain e integridade</h2><p class="lead">A cadeia simulada <b>'+escapeHtml(report.mwBlockchain.chainId)+'</b> contém '+number(report.mwBlockchain.blocks.length)+' blocos e '+number(report.mwBlockchain.transactionCount)+' transações. Estado: <b class="'+(report.mwBlockchain.valid?'valid':'invalid')+'">'+(report.mwBlockchain.valid?'VALID':'INVALID')+'</b>.</p>' + table(['Componente','Valor','Estado','Observação'],[['CHAIN_ID',report.mwBlockchain.chainId,report.mwBlockchain.valid?'VALID':'INVALID','Identificação da cadeia'],['Validação',report.mwBlockchain.validationMessage,report.mwBlockchain.valid?'VALID':'INVALID','Resultado retornado pelo validador'],['Ethereum_sim',report.ethereumChain.chainId,report.ethereumChain.valid?'VALID':'INVALID',report.ethereumChain.validationMessage],['Transações Ethereum_sim',number(report.ethereumChain.transactionCount),'REGISTRADAS','Operações incluídas na cadeia simulada']]) + '<p class="note">VALID descreve exclusivamente o resultado das rotinas executadas pelo simulador. Não representa auditoria independente nem consenso de rede pública.</p>'),
    page('<h2>6 · Auditoria e parâmetros de referência</h2><h3>6.1 Escopo e identidade</h3>' + table(['Item','Referência'],[['ID da simulação',report.simulationId],['Início',date(report.startedAt)],['Encerramento',date(report.finishedAt)],['Relatório gerado',date(report.generatedAt)],['Rodadas observadas',number(report.round)],['Conversão',number(report.config.umsPerMwc)+' UMS = 1 MWN'],['Referência FIAT',brl(report.config.brlPerMwc)+' por MWN'],['Taxa de validação',String(report.config.validationRate)],['Semente',report.config.seed]]) + '<h3>6.2 Considerações finais</h3><p>O resultado deve ser interpretado em três dimensões complementares: atendimento agregado da demanda, distribuição individual dos saldos e rastreabilidade das operações. Os indicadores são derivados dos registros efetivos da execução e não substituem o anexo técnico.</p><p class="interpretation">'+report.narrative.map(escapeHtml).join(' ')+'</p><div class="closing">NECO · BE THE NETWORK</div>')
  ].join('')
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
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + title + ' — ' + escapeHtml(report.simulationId) + '</title>' +
  '<style>@page{size:A4 ' + orientation + ';margin:13mm 13mm 17mm}*{box-sizing:border-box}body{font:9.5px/1.48 Arial,Helvetica,sans-serif;color:#182334;margin:0}h1{font-size:29px;color:#103b72}h2{font-size:18px;color:#103b72;border-bottom:2px solid #11a6ad;padding-bottom:7px}h3{font-size:12px;color:#12617d;margin:16px 0 7px}.page{break-before:page;page-break-before:always;min-height:255mm;position:relative}.cover-page{min-height:255mm;display:flex;flex-direction:column;justify-content:center}.brand-lockup{max-width:490px;margin:0 auto 34px}.brand-lockup img{display:block;width:100%;height:auto;max-height:125px;object-fit:contain}.cover-rule{height:5px;background:linear-gradient(90deg,#0879d2,#00b7c4,#50d342);margin-bottom:25px}.eyebrow{letter-spacing:2px;color:#1685a5;font-weight:bold}.cover-id{font-family:monospace;color:#536477}.cover-summary{margin-top:45px;padding:18px;background:#f1f7fa;border-left:4px solid #1389a7}.cover-footer{position:absolute;bottom:4mm;text-align:center;width:100%;color:#0a477c;font-weight:bold;letter-spacing:2px}.toc{list-style:none;padding:0}.toc li{display:flex;justify-content:space-between;border-bottom:1px dotted #b8c6d1;padding:12px}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:16px 0}.kpi{border:1px solid #d8e1e9;padding:10px;min-height:58px}.kpi span{display:block;color:#5d6b7a;font-size:8px}.kpi b{font-size:14px}table{border-collapse:collapse;width:100%;font-size:8.5px;margin:7px 0 15px}thead{display:table-header-group}tr{break-inside:avoid}th{background:#eaf1f5;color:#16364b;text-align:left}th,td{border:1px solid #d7e0e8;padding:5px;vertical-align:top;overflow-wrap:anywhere}figure{margin:12px 0 17px;padding:10px;border:1px solid #e0e7ed;break-inside:avoid}figcaption{font-weight:bold;color:#27465d;margin-bottom:8px}figure svg{width:100%;height:auto;max-height:260px}.donut-figure{max-width:520px;margin:14px auto}.donut-layout{display:flex;align-items:center;justify-content:center;gap:28px}.donut-layout svg{width:220px;max-height:190px;flex:0 0 220px}.donut-total{font-size:20px;font-weight:bold;fill:#173c59}.donut-unit{font-size:9px;fill:#718092}.donut-legend{min-width:180px}.donut-legend div{display:grid;grid-template-columns:12px 1fr auto;gap:8px;align-items:center;margin:12px 0}.donut-legend b{font-size:12px}.donut-legend small{grid-column:2/4;color:#718092}.donut-legend p{font-size:8px;color:#718092;margin-top:18px}.donut-swatch{width:10px;height:10px;border-radius:50%;display:block}.donut-swatch.available{background:#16a6a0}.donut-swatch.reconverted{background:#e18a58}.grid line{stroke:#e5ebf0}.axis-label{font-size:10px;fill:#6a7b8c}.bar-label{font-size:11px;fill:#30485c}.bar-value{font-size:10px;fill:#30485c}.two-col{display:grid;grid-template-columns:1fr 1fr;gap:16px}.lead{font-size:12px;line-height:1.6}.interpretation,.note{padding:10px;background:#f5f8fa;border-left:3px solid #1685a5}.small-note{font-size:8px;color:#69798a}.valid{color:#13845e}.invalid{color:#c43c3c}.closing{text-align:center;margin-top:38px;padding:25px;color:#0a477c;font-weight:bold;letter-spacing:3px}footer{position:static;display:block;margin-top:12mm;padding-top:4px;border-top:1px solid #d7e0e8;color:#718092;font-size:8px;text-align:center;break-inside:avoid}@media screen{body{max-width:1100px;margin:24px auto;padding:20px;background:#f1f4f7}.page{background:white;padding:18mm 15mm;margin:20px auto;box-shadow:0 2px 12px #0001;min-height:297mm}}</style></head><body>' +
  (kind === 'technical' ? '<header><p class="eyebrow">NECO · MWN / UMS SIMULATOR</p><h1>' + title + '</h1><div>Simulação: ' + escapeHtml(report.simulationId) + ' · Rodada final: ' + number(report.round) + '</div></header>' : '') + body +
  '<footer>NECO · Relatório de simulação MWN / UMS · ' + escapeHtml(report.simulationId) + '</footer><script>window.addEventListener("load",async()=>{const logo=document.querySelector(".brand-lockup img");if(logo){try{await logo.decode()}catch(error){console.error("Falha ao carregar o logo oficial NECO",error)}}window.focus();window.print()})</script></body></html>'
}
export function printReportPdf(report: FinalReport, kind: ReportKind): void {
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    window.alert('O navegador bloqueou a janela do relatório. Permita pop-ups para este simulador e tente novamente.')
    return
  }
  printWindow.document.open()
  printWindow.document.write(buildReportHtml(report, kind))
  printWindow.document.close()
}
