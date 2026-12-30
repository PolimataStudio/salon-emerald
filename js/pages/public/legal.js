// js/pages/public/legal.js
// Documentos legais: Termos de Uso e Política de Privacidade.
// Conteúdo redigido para SaaS brasileiro (LGPD · CDC · Marco Civil).
// Campos entre colchetes [ ] devem ser preenchidos pelo proprietário antes de publicar.

import { h, mount } from '../../utils/dom.js';
import { renderPublicFooter } from '../../components/footer.js';

const VERSION = '1.0.0';
const UPDATED_AT = '30 de dezembro de 2026';

function header() {
  return h('header', { class: 'pub-header' },
    h('a', { class: 'pub-header__brand', href: '#/' },
      h('img', { src: './assets/logo/salon-emerald.svg', alt: '' }),
      h('strong', {}, 'Emerald Salon')
    ),
    h('nav', { class: 'pub-nav', 'aria-label': 'Principal' },
      h('a', { href: '#/planos' }, 'Planos'),
      h('a', { href: '#/entrar' }, 'Entrar')
    )
  );
}

// ==================== TERMOS DE USO ====================
const TERMS_SECTIONS = [
  {
    title: '1. Aceitação destes Termos',
    body: [
      'Estes Termos de Uso ("Termos") regulam o acesso e a utilização da plataforma Emerald Salon ("Plataforma"), oferecida por [RAZÃO SOCIAL], inscrita no CNPJ [CNPJ], com sede em [ENDEREÇO] ("Emerald Salon", "nós").',
      'Ao criar uma conta, acessar ou utilizar a Plataforma, o usuário ("Cliente" ou "Titular da conta") declara que leu, compreendeu e concorda integralmente com estes Termos e com a Política de Privacidade. Caso não concorde, não utilize a Plataforma.',
      'Se o Cliente contrata em nome de um estabelecimento (salão de beleza, barbearia ou similar), declara possuir poderes para vincular esse estabelecimento a estes Termos.'
    ],
  },
  {
    title: '2. Objeto e descrição do serviço',
    body: [
      'O Emerald Salon é uma plataforma de gestão para salões de beleza e estabelecimentos similares, oferecida no modelo SaaS (Software as a Service), com acesso via navegador.',
      'A Plataforma disponibiliza recursos como agenda, cadastro de clientes, profissionais e serviços, agendamento público, controle de atendimentos e comandas, caixa, comissões, relatórios, personalização visual e demais funcionalidades descritas no plano contratado.',
      'Funcionalidades específicas podem variar conforme o plano e podem ser adicionadas, alteradas ou descontinuadas ao longo do tempo, respeitada a legislação aplicável.'
    ],
  },
  {
    title: '3. Cadastro e conta',
    body: [
      'Para utilizar a Plataforma, o Cliente deve criar uma conta, fornecendo informações verdadeiras, atuais e completas.',
      'O Cliente é responsável pela veracidade dos dados cadastrais e pela segurança de suas credenciais de acesso, comprometendo-se a não compartilhá-las.',
      'A conta é pessoal e intransferível. Atividades realizadas com as credenciais do Cliente são de sua responsabilidade, salvo comprovada falha de segurança da Plataforma.',
      'O Cliente deve comunicar imediatamente o Emerald Salon em caso de suspeita de uso indevido da conta pelo e-mail [E-MAIL DE PRIVACIDADE].'
    ],
  },
  {
    title: '4. Período de teste gratuito',
    body: [
      'O Emerald Salon pode oferecer um período de teste gratuito de 72 (setenta e duas) horas, com recursos e limites específicos informados na contratação.',
      'Durante o teste, o Cliente pode cadastrar até 1 (um) profissional ativo e 5 (cinco) clientes ativos, sem limite de serviços cadastrados.',
      'O período de teste não gera cobrança. Ao final, o acesso aos recursos pagos é suspenso até a contratação de um plano, preservando-se os dados inseridos conforme a Política de Privacidade.',
      'O teste gratuito não é renovável automaticamente e pode ser limitado a um único por estabelecimento.'
    ],
  },
  {
    title: '5. Planos, pagamento e renovação',
    body: [
      'A contratação de plano pago ocorre por meio de assinatura com cobrança recorrente, nas periodicidades oferecidas na página de Planos (mensal, trimestral, semestral ou anual).',
      'Os valores, periodicidades e recursos aplicáveis são os exibidos no momento da contratação.',
      'O pagamento é processado por parceiro especializado (atualmente PayPal). O Emerald Salon não armazena dados completos de cartão de crédito.',
      'A assinatura é renovada automaticamente ao final de cada ciclo contratado, salvo cancelamento prévio pelo Cliente.',
      'A falha de pagamento pode levar à suspensão do acesso após o período de tolerância definido pelo Emerald Salon, sem exclusão imediata dos dados.'
    ],
  },
  {
    title: '6. Cancelamento',
    body: [
      'O Cliente pode cancelar a assinatura a qualquer momento na área "Minha assinatura" no painel.',
      'O cancelamento interrompe a renovação automática. O acesso aos recursos pagos permanece até o final do ciclo já quitado.',
      'Não há reembolso proporcional por período não utilizado, salvo disposição em contrário na legislação consumerista aplicável ou política comercial expressa.'
    ],
  },
  {
    title: '7. Obrigações do Cliente',
    body: [
      'Utilizar a Plataforma conforme a lei, a moral, os bons costumes e estes Termos.',
      'Fornecer informações verdadeiras e manter atualizados os dados de contato.',
      'Responsabilizar-se pelos dados de seus próprios clientes finais inseridos na Plataforma, observando a legislação aplicável, em especial a LGPD.',
      'Não utilizar a Plataforma para fins ilícitos, abusivos ou que violem direitos de terceiros.',
      'Não tentar burlar limites de planos, explorar falhas de segurança ou interferir no funcionamento da Plataforma.'
    ],
  },
  {
    title: '8. Uso aceitável',
    body: [
      'É vedado ao Cliente: (i) fazer engenharia reversa, descompilar ou tentar extrair o código-fonte da Plataforma; (ii) utilizar meios automatizados para acessar, sobrecarregar ou contornar limites; (iii) compartilhar credenciais; (iv) revender o acesso sem autorização escrita; (v) enviar conteúdo ilegal, ofensivo, discriminatório ou que viole direitos autorais.',
      'O descumprimento autoriza o Emerald Salon a suspender ou encerrar a conta, sem prejuízo das perdas e danos cabíveis.'
    ],
  },
  {
    title: '9. Dados e conteúdo do Cliente',
    body: [
      'O Cliente mantém a titularidade sobre os dados que insere na Plataforma (incluindo dados de clientes finais, profissionais, serviços, agendamentos e comandas).',
      'O Emerald Salon trata esses dados na qualidade de operadora, seguindo instruções do Cliente e a legislação aplicável, conforme detalhado na Política de Privacidade.',
      'O Cliente declara ter base legal para o tratamento dos dados de seus clientes finais, sendo responsável por obter os consentimentos e prestar os avisos necessários.'
    ],
  },
  {
    title: '10. Propriedade intelectual',
    body: [
      'A Plataforma, sua marca, layout, código-fonte, documentação e demais elementos são de titularidade do Emerald Salon ou de seus licenciadores, protegidos pela legislação de propriedade intelectual.',
      'A contratação não transfere ao Cliente qualquer direito sobre a marca, software ou know-how do Emerald Salon, sendo concedida apenas licença de uso não exclusiva, revogável e limitada ao escopo do plano contratado.',
      'O Cliente mantém a titularidade da sua própria marca e conteúdo que envia para personalização.'
    ],
  },
  {
    title: '11. Disponibilidade, manutenção e limitação de responsabilidade',
    body: [
      'O Emerald Salon emprega esforços comercialmente razoáveis para manter a Plataforma disponível, mas não garante operação ininterrupta ou livre de erros.',
      'Poderão ocorrer interrupções para manutenção programada ou por motivos de força maior, falhas de terceiros (como provedores de infraestrutura e pagamento) ou eventos fora do controle razoável.',
      'O Emerald Salon não se responsabiliza por lucros cessantes, perda de oportunidade ou danos indiretos decorrentes do uso ou da indisponibilidade da Plataforma, ressalvadas as hipóteses legais aplicáveis.',
      'A responsabilidade total do Emerald Salon, em qualquer hipótese, limita-se ao valor efetivamente pago pelo Cliente nos 12 (doze) meses anteriores ao evento, salvo dolo ou culpa grave.'
    ],
  },
  {
    title: '12. Serviços de terceiros',
    body: [
      'A Plataforma pode integrar serviços de terceiros, como provedores de infraestrutura em nuvem, autenticação, e-mail transacional e meios de pagamento (atualmente Supabase, GitHub Pages, Static Forms e PayPal).',
      'O uso desses serviços está sujeito aos termos e políticas dos respectivos provedores, não sendo o Emerald Salon responsável por suas práticas ou falhas.'
    ],
  },
  {
    title: '13. Suspensão e encerramento',
    body: [
      'O Emerald Salon pode suspender ou encerrar a conta em caso de violação destes Termos, inadimplência, uso fraudulento ou por determinação legal.',
      'O encerramento não elimina obrigações vencidas nem impede que o Emerald Salon adote medidas cabíveis.',
      'O Cliente pode solicitar o encerramento da conta e a exclusão dos dados a qualquer momento, observados os prazos legais de guarda.'
    ],
  },
  {
    title: '14. Alterações destes Termos',
    body: [
      'O Emerald Salon pode atualizar estes Termos a qualquer momento. A versão vigente será sempre publicada nesta página, com indicação de data.',
      'Alterações relevantes serão comunicadas com antecedência razoável por e-mail ou aviso no painel. O uso contínuo da Plataforma após a entrada em vigor implica concordância com a nova versão.'
    ],
  },
  {
    title: '15. Legislação e foro',
    body: [
      'Estes Termos são regidos pelas leis da República Federativa do Brasil, em especial pelo Código Civil, Código de Defesa do Consumidor (quando aplicável), Marco Civil da Internet e Lei Geral de Proteção de Dados.',
      'Fica eleito o foro da comarca de [ENDEREÇO/CIDADE] para dirimir controvérsias, com renúncia a qualquer outro, por mais privilegiado que seja, ressalvada competência consumerista quando aplicável.'
    ],
  },
];

