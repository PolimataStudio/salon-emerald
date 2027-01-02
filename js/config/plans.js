// js/config/plans.js
// Configuração comercial centralizada. Fonte única de verdade.
// Pagamento novo: Kiwify (js/config/kiwify-plans.js).
// PayPal removido deste arquivo — assinaturas legadas usam o histórico no banco.

export const PRODUCT_NAME = 'Emerald Salon — Plataforma de Gestão para Salões de Beleza';

export const PLANS = [
  {
    id: 'essencial', name: 'Essencial',
    tagline: 'Para organizar a rotina do seu salão.',
    featured: true, featuredLabel: 'Ideal para começar',
    professionalsLimit: 2,
    cta: 'Começar com o Essencial',
    amounts: {
      monthly:    29.90,
      quarterly:  84.90,
      semiannual: 164.90,
      yearly:     315.90,
    },
    features: [
      'Agenda de agendamentos',
      'Link público para agendamento online',
      'Cadastro de clientes',
      'Cadastro de profissionais',
      'Cadastro de serviços',
      'Painel administrativo',
    ],
    details: {
      forWho: 'Salões que estão começando a organizar a gestão ou querem substituir controles manuais por uma agenda digital.',
      included: [
        'Agenda diária e semanal',
        'Link público para agendamento',
        'Cadastro de clientes e profissionais',
        'Cadastro de serviços com duração e preço',
        'Painel administrativo com visão do dia',
      ],
      limits: 'Até 2 profissionais ativos.',
      benefits: [
        'Reduza faltas e conflitos de horário.',
        'Concentre a rotina em uma única tela.',
        'Compartilhe um link e deixe o cliente agendar no próprio celular.',
      ],
    },
  },
  {
    id: 'profissional', name: 'Profissional',
    tagline: 'Para salões com rotina de atendimento.',
    featured: false,
    professionalsLimit: 5,
    cta: 'Escolher Profissional',
    amounts: {
      monthly:    59.90,
      quarterly:  169.90,
      semiannual: 329.90,
      yearly:     629.90,
    },
    features: [
      'Tudo do Essencial',
      'Atendimentos e comandas',
      'Gestão de caixa',
      'Controle de comissões',
      'Relatórios operacionais',
      'Modo Operacional para tela compartilhada',
    ],
    details: {
      forWho: 'Salões com rotina de atendimento e que precisam acompanhar comandas e resultados.',
      included: [
        'Todos os recursos do Essencial',
        'Comandas com transferência automática de serviços do agendamento',
        'Gestão de caixa (abertura, sangria, suprimento, fechamento)',
        'Comissões por profissional',
        'Relatórios operacionais',
        'Modo Operacional e aniversariantes',
      ],
      limits: 'Até 5 profissionais ativos.',
      benefits: [
        'Enxergue o que está sendo atendido e pago.',
        'Reduza erros em comissões com cálculo automático.',
        'Deixe a equipe acompanhar o dia em uma tela compartilhada.',
      ],
    },
  },
  {
    id: 'gestao', name: 'Gestão',
    tagline: 'Para acompanhar o negócio de perto.',
    featured: false,
    professionalsLimit: 10,
    cta: 'Conhecer o Gestão',
    amounts: {
      monthly:    79.90,
      quarterly:  224.90,
      semiannual: 439.90,
      yearly:     839.90,
    },
    features: [
      'Tudo do Profissional',
      'Relatórios gerenciais com filtros',
      'Gráficos de evolução mensal',
      'Extrato financeiro por dia',
      'Exportação em TXT e PDF',
      'Ocultação de valores financeiros',
    ],
    details: {
      forWho: 'Estabelecimentos que desejam visão mais ampla do negócio e acompanhar indicadores.',
      included: [
        'Todos os recursos do Profissional',
        'Relatórios gerenciais com filtros por período, serviço e profissional',
        'Gráficos de evolução mensal',
        'Extrato financeiro por dia',
        'Exportação em TXT e PDF',
        'Ocultação de valores (modo privacidade)',
      ],
      limits: 'Até 10 profissionais ativos.',
      benefits: [
        'Enxergue tendências, não apenas o dia de hoje.',
        'Compartilhe relatórios com contador ou sócio em PDF.',
        'Utilize a plataforma em ambientes compartilhados sem expor valores.',
      ],
    },
  },
];

export const CYCLES = [
  { id: 'monthly',    label: 'Mensal',     months: 1,  period: 'mês' },
  { id: 'quarterly',  label: 'Trimestral', months: 3,  period: 'trimestre' },
  { id: 'semiannual', label: 'Semestral',  months: 6,  period: 'semestre' },
  { id: 'yearly',     label: 'Anual',      months: 12, period: 'ano', highlight: 'Melhor valor' },
];

export const FAQ = [
  { q: 'Como funciona o teste gratuito?',
    a: 'Você pode experimentar o Emerald Salon por 72 horas, sem cartão de crédito. Durante o teste é possível cadastrar até 1 profissional e 5 clientes, criar serviços ilimitados e usar todos os recursos.' },
  { q: 'Posso mudar de plano depois?',
    a: 'Sim. Você pode alterar o plano ou o ciclo a qualquer momento na área "Minha assinatura", dentro das configurações.' },
  { q: 'Como funciona a renovação?',
    a: 'A assinatura é renovada automaticamente ao final de cada ciclo (mensal, trimestral, semestral ou anual). Você receberá um aviso antes da próxima cobrança.' },
  { q: 'Posso cancelar minha assinatura?',
    a: 'Sim. Você pode cancelar a qualquer momento em "Minha assinatura". O acesso permanece até o final do ciclo já pago.' },
  { q: 'O pagamento é seguro?',
    a: 'Sim. O processamento é feito pela Kiwify, com criptografia de ponta a ponta. O Emerald Salon nunca armazena dados do seu cartão.' },
  { q: 'Qual é a diferença entre as periodicidades?',
    a: 'Os ciclos mais longos têm desconto sobre o valor mensal. O valor exibido no card é o total cobrado no período escolhido.' },
  { q: 'Preciso instalar algum programa?',
    a: 'Não. O Emerald Salon funciona direto no navegador, em computadores, tablets e celulares.' },
  { q: 'Posso acessar pelo celular?',
    a: 'Sim. A plataforma é responsiva e funciona em telas de todos os tamanhos.' },
  { q: 'O que acontece se meu pagamento não for aprovado?',
    a: 'Você será notificado por e-mail e poderá tentar novamente com outro método. Seus dados permanecem preservados.' },
];

// Helpers
export function getPlanById(id) { return PLANS.find(p => p.id === id) || PLANS[0]; }
export function getCycleById(id) { return CYCLES.find(c => c.id === id) || CYCLES[0]; }
export function getTotal(plan, cycle) { return Number(plan.amounts[cycle.id]); }
export function getEquivalentMonthly(plan, cycle) { return getTotal(plan, cycle) / cycle.months; }
export function getSavings(plan, cycle) {
  const monthlyTotal = plan.amounts.monthly * cycle.months;
  return Math.max(0, monthlyTotal - getTotal(plan, cycle));
}
export function getSavingsPct(plan, cycle) {
  const monthlyTotal = plan.amounts.monthly * cycle.months;
  return monthlyTotal ? Math.round(((monthlyTotal - getTotal(plan, cycle)) / monthlyTotal) * 100) : 0;
}