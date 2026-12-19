export type ValidationNodeType = 'real' | 'virtual'
export type ValidationVote = 'approve' | 'reject' | 'inconclusive' | 'no_response'
export type ValidationDecision = 'approved' | 'rejected' | 'retry'

export interface ValidationBallot {
  nodeType: ValidationNodeType
  vote: ValidationVote
}

export interface ValidationResult {
  decision: ValidationDecision
  validVotes: number
  approvalWeight: number
  rejectionWeight: number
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
