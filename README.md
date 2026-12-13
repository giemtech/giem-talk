# Vubby

Vubby: chat com servidores, canais de texto e voz, conversas privadas, chamadas de vídeo, compartilhamento de tela, figurinhas e perfis estilo MSN. Feito pela **Giem Tech**.

## Como funciona a atualização
O programa para Windows confere este repositório ao abrir (e a cada 30 minutos).
Quando há versão nova em `updates/`, ele baixa sozinho e mostra **"Atualizar agora"**.

## Estrutura
- `web/` – interface (React + Supabase + LiveKit)
- `desktop/` – programa para Windows (Electron)
- `supabase/` – banco de dados e função de voz
- `updates/` – versão publicada da interface (baixada pelo programa)
- `scripts/publish-update.mjs` – gera a pasta `updates/`

## Publicar uma versão nova
1. Aumente `version` em `web/package.json`
2. `cd web && npm run build`
3. `node scripts/publish-update.mjs "o que mudou"`
4. Faça commit e push
