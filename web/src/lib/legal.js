// Termos de Uso e Política de Privacidade do Vubby.
// Ao mudar o texto de forma importante, troque TERMS_VERSION: todo mundo verá o aviso para aceitar de novo.
export const TERMS_VERSION = '2026-12-13'
export const COMPANY = {
  name: 'Giem Tech',
  cnpj: '', // preencha com o CNPJ quando tiver (aparece nos termos)
  email: 'giemtechdigital@gmail.com',
  city: 'Curitiba/PR',
}
export const MIN_AGE = 13

const who = () => `${COMPANY.name}${COMPANY.cnpj ? `, CNPJ ${COMPANY.cnpj}` : ''}, com sede em ${COMPANY.city}`

export const TERMS = () => [
  ['1. Aceite', [
    `Estes Termos são o acordo entre você e a ${who()} ("nós"), responsável pelo Vubby. Ao criar uma conta ou usar o Vubby (programa de computador, aplicativo de celular ou versão web), você concorda com estes Termos e com a Política de Privacidade. Se não concordar, não use o Vubby.`,
  ]],
  ['2. Quem pode usar', [
    `Você precisa ter pelo menos ${MIN_AGE} anos. Se tiver menos de 18, precisa da autorização dos seus pais ou responsáveis, que também respondem pelo uso da conta.`,
    'Não pode usar o Vubby quem já teve a conta banida por nós, sem nossa autorização.',
  ]],
  ['3. Sua conta', [
    'Use dados verdadeiros no cadastro e mantenha sua senha em segredo. Você é responsável pelo que acontece na sua conta.',
    'A conta é pessoal: não venda, empreste nem transfira. Avise a gente se perceber uso sem a sua permissão.',
  ]],
  ['4. O que não é permitido', [
    'Assediar, ameaçar, humilhar ou perseguir outras pessoas.',
    'Discurso de ódio ou discriminação por raça, cor, etnia, religião, origem, gênero, orientação sexual, deficiência ou qualquer outra característica.',
    'Qualquer conteúdo sexual envolvendo menores de 18 anos. Isso leva ao banimento imediato e à comunicação às autoridades.',
    'Conteúdo sexual explícito, violência gráfica ou conteúdo que incentive automutilação.',
    'Golpes, phishing, venda de contas, divulgação de dados de outras pessoas sem permissão, vírus ou programas maliciosos.',
    'Spam, propaganda em massa, robôs não autorizados ou tentativas de derrubar, invadir ou sobrecarregar o Vubby.',
    'Se passar por outra pessoa ou pela equipe do Vubby.',
    'Publicar conteúdo que você não tem direito de usar (músicas, filmes, imagens de terceiros) ou que seja ilegal no Brasil.',
  ]],
  ['5. Moderação', [
    'Qualquer pessoa pode denunciar mensagens e usuários pelo botão 🚩. Analisamos as denúncias e podemos remover conteúdo, suspender ou banir contas que descumpram estes Termos, com ou sem aviso, conforme a gravidade.',
    'Donos e moderadores de servidores também podem apagar mensagens, silenciar, expulsar e banir pessoas dentro dos próprios servidores. Os servidores criados por usuários não são administrados por nós.',
    'Podemos guardar e entregar informações às autoridades quando a lei exigir ou por ordem judicial.',
  ]],
  ['6. Seu conteúdo', [
    'O que você envia (mensagens, fotos, arquivos, figurinhas) continua sendo seu. Você nos dá permissão para guardar, transmitir e mostrar esse conteúdo às pessoas que você escolheu, só para fazer o Vubby funcionar.',
    'Você é responsável pelo que envia. Não verificamos o conteúdo antes de ele ser enviado.',
  ]],
  ['7. VUBBY+ (assinatura paga)', [
    'O VUBBY+ libera recursos extras. O preço, os benefícios e o período (mensal ou anual) aparecem na tela de planos antes do pagamento.',
    'O pagamento é feito pelo Mercado Pago (PIX, cartão ou boleto) e vale pelo período pago. Não há renovação automática: quando o período acabar, você escolhe se quer renovar.',
    'Você pode desistir da compra em até 7 dias depois do pagamento e receber o dinheiro de volta, como garante o Código de Defesa do Consumidor. Peça pelo e-mail de contato.',
    'Contas banidas por descumprir estes Termos perdem o VUBBY+ sem devolução proporcional, exceto quando a lei exigir.',
    'Podemos mudar os benefícios ou o preço. Mudanças de preço não valem para o período que você já pagou.',
  ]],
  ['8. Recursos de jogos e do computador', [
    'No programa de computador, o Vubby pode mostrar o jogo que você está jogando, a música que está ouvindo e resumos de partidas (CS2, Dota 2, LoL e outros). Para isso ele lê informações que os próprios jogos e a Steam disponibilizam no seu computador. Esses recursos podem ser desligados nas Configurações.',
    'Não somos ligados à Valve, Riot Games, Gamers Club, FACEIT ou outras empresas de jogos. Os nomes e marcas pertencem aos donos.',
  ]],
  ['9. Funcionamento', [
    'Fazemos o possível para o Vubby funcionar sempre, mas ele pode ficar fora do ar, ter erros ou mudar. Recursos podem ser criados, alterados ou removidos.',
    'Faça cópia do que for importante: não garantimos que mensagens e arquivos fiquem guardados para sempre.',
  ]],
  ['10. Responsabilidade', [
    'Não respondemos pelo que outros usuários enviam ou fazem, nem por perdas causadas por uso indevido da sua conta, falhas de internet ou de serviços de terceiros, dentro do que a lei permite. Nada aqui tira direitos que o Código de Defesa do Consumidor garante a você.',
  ]],
  ['11. Encerrar a conta', [
    'Você pode excluir sua conta quando quiser em Configurações → Conta e privacidade. Também podemos encerrar contas que descumpram estes Termos.',
  ]],
  ['12. Mudanças nestes Termos', [
    'Podemos atualizar estes Termos. Quando a mudança for importante, avisaremos dentro do Vubby e pediremos seu aceite de novo.',
  ]],
  ['13. Lei e foro', [
    'Valem as leis do Brasil. Eventuais disputas serão resolvidas no foro do seu domicílio, quando você for consumidor.',
  ]],
  ['14. Contato', [`Dúvidas, pedidos ou reclamações: ${COMPANY.email}`]],
]

