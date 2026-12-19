# Padrão de Relatórios e Anexos — NECO MWN / UMS

**Versão:** 1.0  
**Status:** referência vigente  
**Escopo:** relatórios de execução do simulador MWN / UMS

## 1. Objetivo e princípio de autoridade

Este documento define como transformar os resultados de uma simulação em uma entrega documental clara, verificável e reutilizável.

**Princípio fundamental: uma única fonte de dados, três representações complementares.** O relatório executivo, o anexo técnico e os arquivos estruturados devem representar exatamente a mesma execução e compartilhar o mesmo `simulation_id`.

Os documentos são representações dos dados do simulador, não uma nova fonte de verdade. Nenhum relatório pode inventar, estimar, completar por suposição ou corrigir silenciosamente registros. Em caso de divergência, preservar os dados de origem, identificar a regra de cálculo e registrar a inconsistência.

Este padrão é versionado junto ao código. Mudanças no modelo de dados, nos eventos, nas transações, nas cadeias, nos indicadores ou no ciclo de vida da simulação exigem revisar este documento e os formatos gerados, quando afetados.

## 2. Conjunto de entregáveis

| Entregável | Finalidade | Conteúdo |
|---|---|---|
| Relatório Executivo (PDF) | Comunicar resultados e conclusões | Indicadores, gráficos, síntese operacional/econômica, usuários, Gateway e integridade |
| Anexo Técnico (PDF) | Permitir conferência humana | Tabelas completas, logs, transações, blocos, hashes, IDs, timestamps e validações |
| Dados estruturados (JSON/CSV) | Auditoria e processamento automatizado | Registros em estruturas legíveis por máquina, com tipos e relações preservados |
| Manifesto/índice | Relacionar os arquivos | ID da simulação, datas, nomes, formatos, descrição e, se disponível, checksum |

Todos os artefatos de uma execução devem carregar o mesmo `simulation_id`. A data de geração dos documentos não deve ser confundida com o início ou encerramento da simulação.

## 3. Relatório Executivo — estrutura recomendada

O relatório executivo deve ser conciso, orientado à leitura e adequado a quem precisa compreender os resultados sem examinar cada registro.

1. **Capa e identificação:** nome da simulação, `simulation_id`, início, encerramento, geração do relatório e versão do simulador, se disponível.
2. **Resumo executivo:** rodadas, serviços solicitados/executados/não atendidos, UMS reconhecidas/rejeitadas e resultados finais relevantes.
3. **Desempenho operacional:** evolução acumulada, comportamento por rodada e indicadores operacionais relevantes.
4. **Economia e ativos:** MWN geradas, disponíveis e reconvertidas; FIAT gerado/reconvertido; distinguir volume bruto de saldo líquido.
5. **Participantes:** distribuição dos resultados e situação final por usuário, com critérios de comparação explícitos.
6. **Gateway e cadeias:** MINT/BURN, reutilização de IDs, operações Ethereum_sim e situação das validações.
7. **Conclusões:** somente conclusões sustentadas pelos dados observados; separar fatos medidos de interpretações.

A seleção de gráficos e indicadores deve acompanhar as capacidades e os dados efetivamente existentes na versão do simulador. Não criar métricas apenas para preencher uma seção.

## 4. Anexo Técnico — estrutura recomendada

O anexo prioriza completude, rastreabilidade e legibilidade. Deve conter, conforme aplicável à versão e à execução:

1. Metadados e configuração da simulação.
2. Resumo consolidado e fechamento por usuário.
3. Registros de UMS/PoUW e eventos por rodada.
4. Movimentações do Gateway: MINT, BURN, IDs internos, criação e reutilização.
5. Livro FIAT: créditos e débitos individualizados.
6. Ethereum_sim: operações, IDs externos, origem/destino e referências ao Gateway.
7. MWBlockchain: blocos, sequência, timestamps, validadores, hashes e previous hashes.
8. Ethereum_sim blockchain: blocos, transações e referências cruzadas.
9. Logs completos de eventos e encerramento das rodadas.
10. Resultados de validação e eventuais inconsistências identificadas.

Não omitir seções ou campos que existam na fonte apenas porque são extensos. Se uma categoria não existir naquela execução, indicar que não se aplica ou não foi produzida, em vez de fabricar conteúdo.

