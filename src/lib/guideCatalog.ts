import { DeviceFeaturesConfig } from './deviceModules';
import { Pricing } from '../types';

export type GuideModuleId =
  | 'finance'
  | 'cashbook'
  | 'shifts'
  | 'dashboard'
  | 'active'
  | 'spots'
  | 'conference'
  | 'stored'
  | 'cards'
  | 'rentals'
  | 'store'
  | 'history'
  | 'reports'
  | 'audit'
  | 'settings';

export type GuideGroupId = 'finance_cash' | 'patio' | 'clients' | 'operations_admin';

export type GuideIllustrationKey =
  | 'finance'
  | 'patio'
  | 'cash_shifts'
  | 'subscriptions'
  | 'store_reports'
  | 'settings';

export interface GuideStep {
  title: string;
  summary: string;
  details: string[];
  example?: string;
}

export interface GuideFaq {
  question: string;
  answer: string;
}

export interface GuideRelatedFeatureDef {
  configKey: keyof DeviceFeaturesConfig;
  label: string;
  description: string;
}

export interface GuideModuleDef {
  id: GuideModuleId;
  title: string;
  shortTitle: string;
  group: GuideGroupId;
  tagline: string;
  overview: string;
  illustrationKey: GuideIllustrationKey;
  illustrationCaption: string;
  configKey?: keyof DeviceFeaturesConfig;
  requiresExplicitEnable?: boolean;
  steps: GuideStep[];
  tips: string[];
  faqs: GuideFaq[];
  relatedFeatures: GuideRelatedFeatureDef[];
  keywords: string[];
}

export interface GuideLiveContext {
  deviceConfig: DeviceFeaturesConfig;
  pricing: Pricing;
  activeVehiclesCount: number;
  storedVehiclesCount: number;
  completedVehiclesCount: number;
  customerCardsCount: number;
  activeRentalsCount: number;
  productsCount: number;
  lowStockProductsCount: number;
  openShiftOperator?: string;
  shiftsCount: number;
  transactionsCount: number;
  operatorsCount: number;
  financialAccounts: { id: string; name: string; scope: 'company' | 'personal'; type: string }[];
  financialOwners: { id: string; name: string; relation?: string }[];
  financialEntriesCount: number;
  financialPayablesCount: number;
  pendingPayablesCount: number;
  overduePayablesCount: number;
  effectiveCategoriesCount: number;
  customCategoriesNames: string[];
}

export interface GuideChecklistItem {
  id: string;
  label: string;
  done: boolean;
  detail: string;
}

export interface GuideModuleLiveStatus {
  isModuleEnabled: boolean;
  statusLabel: string;
  optionalFeatures: {
    key: string;
    label: string;
    description: string;
    enabled: boolean;
  }[];
  checklist: GuideChecklistItem[];
  liveHighlights: { label: string; value: string }[];
}

export const GUIDE_GROUPS: { id: GuideGroupId; label: string }[] = [
  { id: 'finance_cash', label: 'Financeiro e Caixa' },
  { id: 'patio', label: 'Operação de Pátio' },
  { id: 'clients', label: 'Mensalistas e Vagas' },
  { id: 'operations_admin', label: 'Loja, Análises e Ajustes' }
];

