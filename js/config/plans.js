// js/config/plans.js
// Configuração comercial centralizada dos planos do Salão Emerald.
// Fonte única de verdade para a página de planos, signup e futura integração de checkout.
// Alterar preços aqui reflete em todos os pontos que importam este módulo.

export const PLANS = [
  {
    id: 'essencial',
    name: 'Essencial',
    tagline: 'Para organizar a rotina do seu salão.',
    featured: true,
    featuredLabel: 'Ideal para começar',
    professionalsLimit: 2,
    clientsLimit: 200,
    cta: 'Começar com o Essencial',
    prices: {
      monthly: 29.90,
      quarterly: 84.90,
      semiannual: 164.90,
      yearly: 315.90,
    },
    features: [
      'Agenda de agendamentos',
      'Link público para agendamento online',
      'Cadastro de clientes',
      'Cadastro de profissionais',
      'Cadastro de serviços',
      'Painel administrativo',
      'Organização de horários',
    ],
    details: {
      forWho: 'Salões que estão começando a organizar a gestão ou querem substituir controles manuais por uma agenda digital.',
      included: [
        'Agenda diária e semanal de agendamentos',
        'Link público para o cliente agendar sozinho',
        'Cadastro de clientes com histórico',
        'Cadastro de profissionais',
        'Cadastro de serviços com duração e preço',
        'Painel administrativo com visão geral do dia',
        'Confirmação de agendamentos com envio de WhatsApp',
      ],
      limits: 'Até 2 profissionais ativos. Serviços e clientes com limite alto, adequado para operação real.',
      benefits: [
        'Reduza faltas e conflitos de horário.',
        'Concentre a rotina do salão em uma única tela.',
        'Compartilhe um link e deixe o cliente agendar no próprio celular.',
      ],
      conditions: 'Cobrança recorrente. Você pode alterar o ciclo ou cancelar a qualquer momento.',
    },
  },
  {
    id: 'profissional',
    name: 'Profissional',
    tagline: 'Para salões que já têm uma rotina de atendimento.',
    featured: false,
    professionalsLimit: 5,
    clientsLimit: 1000,
    cta: 'Escolher Profissional',
    prices: {
      monthly: 59.90,
      quarterly: 169.90,
      semiannual: 329.90,
      yearly: 629.90,
    },
    features: [
      'Tudo do Essencial',
      'Atendimentos e comandas',
      'Gestão de caixa',
      'Controle de comissões',
      'Relatórios operacionais',
      'Acompanhamento do movimento',
    ],
    details: {
      forWho: 'Salões com rotina de atendimento e que precisam acompanhar atendimentos, comandas e resultados.',
      included: [
        'Todos os recursos do Essencial',
        'Comandas com transferência automática de serviços do agendamento',
        'Gestão de caixa (abertura, sangria, suprimento, fechamento)',
        'Comissões por profissional com cálculo detalhado',
        'Relatórios operacionais (atendimentos, ticket médio, top serviços)',
        'Acompanhamento de movimento diário e mensal',
        'Modo Operacional para tela compartilhada',
        'Aniversariantes do dia',
      ],
      limits: 'Até 5 profissionais ativos. Clientes e serviços com limite ampliado.',
      benefits: [
        'Enxergue o que realmente está sendo atendido e pago.',
        'Reduza erros em comissões com cálculo automático.',
        'Deixe a equipe acompanhar o dia em uma tela compartilhada.',
      ],
      conditions: 'Cobrança recorrente. Você pode alterar o ciclo ou cancelar a qualquer momento.',
    },
  },
  {
    id: 'gestao',
    name: 'Gestão',
    tagline: 'Para acompanhar o negócio de perto.',
    featured: false,
    professionalsLimit: 10,
    clientsLimit: 5000,
    cta: 'Conhecer o Gestão',
    prices: {
      monthly: 79.90,
      quarterly: 224.90,
      semiannual: 439.90,
      yearly: 839.90,
    },
    features: [
      'Tudo do Profissional',
      'Relatórios gerenciais ampliados',
      'Evolução mensal e comparativos',
      'Exportação em TXT e PDF',
      'Ocultação de valores financeiros',
      'Visão ampliada da operação',
    ],
    details: {
      forWho: 'Estabelecimentos que desejam uma visão mais ampla do negócio e acompanhar indicadores com mais profundidade.',
      included: [
        'Todos os recursos do Profissional',
        'Relatórios gerenciais com filtros por período, serviço e profissional',
        'Gráficos de evolução mensal e comparativos',
        'Extrato financeiro por dia, com entradas e saídas',
        'Exportação de relatórios em TXT e PDF',
        'Ocultação de valores financeiros na interface (modo privacidade)',
        'Modo Operacional em tela cheia com atualização em tempo real',
        'Acompanhamento de clientes novos versus recorrentes',
      ],
      limits: 'Até 10 profissionais ativos. Base ampliada de clientes.',
      benefits: [
        'Enxergue tendências, não apenas o dia de hoje.',
        'Compartilhe relatórios com contador ou sócio em PDF.',
        'Utilize a plataforma em ambientes compartilhados sem expor valores.',
      ],
      conditions: 'Cobrança recorrente. Você pode alterar o ciclo ou cancelar a qualquer momento.',
    },
  },
];