## 5. Regras de apresentação e legibilidade

- **Tabelas extensas:** não reduzir a fonte a ponto de dificultar a leitura; dividir tabelas ou continuar em páginas subsequentes.
- **Orientação:** retrato como padrão; paisagem para tabelas largas, especialmente blocos e transações.
- **Cabeçalhos:** repetir cabeçalhos em páginas de continuação e identificar a continuidade.
- **Hashes e identificadores:** preservar valores integrais; usar fonte monoespaçada ou coluna dedicada; nunca truncar silenciosamente.
- **Números:** manter separadores e casas decimais consistentes; declarar qualquer regra de arredondamento.
- **Gráficos:** incluir número, título, unidade, legenda e período/universo representado.
- **Idioma:** português consistente; eliminar caracteres residuais e rótulos incorretos.
- **Referências:** relacionar resumos às seções do anexo ou aos arquivos estruturados correspondentes.
- **Paginação:** evitar linhas partidas de forma que impeçam a associação entre campos e registros.

## 6. Dados estruturados — JSON e CSV

### 6.1 JSON

O JSON deve preservar a estrutura e as relações da simulação. Deve ser válido, UTF-8, com campos estáveis e tipos consistentes. Números permanecem numéricos; IDs, hashes, endereços e códigos permanecem strings para evitar perda de zeros, precisão ou formatação.

Estrutura conceitual sugerida — adaptar aos campos realmente existentes, sem inventar propriedades:

```json
{
  "simulation_id": "...",
  "metadata": {},
  "config": {},
  "summary": {},
  "users": [],
  "events": [],
  "gateway_transactions": [],
  "fiat_transactions": [],
  "ethereum_transactions": [],
  "mw_blockchain": {
    "blocks": [],
    "validation": {}
  },
  "ethereum_chain": {
    "blocks": [],
    "validation": {}
  }
}
```

A estrutura final deve refletir o contrato real do simulador. Se o modelo evoluir, atualizar o JSON e documentar a compatibilidade da versão.

### 6.2 CSV

Gerar arquivos separados por conjunto de dados, com cabeçalho, UTF-8, delimitador documentado e uma linha por registro. Não misturar entidades diferentes no mesmo CSV.

Conjuntos previstos, quando existirem na simulação:

- `users.csv` — situação final e saldos por usuário.
- `events.csv` — rodada, timestamp, tipo, categoria e descrição.
- `gateway_transactions.csv` — operações internas e identificadores.
- `fiat_transactions.csv` — créditos e débitos FIAT.
- `ethereum_transactions.csv` — operações externas e referências cruzadas.
- `mw_blocks.csv` — metadados dos blocos da MWBlockchain.
- `ethereum_blocks.csv` — metadados dos blocos Ethereum_sim.

Campos aninhados ou listas devem permanecer completos no JSON. No CSV, normalizar em tabelas relacionadas ou documentar claramente a serialização de campos complexos. Não descartar campos para simplificar a exportação.

## 7. Tempo, fuso horário e identidade

Todo timestamp deve ser inequívoco. Preferir ISO 8601 com offset explícito, por exemplo `2026-12-19T10:31:58-03:00` ou `2026-12-19T13:31:58Z`.

Não apresentar horário local sem identificar o fuso. Se o PDF exibir horário local, informar o fuso na seção ou no cabeçalho. Não misturar horários UTC e locais sem rotulá-los.

## 8. Integridade, conciliação e validação

Antes da liberação, executar e registrar verificações cruzadas aplicáveis:

- **Identidade:** `simulation_id` idêntico em todos os arquivos.
- **Usuários:** totais individuais conciliam com os totais consolidados.
- **UMS:** reconhecidas, rejeitadas, utilizadas e saldos seguem as definições implementadas no simulador.
- **MWN:** geradas, disponíveis e reconvertidas conciliam com os registros de operações.
- **FIAT:** créditos menos débitos conciliam com os saldos finais, globalmente e por usuário.
- **Gateway:** MINT/BURN, IDs criados/reutilizados e liberações são coerentes.
- **Cadeias:** sequência, hashes, previous hashes e referências cruzadas são preservados e validados segundo as regras implementadas.
- **Contagem:** registros em PDF, JSON e CSV correspondem à fonte, considerando filtros documentados.
- **Tempo:** timestamps e fusos são consistentes.
- **Arquivos:** JSON parseia sem erro; CSV abre corretamente; PDFs não têm tabelas cortadas ou ilegíveis.