// ==================== POLÍTICA DE PRIVACIDADE ====================
const PRIVACY_SECTIONS = [
  {
    title: '1. Quem somos',
    body: [
      'O Emerald Salon é operado por [RAZÃO SOCIAL], CNPJ [CNPJ], com sede em [ENDEREÇO] ("nós"). Para fins da Lei Geral de Proteção de Dados (Lei 13.709/2018 — LGPD), atuamos como controlador dos dados da relação comercial com o Cliente (titular da conta) e como operador dos dados de clientes finais inseridos por esse Cliente no painel.',
      'Encarregado de Proteção de Dados (DPO): [NOME/EMAIL DO ENCARREGADO]. Canal para exercício de direitos: [E-MAIL DE PRIVACIDADE].'
    ],
  },
  {
    title: '2. Dados que coletamos',
    body: [
      'Dados cadastrais do Cliente: nome, e-mail, telefone/WhatsApp, nome do estabelecimento, cidade/estado, senha (armazenada em hash) e dados de autenticação.',
      'Dados do estabelecimento: serviços, profissionais, preços, horários, marca/logo, wallpapers, marca-d\'água, tema visual e demais informações operacionais.',
      'Dados de clientes finais: nome, telefone, e-mail, data de nascimento, observações e histórico de agendamentos — inseridos exclusivamente pelo Cliente no painel.',
      'Dados de uso: registros de acesso (data, hora, IP, navegador), eventos de sistema, logs de erro e atividade na Plataforma.',
      'Dados de pagamento: informações de transações processadas pelo PayPal; não armazenamos números completos de cartão.'
    ],
  },
  {
    title: '3. Bases legais',
    body: [
      'Execução de contrato: tratamento necessário para a prestação dos serviços contratados.',
      'Cumprimento de obrigação legal ou regulatória: quando exigido por lei.',
      'Legítimo interesse: para segurança, prevenção à fraude, melhoria do serviço e comunicações relacionadas ao produto, sempre respeitados os direitos do titular.',
      'Consentimento: para comunicações de marketing e para o envio de mensagens de WhatsApp, quando aplicável.',
      'Exercício regular de direitos: para defesa em processos administrativos ou judiciais.'
    ],
  },
  {
    title: '4. Finalidades do tratamento',
    body: [
      'Criar e gerenciar a conta do Cliente e o ambiente do estabelecimento.',
      'Disponibilizar as funcionalidades contratadas (agenda, comandas, caixa, relatórios, personalização visual etc.).',
      'Processar pagamentos, assinaturas, renovações e cancelamentos.',
      'Prestar suporte, responder solicitações e enviar comunicações transacionais.',
      'Enviar comunicações comerciais quando o titular tiver consentido.',
      'Cumprir obrigações legais e regulatórias.',
      'Prevenir fraude, garantir segurança e melhorar a experiência do produto.'
    ],
  },
  {
    title: '5. Compartilhamento',
    body: [
      'Compartilhamos dados estritamente necessários com prestadores de serviço que nos apoiam na operação, como provedores de infraestrutura em nuvem (atualmente Supabase), hospedagem estática (GitHub Pages), provedor de notificações (Static Forms) e meio de pagamento (PayPal).',
      'Esses parceiros atuam sob obrigações contratuais de confidencialidade e segurança.',
      'Não vendemos dados pessoais. Não compartilhamos dados com terceiros para fins publicitários sem consentimento.',
      'Dados de clientes finais pertencem ao Cliente e só são tratados conforme suas instruções; o Cliente é o controlador desses dados.'
    ],
  },
  {
    title: '6. Armazenamento e segurança',
    body: [
      'Utilizamos medidas técnicas e administrativas razoáveis para proteger os dados, incluindo criptografia em trânsito (HTTPS/TLS), controle de acesso por perfil, autenticação, políticas RLS (Row-Level Security) no banco de dados e registros de auditoria.',
      'Nenhum sistema é absolutamente livre de risco. Em caso de incidente de segurança relevante, comunicaremos os titulares e a ANPD nos prazos legais.'
    ],
  },
  {
    title: '7. Retenção dos dados',
    body: [
      'Os dados são mantidos enquanto durar a relação contratual e, após o término, pelo prazo necessário ao cumprimento de obrigações legais, regulatórias e ao exercício regular de direitos (em geral, até 5 anos para fins fiscais e cíveis, ou prazo superior quando exigido por lei).',
      'Após o prazo de retenção, os dados são eliminados ou anonimizados de forma irreversível.'
    ],
  },
  {
    title: '8. Direitos do titular',
    body: [
      'Nos termos da LGPD, o titular pode solicitar: confirmação da existência de tratamento; acesso aos dados; correção de dados incompletos, inexatos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos; portabilidade; informação sobre compartilhamento; e revogação do consentimento.',
      'Para exercer seus direitos, envie solicitação para [E-MAIL DE PRIVACIDADE]. Responderemos nos prazos legais.',
      'Se o titular for cliente final de um estabelecimento, a solicitação deve ser dirigida ao próprio estabelecimento (controlador), que poderá encaminhá-la ao Emerald Salon.'
    ],
  },
  {
    title: '9. Cookies e tecnologias semelhantes',
    body: [
      'Utilizamos cookies essenciais (sessão de autenticação, preferências de tema) e tecnologias similares (armazenamento local) estritamente necessários para o funcionamento da Plataforma.',
      'Cookies analíticos e de marketing só são utilizados quando o titular consente, e podem ser recusados nas configurações do navegador.'
    ],
  },
  {
    title: '10. Transferência internacional',
    body: [
      'Alguns prestadores de serviços podem processar dados em servidores fora do Brasil. Nesses casos, adotamos salvaguardas contratuais compatíveis com a LGPD para assegurar nível adequado de proteção.'
    ],
  },
  {
    title: '11. Alterações desta Política',
    body: [
      'Esta Política pode ser atualizada para refletir mudanças legais ou operacionais. A versão vigente será sempre publicada nesta página, com data de atualização.',
      'Alterações relevantes serão comunicadas com antecedência razoável.'
    ],
  },
  {
    title: '12. Contato',
    body: [
      'Dúvidas sobre privacidade e proteção de dados podem ser encaminhadas para [E-MAIL DE PRIVACIDADE] ou para o Encarregado de Proteção de Dados: [NOME/EMAIL DO ENCARREGADO].'
    ],
  },
];