export const GUIDE_MODULES: GuideModuleDef[] = [
  {
    id: 'finance',
    title: 'Gestão Financeira (Empresa × Particular)',
    shortTitle: 'Financeiro',
    group: 'finance_cash',
    tagline: 'Controle completo de receitas, despesas, bancos, depósitos, contas a pagar e categorias — separando o caixa da empresa das despesas particulares.',
    overview:
      'O módulo Financeiro centraliza toda a vida financeira do negócio e da família sem misturar os saldos. Você acompanha quanto entrou do estacionamento, faz depósitos ou transferências entre contas bancárias e cofres, controla boletos futuros com alerta de vencimento e identifica cada gasto particular por titular (por exemplo: Dono e Esposa).',
    illustrationKey: 'finance',
    illustrationCaption: 'Fluxo visual: recursos da empresa (à esquerda) e finanças particulares (à direita) organizados por contas, vencimentos e categorias.',
    configKey: 'enableFinanceModule',
    requiresExplicitEnable: true,
    steps: [
      {
        title: 'Escolha o filtro no topo: Tudo, Empresa ou Particular',
        summary: 'Logo na barra superior você decide qual visão quer enxergar em todas as abas ao mesmo tempo.',
        details: [
          'Tudo: soma os resultados gerais para uma visão consolidada do patrimônio.',
          'Empresa: mostra somente receitas do estacionamento, custos operacionais e contas bancárias do negócio.',
          'Particular: mostra apenas receitas e despesas pessoais, permitindo filtrar por titular específico (ex.: somente gastos do Dono ou somente da Esposa).',
          'Use o filtro de período (Hoje, Semana, Mês, 30 dias ou Personalizado) para analisar exatamente o intervalo desejado.'
        ],
        example: 'Quer saber quanto a esposa gastou no mês sem misturar com o aluguel do pátio? Clique em "Particular", selecione o titular correspondente e escolha "Este mês".'
      },
      {
        title: 'Cadastre suas Contas/Bancos e os Titulares Particulares',
        summary: 'Antes de registrar movimentações, organize onde o dinheiro fica guardado e quem são os titulares pessoais.',
        details: [
          'Abra a aba "Contas e Pessoas".',
          'Em Contas e Bancos, cadastre o Cofre/Caixa da empresa, conta bancária PJ, conta PIX ou cartões, definindo saldo inicial e se pertence à Empresa ou ao Particular.',
          'Em Pessoas / Titulares (Particular), cadastre os nomes com cor identificadora (ex.: Dono, Esposa, Casa/Família) para marcar facilmente quem realizou cada despesa ou receita pessoal.'
        ],
        example: 'Crie "Caixa do Pátio (Empresa)", "Banco PJ (Empresa)", "Conta Pessoal Dono (Particular)" e o titular "Esposa" com cor própria.'
      },
      {
        title: 'Acompanhe a Visão Geral e os saldos em tempo real',
        summary: 'A primeira aba resume entradas, saídas, saldo do período e o saldo atualizado de cada conta bancária ou cofre.',
        details: [
          'Receitas do estacionamento (saídas finalizadas e vendas da loja) aparecem integradas na visão da Empresa para você não precisar digitar duas vezes.',
          'Os cards de saldo das contas somam saldo inicial + receitas + depósitos recebidos e descontam despesas e transferências enviadas.',
          'O resumo por categoria mostra exatamente para onde o dinheiro está indo no período escolhido.'
        ]
      },
      {
        title: 'Registre Receitas, Despesas e Depósitos/Transferências',
        summary: 'Na aba "Lançamentos" você lança movimentações do dia a dia ou movimenta dinheiro de um lugar para outro.',
        details: [
          'Despesa: escolha Empresa ou Particular (e o titular, se particular), informe conta, categoria, forma de pagamento, data e valor.',
          'Receita: registre entradas extras além do estacionamento (aluguéis, serviços avulsos, reembolsos ou salário particular).',
          'Transferência / Depósito: use para tirar dinheiro do Caixa físico e depositar no Banco, ou registrar uma retirada (pró-labore) da Empresa para uma conta Particular — mantendo os saldos das duas contas corretos.',
          'Qualquer lançamento pode ser editado inline ou excluído caso tenha sido digitado errado.'
        ],
        example: 'Depositou R$ 1.500 do cofre no banco? Escolha tipo "Transferência / Depósito", origem "Cofre", destino "Banco PJ". O saldo sai de um e entra no outro automaticamente.'
      },
      {
        title: 'Agende boletos e contas recorrentes em Contas a Pagar',
        summary: 'Nunca perca um vencimento de aluguel, energia, internet ou fatura particular.',
        details: [
          'Cadastre cada conta com data de vencimento, fornecedor/descrição, valor, categoria e se é Empresa ou Particular.',
          'Ative a opção de recorrência mensal para contas fixas (ex.: Aluguel, Luz, Escola).',
          'No dia do pagamento, clique em "Pagar", escolha de qual conta o dinheiro saiu e confirme: o sistema dá baixa na conta, lança a saída automaticamente no extrato e, se for recorrente, já gera o boleto do mês seguinte.'
        ]
      },
      {
        title: 'Personalize suas Categorias de Despesas e Receitas',
        summary: 'Na aba "Categorias" (ou pelo atalho "Gerenciar categorias") você adapta os rótulos à realidade do seu negócio.',
        details: [
          'Cadastre novas categorias escolhendo se são de Despesa ou Receita e se aparecem na Empresa, no Particular ou em Ambos.',
          'Edite qualquer categoria existente (inclusive as padrão). Se ela já tiver lançamentos, marque a opção para atualizar automaticamente o nome nos registros antigos.',
          'Apague categorias que você não utiliza — e, se mudar de ideia no futuro, clique em "Restaurar padrões".'
        ]
      }
    ],
    tips: [
      'Para retiradas pessoais feitas com dinheiro do estacionamento, prefira lançar uma Transferência da conta da Empresa para a conta Particular (ou uma despesa da Empresa na categoria Pró-labore/Retirada). Assim o caixa da empresa fecha perfeitamente.',
      'Revise a aba Contas a Pagar toda segunda-feira: contas vencidas e a vencer nos próximos dias aparecem destacadas no topo.',
      'Use o botão "Imprimir" ou "CSV" (se habilitado em Configurações) no final do mês para enviar o fechamento ao contador.'
    ],
    faqs: [
      {
        question: 'As receitas do estacionamento precisam ser digitadas de novo no Financeiro?',
        answer: 'Não. Os recebimentos do estacionamento já são considerados na Visão Geral da Empresa. No Financeiro você lança apenas despesas, contas a pagar, depósitos/transferências e eventuais receitas extras.'
      },
      {
        question: 'Como separar os gastos do dono e da esposa sem misturar com o estacionamento?',
        answer: 'Cadastre ambos na aba "Contas e Pessoas" em Titulares Particulares. Ao lançar uma despesa ou conta a pagar, marque "Particular" e selecione o titular. Depois basta usar o filtro "Particular" no topo para ver tudo separado ou por pessoa.'
      },
      {
        question: 'Se eu renomear ou apagar uma categoria, perco meus lançamentos antigos?',
        answer: 'Não. Ao renomear, você pode escolher atualizar os lançamentos antigos com o novo nome. Ao apagar uma categoria, ela apenas deixa de aparecer nas opções de novos cadastros — o histórico antigo permanece intacto.'
      },
      {
        question: 'Por que o módulo Financeiro não aparece no menu de outro aparelho?',
        answer: 'Cada aparelho guarda suas preferências de módulos. Basta abrir Configurações no aparelho desejado, desbloquear com o PIN administrativo e ativar a opção "Módulo Financeiro".'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'enableFinanceModule',
        label: 'Módulo Financeiro',
        description: 'Habilita a tela completa de Gestão Financeira no menu lateral.'
      },
      {
        configKey: 'enableCsvExport',
        label: 'Exportação CSV (Excel)',
        description: 'Libera o botão de baixar lançamentos em planilha compatível com Excel.'
      },
      {
        configKey: 'enableDarkMode',
        label: 'Modo Escuro',
        description: 'Adapta tabelas e gráficos do Financeiro para ambientes com pouca luz.'
      }
    ],
    keywords: [
      'financeiro',
      'empresa',
      'particular',
      'esposa',
      'dono',
      'titular',
      'despesas',
      'receitas',
      'contas a pagar',
      'boletos',
      'recorrente',
      'deposito',
      'transferencia',
      'banco',
      'saldo',
      'categoria',
      'categorias',
      'editar categoria',
      'apagar categoria'
    ]
  },
  {
    id: 'cashbook',
    title: 'Livro Caixa do Pátio',
    shortTitle: 'Livro Caixa',
    group: 'finance_cash',
    tagline: 'Acompanhamento diário do movimento operacional de caixa, dinheiro na gaveta e controle de fiado.',
    overview:
      'O Livro Caixa concentra a movimentação operacional do estacionamento no dia a dia: recebimentos por forma de pagamento (Dinheiro, PIX, Cartão), controle físico da gaveta, lista de clientes no fiado e resumos rápidos para o operador de caixa.',
    illustrationKey: 'cash_shifts',
    illustrationCaption: 'Conferência de caixa operacional: gaveta física, recebimentos digitais e extrato do dia.',
    configKey: 'cashbook',
    steps: [
      {
        title: 'Confira o resumo de entradas por forma de pagamento',
        summary: 'Veja rapidamente quanto entrou em Dinheiro físico, PIX, Cartão e Fiado no período selecionado.',
        details: [
          'Alterne entre Hoje, Semana, Mês ou intervalo específico para conferir os recebimentos.',
          'Se o módulo Financeiro estiver ativo, o botão de atalho leva você direto para o gerenciamento de despesas e bancos.'
        ]
      },
      {
        title: 'Controle o Fiado e dê baixa quando o cliente pagar',
        summary: 'Acompanhe todos os valores pendentes em aberto sem caderninho de papel.',
        details: [
          'Clientes com pagamento marcado como "Fiado" na saída aparecem listados com valor e data.',
          'Ao receber o pagamento, clique para quitar escolhendo se o cliente pagou em Dinheiro, PIX ou Cartão.',
          'Com o módulo "Fiado Avançado" ativado, você vê dias de atraso, histórico agrupado por cliente e botão para enviar lembrete no WhatsApp.'
        ]
      },
      {
        title: 'Use os recursos avançados de Gaveta, Extrato e Analítico',
        summary: 'Ative sob demanda em Configurações apenas os painéis que fazem sentido para sua rotina.',
        details: [
          'Controle de Gaveta: separa dinheiro físico de pagamentos digitais e registra suprimentos/retiradas.',
          'Extrato Inteligente: busca rápida, filtros por turno/método e edição facilitada.',
          'Painel Analítico: comparativo com período anterior e resumo pronto para compartilhar.'
        ]
      }
    ],
    tips: [
      'Deixe o Livro Caixa focado na conferência do caixa operacional do pátio e use o módulo Financeiro para despesas, contas a pagar e contas bancárias.',
      'Quite o fiado sempre escolhendo o método real recebido (PIX ou Dinheiro) para que a conferência da gaveta bata exatamente.'
    ],
    faqs: [
      {
        question: 'Cadê o cadastro de despesas que ficava no Livro Caixa?',
        answer: 'O controle completo de despesas foi promovido para o módulo Financeiro, onde você também organiza contas bancárias, categorias personalizadas, contas a pagar e separação Empresa × Particular.'
      },
      {
        question: 'Como ativar o controle de gaveta ou o fiado avançado?',
        answer: 'Vá em Configurações, desbloqueie os módulos do dispositivo com o PIN e ligue individualmente "Controle de Gaveta", "Extrato Inteligente", "Fiado Avançado" ou "Painel Analítico".'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'enableCashbookDrawer',
        label: 'Controle de Gaveta',
        description: 'Separa dinheiro físico de digital, registra suprimentos e conferência.'
      },
      {
        configKey: 'enableCashbookSmartLedger',
        label: 'Extrato Inteligente',
        description: 'Busca, filtros por turno/método e edição rápida de lançamentos.'
      },
      {
        configKey: 'enableCashbookAdvancedFiado',
        label: 'Fiado Avançado',
        description: 'Visão por cliente, contagem de dias de atraso e cobrança via WhatsApp.'
      },
      {
        configKey: 'enableCashbookAnalytics',
        label: 'Painel Analítico do Caixa',
        description: 'Comparativos de período, gráficos rápidos e resumo para WhatsApp.'
      }
    ],
    keywords: ['livro caixa', 'gaveta', 'fiado', 'devedores', 'extrato', 'suprimento', 'dinheiro', 'pix', 'caixa']
  },
  {
    id: 'shifts',
    title: 'Fechamento de Caixa e Turnos',
    shortTitle: 'Fechamento de Caixa',
    group: 'finance_cash',
    tagline: 'Abertura com troco inicial, acompanhamento do turno ativo e fechamento conferido por operador.',
    overview:
      'O controle de turnos organiza a passagem de bastão entre funcionários (manhã, tarde, noite). Cada turno registra o fundo de troco inicial, tudo que foi recebido durante o expediente e o resumo final de fechamento.',
    illustrationKey: 'cash_shifts',
    illustrationCaption: 'Troca de turno segura com registro de operador, troco inicial e conferência do fechamento.',
    configKey: 'shifts',
    steps: [
      {
        title: 'Abra o turno no início do expediente',
        summary: 'Informe o nome do operador responsável e o valor do fundo de troco presente na gaveta.',
        details: [
          'A partir da abertura, todas as movimentações de estacionamento e loja ficam associadas àquele período de turno.',
          'Se o Login de Operador por PIN estiver ativo, o sistema identifica automaticamente quem está operando.'
        ]
      },
      {
        title: 'Acompanhe o resumo parcial durante o dia',
        summary: 'Veja a qualquer momento o total em dinheiro, PIX, cartão e quantidade de saídas realizadas no turno atual.',
        details: [
          'Use o resumo parcial para conferir se o dinheiro na gaveta bate com o registrado antes de momentos de pico.'
        ]
      },
      {
        title: 'Feche o turno e consulte o histórico de fechamentos',
        summary: 'Ao encerrar o expediente, confirme o fechamento para gerar o relatório consolidado do turno.',
        details: [
          'Todos os turnos encerrados ficam salvos no histórico para auditoria posterior, com opção de visualizar detalhes completos e imprimir.'
        ]
      }
    ],
    tips: [
      'Sempre abra um turno antes de iniciar os atendimentos do dia para manter os relatórios diários organizados.',
      'Na troca de funcionário, feche o turno do operador que sai e abra um novo para quem entra.'
    ],
    faqs: [
      {
        question: 'Posso conferir os detalhes de um turno antigo?',
        answer: 'Sim. Na lista de turnos encerrados, clique sobre qualquer turno para abrir o detalhamento completo de entradas, vendas e formas de pagamento.'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'canManageShifts',
        label: 'Permissão de Gerenciar Turnos',
        description: 'Permite abrir e encerrar turnos neste aparelho.'
      },
      {
        configKey: 'enableOperatorLogin',
        label: 'Login de Operador por PIN',
        description: 'Troca rápida de operador com rastreamento individual de ações.'
      }
    ],
    keywords: ['turno', 'turnos', 'fechamento', 'caixa', 'troco', 'operador', 'sangria', 'abertura']
  },
  {
    id: 'dashboard',
    title: 'Painel Geral (Início)',
    shortTitle: 'Painel',
    group: 'patio',
    tagline: 'Visão imediata da ocupação do pátio, atalhos de entrada/saída, alertas inteligentes e grade rápida.',
    overview:
      'O Painel é a tela principal de operação. Ele mostra em segundos quantos veículos estão no pátio, vagas ocupadas, atalhos para registrar nova entrada ou venda rápida na loja e alertas importantes (como estoque baixo, mensalistas vencendo ou fiado antigo).',
    illustrationKey: 'patio',
    illustrationCaption: 'Controle rápido do pátio: ocupação em tempo real, atalhos de atendimento e mapa de vagas.',
    configKey: 'dashboard',
    steps: [
      {
        title: 'Monitore os indicadores do pátio em tempo real',
        summary: 'Os cartões no topo mostram ocupação atual, distribuição por tipo de veículo e acesso rápido às principais telas.',
        details: [
          'Clique em qualquer vaga livre no mapa rápido para abrir imediatamente o registro de entrada já com o número da vaga preenchido.',
          'Clique em uma vaga ocupada para abrir diretamente a tela de cobrança/saída daquele veículo.'
        ]
      },
      {
        title: 'Use os atalhos de produtividade',
        summary: 'Agilize o atendimento nos horários de maior movimento.',
        details: [
          'Use o botão "Nova Entrada" no topo (ou tecla F2, se Atalhos de Teclado estiver ativo).',
          'Ative "Alertas Inteligentes" em Configurações para ver avisos automáticos de lotação, estoque baixo ou mensalistas próximos do vencimento.'
        ]
      }
    ],
    tips: [
      'Em computadores no balcão, habilite "Atalhos de Teclado" em Configurações para usar F2 (Nova Entrada) e F4 (Busca/Leitor) sem tirar a mão do teclado.'
    ],
    faqs: [
      {
        question: 'Posso usar um celular só para o operador de pátio sem mostrar valores financeiros?',
        answer: 'Sim! Em Configurações, escolha o perfil pronto "Operador de Pátio / Cancela" naquele aparelho — ele mantém Painel, Vagas Ativas e Grade visíveis e oculta Caixa, Financeiro e Relatórios.'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'enableSmartAlerts',
        label: 'Alertas Inteligentes',
        description: 'Mostra avisos automáticos de estoque baixo, fiado antigo e vencimentos.'
      },
      {
        configKey: 'enableKeyboardShortcuts',
        label: 'Atalhos de Teclado (PC)',
        description: 'Ativa F2 para Nova Entrada, F4 para Busca/QR e Esc para fechar janelas.'
      },
      {
        configKey: 'enableOfflineQueue',
        label: 'Fila Offline-First',
        description: 'Permite continuar registrando se a internet oscilar, sincronizando ao reconectar.'
      }
    ],
    keywords: ['painel', 'inicio', 'dashboard', 'atalhos', 'alertas', 'ocupacao', 'patio']
  },
  {
    id: 'active',
    title: 'Vagas Ativas (Entrada e Saída)',
    shortTitle: 'Vagas Ativas',
    group: 'patio',
    tagline: 'Lista de todos os veículos estacionados agora, cálculo automático de permanência e cobrança de saída.',
    overview:
      'A tela de Vagas Ativas mostra cada bicicleta, moto ou veículo que está no estacionamento neste exato momento, com tempo decorrido, valor parcial calculado automaticamente, busca rápida por cartão/nome e botão direto de Saída (Check-out).',
    illustrationKey: 'patio',
    illustrationCaption: 'Fluxo de atendimento: entrada com ticket/QR, acompanhamento da permanência e cobrança na saída.',
    configKey: 'active',
    steps: [
      {
        title: 'Registre a Entrada (Individual ou em Lote)',
        summary: 'Clique em "Nova Entrada", informe o número do cartão/vaga, tipo de veículo e, se quiser, nome ou identificação.',
        details: [
          'Use "Entrada em Lote" quando um grupo chega junto para cadastrar várias vagas de uma só vez.',
          'Se ativar "Foto na Entrada", você pode anexar foto e observações de avaria no check-in.',
          'Se usar impressora térmica, imprima o ticket (inclusive com QR Code para leitura rápida na saída).'
        ]
      },
      {
        title: 'Localize o veículo e faça a Saída (Check-out)',
        summary: 'Busque pelo número do cartão, nome ou leia o QR Code do ticket pela câmera.',
        details: [
          'O sistema calcula automaticamente o valor conforme a tabela configurada (diária fixa ou por hora/tolerância).',
          'Escolha o método de pagamento (Dinheiro, PIX, Cartão, Fiado ou Cartão Mensalista).',
          'Com PIX Dinâmico ativo, o QR Code PIX já aparece na tela com o valor exato para o cliente escanear; com Recibo WhatsApp ativo, você envia o comprovante em um toque.'
        ]
      },
      {
        title: 'Trate exceções com segurança',
        summary: 'Cartão perdido, ajuste de valor ou cancelamento de entrada errada.',
        details: [
          'Se o cliente perdeu o cartão físico, use "Cartão Perdido" para aplicar a taxa configurada e bloquear o número antigo.',
          'Se registrou um número errado por engano, use "Reverter Entrada" para liberar a vaga sem sujar o caixa.'
        ]
      }
    ],
    tips: [
      'Se o cliente tiver uma Vaga Alugada ativa, o sistema reconhece automaticamente e libera a entrada/saída sem cobrar valor avulso.'
    ],
    faqs: [
      {
        question: 'Posso cobrar por hora e fração em vez de diária fixa?',
        answer: 'Sim. Ative "Tarifação por Hora e Tolerância" em Configurações e defina a tolerância gratuita, valor da primeira hora e frações na tabela de preços.'
      },
      {
        question: 'E se o operador clicar em finalizar saída sem querer?',
        answer: 'Basta ir em "Histórico", localizar o veículo e clicar em "Reverter Saída" (caso a permissão esteja habilitada no aparelho) para devolver o veículo ao pátio.'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'enablePixQrCode',
        label: 'QR Code PIX Dinâmico',
        description: 'Gera QR Code PIX e Copia e Cola com o valor exato na tela de saída.'
      },
      {
        configKey: 'enableWhatsappReceipts',
        label: 'Recibos via WhatsApp',
        description: 'Envia comprovante de entrada/saída direto pelo WhatsApp.'
      },
      {
        configKey: 'enableQrTicketScanner',
        label: 'QR Code no Ticket + Leitor',
        description: 'Imprime QR no comprovante e permite localizar na saída usando a câmera.'
      },
      {
        configKey: 'enableCheckInPhoto',
        label: 'Foto e Checklist na Entrada',
        description: 'Permite fotografar o veículo e anotar observações no check-in.'
      },
      {
        configKey: 'enableHourlyPricing',
        label: 'Cobrança por Hora e Tolerância',
        description: 'Calcula valor por tempo de permanência em vez de diária fixa.'
      }
    ],
    keywords: ['vagas ativas', 'entrada', 'saida', 'check-in', 'check-out', 'pix', 'qr code', 'ticket', 'foto', 'cartao perdido']
  },
  {
    id: 'spots',
    title: 'Grade Visual de Vagas',
    shortTitle: 'Grade de Vagas',
    group: 'patio',
    tagline: 'Mapa numerado de todas as vagas mostrando em cores o que está livre, ocupado, alugado ou com cartão perdido.',
    overview:
      'A Grade de Vagas transforma o pátio em um mapa visual intuitivo. Em vez de procurar em listas, o operador bate o olho nos números e vê imediatamente quais posições estão livres, ocupadas, reservadas para aluguel fixo ou bloqueadas por cartão perdido.',
    illustrationKey: 'patio',
    illustrationCaption: 'Mapa visual numerado das posições do estacionamento para operação com um toque.',
    configKey: 'spots',
    steps: [
      {
        title: 'Identifique o estado de cada vaga pela cor e legenda',
        summary: 'Vagas livres, ocupadas, alugadas e cartões perdidos ficam claramente diferenciados.',
        details: [
          'Use o filtro rápido para exibir somente vagas livres ou somente ocupadas.',
          'Vagas vinculadas a um aluguel fixo mostram o nome do titular e se a mensalidade está em dia.'
        ]
      },
      {
        title: 'Clique diretamente sobre o número da vaga para agir',
        summary: 'Um clique economiza digitação e evita erros de numeração.',
        details: [
          'Clique em uma vaga livre para abrir a Nova Entrada já apontada para aquele número.',
          'Clique em uma vaga ocupada para abrir diretamente a janela de Saída/Cobrança.'
        ]
      }
    ],
    tips: [
      'Excelente tela para tablets ou celulares usados pelo operador que caminha pelo pátio.'
    ],
    faqs: [
      {
        question: 'Como alterar a quantidade total de vagas exibidas na grade?',
        answer: 'Em Configurações, na seção de parâmetros/tarifas do pátio, você ajusta a capacidade total de vagas do estacionamento.'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'enableSpotRentals',
        label: 'Vagas Alugadas',
        description: 'Destaca vagas reservadas por contrato fixo direto na grade visual.'
      }
    ],
    keywords: ['grade', 'mapa', 'vagas', 'numero', 'livre', 'ocupada', 'visual']
  },
  {
    id: 'conference',
    title: 'Conferência de Pátio',
    shortTitle: 'Conferência',
    group: 'patio',
    tagline: 'Checklist físico para conferir se cada veículo registrado no sistema está realmente no pátio.',
    overview:
      'A Conferência de Pátio evita divergências entre o pátio físico e o sistema — muito útil na troca de turno ou no final do expediente. O operador caminha pelo estacionamento marcando cada veículo encontrado e descobre imediatamente se faltou dar baixa em algum cartão ou se existe algum veículo sem registro.',
    illustrationKey: 'patio',
    illustrationCaption: 'Auditoria física de pátio com prancheta digital para zerar divergências entre turnos.',
    configKey: 'conference',
    steps: [
      {
        title: 'Inicie a checagem percorrendo as vagas numeradas',
        summary: 'A lista exibe todos os veículos ativos ordenados para conferência rápida.',
        details: [
          'Marque cada veículo confirmado fisicamente no pátio.',
          'Os itens ainda não conferidos permanecem destacados para facilitar a revisão.'
        ]
      },
      {
        title: 'Identifique e corrija divergências na hora',
        summary: 'Qualquer veículo no sistema que não esteja mais no pátio aparece claramente como pendente.',
        details: [
          'Verifique com o turno anterior se houve saída sem registro no sistema.',
          'Finalize a conferência antes de encerrar o turno para manter o histórico sempre confiável.'
        ]
      }
    ],
    tips: [
      'Faça uma conferência rápida a cada troca de turno: leva poucos minutos e elimina surpresas no fim do mês.'
    ],
    faqs: [
      {
        question: 'A conferência altera o valor cobrado do cliente?',
        answer: 'Não. Ela serve apenas para validação física do pátio e não interfere no cálculo de permanência ou no caixa.'
      }
    ],
    relatedFeatures: [],
    keywords: ['conferencia', 'auditoria fisica', 'checklist', 'patio', 'divergencia', 'turno']
  },
  {
    id: 'stored',
    title: 'Em Depósito (Longa Permanência)',
    shortTitle: 'Em Depósito',
    group: 'patio',
    tagline: 'Isola veículos estacionados há mais de 30 dias para acompanhamento especial e controle de abandono.',
    overview:
      'Veículos que permanecem no estacionamento por 30 dias ou mais são destacados automaticamente na área "Em Depósito". Isso mantém a lista de Vagas Ativas limpa no dia a dia enquanto preserva o controle completo, histórico e cobrança de veículos de longa permanência.',
    illustrationKey: 'patio',
    illustrationCaption: 'Acompanhamento dedicado para veículos de longa permanência sem poluir a operação diária.',
    configKey: 'stored',
    steps: [
      {
        title: 'Consulte veículos parados há 30 dias ou mais',
        summary: 'Veja exatamente a data de entrada, quantidade de dias acumulados e dados do proprietário.',
        details: [
          'Use a lista para entrar em contato com o cliente ou acompanhar acordos de guarda prolongada.'
        ]
      },
      {
        title: 'Finalize a saída quando o proprietário retirar o veículo',
        summary: 'Clique em retirar/cobrar diretamente da tela Em Depósito.',
        details: [
          'Se houver acordo especial de valor, operadores autorizados podem ajustar o valor final na tela de saída.'
        ]
      }
    ],
    tips: [
      'Registre sempre nome ou telefone na entrada de veículos que o cliente já avisar que ficarão vários dias parados.'
    ],
    faqs: [
      {
        question: 'Preciso mover manualmente um veículo para Em Depósito?',
        answer: 'Não. O sistema classifica automaticamente assim que o veículo ultrapassa 30 dias de permanência.'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'canEditCheckoutPrice',
        label: 'Ajuste Manual de Valor na Saída',
        description: 'Permite aplicar acordos ou descontos na retirada de longa permanência.'
      }
    ],
    keywords: ['deposito', 'abandonado', '30 dias', 'longa permanencia', 'guarda']
  },
  {
    id: 'cards',
    title: 'Cartões e Mensalistas',
    shortTitle: 'Cartões',
    group: 'clients',
    tagline: 'Gestão de clientes frequentes com cartões pré-pagos (créditos) ou pós-pagos e controle de validade.',
    overview:
      'O módulo de Cartões facilita o atendimento de clientes recorrentes. Você pode cadastrar cartões pré-pagos (o cliente coloca saldo e vai descontando a cada uso) ou contas pós-pagas, fazer recargas rápidas que já entram no caixa e acompanhar alertas de vencimento.',
    illustrationKey: 'subscriptions',
    illustrationCaption: 'Cartões de clientes recorrentes com recarga de saldo e acompanhamento de validade.',
    configKey: 'cards',
    steps: [
      {
        title: 'Cadastre um novo cartão de cliente',
        summary: 'Informe nome do titular, número/identificação do cartão, modalidade (pré ou pós-pago) e validade.',
        details: [
          'Para cartões pré-pagos, você já pode informar o saldo inicial de créditos.',
          'Se ativar "Alertas de Vencimento", o sistema avisa quando o plano está perto de expirar.'
        ]
      },
      {
        title: 'Faça recargas e acompanhe o saldo',
        summary: 'Sempre que o cliente adicionar créditos, registre a recarga escolhendo a forma de pagamento.',
        details: [
          'A recarga atualiza o saldo do cartão e registra automaticamente o recebimento no Livro Caixa.'
        ]
      },
      {
        title: 'Use o cartão na hora da Saída',
        summary: 'No check-out do veículo, selecione o cartão do cliente para debitar automaticamente o valor.',
        details: [
          'O histórico de uso e saldo restante fica visível tanto no cartão quanto no extrato.'
        ]
      }
    ],
    tips: [
      'Oferecer recarga pré-paga fideliza ciclistas e motociclistas diários e agiliza a fila nos horários de saída.'
    ],
    faqs: [
      {
        question: 'Qual a diferença entre Cartões e Vagas Alugadas?',
        answer: 'Cartões funcionam por saldo/crédito ou conta recorrente descontada por uso. Já Vagas Alugadas representam o direito de estacionar durante um período fechado (ex.: mês inteiro) com vaga fixa ou rotativa sem cobrança avulsa por saída.'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'enableCardExpiryAlerts',
        label: 'Alertas de Vencimento de Mensalistas',
        description: 'Destaca cartões próximos do vencimento ou expirados.'
      },
      {
        configKey: 'canManageCards',
        label: 'Permissão de Gerenciar Cartões',
        description: 'Permite cadastrar cartões, fazer recargas e excluir registros.'
      }
    ],
    keywords: ['cartoes', 'mensalistas', 'pre-pago', 'pos-pago', 'recarga', 'credito', 'vencimento']
  },
  {
    id: 'rentals',
    title: 'Vagas Alugadas (Período Fechado)',
    shortTitle: 'Vagas Alugadas',
    group: 'clients',
    tagline: 'Contratos de vaga fixa ou rotativa por período (semanal/mensal), com check-in rápido e renovação.',
    overview:
      'Quando um cliente paga um valor fechado para ter direito a estacionar durante um período (semanal, quinzenal ou mensal), use Vagas Alugadas. Você pode reservar um número fixo na Grade de Vagas ou oferecer acesso rotativo, renovar em um clique e fazer check-in sem gerar cobrança avulsa.',
    illustrationKey: 'subscriptions',
    illustrationCaption: 'Reserva de vaga fixa ou rotativa no calendário com renovação simples.',
    configKey: 'enableSpotRentals',
    requiresExplicitEnable: true,
    steps: [
      {
        title: 'Crie o contrato de aluguel de vaga',
        summary: 'Escolha entre vaga fixa (com número reservado na grade) ou vaga rotativa.',
        details: [
          'Defina titular, tipo de veículo, período de validade (data inicial e final), valor pago e forma de pagamento.',
          'O pagamento do aluguel já é registrado automaticamente nas receitas.'
        ]
      },
      {
        title: 'Faça Check-in Rápido sem cobrança avulsa',
        summary: 'Quando o cliente chegar, use o botão de check-in rápido ou clique direto na vaga reservada na Grade.',
        details: [
          'Na saída, o sistema identifica que o contrato está válido e finaliza com valor R$ 0,00 avulso.',
          'Se o contrato estiver vencido, o sistema emite um aviso claro para você propor a renovação.'
        ]
      },
      {
        title: 'Renove com um clique ao fim do período',
        summary: 'Use o botão "Renovar" para estender a validade e registrar o novo pagamento sem recadastrar o cliente.',
        details: [
          'Todos os contratos vencidos ou próximos do vencimento ficam destacados no topo.'
        ]
      }
    ],
    tips: [
      'Para clientes que sempre querem o mesmo gancho ou box, escolha "Vaga Fixa": o número aparece reservado na Grade Visual.'
    ],
    faqs: [
      {
        question: 'Como habilitar Vagas Alugadas no menu?',
        answer: 'Abra Configurações, desbloqueie os recursos do dispositivo com o PIN e ative a chave "Vagas Alugadas".'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'enableSpotRentals',
        label: 'Módulo Vagas Alugadas',
        description: 'Habilita contratos de vaga fixa/rotativa e destaque na Grade Visual.'
      }
    ],
    keywords: ['vagas alugadas', 'aluguel', 'mensal', 'vaga fixa', 'rotativa', 'renovacao', 'contrato']
  },
  {
    id: 'store',
    title: 'Loja e Conveniência',
    shortTitle: 'Loja',
    group: 'operations_admin',
    tagline: 'Venda de acessórios, cadeados, água e conveniência com controle automático de estoque.',
    overview:
      'Além do estacionamento, você pode vender produtos extras (água, capa de chuva, lubrificante, câmaras de ar, cadeados). Cada venda dá baixa automática no estoque e soma no caixa do turno e nos relatórios.',
    illustrationKey: 'store_reports',
    illustrationCaption: 'Controle de balcão: cadastro de itens, baixa automática de estoque e vendas rápidas.',
    configKey: 'store',
    steps: [
      {
        title: 'Cadastre seus produtos e estoque inicial',
        summary: 'Informe nome do item, preço de venda e quantidade disponível em estoque.',
        details: [
          'Produtos com estoque baixo ficam sinalizados para você repor antes de faltar.'
        ]
      },
      {
        title: 'Registre vendas em segundos',
        summary: 'Clique no produto, informe a quantidade e escolha Dinheiro, PIX ou Cartão.',
        details: [
          'O estoque é descontado na hora e o valor entra no turno aberto e no Livro Caixa.',
          'Com QR Code PIX ativo, você também pode gerar o PIX na hora para vendas da loja.'
        ]
      }
    ],
    tips: [
      'Mantenha o estoque atualizado sempre que comprar mercadoria para que os alertas de reposição funcionem bem.'
    ],
    faqs: [
      {
        question: 'As vendas da loja entram separadas do estacionamento nos relatórios?',
        answer: 'Sim! Nos Relatórios e no Fechamento de Turno você consegue ver tanto o faturamento de estacionamento quanto o de vendas da loja.'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'canSellProducts',
        label: 'Permissão de Vender na Loja',
        description: 'Libera o registro de vendas no balcão.'
      },
      {
        configKey: 'canManageInventory',
        label: 'Permissão de Gerenciar Estoque',
        description: 'Permite cadastrar, editar preços e ajustar quantidades de produtos.'
      },
      {
        configKey: 'enablePixQrCode',
        label: 'QR Code PIX na Loja',
        description: 'Gera PIX automático com o valor da venda.'
      }
    ],
    keywords: ['loja', 'estoque', 'produtos', 'vendas', 'conveniencia', 'acessorios']
  },
  {
    id: 'history',
    title: 'Histórico de Saídas',
    shortTitle: 'Histórico',
    group: 'operations_admin',
    tagline: 'Consulta completa de atendimentos finalizados com busca, filtros e reversão segura de saída.',
    overview:
      'Todo veículo que conclui a saída fica arquivado no Histórico com hora de entrada, hora de saída, duração, valor pago e forma de pagamento. É o lugar ideal para tirar dúvidas de clientes ou corrigir uma baixa feita por engano.',
    illustrationKey: 'store_reports',
    illustrationCaption: 'Registro permanente de todas as saídas concluídas com busca rápida.',
    configKey: 'history',
    steps: [
      {
        title: 'Localize qualquer atendimento anterior',
        summary: 'Filtre por data, número de cartão, nome do cliente ou forma de pagamento.',
        details: [
          'Confira exatamente quanto tempo o veículo ficou estacionado e como foi pago.'
        ]
      },
      {
        title: 'Reverta uma saída feita por engano (se permitido)',
        summary: 'Finalizou o cartão errado? Use "Reverter Saída".',
        details: [
          'O veículo retorna imediatamente para Vagas Ativas mantendo o horário original de entrada e removendo a cobrança indevida.'
        ]
      }
    ],
    tips: [
      'Para maior segurança em aparelhos de funcionários, você pode desativar a permissão "Reverter Saída" em Configurações.'
    ],
    faqs: [
      {
        question: 'Se eu reverter uma saída, o dinheiro cobrado sai do caixa?',
        answer: 'Sim, a transação correspondente é estornada e o veículo volta a aparecer estacionado em Vagas Ativas.'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'canRevertCheckout',
        label: 'Permissão de Reverter Saída',
        description: 'Permite reabrir no pátio uma saída já finalizada.'
      },
      {
        configKey: 'enableCsvExport',
        label: 'Exportação CSV',
        description: 'Exporta o histórico para planilha Excel.'
      }
    ],
    keywords: ['historico', 'saidas', 'reverter', 'estornar', 'consulta', 'atendimentos']
  },
  {
    id: 'reports',
    title: 'Relatórios e Gráficos',
    shortTitle: 'Relatórios',
    group: 'operations_admin',
    tagline: 'Faturamento por período, métodos de pagamento, horários de pico e exportação para impressão ou Excel.',
    overview:
      'A área de Relatórios transforma os atendimentos do dia a dia em decisões práticas: descubra quais dias e horários têm maior movimento, qual forma de pagamento predomina e acompanhe a evolução do faturamento.',
    illustrationKey: 'store_reports',
    illustrationCaption: 'Análises de desempenho: gráficos de faturamento, horários de pico e planilhas.',
    configKey: 'reports',
    steps: [
      {
        title: 'Selecione o período que deseja analisar',
        summary: 'Compare o resultado de hoje, da semana, do mês ou de datas personalizadas.',
        details: [
          'Veja totais separados entre estacionamento, loja e formas de pagamento.'
        ]
      },
      {
        title: 'Analise os Horários de Pico e exporte os dados',
        summary: 'Descubra em quais faixas de horário o pátio recebe mais veículos.',
        details: [
          'Ative "Gráfico de Horários de Pico" em Configurações para visualizar as horas mais movimentadas e planejar sua equipe.',
          'Ative "Exportação CSV" para baixar os números e abrir no Excel ou Google Planilhas.'
        ]
      }
    ],
    tips: [
      'Cruze o gráfico de Horários de Pico com a escala de operadores para reforçar o atendimento somente quando realmente há fila.'
    ],
    faqs: [
      {
        question: 'Qual a diferença entre Relatórios e Financeiro?',
        answer: 'Relatórios analisa o desempenho operacional do estacionamento e da loja (volume de veículos, horários de pico, faturamento). Já o Financeiro gerencia contas bancárias, despesas da empresa, despesas particulares e contas a pagar.'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'enablePeakHoursChart',
        label: 'Gráfico de Horários de Pico',
        description: 'Exibe os horários com maior volume de entradas no estacionamento.'
      },
      {
        configKey: 'enableCsvExport',
        label: 'Exportação para Excel (CSV)',
        description: 'Permite baixar os dados dos relatórios em arquivo CSV.'
      }
    ],
    keywords: ['relatorios', 'graficos', 'faturamento', 'pico', 'horarios', 'excel', 'csv', 'estatisticas']
  },
  {
    id: 'audit',
    title: 'Auditoria do Sistema',
    shortTitle: 'Auditoria',
    group: 'operations_admin',
    tagline: 'Painel de conferência de integridade entre veículos, vendas, estoque e transações registradas.',
    overview:
      'A tela de Auditoria ajuda o administrador a verificar a consistência dos registros do estacionamento, revisar movimentações sensíveis e garantir que pátio, vendas e transações estejam sempre alinhados.',
    illustrationKey: 'settings',
    illustrationCaption: 'Verificação de integridade e transparência sobre todas as operações do sistema.',
    configKey: 'audit',
    steps: [
      {
        title: 'Revise os registros consolidados',
        summary: 'Verifique rapidamente entradas, saídas, vendas e transações lançadas.',
        details: [
          'Use o botão de atualização para sincronizar a visão mais recente com o servidor.'
        ]
      },
      {
        title: 'Combine com Login de Operador por PIN',
        summary: 'Saiba exatamente qual funcionário realizou cada operação no balcão.',
        details: [
          'Ao ativar "Login de Operador por PIN" em Configurações, cada registro passa a carregar o nome do operador ativo.'
        ]
      }
    ],
    tips: [
      'Restrinja o acesso à aba Auditoria apenas no aparelho do administrador usando os perfis em Configurações.'
    ],
    faqs: [
      {
        question: 'Um operador de pátio consegue ver a Auditoria?',
        answer: 'Não, se você aplicar o perfil "Operador de Pátio" ou desmarcar Auditoria nas Configurações daquele dispositivo.'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'enableOperatorLogin',
        label: 'Rastreamento por Operador (PIN)',
        description: 'Identifica individualmente quem operou o sistema em cada ação.'
      }
    ],
    keywords: ['auditoria', 'seguranca', 'integridade', 'conferencia', 'rastreio', 'logs']
  },
  {
    id: 'settings',
    title: 'Configurações, Tarifas e Módulos',
    shortTitle: 'Configurações',
    group: 'operations_admin',
    tagline: 'Tabela de preços, chave PIX, operadores, ativação modular por aparelho e backup completo.',
    overview:
      'Em Configurações você molda o sistema ao jeito do seu estacionamento: define preços por bicicleta/moto ou por hora, cadastra operadores e chave PIX, liga ou desliga cada módulo individualmente neste aparelho (protegido por PIN) e faz backup ou restauração completa dos dados.',
    illustrationKey: 'settings',
    illustrationCaption: 'Central de personalização: chaves de módulos, tarifas, segurança por PIN e backup na nuvem.',
    configKey: 'settings',
    steps: [
      {
        title: 'Configure Preços, Tolerância e Chave PIX',
        summary: 'Ajuste os valores de diária ou cobrança por hora, taxa de cartão perdido e dados do estabelecimento.',
        details: [
          'Informe sua Chave PIX e nome do recebedor para que o QR Code PIX Dinâmico funcione no check-out e na loja.',
          'Altere o total de vagas conforme o espaço físico do seu pátio.'
        ]
      },
      {
        title: 'Habilite ou desabilite Módulos neste aparelho',
        summary: 'Desbloqueie com o PIN administrativo (padrão inicial: 1234) para personalizar este celular ou computador.',
        details: [
          'Escolha um perfil pronto (Administrador Completo, Operador de Pátio ou Caixa) ou marque/desmarque módulo por módulo.',
          'Ative recursos modernos sob demanda: Módulo Financeiro, Vagas Alugadas, Livro Caixa Avançado, QR Code, WhatsApp, Modo Escuro e Atalhos de Teclado.',
          'Altere o PIN administrativo para impedir que funcionários mudem as permissões.'
        ]
      },
      {
        title: 'Cadastre Operadores e faça Backup regularmente',
        summary: 'Mantenha cópia de segurança dos seus dados e controle quem usa o caixa.',
        details: [
          'Adicione cada funcionário na lista de Operadores.',
          'Exporte o arquivo de backup JSON periodicamente; com "Restauração Completa" habilitada, você também consegue restaurar um backup quando precisar.'
        ]
      }
    ],
    tips: [
      'As configurações de módulos são salvas por aparelho: você pode deixar o Financeiro e Relatórios ligados apenas no seu celular/PC e ocultos no tablet do pátio.',
      'Troque o PIN padrão (1234) logo no primeiro dia de uso.'
    ],
    faqs: [
      {
        question: 'Se eu desativar um módulo, eu perco os dados dele?',
        answer: 'Nunca! Desativar um módulo apenas oculta a tela ou o recurso naquele aparelho. Todos os dados continuam salvos com segurança no banco de dados.'
      },
      {
        question: 'Esqueci onde ativar o Modo Escuro ou o Módulo Financeiro.',
        answer: 'Ambos ficam em Configurações -> Módulos e Recursos do Dispositivo (após digitar o PIN administrativo).'
      }
    ],
    relatedFeatures: [
      {
        configKey: 'enableDarkMode',
        label: 'Modo Escuro (Dark Mode)',
        description: 'Exibe o botão de alternar tema claro/escuro no topo.'
      },
      {
        configKey: 'enableFullBackupRestore',
        label: 'Restauração Completa de Backup',
        description: 'Habilita restaurar um arquivo JSON de backup direto no sistema.'
      },
      {
        configKey: 'enableOfflineQueue',
        label: 'Modo Offline-First',
        description: 'Guarda operações localmente se a internet cair e sincroniza depois.'
      }
    ],
    keywords: ['configuracoes', 'modulos', 'pin', 'precos', 'tarifa', 'pix', 'operadores', 'backup', 'modo escuro', 'habilitar', 'desabilitar']
  }
];

