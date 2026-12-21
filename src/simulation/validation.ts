export type ValidationNodeType = 'real' | 'virtual'
export type ValidationVote = 'approve' | 'reject' | 'inconclusive' | 'no_response'
export type ValidationDecision = 'approved' | 'rejected' | 'retry'

export interface ValidationBallot {
  nodeType: ValidationNodeType
  vote: ValidationVote
}

export interface SimulatedValidatorVote extends ValidationBallot {
  id: string
  timestamp: string
  weight: number
}

/** Gera um voto independente e reproduzível para cada posição de validação. */
export function simulateValidatorVotes(
  validators: Array<{ id: string; nodeType: ValidationNodeType }>,
  random: () => number,
  timestamp: string,
): SimulatedValidatorVote[] {
  const outcomes: ValidationVote[] = ['approve', 'reject', 'inconclusive', 'no_response']
  return validators.map((validator) => {
    const vote = outcomes[Math.min(outcomes.length - 1, Math.floor(random() * outcomes.length))]
    return {
      ...validator,
      vote,
      timestamp,
      weight: validator.nodeType === 'real' ? REAL_NODE_WEIGHT : VIRTUAL_NODE_WEIGHT,
    }
  })
}


export interface RealValidatorSelection {
  selectedIds: string[]
  queue: string[]
}

/**
 * Seleciona validadores reais aleatoriamente entre os nós elegíveis,
 * excluindo o solicitante e preservando o rodízio da fila.
 * Cada nó selecionado é deslocado para o fim da fila e não pode repetir
 * na mesma validação.
 */
export function selectRealValidators(
  queue: string[],
  eligibleIds: string[],
  requesterId: string,
  count = 2,
  random: () => number = () => 0,
): RealValidatorSelection {
  const eligible = [...new Set(eligibleIds)]
  const eligibleSet = new Set(eligible)
  const normalizedQueue = [
    ...queue.filter((id, index) => eligibleSet.has(id) && queue.indexOf(id) === index),
    ...eligible.filter((id) => !queue.includes(id)),
  ]
  const nextQueue = [...normalizedQueue]
  const requesterIndex = nextQueue.indexOf(requesterId)
  if (requesterIndex >= 0) {
    nextQueue.splice(requesterIndex, 1)
    nextQueue.push(requesterId)
  }

  const selectedIds: string[] = []
  const selectionCount = Math.max(0, Math.floor(count))

  while (selectedIds.length < selectionCount) {
    const candidates = nextQueue.filter((id) => id !== requesterId && !selectedIds.includes(id))
    if (candidates.length === 0) break

    const sample = Math.max(0, Math.min(0.999999999999, random()))
    const candidate = candidates[Math.floor(sample * candidates.length)]
    const candidateIndex = nextQueue.indexOf(candidate)
    nextQueue.splice(candidateIndex, 1)
    nextQueue.push(candidate)
    selectedIds.push(candidate)
  }

  return { selectedIds, queue: nextQueue }
}

export interface ValidationResult {
  decision: ValidationDecision
  validVotes: number
  approvalWeight: number
  rejectionWeight: number
}

export interface UmsConversionValidationInput {
  generated: number
  validated: number
  used: number
  previouslyConverted: number
  currentBalance: number
  requestedUms: number
  umsPerMwn: number
  requestedMwn: number
}

export interface UmsConversionValidationCheck {
  id: string
  passed: boolean
  message: string
}

export interface UmsConversionValidation {
  decision: ValidationDecision
  result: ValidationResult
  checks: UmsConversionValidationCheck[]
}

const MIN_VALID_VOTES = 3
const REAL_NODE_WEIGHT = 2
const VIRTUAL_NODE_WEIGHT = 1

/**
 * Apura uma validação ponderada.
 * Votos inconclusivos ou ausentes não contam para o quórum nem para o placar.
 */
export function evaluateValidation(ballots: ValidationBallot[]): ValidationResult {
  let validVotes = 0
  let approvalWeight = 0
  let rejectionWeight = 0

  for (const ballot of ballots) {
    if (ballot.vote !== 'approve' && ballot.vote !== 'reject') continue

    validVotes += 1
    const weight = ballot.nodeType === 'real' ? REAL_NODE_WEIGHT : VIRTUAL_NODE_WEIGHT

    if (ballot.vote === 'approve') approvalWeight += weight
    else rejectionWeight += weight
  }

  let decision: ValidationDecision = 'retry'
  if (validVotes >= MIN_VALID_VOTES) {
    if (approvalWeight > rejectionWeight) decision = 'approved'
    else if (rejectionWeight > approvalWeight) decision = 'rejected'
  }

  return { decision, validVotes, approvalWeight, rejectionWeight }
}

/**
 * Valida uma conversão UMS → MWN usando dados contábeis efetivos do nó.
 * As cinco posições representam verificações determinísticas do simulador;
 * não representam, nesta etapa, cinco participantes humanos independentes.
 */
export function validateUmsConversion(input: UmsConversionValidationInput): UmsConversionValidation {
  const earnedSurplus = input.generated - input.used - input.previouslyConverted
  const checks: UmsConversionValidationCheck[] = [
    {
      id: 'generated',
      passed: input.generated > 0,
      message: input.generated > 0 ? 'O nó possui UMS geradas.' : 'Não há UMS geradas pelo nó.',
    },
    {
      id: 'accounting',
      passed: input.generated === input.validated,
      message: input.generated === input.validated ? 'Geração e validação contábil conferem.' : 'Geração e validação contábil divergem.',
    },
    {
      id: 'earned-surplus',
      passed: earnedSurplus >= input.requestedUms && input.requestedUms > 0,
      message: earnedSurplus >= input.requestedUms && input.requestedUms > 0
        ? 'O excedente produzido cobre a conversão solicitada.'
        : 'O excedente produzido não cobre a conversão solicitada.',
    },
    {
      id: 'balance',
      passed: input.currentBalance >= input.requestedUms,
      message: input.currentBalance >= input.requestedUms
        ? 'O saldo disponível cobre a conversão.'
        : 'O saldo disponível é insuficiente.',
    },
    {
      id: 'conversion-amount',
      passed: input.umsPerMwn > 0
        && input.requestedMwn > 0
        && input.requestedUms === input.requestedMwn * input.umsPerMwn,
      message: input.umsPerMwn > 0
        && input.requestedMwn > 0
        && input.requestedUms === input.requestedMwn * input.umsPerMwn
        ? 'A quantidade UMS/MWN da ordem confere.'
        : 'A quantidade UMS/MWN da ordem é inconsistente.',
    },
  ]

  const operationIsValid = checks.every((check) => check.passed)
  const ballots: ValidationBallot[] = [
    { nodeType: 'real', vote: operationIsValid ? 'approve' : 'reject' },
    { nodeType: 'real', vote: operationIsValid ? 'approve' : 'reject' },
    { nodeType: 'virtual', vote: operationIsValid ? 'approve' : 'reject' },
    { nodeType: 'virtual', vote: operationIsValid ? 'approve' : 'reject' },
    { nodeType: 'virtual', vote: operationIsValid ? 'approve' : 'reject' },
  ]
  const result = evaluateValidation(ballots)

  return { decision: result.decision, result, checks }
}
