import { describe, expect, it } from 'vitest'
import { createFinalReport } from '../src/simulation/report'
import { buildReportHtml } from '../src/utils/pdf'
import { regressionConfig, runRounds } from './helpers'

describe('documentos PDF nativos', () => {
  const config = regressionConfig('native-pdf-report')
  const report = createFinalReport(runRounds(10, config), config)

  it('monta o relatório executivo com indicadores, narrativa e participantes', () => {
    const html = buildReportHtml(report, 'executive')
    expect(html).toContain('Relatório Executivo')
    expect(html).toContain('Sumário executivo')
    expect(html).toContain('Figura 3 · Saldo final de UMS por usuário')
    expect(html).toContain(report.simulationId)
    expect(html).toContain('Serviços executados')
    expect(html).toContain('Figura 1 · Evolução acumulada das UMS reconhecidas')
    expect(html).toContain('BE THE NETWORK')
    expect(html).toContain('await logo.decode()')
    expect(html).toContain('footer{position:static')
    expect(html).not.toContain('footer{position:fixed')
    expect(html).toContain('/assets/neco_logo.png')
    expect(html).toContain('Figura 2 · Destino das MWN geradas')
    expect(html).toContain('class="donut-figure"')
    expect(html).toContain('Reconvertidas')
    expect((html.match(/class="page"/g) ?? []).length).toBe(8)
  })

  it('usa concordância singular quando apenas um usuário recorre ao mercado externo', () => {
    const state = runRounds(10, config)
    state.users.forEach((user, index) => { user.mwcUsed = index === 0 ? 1 : 0 })
    state.market.reconversionCount = 1
    state.market.mwcReconverted = 1
    const narrative = createFinalReport(state, config).narrative.join(' ')
    expect(narrative).toContain('1 usuário recorreu ao mercado externo')
    expect(narrative).not.toContain('1 usuários')
  })

  it('monta o anexo técnico com validações, transações, blocos e eventos', () => {
    const html = buildReportHtml(report, 'technical')
    expect(html).toContain('Anexo Técnico')
    expect(html).toContain('votos individuais')
    expect(html).toContain('Validações materiais')
    expect(html).toContain('Gateway — MINT/BURN interno')
    expect(html).toContain('Livro FIAT')
    expect(html).toContain('Ethereum_sim — operações')
    expect(html).toContain('MWBlockchain — blocos')
    expect(html).toContain('Eventos da simulação')
    expect(html).toContain('Previous hash')
  })

  it('escapa conteúdo dinâmico antes de inserir no HTML', () => {
    const altered = { ...report, simulationId: '<script>alert("x")</script>' }
    const html = buildReportHtml(altered, 'executive')
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;')
    expect(html).not.toContain('<script>alert("x")</script>')
  })
})
