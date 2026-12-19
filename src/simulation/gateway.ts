import type { GatewayMintOrder, GatewayTransaction } from './types'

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

export function createInternalTransaction(input: {
  type: GatewayTransaction['type']
  internalId: string
  owner: string
  umsAmount: number
  round: number
  timestamp: string
  sequence: number
  identifierReused?: boolean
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
    ...(input.type === 'MINT_INTERNAL' ? { identifierReused: input.identifierReused ?? false } : {}),
  }
}

export function createInternalIdentifier(nextId: number): { identifier: string; nextId: number } {
  if (!Number.isSafeInteger(nextId) || nextId <= 0) throw new Error('Gateway requires a valid internal identifier sequence')
  return {
    identifier: `MWN-INT-${String(nextId).padStart(8, '0')}`,
    nextId: nextId + 1,
  }
}

export function allocateInternalIdentifier(
  nextId: number,
  availableIds: string[],
): { identifier: string; nextId: number; availableIds: string[]; reused: boolean } {
  if (availableIds.length > 0) {
    const [identifier, ...remainingIds] = availableIds
    return { identifier, nextId, availableIds: remainingIds, reused: true }
  }
  const created = createInternalIdentifier(nextId)
  return { ...created, availableIds, reused: false }
}

export function releaseInternalIdentifier(availableIds: string[], identifier: string): string[] {
  if (!identifier.trim()) throw new Error('Gateway cannot release an empty internal identifier')
  if (availableIds.includes(identifier)) throw new Error(`Gateway internal identifier is already available: ${identifier}`)
  return [...availableIds, identifier]
}
