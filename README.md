# Projetinho Steam

Este projeto já tinha autenticação Steam via OpenID. As novas rotas públicas cobrem os itens da lista da API Steam:

## Endpoints disponíveis (servidor expõe `/api/...`)

1. **Notícias de um app**
   - `GET /api/news/:appid?count=5`
   - Retorna o mesmo JSON listado em `ISteamNews/GetNewsForApp/v2/`.

2. **Detalhes do app**
   - `GET /api/app/:appid`
   - Proxy para `https://store.steampowered.com/api/appdetails?appids=APPID`.

3. **Conquistas de um usuário**
   - `GET /api/player/achievements?appid=APPID&steamid=STEAMID`
   - Usa `ISteamUserStats/GetPlayerAchievements/v1/`. `steamid` pode vir da sessão autenticada ou da query (necessário se quiser testar sem login).

4. **Estatísticas de um usuário**
   - `GET /api/player/stats?appid=APPID&steamid=STEAMID`
   - Baseado em `ISteamUserStats/GetUserStatsForGame/v2/`.

5. **Jogos do usuário / ver se possui um jogo**
   - `GET /api/player/owns?steamid=STEAMID&appid=APPID`
   - Sem `appid` retorna todos os jogos (mesmo que `library`). Com `appid` verifica se o jogo está listado.

6. **Inventário de um jogo**
   - `GET /api/player/inventory?appid=APPID&contextid=CONTEXTID&steamid=STEAMID`
   - Proxy para `https://steamcommunity.com/inventory/STEAMID/APPID/CONTEXTID`.

> Todas as rotas que usam Web API precisam da variável de ambiente `STEAM_API_KEY`. O frontend já chama esses endpoints sem expor a chave.

## Uso rápido local

```powershell
$env:STEAM_API_KEY = 'D59A480CF6CBB67CDA040CF25C054567'
$env:HOST = 'http://localhost:3000'
npm start
```

Abra `http://localhost:3000/`, faça login e teste os painéis Extras para ver as respostas.

## Observações

- A sessão salva o `steamid`; se você não logou, forneça manualmente via query (por exemplo `steamid=7656119...`).
- Para produção, mantenha a chave fora do código (use `.env` e `dotenv`).
- As chamadas de inventário exigem `appid` e `contextid` corretos (CS2=730/2, TF2=440/2, Dota=570/2, etc.).
