const express = require('express');
const SteamOpenID = require('node-steam-openid');
const axios = require('axios');
const cookieSession = require('cookie-session');

const app = express();
const port = process.env.PORT || 3000;

const STEAM_API_KEY = process.env.STEAM_API_KEY; // defina no ambiente
const HOST = process.env.HOST || `http://localhost:${port}`; // url do seu site

if (!STEAM_API_KEY) {
  console.error('Defina STEAM_API_KEY no ambiente (ex: export STEAM_API_KEY=xxxx)');
  process.exit(1);
}

// configura sessão simples para manter steamid
app.use(cookieSession({
  name: 'steam-session',
  keys: ['uma-chave-secreta-aqui'],
  maxAge: 24 * 60 * 60 * 1000
}));

// inicializa helper OpenID com apiKey exigida
const steam = new SteamOpenID({
  returnUrl: `${HOST}/auth/steam/return`,
  realm: HOST,
  apiKey: STEAM_API_KEY
});

app.use(express.static('public'));

// rota que inicia login
app.get('/auth/steam', async (req, res) => {
  try {
    const loginUrl = await steam.getRedirectUrl();
    if (typeof loginUrl !== 'string') {
      console.error('Steam login URL inesperado:', loginUrl);
      return res.status(500).send('Erro ao iniciar autenticação com a Steam.');
    }
    console.log('Redirecting to Steam login URL:', loginUrl);
    return res.redirect(loginUrl);
  } catch (err) {
    console.error('Erro ao gerar URL de login Steam:', err);
    return res.status(500).send('Erro ao iniciar autenticação com a Steam.');
  }
});

// rota de callback
app.get('/auth/steam/return', async (req, res) => {
  try {
    const openIdResult = await steam.authenticate(req);
    const steamid = openIdResult?.steamid || openIdResult?._json?.steamid;

    if (!steamid) {
      return res.status(400).send('SteamID não encontrado no retorno do OpenID.');
    }

    // salvar steamid na sessão
    req.session = req.session || {};
    req.session.steamid = steamid;

    // redireciona para a página principal onde o front vai buscar /api/library
    res.redirect('/');
  } catch (err) {
    console.error('Erro OpenID:', err);
    res.status(500).send('Autenticação Steam falhou.');
  }
});

// rota que retorna a biblioteca do usuário (JSON)
app.get('/api/library', async (req, res) => {
  const steamid = req.session && req.session.steamid;
  if (!steamid) return res.status(401).json({ error: 'Usuário não autenticado.' });

  try {
    // chama GetOwnedGames
    const url = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${STEAM_API_KEY}&steamid=${steamid}&include_appinfo=1&include_played_free_games=1&format=json`;
    const r = await axios.get(url);
    const games = r.data.response && r.data.response.games ? r.data.response.games : [];
    res.json({ steamid, games });
  } catch (err) {
    console.error('Erro ao buscar biblioteca:', err && err.response ? err.response.data : err.message);
    res.status(500).json({ error: 'Erro ao buscar biblioteca.' });
  }
});

// helpers
function requireKey(res) {
  if (!STEAM_API_KEY) {
    res.status(500).json({ error: 'STEAM_API_KEY não configurada.' });
    return false;
  }
  return true;
}

app.get('/api/news/:appid', async (req, res) => {
  const { appid } = req.params;
  const count = parseInt(req.query.count, 10) || 5;
  if (!appid) return res.status(400).json({ error: 'appid é obrigatório.' });

  try {
    const url = `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${encodeURIComponent(appid)}&count=${count}`;
    const response = await axios.get(url);
    res.json(response.data);
  } catch (err) {
    console.error('Erro ao buscar notícias da Steam:', err.message);
    res.status(500).json({ error: 'Erro ao buscar notícias.' });
  }
});

app.get('/api/app/:appid', async (req, res) => {
  const { appid } = req.params;
  if (!appid) return res.status(400).json({ error: 'appid é obrigatório.' });

  try {
    const url = `https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(appid)}`;
    const response = await axios.get(url);
    res.json(response.data);
  } catch (err) {
    console.error('Erro ao buscar app details:', err.message);
    res.status(500).json({ error: 'Erro ao buscar detalhes do aplicativo.' });
  }
});

async function withSteamId(req, res) {
  const steamid = req.query.steamid || (req.session && req.session.steamid);
  if (!steamid) {
    res.status(400).json({ error: 'steamid é obrigatório (sessão ou query).' });
    return null;
  }
  return steamid;
}

app.get('/api/player/achievements', async (req, res) => {
  if (!requireKey(res)) return;
  const appid = req.query.appid;
  if (!appid) return res.status(400).json({ error: 'appid é obrigatório.' });
  const steamid = await withSteamId(req, res);
  if (!steamid) return;

  try {
    const url = `https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/?key=${STEAM_API_KEY}&steamid=${steamid}&appid=${encodeURIComponent(appid)}`;
    const response = await axios.get(url);
    res.json(response.data);
  } catch (err) {
    console.error('Erro ao buscar conquistas:', err.message);
    res.status(500).json({ error: 'Erro ao buscar conquistas do usuário.' });
  }
});

app.get('/api/player/stats', async (req, res) => {
  if (!requireKey(res)) return;
  const appid = req.query.appid;
  if (!appid) return res.status(400).json({ error: 'appid é obrigatório.' });
  const steamid = await withSteamId(req, res);
  if (!steamid) return;

  try {
    const url = `https://api.steampowered.com/ISteamUserStats/GetUserStatsForGame/v2/?key=${STEAM_API_KEY}&steamid=${steamid}&appid=${encodeURIComponent(appid)}`;
    const response = await axios.get(url);
    res.json(response.data);
  } catch (err) {
    console.error('Erro ao buscar estatísticas:', err.message);
    res.status(500).json({ error: 'Erro ao buscar estatísticas do usuário.' });
  }
});

app.get('/api/player/owns', async (req, res) => {
  if (!requireKey(res)) return;
  const steamid = await withSteamId(req, res);
  if (!steamid) return;

  try {
    const url = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${STEAM_API_KEY}&steamid=${steamid}&include_appinfo=1&include_played_free_games=1&format=json`;
    const response = await axios.get(url);
    const appid = req.query.appid;
    if (appid) {
      const exists = (response.data.response.games || []).some(game => String(game.appid) === String(appid));
      return res.json({ owns: exists, appid });
    }
    res.json(response.data);
  } catch (err) {
    console.error('Erro ao buscar jogos do usuário:', err.message);
    res.status(500).json({ error: 'Erro ao listar jogos do usuário.' });
  }
});

app.get('/api/player/inventory', async (req, res) => {
  const steamid = await withSteamId(req, res);
  if (!steamid) return;
  const appid = req.query.appid;
  const contextid = req.query.contextid;
  if (!appid || !contextid) return res.status(400).json({ error: 'appid e contextid são obrigatórios.' });

  try {
    const count = req.query.count || 5000;
    const url = `https://steamcommunity.com/inventory/${steamid}/${appid}/${contextid}?l=english&count=${count}`;
    const response = await axios.get(url);
    res.json(response.data);
  } catch (err) {
    console.error('Erro ao buscar inventário:', err.message);
    res.status(500).json({ error: 'Erro ao buscar inventário do usuário.' });
  }
});

app.listen(port, () => {
  console.log(`Servidor rodando em ${HOST}`);
});
