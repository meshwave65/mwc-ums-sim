import type { GatewayMintOrder, GatewayMwnEvent, GatewayMwnUnit } from './types'

export function createMintOrder(input: {
  owner: string
  availableUms: number
  umsAmount: number
  mwnAmount: number
  round: number
  requestedAt: string
}): GatewayMintOrder {
  if (!input.owner.trim()) throw new Error('MINT order requires an owner')
  if (!Number.isFinite(input.availableUms) || input.availableUms < 0) throw new Error('Gateway requires a valid UMS wallet balance')
  if (!Number.isFinite(input.umsAmount) || input.umsAmount <= 0) throw new Error('MINT order requires a positive UMS amount')
  if (input.availableUms < input.umsAmount) throw new Error('Gateway rejected MINT: insufficient UMS balance')
  if (!Number.isSafeInteger(input.mwnAmount) || input.mwnAmount <= 0) throw new Error('MINT order requires a positive integer MWN amount')
  if (!Number.isSafeInteger(input.round) || input.round <= 0) throw new Error('MINT order requires a valid simulation round')

  return {
    id: `ETHSIM-MINT-R${input.round}-${encodeURIComponent(input.owner)}-${globalThis.crypto.randomUUID()}`,
    type: 'MINT',
    owner: input.owner,
    umsAmount: input.umsAmount,
    mwnAmount: input.mwnAmount,
    round: input.round,
    requestedAt: input.requestedAt,
    requestedBy: 'GATEWAY',
  }
}

export function createInternalMwnMint(input: {
  owner: string
  umsAmount: number
  mwnAmount: number
  round: number
  timestamp: string
  reusableIds?: string[]
}): { units: GatewayMwnUnit[]; event: GatewayMwnEvent; availableIds: string[] } {
  if (!input.owner.trim()) throw new Error('Gateway MINT requires an owner')
  if (!Number.isFinite(input.umsAmount) || input.umsAmount <= 0) throw new Error('Gateway MINT requires a positive UMS amount')
  if (!Number.isSafeInteger(input.mwnAmount) || input.mwnAmount <= 0) throw new Error('Gateway MINT requires a positive integer MWN amount')
  if (!Number.isSafeInteger(input.round) || input.round <= 0) throw new Error('Gateway MINT requires a valid simulation round')

  const reusableIds = [...(input.reusableIds ?? [])]
  if (new Set(reusableIds).size !== reusableIds.length) throw new Error('Gateway MINT rejected: duplicate released identifiers')
  const reusedIds = reusableIds.slice(0, input.mwnAmount)
  const remainingAvailableIds = reusableIds.slice(reusedIds.length)
  const freshCount = input.mwnAmount - reusedIds.length
  const batchId = globalThis.crypto.randomUUID()
  const operationId = `GATEWAY-MINT-R${input.round}-${batchId}`
  const freshIds = Array.from({ length: freshCount }, (_, index) =>
    `MWN-${batchId}-${String(index + 1).padStart(6, '0')}`,
  )
  const unitIds = [...reusedIds, ...freshIds]
  const unitUmsAmount = input.umsAmount / input.mwnAmount
  const units = unitIds.map((id) => ({
    id,
    originalOwner: input.owner,
    umsAmount: unitUmsAmount,
    mintEventId: operationId,
    createdRound: input.round,
    createdAt: input.timestamp,
  }))
  return {
    units,
    availableIds: remainingAvailableIds,
    event: {
      id: operationId,
      type: 'MINT',
      owner: input.owner,
      unitIds,
      mwnAmount: input.mwnAmount,
      umsAmount: input.umsAmount,
      round: input.round,
      timestamp: input.timestamp,
      reason: 'CONVERSION',
    },
  }
}

export function burnInternalMwn(input: {
  units: GatewayMwnUnit[]
  owner: string
  mwnAmount: number
  round: number
  timestamp: string
}): { remainingUnits: GatewayMwnUnit[]; releasedIds: string[]; event: GatewayMwnEvent } {
  if (!input.owner.trim()) throw new Error('Gateway BURN requires an owner')
  if (!Number.isSafeInteger(input.mwnAmount) || input.mwnAmount <= 0) throw new Error('Gateway BURN requires a positive integer MWN amount')
  if (!Number.isSafeInteger(input.round) || input.round <= 0) throw new Error('Gateway BURN requires a valid simulation round')

  const ownedUnits = input.units.filter((unit) => unit.originalOwner === input.owner)
  if (ownedUnits.length < input.mwnAmount) {
    throw new Error('Gateway BURN rejected: insufficient MWN units owned by requester')
  }

  const burnedUnits = ownedUnits.slice(0, input.mwnAmount)
  const burnedIds = new Set(burnedUnits.map((unit) => unit.id))
  const remainingUnits = input.units.filter((unit) => !burnedIds.has(unit.id))
  const unitIds = burnedUnits.map((unit) => unit.id)
  const operationId = `GATEWAY-BURN-R${input.round}-${globalThis.crypto.randomUUID()}`
  return {
    remainingUnits,
    releasedIds: unitIds,
    event: {
      id: operationId,
      type: 'BURN',
      owner: input.owner,
      unitIds,
      mwnAmount: burnedUnits.length,
      umsAmount: burnedUnits.reduce((total, unit) => total + unit.umsAmount, 0),
      round: input.round,
      timestamp: input.timestamp,
      reason: 'RECONVERSION',
    },
  }
}
