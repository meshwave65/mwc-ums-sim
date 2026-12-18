import { describe, expect, it } from 'vitest'
import { buildEthereumSimChain, validateEthereumSimChain } from '../src/simulation/ethereumBlockchain'
import { ETHEREUM_SIM_CHAIN_ID } from '../src/simulation/ethereumSim'
import { buildBlockchain } from '../src/simulation/blockchain'
import { runRounds } from './helpers'

describe('Ethereum_sim · cadeia independente', () => {
  it('cria Genesis e blocos com as emissões MINT executadas', () => {
    const state = runRounds(10)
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

  it('rejeita referência de origem divergente na MWBlockchain', () => {
    const state = runRounds(10)
    const chain = buildEthereumSimChain(state)
    const alteredSource = buildBlockchain(runRounds(0))
    const result = validateEthereumSimChain(chain, alteredSource)
    expect(result.valid).toBe(false)
    expect(result.message).toContain('referência de origem não confere')
  })
  it('mantém apenas o Genesis quando ainda não houve emissão', () => {
    const chain = buildEthereumSimChain(runRounds(0))
    expect(chain).toHaveLength(1)
    expect(validateEthereumSimChain(chain).valid).toBe(true)
  })

  it('detecta alteração no conteúdo de um bloco', () => {
    const chain = buildEthereumSimChain(runRounds(10))
    const corrupted = chain.map((block) => block.number === 1
      ? { ...block, transactions: block.transactions.map((transaction) => ({ ...transaction, mwnAmount: transaction.mwnAmount + 1 })) }
      : block)

    const result = validateEthereumSimChain(corrupted)
    expect(result.valid).toBe(false)
    expect(result.blockNumber).toBe(1)
    expect(result.message).toContain('hash inválido')
  })
})