export function getGuideModuleById(id: string): GuideModuleDef {
  return GUIDE_MODULES.find(m => m.id === id) || GUIDE_MODULES[0];
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function searchGuideModules(query: string): GuideModuleDef[] {
  const q = normalizeText(query.trim());
  if (!q) return GUIDE_MODULES;
  const terms = q.split(/\s+/).filter(Boolean);

  return GUIDE_MODULES.filter(mod => {
    const haystack = normalizeText(
      [
        mod.title,
        mod.shortTitle,
        mod.tagline,
        mod.overview,
        ...mod.keywords,
        ...mod.steps.flatMap(s => [s.title, s.summary, ...s.details, s.example || '']),
        ...mod.tips,
        ...mod.faqs.flatMap(f => [f.question, f.answer]),
        ...mod.relatedFeatures.flatMap(rf => [rf.label, rf.description])
      ].join(' ')
    );
    return terms.every(term => haystack.includes(term));
  });
}

export function resolveGuideModuleLiveStatus(
  moduleDef: GuideModuleDef,
  ctx: GuideLiveContext
): GuideModuleLiveStatus {
  const { deviceConfig } = ctx;
  let isModuleEnabled = true;

  if (moduleDef.configKey) {
    if (moduleDef.requiresExplicitEnable) {
      isModuleEnabled = deviceConfig[moduleDef.configKey] === true;
    } else if (moduleDef.id === 'settings') {
      isModuleEnabled = true;
    } else {
      isModuleEnabled = deviceConfig[moduleDef.configKey] !== false;
    }
  }

  const optionalFeatures = moduleDef.relatedFeatures.map(rf => ({
    key: String(rf.configKey),
    label: rf.label,
    description: rf.description,
    enabled: deviceConfig[rf.configKey] === true
  }));

  const checklist: GuideChecklistItem[] = [];
  const liveHighlights: { label: string; value: string }[] = [];

  switch (moduleDef.id) {
    case 'finance': {
      const companyAccounts = ctx.financialAccounts.filter(a => a.scope === 'company');
      const personalAccounts = ctx.financialAccounts.filter(a => a.scope === 'personal');

      checklist.push(
        {
          id: 'fin_enabled',
          label: 'Módulo Financeiro habilitado neste aparelho',
          done: deviceConfig.enableFinanceModule === true,
          detail: deviceConfig.enableFinanceModule
            ? 'Ativo e visível no menu lateral.'
            : 'Desativado — ative em Configurações para começar a usar.'
        },
        {
          id: 'fin_accounts',
          label: 'Contas e bancos cadastrados',
          done: ctx.financialAccounts.length > 0,
          detail:
            ctx.financialAccounts.length > 0
              ? `${ctx.financialAccounts.length} conta(s): ${ctx.financialAccounts
                  .slice(0, 3)
                  .map(a => a.name)
                  .join(', ')}${ctx.financialAccounts.length > 3 ? '...' : ''}`
              : 'Nenhuma conta cadastrada ainda. Crie em "Contas e Pessoas".'
        },
        {
          id: 'fin_owners',
          label: 'Titulares Particulares identificados (ex.: Dono, Esposa)',
          done: ctx.financialOwners.length > 0,
          detail:
            ctx.financialOwners.length > 0
              ? `${ctx.financialOwners.length} titular(es): ${ctx.financialOwners
                  .slice(0, 4)
                  .map(o => o.name)
                  .join(', ')}`
              : 'Nenhum titular cadastrado ainda. Cadastre em "Contas e Pessoas" para separar gastos pessoais.'
        },
        {
          id: 'fin_categories',
          label: 'Categorias personalizadas criadas',
          done: ctx.customCategoriesNames.length > 0,
          detail:
            ctx.customCategoriesNames.length > 0
              ? `${ctx.customCategoriesNames.length} personalizada(s) (${ctx.customCategoriesNames
                  .slice(0, 3)
                  .join(', ')}) + categorias padrão ativas (${ctx.effectiveCategoriesCount} no total).`
              : `${ctx.effectiveCategoriesCount} categorias padrão prontas para uso. Você pode criar, editar ou apagar na aba "Categorias".`
        },
        {
          id: 'fin_entries',
          label: 'Primeiro lançamento financeiro registrado',
          done: ctx.financialEntriesCount > 0,
          detail:
            ctx.financialEntriesCount > 0
              ? `${ctx.financialEntriesCount} lançamento(s) registrado(s) no extrato financeiro.`
              : 'Nenhum lançamento ainda. Use a aba "Lançamentos" para registrar despesas, receitas ou depósitos.'
        },
        {
          id: 'fin_payables',
          label: 'Contas a Pagar acompanhadas',
          done: ctx.financialPayablesCount > 0,
          detail:
            ctx.financialPayablesCount > 0
              ? `${ctx.pendingPayablesCount} em aberto (${ctx.overduePayablesCount} vencida(s)) de ${ctx.financialPayablesCount} cadastrada(s).`
              : 'Cadastre aluguéis, luz, internet ou boletos pessoais na aba "Contas a Pagar".'
        }
      );

      liveHighlights.push(
        { label: 'Contas cadastradas', value: `${companyAccounts.length} empresa · ${personalAccounts.length} particular` },
        { label: 'Titulares particulares', value: ctx.financialOwners.length > 0 ? ctx.financialOwners.map(o => o.name).join(', ') : 'Nenhum ainda' },
        { label: 'Categorias ativas', value: `${ctx.effectiveCategoriesCount} disponíveis` },
        { label: 'Contas a pagar em aberto', value: `${ctx.pendingPayablesCount}` }
      );
      break;
    }

    case 'cashbook': {
      const activeAddons = optionalFeatures.filter(f => f.enabled).length;
      checklist.push(
        {
          id: 'cb_tx',
          label: 'Movimentações registradas no Livro Caixa',
          done: ctx.transactionsCount > 0,
          detail:
            ctx.transactionsCount > 0
              ? `${ctx.transactionsCount} transação(ões) no histórico operacional.`
              : 'As entradas aparecem automaticamente conforme você finaliza saídas e vendas.'
        },
        {
          id: 'cb_addons',
          label: 'Módulos avançados do Livro Caixa configurados',
          done: activeAddons > 0,
          detail:
            activeAddons > 0
              ? `${activeAddons} de ${optionalFeatures.length} recurso(s) avançado(s) ativo(s).`
              : 'Você pode ativar Gaveta, Extrato Inteligente, Fiado Avançado e Analítico em Configurações.'
        }
      );
      liveHighlights.push(
        { label: 'Transações registradas', value: `${ctx.transactionsCount}` },
        { label: 'Módulos avançados ativos', value: `${activeAddons} de ${optionalFeatures.length}` }
      );
      break;
    }

    case 'shifts': {
      checklist.push(
        {
          id: 'sh_open',
          label: 'Turno aberto neste momento',
          done: Boolean(ctx.openShiftOperator),
          detail: ctx.openShiftOperator
            ? `Turno ativo operado por ${ctx.openShiftOperator}.`
            : 'Nenhum turno aberto agora. Abra um turno no início do expediente.'
        },
        {
          id: 'sh_ops',
          label: 'Operadores cadastrados',
          done: ctx.operatorsCount > 0,
          detail:
            ctx.operatorsCount > 0
              ? `${ctx.operatorsCount} operador(es) cadastrado(s) em Configurações.`
              : 'Cadastre seus operadores em Configurações para agilizar a abertura de turno.'
        }
      );
      liveHighlights.push(
        { label: 'Turno atual', value: ctx.openShiftOperator ? `Aberto (${ctx.openShiftOperator})` : 'Fechado' },
        { label: 'Turnos registrados', value: `${ctx.shiftsCount}` }
      );
      break;
    }

    case 'dashboard':
    case 'active':
    case 'spots':
    case 'conference':
    case 'stored': {
      checklist.push(
        {
          id: 'patio_pricing',
          label: 'Tabela de preços definida',
          done: (ctx.pricing?.bicycle || 0) > 0 || (ctx.pricing?.motorcycle || 0) > 0,
          detail: `Diária Bike: R$ ${(ctx.pricing?.bicycle ?? 0).toFixed(2).replace('.', ',')} · Moto: R$ ${(ctx.pricing?.motorcycle ?? 0).toFixed(2).replace('.', ',')}`
        },
        {
          id: 'patio_active',
          label: 'Operação de pátio em uso',
          done: ctx.activeVehiclesCount > 0 || ctx.completedVehiclesCount > 0,
          detail: `${ctx.activeVehiclesCount} veículo(s) estacionado(s) agora · ${ctx.storedVehiclesCount} em depósito (30+ dias).`
        }
      );
      liveHighlights.push(
        { label: 'No pátio agora', value: `${ctx.activeVehiclesCount}` },
        { label: 'Em depósito (30+ dias)', value: `${ctx.storedVehiclesCount}` },
        { label: 'Saídas concluídas', value: `${ctx.completedVehiclesCount}` }
      );
      break;
    }

    case 'cards': {
      checklist.push({
        id: 'cards_reg',
        label: 'Cartões de clientes cadastrados',
        done: ctx.customerCardsCount > 0,
        detail:
          ctx.customerCardsCount > 0
            ? `${ctx.customerCardsCount} cartão(ões) cadastrado(s).`
            : 'Nenhum cartão cadastrado ainda. Crie o primeiro para clientes frequentes.'
      });
      liveHighlights.push({ label: 'Cartões cadastrados', value: `${ctx.customerCardsCount}` });
      break;
    }

    case 'rentals': {
      checklist.push(
        {
          id: 'rent_enabled',
          label: 'Módulo Vagas Alugadas habilitado',
          done: deviceConfig.enableSpotRentals === true,
          detail: deviceConfig.enableSpotRentals
            ? 'Ativo no menu e integrado à Grade Visual.'
            : 'Desativado — ative em Configurações para gerenciar contratos de vagas.'
        },
        {
          id: 'rent_active',
          label: 'Contratos de aluguel cadastrados',
          done: ctx.activeRentalsCount > 0,
          detail:
            ctx.activeRentalsCount > 0
              ? `${ctx.activeRentalsCount} contrato(s) ativo(s).`
              : 'Nenhum contrato cadastrado ainda.'
        }
      );
      liveHighlights.push({ label: 'Contratos cadastrados', value: `${ctx.activeRentalsCount}` });
      break;
    }

    case 'store': {
      checklist.push(
        {
          id: 'store_prods',
          label: 'Produtos cadastrados na Loja',
          done: ctx.productsCount > 0,
          detail:
            ctx.productsCount > 0
              ? `${ctx.productsCount} produto(s) no catálogo (${ctx.lowStockProductsCount} com estoque baixo).`
              : 'Cadastre bebidas ou acessórios para vender junto com o estacionamento.'
        }
      );
      liveHighlights.push(
        { label: 'Produtos cadastrados', value: `${ctx.productsCount}` },
        { label: 'Estoque baixo', value: `${ctx.lowStockProductsCount}` }
      );
      break;
    }

    case 'history':
    case 'reports':
    case 'audit': {
      checklist.push({
        id: 'hist_data',
        label: 'Base de dados pronta para análise',
        done: ctx.completedVehiclesCount > 0 || ctx.transactionsCount > 0,
        detail: `${ctx.completedVehiclesCount} saída(s) finalizada(s) e ${ctx.transactionsCount} transação(ões) registradas.`
      });
      liveHighlights.push(
        { label: 'Saídas no histórico', value: `${ctx.completedVehiclesCount}` },
        { label: 'Transações auditáveis', value: `${ctx.transactionsCount}` }
      );
      break;
    }

    case 'settings': {
      const enabledOptionalCount = Object.entries(deviceConfig).filter(
        ([k, v]) => k.startsWith('enable') && v === true
      ).length;
      checklist.push(
        {
          id: 'set_ops',
          label: 'Equipe de operadores cadastrada',
          done: ctx.operatorsCount > 0,
          detail: `${ctx.operatorsCount} operador(es) cadastrado(s).`
        },
        {
          id: 'set_pix',
          label: 'Chave PIX preenchida nas configurações',
          done: Boolean(ctx.pricing?.pixKey && ctx.pricing.pixKey.trim().length > 0),
          detail: ctx.pricing?.pixKey
            ? 'Chave PIX configurada e pronta para cobranças.'
            : 'Preencha sua chave PIX em Configurações se quiser usar QR Code PIX Dinâmico.'
        }
      );
      liveHighlights.push(
        { label: 'Recursos opcionais ligados', value: `${enabledOptionalCount}` },
        { label: 'Operadores cadastrados', value: `${ctx.operatorsCount}` }
      );
      break;
    }
  }

  return {
    isModuleEnabled,
    statusLabel: isModuleEnabled ? 'Ativo neste aparelho' : 'Desativado em Configurações',
    optionalFeatures,
    checklist,
    liveHighlights
  };
}
