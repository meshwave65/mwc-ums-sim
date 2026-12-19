import { describe, expect, it } from 'vitest'
import { evaluateValidation, type ValidationBallot } from '../src/simulation/validation'

const ballot = (nodeType: ValidationBallot['nodeType'], vote: ValidationBallot['vote']): ValidationBallot => ({ nodeType, vote })

describe('validação ponderada de conversões e reconversões', () => {
  it('exige ao menos três votos válidos, mesmo quando os dois votos são reais', () => {
    const result = evaluateValidation([
      ballot('real', 'approve'),
      ballot('real', 'approve'),
      ballot('virtual', 'inconclusive'),
      ballot('virtual', 'no_response'),
      ballot('virtual', 'inconclusive'),
    ])

    expect(result).toEqual({ decision: 'retry', validVotes: 2, approvalWeight: 4, rejectionWeight: 0 })
  })

  it('aprova quando o peso favorável é maior, com quórum válido', () => {
    const result = evaluateValidation([
      ballot('real', 'approve'),
      ballot('virtual', 'approve'),
      ballot('virtual', 'reject'),
      ballot('virtual', 'reject'),
      ballot('virtual', 'inconclusive'),
    ])

    expect(result).toEqual({ decision: 'approved', validVotes: 4, approvalWeight: 3, rejectionWeight: 2 })
  })

  it('rejeita quando o peso contrário é maior, com quórum válido', () => {
    const result = evaluateValidation([
      ballot('real', 'reject'),
      ballot('virtual', 'approve'),
      ballot('virtual', 'approve'),
      ballot('virtual', 'reject'),
      ballot('virtual', 'inconclusive'),
    ])

    expect(result).toEqual({ decision: 'rejected', validVotes: 4, approvalWeight: 2, rejectionWeight: 3 })
  })

  it('solicita nova rodada quando os pesos ficam iguais', () => {
    const result = evaluateValidation([
      ballot('real', 'approve'),
      ballot('virtual', 'reject'),
      ballot('virtual', 'approve'),
      ballot('real', 'reject'),
      ballot('virtual', 'no_response'),
    ])

    expect(result).toEqual({ decision: 'retry', validVotes: 4, approvalWeight: 3, rejectionWeight: 3 })
  })

  it('permite decisão determinística com três votos virtuais quando os reais não respondem', () => {
    const result = evaluateValidation([
      ballot('real', 'no_response'),
      ballot('real', 'inconclusive'),
      ballot('virtual', 'approve'),
      ballot('virtual', 'approve'),
      ballot('virtual', 'reject'),
    ])

    expect(result).toEqual({ decision: 'approved', validVotes: 3, approvalWeight: 2, rejectionWeight: 1 })
  })
})
