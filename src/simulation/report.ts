import { usersByUms } from './selectors'
import { buildBlockchain, validateBlockchain } from './blockchain'
import { buildEthereumSimChain, validateEthereumSimChain } from './ethereumBlockchain'
import type { FinalReport, SimulationConfig, SimulationState } from './types'

export function createFinalReport(state: SimulationState, config: SimulationConfig): FinalReport {
  const generatedAt = new Date().toISOString()
  const orderedUsers = usersByUms(state.users)
  const topUser = orderedUsers[0]
  const marketUsers = state.users.filter((user) => user.mwcUsed > 0).length
  const deficitUsers = state.users.filter((user) => user.status === 'DÉFICIT' || user.status === 'NÃO ATENDIDO').length
  const mwBlocks = buildBlockchain(state)
  const mwValidation = validateBlockchain(mwBlocks)
  const ethBlocks = buildEthereumSimChain(state)
  const ethValidation = validateEthereumSimChain(ethBlocks, mwBlocks)
  const narrative = [
    `${state.round} rodadas observadas com ${state.totals.servicesExecuted.toLocaleString('pt-BR')} serviços executados de ${state.totals.servicesRequested.toLocaleString('pt-BR')} solicitados; ${state.totals.servicesUnmet.toLocaleString('pt-BR')} ficaram não atendidos.`,
    `${state.totals.umsGenerated.toLocaleString('pt-BR')} UMS foram reconhecidas após PoUW, ${state.totals.umsRejected.toLocaleString('pt-BR')} UMS foram rejeitadas e ${state.totals.mwcGenerated} MWN foram criados no mercado.`,
    marketUsers === 1 ? `1 usuário recorreu ao mercado externo para recuperar capacidade em ${state.market.reconversionCount} operações de reconversão, consumindo ${state.market.mwcReconverted} MWN.` : marketUsers > 1 ? `${marketUsers} usuários recorreram ao mercado externo para recuperar capacidade em ${state.market.reconversionCount} operações de reconversão, consumindo ${state.market.mwcReconverted} MWN.` : 'Nenhum usuário precisou recorrer ao mercado externo.',
    deficitUsers > 0 ? `${deficitUsers} usuários terminaram em déficit ou com alguma operação não atendida.` : 'Nenhum usuário terminou em déficit operacional.',
    topUser ? `${topUser.id} encerrou com o maior saldo de UMS: ${topUser.ums.toLocaleString('pt-BR')}.` : 'Ainda não há usuários no relatório.',
    `Referência do protótipo: ${config.umsPerMwc.toLocaleString('pt-BR')} UMS = 1 MWN = R$ ${config.brlPerMwc.toFixed(2).replace('.', ',')}.`,
  ]
  return {
    simulationId: state.simulationId,
    startedAt: state.createdAt,
    round: state.round,
    generatedAt,
    finishedAt: generatedAt,
    history: state.history.map((snapshot) => ({
      ...snapshot,
      users: snapshot.users.map((user) => ({ ...user })),
      market: { ...snapshot.market },
      totals: { ...snapshot.totals },
    })),
    users: orderedUsers.map((user) => ({
      id: user.id, profile: user.profile, roundProfile: user.roundProfile, ums: user.ums, brl: user.brl, generated: user.generated, used: user.used,
      validated: user.validated, invalid: user.invalid, servicesExecuted: user.servicesExecuted, servicesUnmet: user.servicesUnmet,
      mwcCreated: user.mwcCreated, mwcUsed: user.mwcUsed, unmetUms: user.unmetUms, status: user.status,
    })),
    market: { ...state.market },
    totals: { ...state.totals },
    narrative,
    validationRecords: (state.validationRecords ?? []).map((record) => ({ ...record, checks: record.checks.map((check) => ({ ...check })) })),
    config: { ...config, users: config.users.map((user) => ({ ...user })), services: config.services.map((service) => ({ ...service })) },
    events: state.events.map((event) => ({ ...event })),
    gatewayTransactions: state.gatewayTransactions.map((transaction) => ({ ...transaction })),
    fiatTransactions: state.fiatTransactions.map((transaction) => ({ ...transaction })),
    ethereumTransactions: ethBlocks.flatMap((block) => block.transactions.map((transaction) => ({ ...transaction }))),
    mwBlockchain: {
      chainId: 'mwc-ums-simulator-v1',
      blocks: mwBlocks,
      valid: mwValidation.valid,
      validationMessage: mwValidation.message,
      transactionCount: mwBlocks.reduce((total, block) => total + block.transactions.length, 0),
    },
    ethereumChain: {
      chainId: 'ethereum-sim-mwn-v1',
      blocks: ethBlocks,
      valid: ethValidation.valid,
      validationMessage: ethValidation.message,
      transactionCount: ethBlocks.reduce((total, block) => total + block.transactions.length, 0),
    },
  }
}
