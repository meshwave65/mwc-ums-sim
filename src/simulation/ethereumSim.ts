import type { EthereumSimTransaction, GatewayMintOrder } from './types'

export const ETHEREUM_SIM_CHAIN_ID = 'ethereum-sim-mwn-v1'

export function executeMintOrder(order: GatewayMintOrder): EthereumSimTransaction {
  if (order.type !== 'MINT') throw new Error('Ethereum_sim received an unsupported operation')
  if (!order.id || !order.owner || order.requestedBy !== 'GATEWAY') throw new Error('Ethereum_sim received an invalid MINT order')
  if (!Number.isFinite(order.umsAmount) || order.umsAmount <= 0) throw new Error('Ethereum_sim rejected MINT: invalid UMS amount')
  if (!Number.isSafeInteger(order.mwnAmount) || order.mwnAmount <= 0) throw new Error('Ethereum_sim rejected MINT: invalid MWN amount')
  if (!Number.isSafeInteger(order.round) || order.round <= 0) throw new Error('Ethereum_sim rejected MINT: invalid round')

  return {
    id: order.id,
    type: 'MINT',
    status: 'executed',
    owner: order.owner,
    umsAmount: order.umsAmount,
    mwnAmount: order.mwnAmount,
    round: order.round,
    requestedAt: order.requestedAt,
    executedAt: new Date().toISOString(),
    executor: 'Ethereum_sim',
    requestedBy: order.requestedBy,
  }
}
