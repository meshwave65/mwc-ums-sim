import type { GatewayMintOrder } from './types'

export function createMintOrder(input: {
  owner: string
  umsAmount: number
  mwnAmount: number
  round: number
  requestedAt: string
}): GatewayMintOrder {
  if (!input.owner.trim()) throw new Error('MINT order requires an owner')
  if (!Number.isFinite(input.umsAmount) || input.umsAmount <= 0) throw new Error('MINT order requires a positive UMS amount')
  if (!Number.isSafeInteger(input.mwnAmount) || input.mwnAmount <= 0) throw new Error('MINT order requires a positive integer MWN amount')
  if (!Number.isSafeInteger(input.round) || input.round <= 0) throw new Error('MINT order requires a valid simulation round')

  return {
    id: `ETHSIM-MINT-R${input.round}-${encodeURIComponent(input.owner)}`,
    type: 'MINT',
    owner: input.owner,
    umsAmount: input.umsAmount,
    mwnAmount: input.mwnAmount,
    round: input.round,
    requestedAt: input.requestedAt,
    requestedBy: 'GATEWAY',
  }
}
