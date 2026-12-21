import { describe, expect, it } from 'vitest'
import { selectRealValidators } from '../src/simulation/validation'

describe('seleção aleatória de validadores reais', () => {
  it('sorteia entre os elegíveis, sem repetir nem selecionar o solicitante', () => {
    const queue = ['USER-01', 'USER-02', 'USER-03', 'USER-04', 'USER-05', 'USER-06']
    const values = [0.99, 0]
    const result = selectRealValidators(queue, queue, 'USER-01', 2, () => values.shift() ?? 0)

    expect(result.selectedIds).toEqual(['USER-06', 'USER-02'])
    expect(new Set(result.selectedIds).size).toBe(2)
    expect(result.selectedIds).not.toContain('USER-01')
    expect(result.queue).toEqual(['USER-03', 'USER-04', 'USER-05', 'USER-01', 'USER-06', 'USER-02'])
  })

  it('não repete o mesmo nó quando o sorteio volta a apontar para o último candidato', () => {
    const queue = ['USER-01', 'USER-02', 'USER-03', 'USER-04', 'USER-05', 'USER-06', 'USER-07', 'USER-08', 'USER-09', 'USER-10']
    const result = selectRealValidators(queue, queue, 'USER-01', 2, () => 0.999999999999)

    expect(result.selectedIds).toEqual(['USER-10', 'USER-09'])
    expect(new Set(result.selectedIds).size).toBe(2)
    expect(result.selectedIds).not.toContain('USER-01')
  })

  it('preserva o rodízio entre operações consecutivas', () => {
    const eligible = ['USER-01', 'USER-02', 'USER-03', 'USER-04', 'USER-05']
    const first = selectRealValidators(eligible, eligible, 'USER-01', 2, () => 0)
    const second = selectRealValidators(first.queue, eligible, 'USER-03', 2, () => 0)

    expect(first.selectedIds).toEqual(['USER-02', 'USER-03'])
    expect(second.selectedIds).toEqual(['USER-04', 'USER-05'])
    expect(second.selectedIds).not.toContain('USER-03')
  })

  it('não seleciona IDs inelegíveis ou duplicados da fila', () => {
    const result = selectRealValidators(
      ['USER-01', 'USER-02', 'USER-02', 'REMOVED'],
      ['USER-01', 'USER-02', 'USER-03'],
      'USER-01',
      2,
      () => 0,
    )

    expect(result.selectedIds).toEqual(['USER-02', 'USER-03'])
    expect(result.queue).toEqual(['USER-01', 'USER-02', 'USER-03'])
  })

  it('retorna apenas os nós reais disponíveis quando não há candidatos suficientes', () => {
    const result = selectRealValidators(['USER-01'], ['USER-01'], 'USER-01', 2, () => 0)

    expect(result.selectedIds).toEqual([])
    expect(result.queue).toEqual(['USER-01'])
  })
})
