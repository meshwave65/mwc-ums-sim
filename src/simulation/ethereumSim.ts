import type { EthereumSimTransaction, GatewayMintOrder } from './types'

export const ETHEREUM_SIM_CHAIN_ID = 'ethereum-sim-mwn-v1'

export function executeMintOrder(order: GatewayMintOrder, executionSequence = order.sequence): EthereumSimTransaction {
  if (order.type !== 'MINT') throw new Error('Ethereum_sim received an unsupported operation')
  if (!order.id || !order.owner || order.requestedBy !== 'GATEWAY') throw new Error('Ethereum_sim received an invalid MINT order')
  if (!Number.isFinite(order.umsAmount) || order.umsAmount <= 0) throw new Error('Ethereum_sim rejected MINT: invalid UMS amount')
  if (!Number.isSafeInteger(order.mwnAmount) || order.mwnAmount <= 0) throw new Error('Ethereum_sim rejected MINT: invalid MWN amount')
  if (!Number.isSafeInteger(order.round) || order.round <= 0) throw new Error('Ethereum_sim rejected MINT: invalid round')

  return {
    id: order.id,
    sequence: executionSequence,
    type: 'MINT',
    status: 'executed',
    owner: order.owner,
    internalId: order.internalId,
    assetId: `MWN-ETH-${globalThis.crypto.randomUUID()}`,
    holder: 'MARKET',
    umsAmount: order.umsAmount,
    mwnAmount: order.mwnAmount,
    round: order.round,
    requestedAt: order.requestedAt,
    executedAt: new Date().toISOString(),
    executor: 'Ethereum_sim',
    requestedBy: order.requestedBy,
  }
}


export function executeTransfer(input: {
  assetId: string
  owner: string
  from: string
  to: string
  round: number
  requestedAt: string
  gatewayTransactionId?: string
  sequence: number
}): EthereumSimTransaction {
  if (!input.assetId || !input.from || !input.to || input.from === input.to) throw new Error('Ethereum_sim rejected TRANSFER: invalid asset or addresses')
  return {
    id: `ETHSIM-TRANSFER-R${input.round}-${globalThis.crypto.randomUUID()}`,
    sequence: input.sequence,
    type: 'TRANSFER',
    status: 'executed',
    owner: input.owner,
    assetId: input.assetId,
    holder: input.to,
    from: input.from,
    to: input.to,
    gatewayTransactionId: input.gatewayTransactionId,
    umsAmount: 0,
    mwnAmount: 1,
    round: input.round,
    requestedAt: input.requestedAt,
    executedAt: new Date().toISOString(),
    executor: 'Ethereum_sim',
    requestedBy: 'GATEWAY',
  }
}

export function executeBurn(input: {
  assetId: string
  owner: string
  holder: string
  umsAmount: number
  round: number
  requestedAt: string
  gatewayTransactionId?: string
  sequence: number
}): EthereumSimTransaction {
  if (!input.assetId || !input.holder) throw new Error('Ethereum_sim rejected BURN: invalid asset or holder')
  return {
    id: `ETHSIM-BURN-R${input.round}-${globalThis.crypto.randomUUID()}`,
    sequence: input.sequence,
    type: 'BURN',
    status: 'executed',
    owner: input.owner,
    assetId: input.assetId,
    holder: 'BURNED',
    from: input.holder,
    gatewayTransactionId: input.gatewayTransactionId,
    umsAmount: input.umsAmount,
    mwnAmount: 1,
    round: input.round,
    requestedAt: input.requestedAt,
    executedAt: new Date().toISOString(),
    executor: 'Ethereum_sim',
    requestedBy: 'GATEWAY',
  }
}
