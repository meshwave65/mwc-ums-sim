import { describe, expect, it } from 'vitest'
import { buildEthereumSimChain, validateEthereumSimChain, type EthereumSimBlock } from '../src/simulation/ethereumBlockchain'
import { ETHEREUM_SIM_CHAIN_ID } from '../src/simulation/ethereumSim'
import { buildBlockchain, sha256 } from '../src/simulation/blockchain'
import { regressionConfig, runRounds } from './helpers'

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

describe('Ethereum_sim · cadeia independente', () => {
  it('cria Genesis e blocos com as emissões MINT executadas', () => {
    const config = regressionConfig('ethereum-chain-cycle')
    config.initialUms = 5000
    config.conversionThreshold = 5000
    config.services = config.services.map((service) => ({ ...service, demand: Math.round(service.demand * 1.5) }))
    const state = runRounds(40, config)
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
        block.transactions.some((record) => record.id === `${transaction.id}:ETHEREUM-RECORD`),
      )
      expect(originBlock).toBeDefined()
      expect(transaction.origin).toEqual({
        chainId: 'mwc-ums-simulator-v1',
        blockNumber: originBlock?.index,
        blockHash: originBlock?.hash,
        transactionId: `${transaction.id}:ETHEREUM-RECORD`,
      })
    })
    expect(chain.slice(1).every((block) => block.type === 'MINT_BATCH' || block.type === 'TRANSACTION_BATCH')).toBe(true)
    expect(chainTransactions.some((transaction) => transaction.type === 'TRANSFER')).toBe(true)
    expect(chainTransactions.some((transaction) => transaction.type === 'BURN')).toBe(true)
    expect(gatewayBlocks.some((block) => block.transactions.some((record) => record.type === 'GATEWAY_MINT_ORDER'))).toBe(true)
    expect(gatewayBlocks.some((block) => block.transactions.some((record) => record.type === 'GATEWAY_BURN_INTERNAL'))).toBe(true)
    expect(gatewayBlocks.some((block) => block.transactions.some((record) => record.type === 'FIAT_CREDIT'))).toBe(true)
    expect(gatewayBlocks.some((block) => block.transactions.some((record) => record.type === 'FIAT_DEBIT'))).toBe(true)
    expect(validateEthereumSimChain(chain, gatewayBlocks)).toEqual({
      valid: true,
      message: 'CHAIN VALID · hashes e referências cruzadas verificadas nas duas cadeias',
    })
  })

  it('detecta divergência na referência de origem mesmo com a cadeia Ethereum_sim íntegra', () => {
    const state = runRounds(10)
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
    const state = runRounds(10)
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
    expect(result.message).toContain('operação Ethereum diverge do registro MWBlockchain')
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
