import { clamp, createRandom, randomBetween } from './random'
import { allocateInternalIdentifier, createInternalTransaction, createMintOrder, releaseInternalIdentifier } from './gateway'
import { executeBurn, executeMintOrder, executeTransfer } from './ethereumSim'
import { evaluateValidation, selectRealValidators, simulateValidatorVotes, validateUmsConversion } from './validation'
import type { EventTone, ServiceDefinition, SimulationConfig, SimulationEvent, SimulationState, UmsConversionValidationRecord, UserState } from './types'

const MAX_EVENTS = 360

interface UsageBucket { cost: number; operations: number }

function nowLabel(): string {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function pushEvent(events: SimulationEvent[], round: number, tone: EventTone, label: string, message: string): void {
  events.push({ id: `${round}-${events.length}-${label}`, round, time: nowLabel(), tone, label, message })
}

function cloneUsers(users: UserState[]): UserState[] { return users.map((user) => ({ ...user })) }

function allocateService(service: ServiceDefinition, users: UserState[], buckets: Map<string, UsageBucket>, random: ReturnType<typeof createRandom>): void {
  // O perfil influencia geração, não a quantidade de demanda recebida.
  // A demanda usa apenas um ruído de distribuição para manter o uso agregado próximo do normal.
  const factors = users.map(() => randomBetween(random, 0.9, 1.1))
  const factorTotal = factors.reduce((total, factor) => total + factor, 0)
  let remaining = Math.max(0, Math.floor(service.demand))
  users.forEach((user, index) => {
    const operations = index === users.length - 1
      ? remaining
      : Math.min(remaining, Math.max(0, Math.round((service.demand * factors[index]) / factorTotal)))
    remaining -= operations
    const current = buckets.get(user.id) ?? { cost: 0, operations: 0 }
    current.cost += operations * service.cost
    current.operations += operations
    buckets.set(user.id, current)
  })
}

function snapshotState(state: SimulationState, timestamp: string): SimulationState['history'][number] {
  return { round: state.round, timestamp, users: cloneUsers(state.users), market: { ...state.market, mwnEthIds: [...state.market.mwnEthIds] }, totals: { ...state.totals } }
}

function addRoundEvent(events: SimulationEvent[], round: number, tone: EventTone, label: string, message: string): void {
  pushEvent(events, round, tone, label, message)
}

export function runRound(state: SimulationState, config: SimulationConfig): SimulationState {
  const nextRound = state.round + 1
  const timestamp = new Date().toISOString()
  const random = createRandom(config.seed ? `${config.seed}:${nextRound}` : undefined)
  const validatorRandom = createRandom(config.seed ? `${config.seed}:${nextRound}:validators` : undefined)
  const validatorSelectionRandom = createRandom(config.seed ? `${config.seed}:${nextRound}:validator-selection` : undefined)
  const users = cloneUsers(state.users)
  const market = { ...state.market, mwnEthIds: [...state.market.mwnEthIds] }
  const totals = { ...state.totals }
  const events = [...state.events]
  const validationRecords: UmsConversionValidationRecord[] = [...(state.validationRecords ?? [])]
  let validatorQueue = [...(state.validatorQueue ?? users.map((user) => user.id))]
  const gatewayTransactions = [...state.gatewayTransactions]
  const fiatTransactions = [...state.fiatTransactions]
  let gatewayNextId = state.gatewayNextId
  let gatewayAvailableIds = [...(state.gatewayAvailableIds ?? [])]
  let nextTransactionSequence = state.nextTransactionSequence
  const ethereumTransactions = [...state.ethereumTransactions]
  const buckets = new Map<string, UsageBucket>()
  const marketAvailableAtStart = market.mwcAvailable
  let mwcReconvertedThisRound = 0
  addRoundEvent(events, nextRound, 'info', `RODADA ${String(nextRound).padStart(3, '0')}`, 'Rodada iniciada: demanda distribuída entre os usuários.')
  const configuredMin = Number.isFinite(config.profileMin) ? config.profileMin : -30
  const configuredMax = Number.isFinite(config.profileMax) ? config.profileMax : 30
  const profileMin = clamp(Math.min(configuredMin, configuredMax), -100, 100)
  const profileMax = clamp(Math.max(configuredMin, configuredMax), -100, 100)
  users.forEach((user) => {
    user.roundProfile = clamp(randomBetween(random, profileMin, profileMax), -100, 100)
  })
  config.services.forEach((service) => allocateService(service, users, buckets, random))
  totals.servicesRequested += config.services.reduce((total, service) => total + Math.max(0, Math.floor(service.demand)), 0)

  users.forEach((user) => {
    const usage = buckets.get(user.id) ?? { cost: 0, operations: 0 }
    user.lastMwcCreated = 0
    user.lastMwcUsed = 0
    let availableCapacity = user.ums
    let mwcUsed = 0
    let unmetUms = 0

    if (usage.cost > availableCapacity) {
      const neededUms = usage.cost - availableCapacity
      const requiredMwc = Math.ceil(neededUms / Math.max(1, config.umsPerMwc))
      // MWC gerado nesta rodada só entra como reserva para a rodada seguinte.
      // Isso evita que a geração e a reconversão se anulem na mesma passagem.
      mwcUsed = Math.min(requiredMwc, Math.max(0, marketAvailableAtStart - mwcReconvertedThisRound))
      if (mwcUsed > 0) {
        const restoredUms = mwcUsed * config.umsPerMwc
        const selectedAssets = market.mwnEthIds.splice(0, mwcUsed)
        selectedAssets.forEach((assetId) => {
          fiatTransactions.push({
            id: `FIAT-DEBIT-R${nextRound}-${globalThis.crypto.randomUUID()}`,
            sequence: nextTransactionSequence++,
            type: 'FIAT_DEBIT',
            owner: user.id,
            amount: config.brlPerMwc,
            round: nextRound,
            timestamp,
          })
          ethereumTransactions.push(executeTransfer({
            assetId, owner: user.id, from: 'MARKET', to: 'GATEWAY',
            round: nextRound, requestedAt: timestamp, sequence: nextTransactionSequence++,
          }))
          ethereumTransactions.push(executeBurn({
            assetId, owner: user.id, holder: 'GATEWAY',
            umsAmount: config.umsPerMwc, round: nextRound, requestedAt: timestamp, sequence: nextTransactionSequence++,
          }))
          const allocated = allocateInternalIdentifier(gatewayNextId, gatewayAvailableIds)
          gatewayNextId = allocated.nextId
          gatewayAvailableIds = allocated.availableIds
          gatewayTransactions.push(createInternalTransaction({
            type: 'MINT_INTERNAL', internalId: allocated.identifier, owner: user.id,
            umsAmount: config.umsPerMwc, round: nextRound, timestamp, sequence: nextTransactionSequence++,
            identifierReused: allocated.reused,
          }))
          gatewayTransactions.push(createInternalTransaction({
            type: 'BURN_INTERNAL', internalId: allocated.identifier, owner: user.id,
            umsAmount: config.umsPerMwc, round: nextRound, timestamp, sequence: nextTransactionSequence++,
          }))
          gatewayAvailableIds = releaseInternalIdentifier(gatewayAvailableIds, allocated.identifier)
        })
        availableCapacity += restoredUms
        market.mwcAvailable -= mwcUsed
        market.mwcReconverted += mwcUsed
        market.reconversionCount += 1
        market.brlVolume += mwcUsed * config.brlPerMwc
        user.brl -= mwcUsed * config.brlPerMwc
        user.mwcUsed += mwcUsed
        user.lastMwcUsed = mwcUsed
        market.brlReconverted += mwcUsed * config.brlPerMwc
        mwcReconvertedThisRound += mwcUsed
        addRoundEvent(events, nextRound, 'market', 'RECONVERSÃO', user.id + ' recebeu ' + restoredUms.toLocaleString('pt-BR') + ' UMS após TRANSFER/BURN externo e MINT/BURN interno de ' + mwcUsed + ' MWN.')
      }
      unmetUms = Math.max(0, usage.cost - availableCapacity)
    }

    const actualUsed = Math.min(usage.cost, availableCapacity)
    const estimatedUnmetOperations = unmetUms > 0
      ? Math.min(usage.operations, Math.ceil((usage.operations * unmetUms) / Math.max(1, usage.cost),))
      : 0
    const executedOperations = Math.max(0, usage.operations - estimatedUnmetOperations)
    const grossGenerated = Math.max(0, Math.round(actualUsed * (1 + user.roundProfile / 100)))
    const validationRate = clamp(config.validationRate, 0.9, 1)
    const validated = Math.round(grossGenerated * validationRate)
    const invalid = Math.max(0, grossGenerated - validated)

    user.ums = Math.max(0, availableCapacity - actualUsed) + validated
    user.generated += validated
    user.used += actualUsed
    user.validated += validated
    user.invalid += invalid
    user.servicesExecuted += executedOperations
    user.servicesUnmet += estimatedUnmetOperations
    user.unmetUms += unmetUms
    user.lastGenerated = validated
    user.lastUsed = actualUsed
    user.lastVariation = validated - actualUsed
    user.lastValidated = validated
    user.lastInvalid = invalid
    user.lastActivity = unmetUms > 0 ? `Déficit operacional de ${unmetUms.toLocaleString('pt-BR')} UMS` : `${executedOperations.toLocaleString('pt-BR')} operações processadas`

    totals.servicesExecuted += executedOperations
    totals.servicesUnmet += estimatedUnmetOperations
    totals.umsGenerated += validated
    totals.umsUsed += actualUsed
    totals.umsRejected += invalid
    totals.mwcReconverted += mwcUsed
    totals.brlVolume += mwcUsed * config.brlPerMwc

    addRoundEvent(events, nextRound, validated > 0 ? 'success' : 'warning', 'PoUW', `${user.id}: ${validated.toLocaleString('pt-BR')} UMS reconhecidas; ${invalid.toLocaleString('pt-BR')} UMS rejeitadas na validação.`)
    if (unmetUms > 0) addRoundEvent(events, nextRound, 'danger', 'NÃO ATENDIDO', `${user.id}: ${unmetUms.toLocaleString('pt-BR')} UMS ficaram sem cobertura; nenhuma capacidade foi fabricada.`)

    const conversionThreshold = Number.isFinite(config.conversionThreshold) ? config.conversionThreshold : config.initialUms
    const conversionBlocks = Math.max(0, Math.floor((user.ums - conversionThreshold) / Math.max(1, config.umsPerMwc)))
    if (conversionBlocks > 0) {
      const convertedUms = conversionBlocks * config.umsPerMwc
      const materialValidation = validateUmsConversion({
        generated: user.generated,
        validated: user.validated,
        used: user.used,
        previouslyConverted: user.mwcCreated * config.umsPerMwc,
        currentBalance: user.ums,
        requestedUms: convertedUms,
        umsPerMwn: config.umsPerMwc,
        requestedMwn: conversionBlocks,
      })

      const eligibleNodeIds = users.map((node) => node.id)
      const selection = selectRealValidators(validatorQueue, eligibleNodeIds, user.id, 2, validatorSelectionRandom)
      const selectedRealIds = selection.selectedIds
      validatorQueue = selection.queue
      const selectedValidators = [
        ...selectedRealIds.map((id) => ({ id, nodeType: 'real' as const })),
        ...Array.from({ length: Math.max(0, 5 - selectedRealIds.length) }, (_, index) => ({ id: `VIRTUAL-${String(index + 1).padStart(2, '0')}`, nodeType: 'virtual' as const })),
      ]

      const votes = simulateValidatorVotes(selectedValidators, validatorRandom, timestamp)
      const result = evaluateValidation(votes)
      const materialIsValid = materialValidation.checks.every((check) => check.passed)
      const finalDecision = materialIsValid ? result.decision : 'rejected'
      const decision = finalDecision === 'approved' ? 'VALIDO' : finalDecision === 'rejected' ? 'REJEITADO' : 'INCONCLUSIVO'

      validationRecords.push({
        id: `VALIDATION-${state.simulationId}-R${nextRound}-${user.id}`,
        round: nextRound,
        timestamp,
        requester: user.id,
        requestedUms: convertedUms,
        requestedMwn: conversionBlocks,
        decision,
        selectedValidators,
        votes,
        validVotes: result.validVotes,
        approvalWeight: result.approvalWeight,
        rejectionWeight: result.rejectionWeight,
        checks: materialValidation.checks.map((check) => ({ ...check })),
      })

      if (finalDecision !== 'approved') {
        addRoundEvent(
          events,
          nextRound,
          'danger',
          'CONVERSÃO REJEITADA',
          `${user.id}: conversão de ${convertedUms.toLocaleString('pt-BR')} UMS ${decision.toLowerCase()}. ${materialIsValid ? 'Validação material aprovada.' : 'Bloqueada por falha na validação material: ' + materialValidation.checks.filter((check) => !check.passed).map((check) => check.message).join(' ')} Votos válidos: ${result.validVotes}; peso favorável: ${result.approvalWeight}; peso contrário: ${result.rejectionWeight}.`,
        )
      } else {
        addRoundEvent(
          events,
          nextRound,
          'success',
          'VALIDAÇÃO UMS → MWN',
          `${user.id}: operação aprovada por votação ponderada. Votos válidos: ${result.validVotes}; peso favorável: ${result.approvalWeight}; peso contrário: ${result.rejectionWeight}.`,
        )
        for (let index = 0; index < conversionBlocks; index += 1) {
          const allocated = allocateInternalIdentifier(gatewayNextId, gatewayAvailableIds)
          gatewayNextId = allocated.nextId
          gatewayAvailableIds = allocated.availableIds
          gatewayTransactions.push(createInternalTransaction({
            type: 'MINT_INTERNAL', internalId: allocated.identifier, owner: user.id,
            umsAmount: config.umsPerMwc, round: nextRound, timestamp, sequence: nextTransactionSequence++,
            identifierReused: allocated.reused,
          }))
          const internalMint = gatewayTransactions[gatewayTransactions.length - 1]
          const mintOrder = createMintOrder({
            owner: user.id,
            internalId: allocated.identifier,
            availableUms: user.ums - index * config.umsPerMwc,
            umsAmount: config.umsPerMwc,
            mwnAmount: 1,
            round: nextRound,
            requestedAt: timestamp,
            sequence: internalMint.sequence,
          })
          const mintTransaction = executeMintOrder(mintOrder, nextTransactionSequence++)
          ethereumTransactions.push({ ...mintTransaction, gatewayTransactionId: internalMint.id })
          const internalBurn = createInternalTransaction({
            type: 'BURN_INTERNAL', internalId: allocated.identifier, owner: user.id,
            umsAmount: config.umsPerMwc, round: nextRound, timestamp, sequence: nextTransactionSequence++,
          })
          gatewayTransactions.push(internalBurn)
          gatewayAvailableIds = releaseInternalIdentifier(gatewayAvailableIds, allocated.identifier)
          fiatTransactions.push({
            id: `FIAT-CREDIT-R${nextRound}-${globalThis.crypto.randomUUID()}`,
            sequence: nextTransactionSequence++,
            type: 'FIAT_CREDIT',
            owner: user.id,
            amount: config.brlPerMwc,
            round: nextRound,
            timestamp,
          })
          market.mwnEthIds.push(mintTransaction.assetId)
        }

        user.ums -= convertedUms
        user.brl += conversionBlocks * config.brlPerMwc
        user.mwcCreated += conversionBlocks
        user.lastMwcCreated = conversionBlocks
        market.mwcAvailable += conversionBlocks
        market.mwcGenerated += conversionBlocks
        market.brlGenerated += conversionBlocks * config.brlPerMwc
        market.brlVolume += conversionBlocks * config.brlPerMwc
        totals.mwcGenerated += conversionBlocks
        totals.brlVolume += conversionBlocks * config.brlPerMwc
        addRoundEvent(events, nextRound, 'market', 'UMS → MWN', `${user.id}: MINT executado pelo Ethereum_sim — ${convertedUms.toLocaleString('pt-BR')} UMS materializadas em ${conversionBlocks} MWN.`)
      }
    }

    if (unmetUms > 0) user.status = 'NÃO ATENDIDO'
    else if (user.lastVariation > 0) user.status = 'SUPERÁVIT'
    else if (user.lastVariation < 0) user.status = 'DÉFICIT'
    else user.status = 'ESTÁVEL'
  })

  market.brlReference = market.mwcAvailable * config.brlPerMwc
  totals.mwcReconverted = market.mwcReconverted
  totals.mwcGenerated = market.mwcGenerated
  totals.brlVolume = market.brlVolume
  const nextState: SimulationState = {
    simulationId: state.simulationId,
    createdAt: state.createdAt,
    round: nextRound,
    status: state.status,
    machineAnchor: state.machineAnchor,
    users,
    market,
    totals,
    events: events.slice(-MAX_EVENTS),
    validationRecords,
    validatorQueue,
    history: [...state.history, snapshotState({ ...state, round: nextRound, users, market, totals }, timestamp)],
    gatewayTransactions,
    fiatTransactions,
    gatewayNextId,
    gatewayAvailableIds,
    nextTransactionSequence,
    ethereumTransactions,
    report: null,
  }
  addRoundEvent(nextState.events, nextRound, 'info', 'RODADA ENCERRADA', `Rodada ${String(nextRound).padStart(3, '0')} concluída: ${totals.umsGenerated.toLocaleString('pt-BR')} UMS reconhecidas no acumulado.`)
  return nextState
}
