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
    expect(state.market).toEqual({ mwcAvailable: 0, mwcGenerated: 0, mwcReconverted: 0, reconversionCount: 0, brlReference: 0, brlGenerated: 0, brlReconverted: 0, brlVolume: 0 })
    expect(state.totals).toEqual({ servicesRequested: 0, servicesExecuted: 0, servicesUnmet: 0, umsGenerated: 0, umsUsed: 0, umsRejected: 0, mwcGenerated: 0, mwcReconverted: 0, brlVolume: 0 })
    expect(state.machineAnchor).toMatch(/^[A-F0-9]{64}$/)
    expect(state.gatewayMwnUnits).toEqual([])
    expect(state.gatewayMwnEvents).toEqual([])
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


  it('mantém UMS → MWN como MINT interno no Gateway, sem emissão na Ethereum_sim', () => {
    const state = runRounds(10)
    const internalMints = state.gatewayMwnEvents.filter((event) => event.type === 'MINT')
    const mintedMwn = internalMints.reduce((total, event) => total + event.mwnAmount, 0)

    expect(internalMints.length).toBeGreaterThan(0)
    expect(state.ethereumTransactions).toHaveLength(0)
    expect(mintedMwn).toBe(state.totals.mwcGenerated)
    expect(state.gatewayMwnUnits).toHaveLength(state.market.mwcAvailable)
    expect(new Set(state.gatewayMwnUnits.map((unit) => unit.id)).size).toBe(state.gatewayMwnUnits.length)
    expect(internalMints.every((event) => event.unitIds.length === event.mwnAmount)).toBe(true)
  })

  it('conta uma operação por evento de reconversão, independentemente da quantidade de MWN', () => {
    const config = regressionConfig('reconversion-counter')
    config.services = config.services.map((service) => ({ ...service, demand: Math.round(service.demand * 1.5) }))
    let state = runRounds(0, config)
    for (let index = 0; index < 40; index += 1) {
      const previousCount = state.market.reconversionCount
      const previousMwcReconverted = state.market.mwcReconverted
      const previousBurnCount = state.gatewayMwnEvents.filter((event) => event.type === 'BURN').length
      state = runRound(state, config)
      const reconversionsThisRound = state.users.filter((user) => user.lastMwcUsed > 0).length
      expect(state.market.reconversionCount - previousCount).toBe(reconversionsThisRound)
      expect(state.market.mwcReconverted).toBe(state.users.reduce((total, user) => total + user.mwcUsed, 0))
      expect(state.market.brlReconverted).toBe(state.market.mwcReconverted * config.brlPerMwc)
      const burns = state.gatewayMwnEvents.filter((event) => event.type === 'BURN')
      const newBurns = burns.slice(previousBurnCount)
      expect(newBurns).toHaveLength(reconversionsThisRound)
      expect(newBurns.reduce((total, event) => total + event.mwnAmount, 0)).toBe(state.market.mwcReconverted - previousMwcReconverted)
      expect(state.gatewayMwnUnits).toHaveLength(state.market.mwcAvailable)
      expect(state.ethereumTransactions).toHaveLength(0)
    }
    expect(state.market.mwcGenerated).toBeGreaterThan(0)
    expect(state.market.reconversionCount).toBeGreaterThan(0)

    const mintedIds = state.gatewayMwnEvents
      .filter((event) => event.type === 'MINT')
      .flatMap((event) => event.unitIds)
    const burnedIds = state.gatewayMwnEvents
      .filter((event) => event.type === 'BURN')
      .flatMap((event) => event.unitIds)
    const activeIds = state.gatewayMwnUnits.map((unit) => unit.id)

    expect(new Set(mintedIds).size).toBe(mintedIds.length)
    expect(new Set(burnedIds).size).toBe(burnedIds.length)
    expect(burnedIds.every((id) => mintedIds.includes(id))).toBe(true)
    expect(mintedIds.filter((id) => !burnedIds.includes(id)).sort()).toEqual(activeIds.sort())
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
