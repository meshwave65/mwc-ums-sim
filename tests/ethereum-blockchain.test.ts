import { describe, expect, it } from 'vitest'
import { buildEthereumSimChain, validateEthereumSimChain, type EthereumSimBlock } from '../src/simulation/ethereumBlockchain'
import { ETHEREUM_SIM_CHAIN_ID, executeMintOrder } from '../src/simulation/ethereumSim'
import { createMintOrder } from '../src/simulation/gateway'
import { buildBlockchain, sha256 } from '../src/simulation/blockchain'
import { runRounds } from './helpers'

function rehashEthereumChain(blocks: EthereumSimBlock[]): EthereumSimBlock[] {
  const rehashed: EthereumSimBlock[] = []
  for (const block of blocks) {
    const previousHash = rehashed.length === 0 ? block.previous_hash : rehashed[rehashed.length - 1].hash
    const { hash: _oldHash, ...originalData } = block
    const data = { ...originalData, previous_hash: previousHash }
    rehashed.push({ ...data, hash: sha256(JSON.stringify(data)) })
  }
  return rehashed
}

function stateWithExternalMint() {
  const state = runRounds(10)
  const order = createMintOrder({
    owner: 'USER-03',
    availableUms: 1000,
    umsAmount: 1000,
    mwnAmount: 1,
    round: 10,
    requestedAt: '2026-12-18T12:00:00.000Z',
  })
  state.ethereumTransactions.push(executeMintOrder(order))
  return state
}

describe('Ethereum_sim · cadeia independente', () => {
  it('cria Genesis e blocos com as emissões MINT externas executadas', () => {
    const state = stateWithExternalMint()
    const chain = buildEthereumSimChain(state)
    const chainTransactions = chain.flatMap((block) => block.transactions)

    expect(chain[0]).toMatchObject({
      number: 0,
      type: 'GENESIS',
      chain: 'Ethereum_sim',
      chain_id: ETHEREUM_SIM_CHAIN_ID,
      previous_hash: '0'.repeat(64),
      transactions: [],
    })
    expect(chainTransactions).toHaveLength(state.ethereumTransactions.length)
    expect(chainTransactions.map((transaction) => transaction.id).sort()).toEqual(
      state.ethereumTransactions.map((transaction) => transaction.id).sort(),
    )
    const gatewayBlocks = buildBlockchain(state)
    chainTransactions.forEach((transaction) => {
      const originBlock = gatewayBlocks.find((block) =>
        block.transactions.some((record) => record.id === `${transaction.id}:GATEWAY-ORDER`),
      )
      expect(originBlock).toBeDefined()
      expect(transaction.origin).toEqual({
        chainId: 'mwc-ums-simulator-v1',
        blockNumber: originBlock?.index,
        blockHash: originBlock?.hash,
        transactionId: `${transaction.id}:GATEWAY-ORDER`,
      })
    })
    expect(chain.slice(1).every((block) => block.type === 'MINT_BATCH')).toBe(true)
    expect(validateEthereumSimChain(chain, gatewayBlocks)).toEqual({
      valid: true,
      message: 'CHAIN VALID · hashes e referências cruzadas verificadas nas duas cadeias',
    })
  })

  it('detecta divergência na referência de origem mesmo com a cadeia Ethereum_sim íntegra', () => {
    const state = stateWithExternalMint()
    const chain = buildEthereumSimChain(state)
    const sourceBlocks = buildBlockchain(state)
    let changedOrigin = false

    const altered = chain.map((block) => ({
      ...block,
      transactions: block.transactions.map((transaction) => {
        if (changedOrigin || !transaction.origin) return transaction
        changedOrigin = true
        return {
          ...transaction,
          origin: { ...transaction.origin, blockHash: '0'.repeat(64) },
        }
      }),
    }))

    expect(changedOrigin).toBe(true)
    const internallyValidAlteredChain = rehashEthereumChain(altered)
    expect(validateEthereumSimChain(internallyValidAlteredChain).valid).toBe(true)

    const result = validateEthereumSimChain(internallyValidAlteredChain, sourceBlocks)
    expect(result.valid).toBe(false)
    expect(result.message).toContain('CROSS-CHAIN INVALID')
    expect(result.message).toContain('referência de origem não confere')
  })

  it('detecta divergência no valor de UMS mesmo com a cadeia Ethereum_sim rehasheada', () => {
    const state = stateWithExternalMint()
    const chain = buildEthereumSimChain(state)
    const sourceBlocks = buildBlockchain(state)
    let changedAmount = false

    const altered = chain.map((block) => ({
      ...block,
      transactions: block.transactions.map((transaction) => {
        if (changedAmount) return transaction
        changedAmount = true
        return { ...transaction, umsAmount: transaction.umsAmount + 1 }
      }),
    }))

    expect(changedAmount).toBe(true)
    const internallyValidAlteredChain = rehashEthereumChain(altered)
    expect(validateEthereumSimChain(internallyValidAlteredChain).valid).toBe(true)

    const result = validateEthereumSimChain(internallyValidAlteredChain, sourceBlocks)
    expect(result.valid).toBe(false)
    expect(result.message).toContain('CROSS-CHAIN INVALID')
    expect(result.message).toContain('dados do MINT divergem da ordem Gateway')
  })

  it('mantém apenas o Genesis quando ainda não houve MINT externo', () => {
    const chain = buildEthereumSimChain(runRounds(10))
    expect(chain).toHaveLength(1)
    expect(validateEthereumSimChain(chain).valid).toBe(true)
  })

  it('detecta alteração no conteúdo de um bloco', () => {
    const chain = buildEthereumSimChain(stateWithExternalMint())
    const corrupted = chain.map((block) => block.number === 1
      ? { ...block, transactions: block.transactions.map((transaction) => ({ ...transaction, mwnAmount: transaction.mwnAmount + 1 })) }
      : block)

    const result = validateEthereumSimChain(corrupted)
    expect(result.valid).toBe(false)
    expect(result.blockNumber).toBe(1)
    expect(result.message).toContain('hash inválido')
  })
})
