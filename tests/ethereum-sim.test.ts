import { describe, expect, it } from 'vitest'
import { createMintOrder } from '../src/simulation/gateway'
import { executeMintOrder } from '../src/simulation/ethereumSim'

describe('Gateway → Ethereum_sim · MINT', () => {
  it('recebe uma ordem do Gateway e registra a emissão simulada', () => {
    const order = createMintOrder({
      owner: 'USER-03',
      internalId: 'MWN-INT-00000001',
      availableUms: 5000,
      umsAmount: 2000,
      mwnAmount: 2,
      round: 7,
      requestedAt: '2026-12-18T12:00:00.000Z',
    })

    const transaction = executeMintOrder(order)

    expect(order).toMatchObject({
      id: expect.stringMatching(/^ETHSIM-MINT-R7-USER-03-/),
      type: 'MINT',
      owner: 'USER-03',
      internalId: 'MWN-INT-00000001',
      umsAmount: 2000,
      mwnAmount: 2,
      requestedBy: 'GATEWAY',
    })
    expect(transaction).toMatchObject({
      id: order.id,
      type: 'MINT',
      status: 'executed',
      owner: 'USER-03',
      internalId: 'MWN-INT-00000001',
      umsAmount: 2000,
      mwnAmount: 2,
      round: 7,
      executor: 'Ethereum_sim',
      requestedBy: 'GATEWAY',
    })
    expect(Date.parse(transaction.executedAt)).not.toBeNaN()
  })

  it('rejeita ordens MINT com quantidade inválida', () => {
    expect(() => createMintOrder({
      owner: 'USER-03',
      internalId: 'MWN-INT-00000001',
      availableUms: 5000,
      umsAmount: 0,
      mwnAmount: 2,
      round: 7,
      requestedAt: '2026-12-18T12:00:00.000Z',
    })).toThrow('positive UMS amount')
  })

  it('rejeita MINT quando a carteira não tem UMS suficientes', () => {
    expect(() => createMintOrder({
      owner: 'USER-03',
      internalId: 'MWN-INT-00000001',
      availableUms: 1000,
      umsAmount: 2000,
      mwnAmount: 2,
      round: 7,
      requestedAt: '2026-12-18T12:00:00.000Z',
    })).toThrow('insufficient UMS balance')
  })

  it('não executa uma ordem adulterada com MWN inválida', () => {
    const order = createMintOrder({
      owner: 'USER-03',
      internalId: 'MWN-INT-00000001',
      availableUms: 5000,
      umsAmount: 2000,
      mwnAmount: 2,
      round: 7,
      requestedAt: '2026-12-18T12:00:00.000Z',
    })

    expect(() => executeMintOrder({ ...order, mwnAmount: 0 })).toThrow('invalid MWN amount')
  })
})