export const CYCLES = [
  { id: 'monthly',    label: 'Mensal',     period: 'mês',      months: 1 },
  { id: 'quarterly',  label: 'Trimestral', period: 'trimestre',months: 3 },
  { id: 'semiannual', label: 'Semestral',  period: 'semestre', months: 6 },
  { id: 'yearly',     label: 'Anual',      period: 'ano',      months: 12, highlight: 'Melhor valor' },
];

export const FAQ = [
  {
    q: 'Como funciona o teste gratuito?',
    a: 'Você pode experimentar o Salão Emerald por 72 horas, sem cartão de crédito. Durante o teste é possível cadastrar até 1 profissional e 5 clientes, criar serviços ilimitados e usar todos os recursos da plataforma.'
  },
  {
    q: 'Posso mudar de plano depois?',
    a: 'Sim. Você poderá escolher outro plano ou ciclo a qualquer momento nas configurações da sua conta.'
  },
  {
    q: 'Como funciona a renovação?',
    a: 'A assinatura é renovada automaticamente ao final de cada ciclo (mensal, trimestral, semestral ou anual). Você receberá um aviso antes da próxima cobrança.'
  },
  {
    q: 'Posso cancelar minha assinatura?',
    a: 'Sim. Você pode cancelar a qualquer momento. O acesso permanece até o final do ciclo já pago.'
  },
  {
    q: 'O pagamento é seguro?',
    a: 'Sim. O processamento de pagamentos é feito por parceiro especializado em cobrança recorrente, com criptografia de ponta a ponta. A integração está em fase final de homologação.'
  },
  {
    q: 'Qual é a diferença entre as periodicidades?',
    a: 'Os ciclos mais longos têm desconto sobre o valor mensal. O valor exibido no card é o total cobrado no período escolhido. No ciclo anual, por exemplo, você paga uma vez por ano com desconto.'
  },
  {
    q: 'Preciso instalar algum programa?',
    a: 'Não. O Salão Emerald funciona direto no navegador, em computadores, tablets e celulares.'
  },
  {
    q: 'Posso acessar pelo celular?',
    a: 'Sim. A plataforma é responsiva e foi projetada para uso em telas de todos os tamanhos.'
  },
  {
    q: 'O que acontece se meu pagamento não for aprovado?',
    a: 'Você será notificado e poderá tentar novamente com outro método. Seus dados permanecem preservados.'
  },
];

// Helpers
export function getPlanById(id) {
  return PLANS.find(p => p.id === id) || PLANS[0];
}
export function getCycleById(id) {
  return CYCLES.find(c => c.id === id) || CYCLES[0];
}
export function getTotal(plan, cycle) {
  return Number(plan.prices[cycle.id] || plan.prices.monthly || 0);
}
export function getEquivalentMonthly(plan, cycle) {
  const months = cycle.months || 1;
  return getTotal(plan, cycle) / months;
}
export function getSavings(plan, cycle) {
  const monthlyTotal = plan.prices.monthly * cycle.months;
  return Math.max(0, monthlyTotal - getTotal(plan, cycle));
}
export function getSavingsPct(plan, cycle) {
  const monthlyTotal = plan.prices.monthly * cycle.months;
  if (!monthlyTotal) return 0;
  return Math.round(((monthlyTotal - getTotal(plan, cycle)) / monthlyTotal) * 100);
}