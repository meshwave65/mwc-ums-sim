import { describe, expect, it } from 'vitest'
import { createDefaultConfig, createInitialState } from '../src/simulation/defaults'
import { runRound } from '../src/simulation/engine'
import { economicProjection, regressionConfig, runRounds } from './helpers'
import expectedRound10 from './fixtures/expected-round-10.json'

describe('contrato inicial do simulador', () => {
  it('cria os usuários e valores econômicos iniciais esperados', () => {
    const config = createDefaultConfig()
    const state = createInitialState(config)

    expect(state.round).toBe(0)
    expect(state.users).toHaveLength(10)
    expect(state.users.map((user) => user.id)).toEqual([
      'USER-01', 'USER-02', 'USER-03', 'USER-04', 'USER-05',
      'USER-06', 'USER-07', 'USER-08', 'USER-09', 'USER-10',
    ])
    expect(state.users.every((user) => user.ums === 10_000 && user.brl === 0)).toBe(true)
    expect(state.market).toEqual({ mwnEthIds: [], mwcAvailable: 0, mwcGenerated: 0, mwcReconverted: 0, reconversionCount: 0, brlReference: 0, brlGenerated: 0, brlReconverted: 0, brlVolume: 0 })
    expect(state.totals).toEqual({ servicesRequested: 0, servicesExecuted: 0, servicesUnmet: 0, umsGenerated: 0, umsUsed: 0, umsRejected: 0, mwcGenerated: 0, mwcReconverted: 0, brlVolume: 0 })
    expect(state.gatewayNextId).toBe(1)
    expect(state.gatewayAvailableIds).toEqual([])
    expect(state.machineAnchor).toMatch(/^[A-F0-9]{64}$/)
  })
})