// ==================== Render ====================
function renderSections(sections) {
  return h('div', { style: { maxWidth: '820px', margin: '0 auto', padding: '0 var(--s-4)' } },
    sections.map(s => h('section', { style: { marginBottom: 'var(--s-8)' } },
      h('h2', { style: { fontFamily: 'var(--font-display)', fontSize: 'var(--fs-xl)', fontWeight: 500, marginBottom: 'var(--s-3)' } }, s.title),
      s.body.map(p => h('p', { style: { fontSize: 'var(--fs-base)', lineHeight: 1.7, color: 'var(--n-700)' } }, p))
    ))
  );
}

export function renderLegal(root, kind = 'termos') {
  const app = root || document.getElementById('app');
  const isPrivacy = kind === 'privacidade';
  const isCookies  = kind === 'cookies';

  const title = isPrivacy ? 'Política de Privacidade' : isCookies ? 'Política de Cookies' : 'Termos de Uso';
  const sections = isPrivacy ? PRIVACY_SECTIONS : (isCookies ? PRIVACY_SECTIONS.slice(-3) : TERMS_SECTIONS);

  const content = h('main', { class: 'pub-main', style: { padding: 'var(--s-10) var(--s-6) var(--s-16)' } },
    h('div', { style: { maxWidth: '820px', margin: '0 auto var(--s-8)', padding: '0 var(--s-4)' } },
      h('h1', { style: { fontFamily: 'var(--font-display)', fontSize: 'var(--fs-3xl)', fontWeight: 500, marginBottom: 'var(--s-3)' } }, title),
      h('p', { style: { color: 'var(--salon-muted)', fontSize: 'var(--fs-sm)', marginBottom: 'var(--s-6)' } },
        `Versão ${VERSION} · Atualizado em ${UPDATED_AT}`)
    ),
    renderSections(sections),
    h('div', { style: { maxWidth: '820px', margin: 'var(--s-8) auto 0', padding: 'var(--s-4) var(--s-6)', background: 'var(--n-100)', borderRadius: 'var(--r-md)', fontSize: '13px', color: 'var(--salon-muted)', textAlign: 'center' } },
      'Documento em elaboração assistida — recomendamos revisão jurídica antes de publicar em caráter definitivo.'
    )
  );

  mount(app, header(), content, renderPublicFooter());
}