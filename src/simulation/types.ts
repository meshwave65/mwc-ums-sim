export type SimulationStatus = 'idle' | 'running' | 'paused' | 'stopped' | 'completed'

export type UserStatus = 'SUPERÁVIT' | 'DÉFICIT' | 'ESTÁVEL' | 'NÃO ATENDIDO'

export type EventTone = 'info' | 'success' | 'warning' | 'danger' | 'market'

export interface ServiceDefinition {
  id: string
  name: string
  shortName: string
  unit: string
  cost: number
  demand: number
}

export interface UserConfig {
  id: string
  profile: number
}

export interface SimulationConfig {
  initialUms: number
  umsPerMwc: number
  conversionThreshold: number
  brlPerMwc: number
  validationRate: number
  profileMin: number
  profileMax: number
  seed: string
  users: UserConfig[]
  services: ServiceDefinition[]
}

export interface UserState extends UserConfig {
  roundProfile: number
  ums: number
  brl: number
  servicesExecuted: number
  servicesUnmet: number
  generated: number
  used: number
  validated: number
  invalid: number
  mwcCreated: number
  mwcUsed: number
  unmetUms: number
  lastGenerated: number
  lastUsed: number
  lastVariation: number
  lastValidated: number
  lastInvalid: number
  lastMwcCreated: number
  lastMwcUsed: number
  status: UserStatus
  lastActivity: string
}

export interface MarketState {
  mwnEthIds: string[]
  mwcAvailable: number
  mwcGenerated: number
  mwcReconverted: number
  reconversionCount: number
  brlReference: number
  brlGenerated: number
  brlReconverted: number
  brlVolume: number
}

export interface SimulationTotals {
  servicesRequested: number
  servicesExecuted: number
  servicesUnmet: number
  umsGenerated: number
  umsUsed: number
  umsRejected: number
  mwcGenerated: number
  mwcReconverted: number
  brlVolume: number
}

export interface GatewayMintOrder {
  id: string
  internalId: string
  sequence: number
  type: 'MINT'
  owner: string
  umsAmount: number
  mwnAmount: number
  round: number
  requestedAt: string
  requestedBy: 'GATEWAY'
}

export interface EthereumSimOrigin {
  chainId: string
  blockNumber: number
  blockHash: string
  transactionId: string
}

export interface GatewayTransaction {
  id: string
  sequence: number
  type: 'MINT_INTERNAL' | 'BURN_INTERNAL'
  internalId: string
  owner: string
  umsAmount: number
  mwnAmount: number
  round: number
  timestamp: string
  identifierReused?: boolean
}

export interface FiatTransaction {
  id: string
  sequence: number
  type: 'FIAT_CREDIT' | 'FIAT_DEBIT'
  owner: string
  amount: number
  round: number
  timestamp: string
}

export interface EthereumSimTransaction {
  origin?: EthereumSimOrigin
  id: string
  sequence: number
  type: 'MINT' | 'TRANSFER' | 'BURN'
  status: 'executed'
  owner: string
  internalId?: string
  assetId: string
  holder: string
  from?: string
  to?: string
  gatewayTransactionId?: string
  umsAmount: number
  mwnAmount: number
  round: number
  requestedAt: string
  executedAt: string
  executor: 'Ethereum_sim'
  requestedBy: 'GATEWAY'
}

export interface SimulationEvent {
  id: string
  round: number
  time: string
  tone: EventTone
  label: string
  message: string
}

export interface ValidatorVoteRecord {
  id: string
  nodeType: 'real' | 'virtual'
  weight: number
  vote: 'approve' | 'reject' | 'inconclusive' | 'no_response'
  timestamp: string
}

export interface UmsConversionValidationRecord {
  id: string
  round: number
  timestamp: string
  requester: string
  requestedUms: number
  requestedMwn: number
  decision: 'VALIDO' | 'REJEITADO' | 'INCONCLUSIVO'
  votes: ValidatorVoteRecord[]
  validVotes: number
  approvalWeight: number
  rejectionWeight: number
  selectedValidators: Array<{ id: string; nodeType: 'real' | 'virtual' }>
  checks: Array<{ id: string; passed: boolean; message: string }>
}

export interface RoundSnapshot {
  round: number
  timestamp: string
  users: UserState[]
  market: MarketState
  totals: SimulationTotals
}

export interface UserReport {
  id: string
  profile: number
  roundProfile: number
  ums: number
  brl: number
  generated: number
  used: number
  validated: number
  invalid: number
  servicesExecuted: number
  servicesUnmet: number
  mwcCreated: number
  mwcUsed: number
  unmetUms: number
  status: UserStatus
}

export interface FinalReport {
  simulationId: string
  startedAt: string
  round: number
  generatedAt: string
  finishedAt: string
  users: UserReport[]
  history: RoundSnapshot[]
  market: MarketState
  totals: SimulationTotals
  narrative: string[]
  validationRecords: UmsConversionValidationRecord[]
  config: SimulationConfig
  events: SimulationEvent[]
  gatewayTransactions: GatewayTransaction[]
  fiatTransactions: FiatTransaction[]
  ethereumTransactions: EthereumSimTransaction[]
  mwBlockchain: {
    chainId: string
    blocks: import('./blockchain').BlockchainBlock[]
    valid: boolean
    validationMessage: string
    transactionCount: number
  }
  ethereumChain: {
    chainId: string
    blocks: import('./ethereumBlockchain').EthereumSimBlock[]
    valid: boolean
    validationMessage: string
    transactionCount: number
  }
}

export interface SimulationState {
  simulationId: string
  createdAt: string
  round: number
  status: SimulationStatus
  machineAnchor: string
  users: UserState[]
  market: MarketState
  totals: SimulationTotals
  events: SimulationEvent[]
  validationRecords: UmsConversionValidationRecord[]
  validatorQueue: string[]
  history: RoundSnapshot[]
  gatewayTransactions: GatewayTransaction[]
  fiatTransactions: FiatTransaction[]
  gatewayNextId: number
  gatewayAvailableIds: string[]
  nextTransactionSequence: number
  ethereumTransactions: EthereumSimTransaction[]
  report: FinalReport | null
}