export const PRIVACY = () => [
  ['Quem cuida dos seus dados', [
    `A ${who()} é a controladora dos dados pessoais tratados no Vubby, conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018). Contato do encarregado de dados: ${COMPANY.email}.`,
  ]],
  ['Quais dados coletamos', [
    'Conta: e-mail, nome de usuário e senha (guardada de forma criptografada; ninguém da equipe consegue ver).',
    'Perfil: nome de exibição, foto, capa, status, frase, bio e personalizações que você escolher.',
    'Conteúdo: mensagens, arquivos, figurinhas, reações, servidores, canais, amigos, bloqueios e denúncias.',
    'Voz, vídeo e compartilhamento de tela: transmitidos em tempo real entre os participantes. Não gravamos chamadas.',
    'Jogos e música (só no programa de computador e se ligado): jogo aberto, música tocando e estatísticas de partidas.',
    'Dados técnicos: endereço IP, data e hora de acesso, tipo de aparelho e versão do Vubby.',
    'Pagamento do VUBBY+: o pagamento é feito pelo Mercado Pago. Recebemos só a confirmação, o valor e a data. Não guardamos dados de cartão.',
  ]],
  ['Para que usamos', [
    'Fazer o Vubby funcionar: entregar mensagens, chamadas, arquivos e recursos que você usa (execução do contrato com você).',
    'Segurança e moderação: evitar golpes, spam e abusos, analisar denúncias e cumprir estes Termos (legítimo interesse e cumprimento de obrigação legal).',
    'Recursos opcionais, como jogo e música no perfil e resumo de partidas: só quando você liga (consentimento, que pode ser retirado nas Configurações).',
    'Cobrança do VUBBY+ e obrigações fiscais (execução do contrato e obrigação legal).',
    'Não vendemos seus dados e não usamos suas mensagens para propaganda.',
  ]],
  ['Com quem compartilhamos', [
    'Com as pessoas que você escolhe (amigos, servidores e conversas em que você participa).',
    'Com empresas que fazem o Vubby funcionar: Supabase (banco de dados, contas e arquivos), LiveKit (voz, vídeo e tela) e Mercado Pago (pagamentos do VUBBY+). Elas só usam os dados para prestar o serviço para nós.',
    'Com autoridades, quando a lei ou uma ordem judicial exigir.',
    'Alguns desses serviços guardam dados em servidores fora do Brasil. Nesses casos exigimos proteção adequada, como pede a LGPD.',
  ]],
  ['Por quanto tempo guardamos', [
    'Enquanto sua conta existir. Ao excluir a conta, apagamos seu perfil, mensagens, arquivos, amizades e demais dados, e seus servidores passam para outro membro (ou são apagados se estiverem vazios).',
    'Registros de acesso (IP, data e hora) são guardados por 6 meses, como exige o Marco Civil da Internet.',
    'Dados de pagamento e notas fiscais são guardados pelo prazo exigido pela lei fiscal.',
    'Denúncias e registros de banimento podem ser guardados por mais tempo para evitar que a mesma pessoa volte a causar problemas.',
  ]],
  ['Seus direitos', [
    'Pela LGPD você pode: confirmar se tratamos seus dados, ter acesso a eles, corrigir dados errados, pedir a exclusão, levar seus dados para outro serviço, saber com quem compartilhamos e retirar o consentimento.',
    'No próprio Vubby, em Configurações → Conta e privacidade, você baixa uma cópia dos seus dados e exclui a conta. Para os outros pedidos, escreva para o e-mail de contato; respondemos em até 15 dias.',
    'Você também pode reclamar na Autoridade Nacional de Proteção de Dados (ANPD).',
  ]],
  ['Segurança', [
    'Usamos conexão criptografada, senhas criptografadas e regras de acesso no banco de dados para que cada pessoa veja só o que pode ver. Nenhum sistema é 100% seguro; se acontecer um incidente que traga risco a você, avisaremos.',
  ]],
  ['Crianças e adolescentes', [
    `O Vubby não é para menores de ${MIN_AGE} anos. Se soubermos de uma conta de alguém mais novo, ela será excluída. Adolescentes precisam da autorização dos responsáveis.`,
  ]],
  ['Armazenamento no aparelho', [
    'Guardamos no seu aparelho suas preferências (tema, atalhos, volume) e, se você escolher, sua sessão para entrar sozinho. Não usamos cookies de propaganda.',
  ]],
  ['Mudanças', ['Se mudarmos esta Política de forma importante, avisaremos dentro do Vubby.']],
]
