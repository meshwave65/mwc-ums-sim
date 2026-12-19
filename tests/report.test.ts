import { describe, expect, it } from 'vitest'
import { createFinalReport } from '../src/simulation/report'
import { regressionConfig, runRounds } from './helpers'

describe('relatório geral da simulação', () => {
  it('consolida identidade, usuários, logs e ambas as cadeias a partir do estado real', () => {
    const config = regressionConfig('markdown-report')
    const state = runRounds(10, config)
    const report = createFinalReport(state, config)

    expect(report.simulationId).toBe(state.simulationId)
    expect(report.startedAt).toBe(state.createdAt)
    expect(report.round).toBe(state.round)
    expect(report.users).toHaveLength(state.users.length)
    expect(report.events).toHaveLength(state.events.length)
    expect(report.validationRecords).toHaveLength(state.validationRecords.length)
    expect(report.validationRecords.length).toBeGreaterThan(0)
    expect(report.validationRecords.every((record) => record.checks.length === 5)).toBe(true)
    expect(report.validationRecords.every((record) => record.timestamp.length > 0 && record.requester.length > 0)).toBe(true)
    expect(report.gatewayTransactions).toHaveLength(state.gatewayTransactions.length)
    expect(report.fiatTransactions).toHaveLength(state.fiatTransactions.length)
    expect(report.ethereumTransactions).toHaveLength(state.ethereumTransactions.length)
    expect(report.mwBlockchain.blocks.length).toBe(state.round + state.users.length + 2)
    expect(report.mwBlockchain.valid).toBe(true)
    expect(report.ethereumChain.blocks.length).toBeGreaterThan(0)
    expect(report.ethereumChain.valid).toBe(true)
  })

  it('preserva no relatório quais MINTs internos reutilizaram IDs', () => {
    const config = regressionConfig('identifier-reuse-report')
    const report = createFinalReport(runRounds(10, config), config)
    const reused = report.gatewayTransactions.filter((tx) => tx.type === 'MINT_INTERNAL' && tx.identifierReused)

    expect(reused.length).toBeGreaterThan(0)
    expect(reused.every((tx) => tx.internalId.startsWith('MWN-INT-'))).toBe(true)
  })
})
