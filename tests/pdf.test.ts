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
    expect(html).toContain('Síntese da execução')
    expect(html).toContain('Saldo final de UMS por participante')
    expect(html).toContain(report.simulationId)
    expect(html).toContain('Serviços executados')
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
