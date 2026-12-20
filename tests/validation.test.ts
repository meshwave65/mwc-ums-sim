import { describe, expect, it } from 'vitest'
import { evaluateValidation, simulateValidatorVotes, type ValidationBallot } from '../src/simulation/validation'

const ballot = (nodeType: ValidationBallot['nodeType'], vote: ValidationBallot['vote']): ValidationBallot => ({ nodeType, vote })


describe('seleção de validadores reais', () => {
  it('exclui o solicitante e seleciona dois outros nós', async () => {
    const { selectRealValidators } = await import('../src/simulation/validation')
    const result = selectRealValidators(
      ['USER-01', 'USER-02', 'USER-03', 'USER-04', 'USER-05'],
      ['USER-01', 'USER-02', 'USER-03', 'USER-04', 'USER-05'],
      'USER-01',
    )

    expect(result.selectedIds).toEqual(['USER-02', 'USER-03'])
    expect(result.selectedIds).not.toContain('USER-01')
    expect(result.queue).toEqual(['USER-04', 'USER-05', 'USER-01', 'USER-02', 'USER-03'])
  })

  it('mantém o rodízio da fila entre operações consecutivas', async () => {
    const { selectRealValidators } = await import('../src/simulation/validation')
    const eligible = ['USER-01', 'USER-02', 'USER-03', 'USER-04', 'USER-05']
    const first = selectRealValidators(eligible, eligible, 'USER-01')
    const second = selectRealValidators(first.queue, eligible, 'USER-01')

    expect(first.selectedIds).toEqual(['USER-02', 'USER-03'])
    expect(second.selectedIds).toEqual(['USER-04', 'USER-05'])
    expect(second.selectedIds).not.toContain('USER-01')
  })

  it('completa com validadores virtuais se não houver dois reais elegíveis', async () => {
    const { selectRealValidators } = await import('../src/simulation/validation')
    const result = selectRealValidators(['USER-01'], ['USER-01'], 'USER-01')

    expect(result.selectedIds).toEqual([])
    expect(result.queue).toEqual(['USER-01'])
  })
})

describe('votos individuais simulados', () => {
  it('registra voto, peso e timestamp de cada posição', () => {
    const values = [0.1, 0.3, 0.6, 0.8, 0.99]
    const validators = [
      { id: 'USER-01', nodeType: 'real' as const },
      { id: 'USER-02', nodeType: 'real' as const },
      { id: 'VIRTUAL-01', nodeType: 'virtual' as const },
      { id: 'VIRTUAL-02', nodeType: 'virtual' as const },
      { id: 'VIRTUAL-03', nodeType: 'virtual' as const },
    ]
    const votes = simulateValidatorVotes(validators, () => values.shift() ?? 0, '2026-12-19T12:00:00.000Z')
    expect(votes.map((vote) => vote.vote)).toEqual(['approve', 'reject', 'inconclusive', 'no_response', 'no_response'])
    expect(votes.map((vote) => vote.weight)).toEqual([2, 2, 1, 1, 1])
    expect(votes.every((vote) => vote.timestamp === '2026-12-19T12:00:00.000Z')).toBe(true)
  })
})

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


describe('validação material de conversão UMS → MWN', () => {
  const validOperation = {
    generated: 5000,
    validated: 5000,
    used: 3000,
    previouslyConverted: 0,
    currentBalance: 12000,
    requestedUms: 2000,
    umsPerMwn: 1000,
    requestedMwn: 2,
  }

  it('aprova quando geração, saldo, excedente e quantidade conferem', async () => {
    const { validateUmsConversion } = await import('../src/simulation/validation')
    const result = validateUmsConversion(validOperation)

    expect(result.decision).toBe('approved')
    expect(result.checks).toHaveLength(5)
    expect(result.checks.every((check) => check.passed)).toBe(true)
    expect(result.result.approvalWeight).toBe(7)
  })

  it('rejeita conversão maior que o excedente efetivamente produzido', async () => {
    const { validateUmsConversion } = await import('../src/simulation/validation')
    const result = validateUmsConversion({ ...validOperation, requestedUms: 3000, requestedMwn: 3 })

    expect(result.decision).toBe('rejected')
    expect(result.checks.find((check) => check.id === 'earned-surplus')?.passed).toBe(false)
  })

  it('desconsidera a dotação inicial: saldo alto não substitui excedente produzido', async () => {
    const { validateUmsConversion } = await import('../src/simulation/validation')
    const result = validateUmsConversion({
      ...validOperation,
      generated: 500,
      validated: 500,
      used: 0,
      currentBalance: 10500,
      requestedUms: 1000,
      requestedMwn: 1,
    })

    expect(result.decision).toBe('rejected')
    expect(result.checks.find((check) => check.id === 'earned-surplus')?.passed).toBe(false)
  })

  it('desconta conversões anteriores para impedir reutilização do mesmo excedente', async () => {
    const { validateUmsConversion } = await import('../src/simulation/validation')
    const result = validateUmsConversion({
      ...validOperation,
      generated: 5000,
      validated: 5000,
      used: 1000,
      previouslyConverted: 3000,
      requestedUms: 2000,
      requestedMwn: 2,
    })

    expect(result.decision).toBe('rejected')
    expect(result.checks.find((check) => check.id === 'earned-surplus')?.passed).toBe(false)
  })

  it('rejeita divergência entre geração registrada e geração validada', async () => {
    const { validateUmsConversion } = await import('../src/simulation/validation')
    const result = validateUmsConversion({ ...validOperation, validated: 4999 })

    expect(result.decision).toBe('rejected')
    expect(result.checks.find((check) => check.id === 'accounting')?.passed).toBe(false)
  })
})
