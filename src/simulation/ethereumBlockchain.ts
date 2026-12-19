import { ETHEREUM_SIM_CHAIN_ID } from './ethereumSim'
import { buildBlockchain, sha256, validateBlockchain } from './blockchain'
import type { EthereumSimTransaction, SimulationState } from './types'

export interface EthereumSimBlock {
  number: number
  type: 'GENESIS' | 'MINT_BATCH' | 'TRANSACTION_BATCH'
  chain: 'Ethereum_sim'
  chain_id: typeof ETHEREUM_SIM_CHAIN_ID
  timestamp: string
  previous_hash: string
  transactions: EthereumSimTransaction[]
  hash: string
}

export interface EthereumSimChainValidation {
  valid: boolean
  blockNumber?: number
  message: string
}

const ZERO_HASH = '0'.repeat(64)

function hashBlock(block: Omit<EthereumSimBlock, 'hash'>): string {
  return sha256(JSON.stringify(block))
}

function createBlock(
  number: number,
  type: EthereumSimBlock['type'],
  timestamp: string,
  previousHash: string,
  transactions: EthereumSimTransaction[],
): EthereumSimBlock {
  const data: Omit<EthereumSimBlock, 'hash'> = {
    number,
    type,
    chain: 'Ethereum_sim',
    chain_id: ETHEREUM_SIM_CHAIN_ID,
    timestamp,
    previous_hash: previousHash,
    transactions,
  }
  return { ...data, hash: hashBlock(data) }
}

export function buildEthereumSimChain(state: SimulationState): EthereumSimBlock[] {
  const initialTimestamp = state.history[0]?.timestamp ?? new Date(0).toISOString()
  const blocks: EthereumSimBlock[] = [
    createBlock(0, 'GENESIS', initialTimestamp, ZERO_HASH, []),
  ]

  const sourceBlocks = buildBlockchain(state)
  const sourceRecords = new Map(
    sourceBlocks.flatMap((block) => block.transactions
      .filter((transaction) => transaction.type === 'ETHEREUM_OPERATION')
      .map((transaction) => [transaction.id.replace(/:ETHEREUM-RECORD$/, ''), {
        chainId: 'mwc-ums-simulator-v1',
        blockNumber: block.index,
        blockHash: block.hash,
        transactionId: transaction.id,
      }] as const)),
  )

  const transactionsByRound = new Map<number, EthereumSimTransaction[]>()
  state.ethereumTransactions
    .filter((transaction) => transaction.status === 'executed')
    .slice()
    .sort((a, b) => a.round - b.round || a.executedAt.localeCompare(b.executedAt) || a.id.localeCompare(b.id))
    .forEach((transaction) => {
      const origin = sourceRecords.get(transaction.id)
      const linkedTransaction = origin ? { ...transaction, origin } : transaction
      const roundTransactions = transactionsByRound.get(transaction.round) ?? []
      roundTransactions.push(linkedTransaction)
      transactionsByRound.set(transaction.round, roundTransactions)
    })

  Array.from(transactionsByRound.entries())
    .sort(([roundA], [roundB]) => roundA - roundB)
    .forEach(([, transactions]) => {
      const timestamp = transactions[transactions.length - 1].executedAt
      const previousHash = blocks[blocks.length - 1].hash
      const type = transactions.every((transaction) => transaction.type === 'MINT') ? 'MINT_BATCH' : 'TRANSACTION_BATCH'
      blocks.push(createBlock(blocks.length, type, timestamp, previousHash, transactions))
    })

  return blocks
}

export function validateEthereumSimChain(blocks: EthereumSimBlock[], sourceBlocks?: ReturnType<typeof buildBlockchain>): EthereumSimChainValidation {
  if (blocks.length === 0) return { valid: false, message: 'CHAIN INVALID · bloco Genesis ausente' }

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index]
    if (block.number !== index) {
      return { valid: false, blockNumber: index, message: `CHAIN INVALID · sequência inválida no bloco ${index}` }
    }
    if (block.chain !== 'Ethereum_sim' || block.chain_id !== ETHEREUM_SIM_CHAIN_ID) {
      return { valid: false, blockNumber: index, message: `CHAIN INVALID · identificação incorreta no bloco ${index}` }
    }
    if (index === 0 && (block.type !== 'GENESIS' || block.previous_hash !== ZERO_HASH)) {
      return { valid: false, blockNumber: index, message: 'CHAIN INVALID · Genesis inválido' }
    }
    if (index > 0 && block.previous_hash !== blocks[index - 1].hash) {
      return { valid: false, blockNumber: index, message: `CHAIN INVALID · previous_hash inconsistente no bloco ${index}` }
    }
    if (block.transactions.some((transaction) => transaction.status !== 'executed')) {
      return { valid: false, blockNumber: index, message: `CHAIN INVALID · transação não executada no bloco ${index}` }
    }
    const { hash, ...data } = block
    if (hashBlock(data) !== hash) {
      return { valid: false, blockNumber: index, message: `CHAIN INVALID · hash inválido no bloco ${index}` }
    }
  }

  if (sourceBlocks) {
    const sourceValidation = validateBlockchain(sourceBlocks)
    if (!sourceValidation.valid) return { valid: false, message: `CROSS-CHAIN INVALID · MWBlockchain: ${sourceValidation.message}` }
    for (const block of blocks) {
      for (const transaction of block.transactions) {
        const origin = transaction.origin
        if (!origin || origin.chainId !== 'mwc-ums-simulator-v1') return { valid: false, blockNumber: block.number, message: `CROSS-CHAIN INVALID · origem ausente ou chain_id incorreto para ${transaction.id}` }
        const sourceBlock = sourceBlocks.find((candidate) => candidate.index === origin.blockNumber)
        const sourceTransaction = sourceBlock?.transactions.find((candidate) => candidate.id === origin.transactionId)
        if (!sourceBlock || sourceBlock.hash !== origin.blockHash || !sourceTransaction || sourceTransaction.type !== 'ETHEREUM_OPERATION') return { valid: false, blockNumber: block.number, message: `CROSS-CHAIN INVALID · referência de origem não confere para ${transaction.id}` }
        if (sourceTransaction.user !== transaction.owner || sourceTransaction.count !== transaction.mwnAmount || sourceTransaction.assetId !== transaction.assetId || sourceTransaction.operation !== transaction.type || sourceTransaction.umsAmount !== transaction.umsAmount) return { valid: false, blockNumber: block.number, message: `CROSS-CHAIN INVALID · operação Ethereum diverge do registro MWBlockchain ${origin.transactionId}` }
      }
    }
  }

  return { valid: true, message: sourceBlocks ? 'CHAIN VALID · hashes e referências cruzadas verificadas nas duas cadeias' : 'CHAIN VALID · integridade verificada desde o Genesis' }
}
