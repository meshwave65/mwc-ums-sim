import type { GatewayMintOrder } from './types'

export function createMintOrder(input: {
  owner: string
  internalId: string
  availableUms: number
  umsAmount: number
  mwnAmount: number
  round: number
  requestedAt: string
  sequence?: number
}): GatewayMintOrder {
  if (!input.owner.trim()) throw new Error('MINT order requires an owner')
  if (!input.internalId.trim()) throw new Error('MINT order requires an internal MWN identifier')
  if (!Number.isFinite(input.availableUms) || input.availableUms < 0) throw new Error('Gateway requires a valid UMS wallet balance')
  if (!Number.isFinite(input.umsAmount) || input.umsAmount <= 0) throw new Error('MINT order requires a positive UMS amount')
  if (input.availableUms < input.umsAmount) throw new Error('Gateway rejected MINT: insufficient UMS balance')
  if (!Number.isSafeInteger(input.mwnAmount) || input.mwnAmount <= 0) throw new Error('MINT order requires a positive integer MWN amount')
  if (!Number.isSafeInteger(input.round) || input.round <= 0) throw new Error('MINT order requires a valid simulation round')

  return {
    id: `ETHSIM-MINT-R${input.round}-${encodeURIComponent(input.owner)}-${globalThis.crypto.randomUUID()}`,
    internalId: input.internalId,
    sequence: input.sequence ?? 0,
    type: 'MINT',
    owner: input.owner,
    umsAmount: input.umsAmount,
    mwnAmount: input.mwnAmount,
    round: input.round,
    requestedAt: input.requestedAt,
    requestedBy: 'GATEWAY',
  }
}


import type { GatewayTransaction } from './types'

export function createInternalTransaction(input: {
  type: GatewayTransaction['type']
  internalId: string
  owner: string
  umsAmount: number
  round: number
  timestamp: string
  sequence: number
}): GatewayTransaction {
  if (!input.owner.trim() || !input.internalId.trim()) throw new Error('Gateway transaction requires owner and internal identifier')
  if (!Number.isSafeInteger(input.umsAmount) || input.umsAmount <= 0) throw new Error('Gateway transaction requires a positive UMS amount')
  if (!Number.isSafeInteger(input.round) || input.round <= 0) throw new Error('Gateway transaction requires a valid round')
  return {
    id: `GATEWAY-${input.type}-R${input.round}-${globalThis.crypto.randomUUID()}`,
    sequence: input.sequence,
    type: input.type,
    internalId: input.internalId,
    owner: input.owner,
    umsAmount: input.umsAmount,
    mwnAmount: 1,
    round: input.round,
    timestamp: input.timestamp,
  }
}

export function acquireInternalIdentifier(availableIds: string[], nextId: number): { identifier: string; availableIds: string[]; nextId: number } {
  if (availableIds.length > 0) {
    const [identifier, ...remaining] = availableIds
    return { identifier, availableIds: remaining, nextId }
  }
  return {
    identifier: `MWN-INT-${String(nextId).padStart(8, '0')}`,
    availableIds: [],
    nextId: nextId + 1,
  }
}

export function releaseInternalIdentifier(availableIds: string[], identifier: string): string[] {
  return availableIds.includes(identifier) ? availableIds : [...availableIds, identifier]
}
