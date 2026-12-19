import { describe, expect, it } from 'vitest'
import { allocateInternalIdentifier, releaseInternalIdentifier } from '../src/simulation/gateway'

describe('reaproveitamento de identificadores internos', () => {
  it('reutiliza o primeiro ID livre na estrutura, sem ordenar pelo valor numérico', () => {
    const available = ['MWN-INT-00000009', 'MWN-INT-00000002']

    const allocation = allocateInternalIdentifier(10, available)

    expect(allocation).toEqual({
      identifier: 'MWN-INT-00000009',
      nextId: 10,
      availableIds: ['MWN-INT-00000002'],
      reused: true,
    })
  })

  it('cria um novo ID somente quando não há identificadores livres', () => {
    expect(allocateInternalIdentifier(10, [])).toEqual({
      identifier: 'MWN-INT-00000010',
      nextId: 11,
      availableIds: [],
      reused: false,
    })
  })

  it('libera o ID para uma próxima alocação e impede liberação duplicada', () => {
    const available = releaseInternalIdentifier([], 'MWN-INT-00000004')

    expect(available).toEqual(['MWN-INT-00000004'])
    expect(() => releaseInternalIdentifier(available, 'MWN-INT-00000004')).toThrow()
  })
})