describe('regressão determinística do motor', () => {
  it('produz a mesma projeção econômica com a mesma seed', () => {
    const first = economicProjection(runRounds(10, regressionConfig('same-seed')))
    const second = economicProjection(runRounds(10, regressionConfig('same-seed')))

    expect(first).toEqual(second)
  })

  it('produz a fixture econômica aprovada após 10 rodadas', () => {
    expect(economicProjection(runRounds(10))).toEqual(expectedRound10)
  })


  it('encaminha cada MINT do motor ao Ethereum_sim sem alterar o resultado econômico', () => {
    const state = runRounds(10)
    const mintedMwn = state.ethereumTransactions.filter((transaction) => transaction.type === 'MINT').reduce((total, transaction) => total + transaction.mwnAmount, 0)

    expect(state.ethereumTransactions.length).toBeGreaterThan(0)
    expect(state.ethereumTransactions.some((transaction) => transaction.type === 'MINT')).toBe(true)
    expect(state.ethereumTransactions.every((transaction) => transaction.status === 'executed')).toBe(true)
    expect(state.gatewayTransactions.filter((transaction) => transaction.type === 'MINT_INTERNAL')).toHaveLength(state.gatewayTransactions.filter((transaction) => transaction.type === 'BURN_INTERNAL').length)
    expect(state.market.mwnEthIds).toHaveLength(state.market.mwcAvailable)
    const mintedAssetIds = state.ethereumTransactions.filter((transaction) => transaction.type === 'MINT').map((transaction) => transaction.assetId)
    const burnedAssetIds = state.ethereumTransactions.filter((transaction) => transaction.type === 'BURN').map((transaction) => transaction.assetId)
    expect(new Set(mintedAssetIds).size).toBe(mintedAssetIds.length)
    expect(burnedAssetIds.every((assetId) => mintedAssetIds.includes(assetId))).toBe(true)
    expect(state.market.mwnEthIds.every((assetId) => mintedAssetIds.includes(assetId) && !burnedAssetIds.includes(assetId))).toBe(true)
    const internalMints = state.gatewayTransactions.filter((transaction) => transaction.type === 'MINT_INTERNAL')
    const internalBurns = state.gatewayTransactions.filter((transaction) => transaction.type === 'BURN_INTERNAL')
    const seenInternalIds = new Set<string>()
    internalMints.forEach((mint) => {
      expect(mint.identifierReused).toBe(seenInternalIds.has(mint.internalId))
      seenInternalIds.add(mint.internalId)
    })
    expect(seenInternalIds.size).toBeLessThan(internalMints.length)
    expect(internalBurns.every((burn) => internalMints.some((mint) => mint.internalId === burn.internalId))).toBe(true)
    expect(new Set(state.gatewayAvailableIds)).toEqual(seenInternalIds)
    expect(state.ethereumTransactions.filter((transaction) => transaction.type === 'TRANSFER')).toHaveLength(state.market.mwcReconverted)
    expect(state.ethereumTransactions.filter((transaction) => transaction.type === 'BURN')).toHaveLength(state.market.mwcReconverted)
    expect(state.fiatTransactions.filter((transaction) => transaction.type === 'FIAT_CREDIT')).toHaveLength(state.market.mwcGenerated)
    expect(state.fiatTransactions.filter((transaction) => transaction.type === 'FIAT_DEBIT')).toHaveLength(state.market.mwcReconverted)
    const protocolSequence = [...state.gatewayTransactions, ...state.fiatTransactions, ...state.ethereumTransactions].map((transaction) => transaction.sequence)
    expect(new Set(protocolSequence).size).toBe(protocolSequence.length)
    expect(state.nextTransactionSequence).toBe(Math.max(...protocolSequence) + 1)
    expect(state.gatewayTransactions.filter((transaction) => transaction.type === 'MINT_INTERNAL')).toHaveLength(state.market.mwcGenerated + state.market.mwcReconverted)
    expect(state.gatewayTransactions.filter((transaction) => transaction.type === 'BURN_INTERNAL')).toHaveLength(state.market.mwcGenerated + state.market.mwcReconverted)
    expect(state.ethereumTransactions.every((transaction) => transaction.executor === 'Ethereum_sim' && transaction.requestedBy === 'GATEWAY')).toBe(true)
    expect(mintedMwn).toBe(state.totals.mwcGenerated)
  })

  it('conta uma operação por evento de reconversão, independentemente da quantidade de MWN', () => {
    const config = regressionConfig('reconversion-counter')
    config.services = config.services.map((service) => ({ ...service, demand: Math.round(service.demand * 1.5) }))
    let state = runRounds(0, config)
    for (let index = 0; index < 40; index += 1) {
      const previousCount = state.market.reconversionCount
      const previousMwcReconverted = state.market.mwcReconverted
      const previousTransactionCount = state.ethereumTransactions.length
      state = runRound(state, config)
      const reconversionsThisRound = state.users.filter((user) => user.lastMwcUsed > 0).length
      expect(state.market.reconversionCount - previousCount).toBe(reconversionsThisRound)
      expect(state.market.mwcReconverted).toBe(state.users.reduce((total, user) => total + user.mwcUsed, 0))
      expect(state.market.brlReconverted).toBe(state.market.mwcReconverted * config.brlPerMwc)
      if (state.ethereumTransactions.length > previousTransactionCount && reconversionsThisRound === 0) {
        expect(state.market.reconversionCount).toBe(previousCount)
        expect(state.market.mwcReconverted).toBe(previousMwcReconverted)
      }
    }
    expect(state.market.mwcGenerated).toBeGreaterThan(0)
    expect(state.market.reconversionCount).toBeGreaterThan(0)
  })

  it('avança uma rodada sem perder usuários ou produzir saldo negativo', () => {
    const config = regressionConfig()
    const initial = createInitialState(config)
    initial.machineAnchor = 'A'.repeat(64)
    const next = runRound(initial, config)

    expect(next.round).toBe(1)
    expect(next.users).toHaveLength(initial.users.length)
    expect(next.users.every((user) => user.ums >= 0 && user.brl >= 0)).toBe(true)
    expect(next.events.some((event) => event.label === 'RODADA ENCERRADA')).toBe(true)
    expect(next.history).toHaveLength(2)
  })
})
