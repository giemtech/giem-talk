// Dados fictícios só para as capturas de tela (abrir com #demo)
const P = (id, username, display_name, extra = {}) => ({ id, username, display_name, banner_color: '#35006F', status: 'online', ...extra })
export function demoData(hash) {
  const profiles = {
    me: P('me', 'paulo', 'Paulo', { is_admin: true, premium_forever: !hash.includes('free'), avatar_frame: 'rgb', name_effect: 'arco', banner_url: 'preset:galaxia', profile_badge: '🌪️', card_theme: 'roxo', avatar_url: 'dice:adventurer:paulo', status_message: 'Bora de CS hoje? 🎮', name_color: '#F000D8', bio: 'Torcedor do Furacão 🌪️ e jogador de CS2.' }),
    u1: P('u1', 'felipe', 'Felipe', { avatar_url: 'dice:avataaars:felipe7', status_message: 'só mais uma partida…' }),
    u2: P('u2', 'davi', 'Davi', { avatar_url: 'dice:bigSmile:davi', status_message: 'AFK almoçando 🍔', status: 'ausente' }),
    u3: P('u3', 'edenilson', 'Ede', { avatar_url: 'dice:bottts:ede', name_color: '#60a5fa' }),
    u4: P('u4', 'rafa', 'Rafa', { avatar_url: 'dice:funEmoji:rafa', status: 'ocupado', status_message: 'trabalhando 😩' }),
    u5: P('u5', 'lucas', 'Lucas', { avatar_url: 'dice:pixelArt:lucas' }),
    bot: P('bot', 'vubby', 'Vubby', { avatar_url: './brand/vubby-oi.webp', is_bot: true, name_color: '#5EEAD4', status_message: 'Digite !ajuda para testar o app 🤖' }),
    u6: P('u6', 'gabi', 'Gabi', { avatar_url: 'dice:lorelei:gabi', status_message: '✨' }),
    u8: P('u8', 'bruno', 'Bruno', { avatar_url: 'dice:adventurer:bruno' }),
    u9: P('u9', 'kaio', 'Kaio', { avatar_url: 'dice:micah:kaio' }),
    u10: P('u10', 'tuta', 'Tuta', { avatar_url: 'dice:notionists:tuta' }),
  }
  const now = Date.now(), t = (min) => new Date(now - min * 60000).toISOString()
  const servers = [
    { id: 's1', name: 'Resenha CS', owner_id: 'me', invite_code: 'a1b2c3d4', icon_url: './icon.png', banner_url: './brand/vubby-anim.jpg', description: 'Servidor da galera do CS 🎯 Mix toda sexta às 21h. Respeito acima de tudo!' },
    { id: 's2', name: 'Furacão', owner_id: 'u1', invite_code: 'x' },
    { id: 's3', name: 'Família', owner_id: 'me', invite_code: 'y' },
  ]
  const channels = {
    s1: [
      { id: 'c1', server_id: 's1', name: 'geral', type: 'text' }, { id: 'c2', server_id: 's1', name: 'fotos', type: 'text' },
      { id: 'c3', server_id: 's1', name: 'clipes', type: 'text' },
      { id: 'v1', server_id: 's1', name: 'Sala de voz', type: 'voice' }, { id: 'v2', server_id: 's1', name: 'Jogando', type: 'voice' },
    ],
    s2: [{ id: 'c9', server_id: 's2', name: 'geral', type: 'text' }], s3: [{ id: 'c8', server_id: 's3', name: 'geral', type: 'text' }],
  }
  const members = { s1: Object.keys(profiles).map((user_id) => ({ server_id: 's1', user_id })) }
  const presence = {
    u1: { status: 'online', voice: { room: 'ch_v2' }, game: { name: 'Counter-Strike 2', steam: 730, since: Date.now() - 52 * 60000 } }, u2: { status: 'ausente' }, u3: { status: 'online', voice: { room: 'ch_v2' } },
    u4: { status: 'ocupado' }, u6: { status: 'online', voice: { room: 'ch_v1' }, game: { name: 'Roblox', icon: './icon.png', since: Date.now() - 6 * 60000 } },
  }
  const sticker = (e) => `[[sticker:emoji:${e}]]`
  const messages = {
    c1: [
      { id: 'm1', author_id: 'u1', content: 'Fala galera! Hoje tem mix às 21h?', created_at: t(52), pinned_at: t(50) },
      { id: 't1', author_id: 'u3', content: 'Eu e o Ede confirmados', created_at: t(48), thread_id: 'm1' },
      { id: 't2', author_id: 'me', content: 'Levo o mapa novo [[e:./brand/vubby-feliz.webp]]', created_at: t(47), thread_id: 'm1' },
      { id: 't3', author_id: 'u2', content: 'Chego 21h15 blz?', created_at: t(45), thread_id: 'm1' },
      { id: 'm2', author_id: 'u1', content: 'Já reservei o servidor 😎', created_at: t(51) },
      { id: 'm3', author_id: 'u3', content: 'Tô dentro! (y)', created_at: t(40) },
      { id: 'm4', author_id: 'me', content: 'Bora! Vou entrar na sala "Jogando" daqui a pouco', created_at: t(30), edited_at: t(29) },
      { id: 'm5', author_id: 'me', content: sticker('🔥'), created_at: t(30) },
      { id: 'm6', author_id: 'u6', content: 'olha o clutch de ontem kkkk', created_at: t(12), attachment_url: shot(), attachment_type: 'image/svg+xml' },
      { id: 'm7', author_id: 'u2', content: 'que isso kkkkk monstro', created_at: t(10), reply_to: 'm6' },
      { id: 'm8', author_id: 'u3', content: sticker('🏆'), created_at: t(4) },
    ],
    d0: [
      { id: 'b1', author_id: 'bot', content: 'Oi! Eu sou o Vubby 💜 Bem-vindo(a)!', created_at: t(9) },
      { id: 'b2', author_id: 'bot', content: 'Me mande !ajuda para ver os comandos. Dá pra testar figurinhas, imagens, "chamar atenção" e mais.', created_at: t(9) },
      { id: 'b3', author_id: 'me', content: 'oi', created_at: t(3) },
      { id: 'b4', author_id: 'bot', content: 'Aqui está o resumo da sua última partida 🎮', created_at: t(2) },
      { id: 'b4c', author_id: 'bot', content: 'Aqui está o resumo da sua última partida 🎮\n🎬 Gravei 2 jogadas suas! Assista e escolha quais quer guardar.', created_at: t(2) },
      { id: 'b5', author_id: 'bot', content: '[[match:{"game":"cs2","map":"Mirage","mapId":"de_mirage","mode":"Competitivo","my":13,"opp":9,"result":"win","k":24,"d":15,"a":6,"mvps":5,"score":58,"hs":11,"hsPct":46,"best":[{"r":17,"k":4},{"r":6,"k":3},{"r":21,"k":3}],"rounds":22,"min":38,"clips":[{"id":"c1","label":"Quadra kill · round 17","dur":31},{"id":"c2","label":"Triple kill · round 6","dur":27}]}]]', created_at: t(2) },
      { id: 'b6', author_id: 'bot', content: '[[match:{"game":"dota2","map":"Shadow Fiend","mode":"Turbo","my":30,"opp":22,"result":"win","k":9,"d":4,"a":15,"lh":180,"dn":12,"gpm":520,"xpm":610,"level":22,"dur":"25:00"}]]', created_at: t(2) },
      { id: 'b7', author_id: 'bot', content: '[[match:{"game":"lol","map":"Jinx","mode":"Clássico","my":11,"opp":25,"result":"loss","k":11,"d":3,"a":7,"cs":210,"csMin":7,"vision":18,"level":16,"dur":"30:00"}]]', created_at: t(2) },
      { id: 'b4', author_id: 'bot', content: 'Fala, Paulo! 👋 Tô funcionando. Manda !ajuda para ver o que eu sei fazer.', created_at: t(3) },
      { id: 'b5', author_id: 'me', content: '!figurinha', created_at: t(2) },
      { id: 'b6', author_id: 'bot', content: '[[sticker:emoji:🤖]]', created_at: t(2) },
      { id: 'b7', author_id: 'me', content: '!dado', created_at: t(1) },
      { id: 'b8', author_id: 'bot', content: '🎲 Deu 5!', created_at: t(1) },
    ],
    d1: [
      { id: 'n1', author_id: 'u1', content: 'E aí, vai jogar hoje?', created_at: t(25) },
      { id: 'n2', author_id: 'me', content: 'Vou sim! Só terminar umas coisas aqui :)', created_at: t(24) },
      { id: 'n3', author_id: 'u1', content: '[[nudge]]', created_at: t(6) },
      { id: 'n4', author_id: 'u1', content: 'acorda kkkk', created_at: t(6) },
      { id: 'n5', author_id: 'me', content: '[[call]]', created_at: t(2) },
      ...(hash.includes('naval') ? [{ id: 'n6', author_id: 'me', content: '[[game:naval]]', created_at: t(1) }] : []),
    ],
  }
  const dms = [
    { id: 'd0', user_a: 'bot', user_b: 'me' }, { id: 'd1', user_a: 'me', user_b: 'u1' }, { id: 'd2', user_a: 'me', user_b: 'u6' }, { id: 'd3', user_a: 'u4', user_b: 'me' },
  ]
  const views = {
    '#demo': { server: 's1', channel: 'c1' },
    '#demo-voz': { server: 's1', channel: 'v2' },
    '#demo-time': { server: 's1', lfg: true },
    '#demo-mix': { server: 's1', mix: true },
    '#demo-mix-veto': { server: 's1', mix: true },
    '#demo-mix-pronto': { server: 's1', mix: true },
    '#demo-mix-fila': { server: 's1', mix: true },
    '#demo-voz-noscreen': { server: 's1', channel: 'v2' },
    '#demo-dm': { server: 'home', dm: 'd1' },
    '#demo-naval': { server: 'home', dm: 'd1' },
    '#demo-bot': { server: 'home', dm: 'd0' },
    '#demo-amigos': { server: 'home', friends: true },
    '#demo-perfil': { server: 's1', channel: 'c1' },
    '#demo-config': { server: 's1', channel: 'c1' },
  }
  const voice = hash.startsWith('#demo-voz') ? { room: 'ch_v2', title: 'Jogando / Resenha CS' } : null
  if (voice) presence.me = { status: 'online', voice: { room: 'ch_v2' } }
  return {
    me: profiles.me, profiles, servers, channels, members, presence, messages, dms, voice, speaking: 'u1',
    view: views[hash.replace('-free', '')] || views['#demo'], unread: { c2: 3, d2: 2 }, openProfile: hash.startsWith('#demo-perfil'),
    friends: [{ id: 'f1', requester: 'me', addressee: 'u1', status: 'accepted' }, { id: 'f2', requester: 'u6', addressee: 'me', status: 'accepted' }, { id: 'f3', requester: 'u3', addressee: 'me', status: 'accepted' }, { id: 'f4', requester: 'u5', addressee: 'me', status: 'pending' }],
    mixes: (() => {
      const pool = ['Ancient', 'Anubis', 'Dust2', 'Inferno', 'Mirage', 'Nuke', 'Train']
      const A = ['me', 'u2', 'u5', 'u9', 'u6'], B = ['u1', 'u3', 'u4', 'u8', 'u10']
      const base = { id: 'M1', server_id: 's1', created_by: 'me', map_pool: pool, capt_a: 'me', capt_b: 'u1', server_ip: '177.54.150.12:27015', bans: [], created_at: t(3) }
      if (hash.includes('fila')) return [{ ...base, status: 'fila', team_a: [], team_b: [] }]
      if (hash.includes('veto')) return [{ ...base, status: 'veto', team_a: A, team_b: B, turn: 'me', bans: [{ map: 'Nuke', by: 'me' }, { map: 'Train', by: 'u1' }, { map: 'Ancient', by: 'me' }] }]
      if (hash.includes('pronto')) return [{ ...base, status: 'pronto', team_a: A, team_b: B, map: 'Mirage', bans: [] }]
      return [{ ...base, status: 'picks', team_a: ['me', 'u2', 'u5'], team_b: ['u1', 'u3'], turn: 'u1' }]
    })(),
    mixQueue: (hash.includes('fila') ? ['me', 'u1', 'u2', 'u3', 'u5', 'u6', 'u9'] : ['me', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u8', 'u9', 'u10']).map((user_id) => ({ user_id })),
    mixStats: [{ user_id: 'u1', wins: 12, losses: 5 }, { user_id: 'me', wins: 10, losses: 6 }, { user_id: 'u3', wins: 8, losses: 8 }, { user_id: 'u6', wins: 5, losses: 9 }],
    stickers: [], lfg: [
      { id: 'L1', server_id: 's1', author_id: 'u1', game: 'cs2', mode: 'premier', rank_min: 2, rank_max: 4, slots: 2, mic: true, when_at: null, created_at: t(5) },
      { id: 'L2', server_id: 's1', author_id: 'u3', game: 'cs2', mode: 'gamersclub', rank_min: 9, rank_max: 14, slots: 4, mic: false, when_at: new Date(new Date().setHours(21, 0, 0, 0)).toISOString(), created_at: t(9) },
      { id: 'L3', server_id: 's1', author_id: 'u6', game: 'lol', mode: 'lol_solo', rank_min: 3, rank_max: 4, slots: 1, mic: true, when_at: null, voice_channel: 'v2', created_at: t(14) },
    ], lfgJoins: [{ post_id: 'L1', user_id: 'u2' }, { post_id: 'L2', user_id: 'u4' }, { post_id: 'L2', user_id: 'u5' }, { post_id: 'L3', user_id: 'u2' }], myGame: { name: 'Counter-Strike 2', steam: 730, since: Date.now() - 20 * 60000 }, csLive: { map: 'Mirage', mode: 'Competitivo', my: 8, opp: 6, phase: 'live' }, openSettings: hash.startsWith('#demo-config'), termsGate: hash.includes('termos'),
  }
}

function shot() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#35006F"/><stop offset="1" stop-color="#F000D8"/></linearGradient></defs><rect width="480" height="270" fill="url(#g)"/><text x="240" y="125" font-family="Arial" font-size="40" font-weight="bold" fill="#fff" text-anchor="middle">CLUTCH 1v4</text><text x="240" y="170" font-family="Arial" font-size="20" fill="#fff" text-anchor="middle" opacity=".8">print da partida</text></svg>`
  return 'data:image/svg+xml;base64,' + btoa(svg)
}