Descrever precisamente o significado de `VALID` e qual validação foi executada. Não afirmar auditoria independente, consenso de rede pública ou validação externa quando isso não ocorreu.

Se houver divergência, registrá-la com referência ao conjunto de dados afetado. Não alterar manualmente valores no PDF para fazê-los coincidir com um total esperado.

## 9. Manifesto e nomenclatura

Usar nomes previsíveis com o mesmo identificador:

- `NECO_SIM-<simulation_id>_Relatorio_Executivo.pdf`
- `NECO_SIM-<simulation_id>_Anexo_Tecnico.pdf`
- `NECO_SIM-<simulation_id>_Dados_Completos.json`
- `NECO_SIM-<simulation_id>_users.csv`
- `NECO_SIM-<simulation_id>_events.csv`
- `NECO_SIM-<simulation_id>_gateway_transactions.csv`
- `NECO_SIM-<simulation_id>_fiat_transactions.csv`
- `NECO_SIM-<simulation_id>_ethereum_transactions.csv`
- `NECO_SIM-<simulation_id>_mw_blocks.csv`
- `NECO_SIM-<simulation_id>_ethereum_blocks.csv`
- `NECO_SIM-<simulation_id>_manifest.json`

O manifesto lista cada arquivo, formato, finalidade, `simulation_id`, data de geração e, se disponível, tamanho e SHA-256. Checksums detectam alterações posteriores, mas não substituem validação dos dados.

## 10. Checklist de liberação

- [ ] Relatório executivo revisado e legível.
- [ ] Anexo técnico completo, com tabelas e hashes legíveis.
- [ ] JSON válido e completo.
- [ ] CSV separados, com cabeçalhos e codificação documentados.
- [ ] Mesmo `simulation_id` em todos os artefatos.
- [ ] Fuso horário explicitado.
- [ ] Totais e saldos conciliados com a fonte.
- [ ] Status de validação descritos sem extrapolar seu significado.
- [ ] Manifesto gerado e arquivos identificados.
- [ ] Nenhuma divergência corrigida silenciosamente; pendências documentadas.

## 11. Governança deste padrão durante a evolução do simulador

Este arquivo é parte da documentação versionada do produto, não uma orientação avulsa. Deve evoluir junto com o simulador.

Sempre que uma proposta de alteração afetar ou puder afetar:

- o modelo de dados ou os tipos;
- novos/removidos eventos, operações ou estados;
- usuários, saldos, indicadores ou regras de cálculo;
- Gateway, MINT/BURN, FIAT ou identificadores;
- MWBlockchain, Ethereum_sim, blocos, transações ou validações;
- início, pausa, encerramento ou identidade da simulação;
- formatos de exportação, campos ou relações entre registros;

a proposta deve avaliar explicitamente o impacto sobre relatório executivo, anexo técnico, JSON, CSV e manifesto.

### Critérios obrigatórios para uma mudança

1. Identificar quais dados novos, alterados ou removidos afetam os relatórios.
2. Atualizar este padrão na mesma mudança de produto, quando necessário.
3. Atualizar os esquemas/serializadores e os documentos gerados afetados.
4. Preservar o `simulation_id` e a rastreabilidade entre os artefatos da mesma execução.
5. Adicionar ou ajustar testes para os novos campos, registros, cálculos e conciliações.
6. Verificar compatibilidade dos relatórios existentes ou documentar claramente a mudança de versão.
7. Atualizar exemplos, manifesto e checklist quando os entregáveis mudarem.

**Não aceitar uma evolução do simulador que deixe os relatórios desatualizados em relação aos dados que o próprio simulador passou a produzir.** A documentação e os formatos de saída devem acompanhar a evolução funcional, sem antecipar campos ou métricas que ainda não existem.

## 12. Regra final

A qualidade da entrega depende de três propriedades simultâneas: **clareza para leitura, completude para auditoria e estrutura para processamento**. Nenhuma das três substitui as outras. A fonte dos dados permanece sendo o estado e os registros efetivamente produzidos pela simulação.
