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
  type: 'MINT'
  owner: string
  umsAmount: number
  mwnAmount: number
  round: number
  requestedAt: string
  requestedBy: 'GATEWAY'
}

export interface GatewayMwnUnit {
  id: string
  originalOwner: string
  umsAmount: number
  mintEventId: string
  createdRound: number
  createdAt: string
}

export interface GatewayMwnEvent {
  id: string
  type: 'MINT' | 'BURN'
  owner: string
  unitIds: string[]
  mwnAmount: number
  umsAmount: number
  round: number
  timestamp: string
  reason: 'CONVERSION' | 'RECONVERSION'
}

export interface EthereumSimOrigin {
  chainId: string
  blockNumber: number
  blockHash: string
  transactionId: string
}

export interface EthereumSimTransaction {
  origin?: EthereumSimOrigin
  id: string
  type: 'MINT'
  status: 'executed'
  owner: string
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
  round: number
  generatedAt: string
  users: UserReport[]
  market: MarketState
  totals: SimulationTotals
  narrative: string[]
}

export interface SimulationState {
  round: number
  status: SimulationStatus
  machineAnchor: string
  users: UserState[]
  market: MarketState
  totals: SimulationTotals
  events: SimulationEvent[]
  history: RoundSnapshot[]
  ethereumTransactions: EthereumSimTransaction[]
  gatewayMwnUnits: GatewayMwnUnit[]
  gatewayMwnEvents: GatewayMwnEvent[]
  gatewayMwnAvailableIds: string[]
  report: FinalReport | null
}