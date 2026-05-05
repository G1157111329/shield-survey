/**
 * SK Middleware v4 - Phase3 + Advanced Features
 * 
 * v3: quota, ip-limit, randomization, dedup
 * v4: cross-quota (age×gender×region), captcha, encrypted links
 */

const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const Redis = require('ioredis');
const mysql = require('mysql2/promise');
const crypto = require('crypto');

const app = express();
const CONFIG = {
  SK_TARGET: process.env.SK_TARGET || 'http://surveyking:1991',
  PORT: process.env.PORT || 1992,
  REDIS_URL: process.env.REDIS_URL || 'redis://redis:6379',
  MYSQL: {
    host: process.env.MYSQL_HOST || 'mysql', port: 3306,
    user: process.env.MYSQL_USER || 'surveyking',
    password: process.env.MYSQL_PASSWORD || 'sk_pass_2026_secure',
    database: 'surveyking',
  },
  DEFAULT_IP_LIMIT: parseInt(process.env.DEFAULT_IP_LIMIT) || 1,
  LINK_SECRET: process.env.LINK_SECRET || 'shield-plan-2026-secret-key',
  WECHAT: {
    appId: process.env.WECHAT_APP_ID || '',
    appSecret: process.env.WECHAT_APP_SECRET || '',
    oauthRedirect: process.env.WECHAT_OAUTH_REDIRECT || 'http://localhost:1992/api/middleware/wechat/callback',
  },
};

let redis, dbPool;
async function init() {
  redis = new Redis(CONFIG.REDIS_URL);
  dbPool = mysql.createPool({ ...CONFIG.MYSQL, connectionLimit: 5 });
  console.log('✅ Redis + MySQL connected');
}

// ============ Helpers ============
async function getAnswerCount(pid) {
  const [rows] = await dbPool.execute('SELECT COUNT(*) as c FROM t_answer WHERE project_id=?', [pid]);
  return rows[0].c;
}

async function getProjectQuota(pid) {
  const c = await redis.get(`quota:${pid}`);
  return c ? JSON.parse(c) : { answerLimit: 0, ipLimit: CONFIG.DEFAULT_IP_LIMIT };
}

function seededShuffle(arr, seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = Math.imul(31, h) + seed.charCodeAt(i) | 0;
  const rng = () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const r = [...arr];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/**
 * Generate encrypted survey link token
 * Format: base64(projectId:expires:signature)
 */
function generateLinkToken(projectId, expiresInHours = 72) {
  const expires = Date.now() + expiresInHours * 3600 * 1000;
  const payload = `${projectId}:${expires}`;
  const sig = crypto.createHmac('sha256', CONFIG.LINK_SECRET).update(payload).digest('hex').slice(0, 16);
  const token = Buffer.from(`${payload}:${sig}`).toString('base64url');
  return token;
}

/**
 * Verify encrypted link token
 */
function verifyLinkToken(token) {
  try {
    const decoded = Buffer.from(token, 'base64url').toString();
    const parts = decoded.split(':');
    if (parts.length < 3) return { valid: false, reason: 'invalid format' };
    const projectId = parts.slice(0, -2).join(':'); // handle colons in ID
    const expires = parseInt(parts[parts.length - 2]);
    const sig = parts[parts.length - 1];
    
    if (Date.now() > expires) return { valid: false, reason: 'link expired' };
    
    const payload = `${projectId}:${expires}`;
    const expectedSig = crypto.createHmac('sha256', CONFIG.LINK_SECRET).update(payload).digest('hex').slice(0, 16);
    if (sig !== expectedSig) return { valid: false, reason: 'invalid signature' };
    
    return { valid: true, projectId, expires };
  } catch (e) {
    return { valid: false, reason: 'decode error' };
  }
}

// ============ Cross-Quota Logic ============

/**
 * Cross-quota config structure:
 * {
 *   "dimensions": {
 *     "q_gender": ["male", "female"],       // question_id -> allowed values
 *     "q_age": ["18-25", "26-35", "36+"],
 *     "q_region": ["north", "south", "east", "west"]
 *   },
 *   "cells": {
 *     "male|18-25|north": 50,    // max count for this combination
 *     "male|18-25|south": 30,
 *     ...
 *   }
 * }
 */

/**
 * Get cross-quota counts from DB
 * Counts are stored in Redis for speed, backed by DB
 */
async function getCrossQuotaCount(projectId, cellKey) {
  return parseInt(await redis.get(`cross_quota:${projectId}:${cellKey}`) || '0');
}

async function incrCrossQuotaCount(projectId, cellKey) {
  const count = await redis.incr(`cross_quota:${projectId}:${cellKey}`);
  if (count === 1) await redis.expire(`cross_quota:${projectId}:${cellKey}`, 86400 * 30);
  return count;
}

/**
 * Rebuild cross-quota counts from DB answers
 */
async function rebuildCrossQuotaCounts(projectId, crossQuota) {
  const dims = crossQuota.dimensions;
  const dimKeys = Object.keys(dims);
  
  // Fetch all answers for this project
  const [rows] = await dbPool.execute(
    'SELECT answer FROM t_answer WHERE project_id = ?',
    [projectId]
  );
  
  // Reset all cell counts
  const cellCounts = {};
  for (const cellKey of Object.keys(crossQuota.cells || {})) {
    cellCounts[cellKey] = 0;
  }
  
  // Count each answer
  for (const row of rows) {
    try {
      const answer = typeof row.answer === 'string' ? JSON.parse(row.answer) : row.answer;
      const values = dimKeys.map(k => {
        const v = answer[k];
        return Array.isArray(v) ? v[0] : (v || '');
      });
      const cellKey = values.join('|');
      if (cellKey in cellCounts) {
        cellCounts[cellKey]++;
      }
    } catch (e) { /* skip malformed */ }
  }
  
  // Update Redis
  const pipeline = redis.pipeline();
  for (const [key, count] of Object.entries(cellCounts)) {
    pipeline.set(`cross_quota:${projectId}:${key}`, count);
  }
  await pipeline.exec();
  
  return cellCounts;
}

/**
 * Build cell key from answer data
 */
function buildCellKey(answer, dimensions) {
  const dimKeys = Object.keys(dimensions);
  const values = dimKeys.map(k => {
    const v = answer[k];
    return Array.isArray(v) ? v[0] : (v || '');
  });
  return values.join('|');
}

/**
 * Check cross-quota for an answer
 */
async function checkCrossQuota(projectId, answer) {
  const raw = await redis.get(`cross_quota:${projectId}`);
  if (!raw) return { exceeded: false }; // no cross-quota configured
  
  const crossQuota = JSON.parse(raw);
  const dims = crossQuota.dimensions;
  if (!dims) return { exceeded: false };
  
  const cellKey = buildCellKey(answer, dims);
  const cells = crossQuota.cells || {};
  
  // Check if this cell has a quota
  const cellLimit = cells[cellKey];
  if (!cellLimit || cellLimit <= 0) return { exceeded: false, cellKey, noQuota: true };
  
  const currentCount = await getCrossQuotaCount(projectId, cellKey);
  return {
    exceeded: currentCount >= cellLimit,
    cellKey,
    currentCount,
    cellLimit,
  };
}

// ============ Middleware API ============
const mwApi = express.Router();
mwApi.use(express.json({ limit: '10mb' }));

mwApi.get('/health', (req, res) => res.json({ 
  status: 'ok', version: 'v4',
  features: ['quota', 'ip-limit', 'randomization', 'dedup', 'cross-quota', 'captcha', 'encrypted-links', 'wechat-openid'],
}));

// --- Basic Quota ---
mwApi.post('/quota', async (req, res) => {
  const { projectId, answerLimit, ipLimit } = req.body;
  await redis.set(`quota:${projectId}`, JSON.stringify({ answerLimit, ipLimit }));
  res.json({ code: 200, data: { projectId, answerLimit, ipLimit } });
});

mwApi.get('/quota/:pid', async (req, res) => {
  const q = await getProjectQuota(req.params.pid);
  const c = await getAnswerCount(req.params.pid);
  res.json({ code: 200, data: { ...q, currentCount: c } });
});

// --- Cross-Quota ---
mwApi.post('/cross-quota', async (req, res) => {
  const { projectId, dimensions, cells } = req.body;
  if (!projectId || !dimensions || !cells) {
    return res.status(400).json({ error: 'projectId, dimensions, cells required' });
  }
  await redis.set(`cross_quota:${projectId}`, JSON.stringify({ dimensions, cells }));
  
  // Rebuild counts from DB
  const counts = await rebuildCrossQuotaCounts(projectId, { dimensions, cells });
  
  res.json({ code: 200, data: { projectId, dimensions, cells, counts } });
});

mwApi.get('/cross-quota/:pid', async (req, res) => {
  const raw = await redis.get(`cross_quota:${req.params.pid}`);
  if (!raw) return res.json({ code: 200, data: null });
  const crossQuota = JSON.parse(raw);
  
  // Get current counts
  const counts = {};
  for (const cellKey of Object.keys(crossQuota.cells || {})) {
    counts[cellKey] = await getCrossQuotaCount(req.params.pid, cellKey);
  }
  
  res.json({ code: 200, data: { ...crossQuota, counts } });
});

mwApi.post('/cross-quota/:pid/rebuild', async (req, res) => {
  const raw = await redis.get(`cross_quota:${req.params.pid}`);
  if (!raw) return res.status(404).json({ error: 'No cross-quota configured' });
  const crossQuota = JSON.parse(raw);
  const counts = await rebuildCrossQuotaCounts(req.params.pid, crossQuota);
  res.json({ code: 200, data: counts });
});

// --- Randomization ---
mwApi.post('/random', async (req, res) => {
  const { projectId, shuffleQuestions, shuffleOptions } = req.body;
  await redis.set(`random:${projectId}`, JSON.stringify({ shuffleQuestions, shuffleOptions }));
  res.json({ code: 200, data: { projectId, shuffleQuestions, shuffleOptions } });
});

mwApi.get('/randomized/:pid', async (req, res) => {
  try {
    const sessionId = req.query.sessionId || crypto.randomBytes(8).toString('hex');
    const r = await fetch(`${CONFIG.SK_TARGET}/api/public/loadProject`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: req.params.pid }),
    });
    const data = await r.json();
    if (data.code === 200 && data.data?.survey) {
      const rc = await redis.get(`random:${req.params.pid}`).catch(() => null);
      if (rc) {
        const cfg = JSON.parse(rc);
        const survey = data.data.survey;
        if (cfg.shuffleQuestions) survey.children = seededShuffle(survey.children, sessionId + ':q');
        if (cfg.shuffleOptions) for (const q of (survey.children || [])) if (q.children?.length > 0) q.children = seededShuffle(q.children, sessionId + ':' + q.id);
      }
      data.data._sessionId = sessionId;
    }
    res.json(data);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- Reset ---
mwApi.post('/reset-ip/:pid', async (req, res) => {
  const keys = await redis.keys(`ip_limit:${req.params.pid}:*`);
  if (keys.length) await redis.del(...keys);
  const dups = await redis.keys(`submit:${req.params.pid}:*`);
  if (dups.length) await redis.del(...dups);
  res.json({ code: 200, cleared: keys.length + dups.length });
});

// --- Encrypted Links ---
mwApi.post('/link/generate', async (req, res) => {
  const { projectId, expiresInHours, maxUses } = req.body;
  if (!projectId) return res.status(400).json({ error: 'projectId required' });
  
  const token = generateLinkToken(projectId, expiresInHours || 72);
  const linkId = crypto.randomBytes(8).toString('hex');
  
  // Store link metadata
  const meta = { projectId, token, maxUses: maxUses || 0, usedCount: 0, createdAt: Date.now() };
  await redis.set(`link:${linkId}`, JSON.stringify(meta));
  
  res.json({ code: 200, data: { linkId, token, url: `/api/middleware/link/${linkId}`, expiresInHours: expiresInHours || 72, maxUses: maxUses || 0 } });
});

mwApi.get('/link/:linkId', async (req, res) => {
  const raw = await redis.get(`link:${req.params.linkId}`);
  if (!raw) return res.status(404).json({ code: 4004, message: '链接不存在或已失效' });
  
  const meta = JSON.parse(raw);
  
  // Verify token
  const verification = verifyLinkToken(meta.token);
  if (!verification.valid) {
    await redis.del(`link:${req.params.linkId}`);
    return res.status(410).json({ code: 4010, message: `链接已失效：${verification.reason}` });
  }
  
  // Check usage limit
  if (meta.maxUses > 0 && meta.usedCount >= meta.maxUses) {
    return res.status(410).json({ code: 4011, message: '链接已达使用上限' });
  }
  
  // Increment usage
  meta.usedCount++;
  await redis.set(`link:${req.params.linkId}`, JSON.stringify(meta));
  
  // Load the survey and return it
  try {
    const r = await fetch(`${CONFIG.SK_TARGET}/api/public/loadProject`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: meta.projectId }),
    });
    const data = await r.json();
    data._encryptedLink = { linkId: req.params.linkId, remainingUses: meta.maxUses > 0 ? meta.maxUses - meta.usedCount : Infinity };
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// --- Captcha verification ---
mwApi.post('/captcha/verify', async (req, res) => {
  const { projectId, captchaToken } = req.body;
  if (!projectId || !captchaToken) {
    return res.status(400).json({ error: 'projectId and captchaToken required' });
  }
  
  // Check if captcha is enabled for this project
  const captchaConfig = await redis.get(`captcha:${projectId}`);
  if (!captchaConfig) {
    return res.json({ code: 200, data: { verified: true, reason: 'captcha not enabled' } });
  }
  
  const cfg = JSON.parse(captchaConfig);
  
  if (cfg.provider === 'recaptcha') {
    // Verify with Google reCAPTCHA
    const verifyUrl = `https://www.google.com/recaptcha/api/siteverify?secret=${cfg.secretKey}&response=${captchaToken}`;
    try {
      const vr = await fetch(verifyUrl, { method: 'POST' });
      const vd = await vr.json();
      if (vd.success) {
        // Store verification in Redis (valid for 10 min)
        const verifyKey = `captcha_ok:${projectId}:${captchaToken}`;
        await redis.set(verifyKey, '1', 'EX', 600);
        return res.json({ code: 200, data: { verified: true } });
      } else {
        return res.json({ code: 4005, message: '验证码验证失败', data: { verified: false, errors: vd['error-codes'] } });
      }
    } catch (e) {
      return res.status(500).json({ error: 'captcha service error' });
    }
  }
  
  if (cfg.provider === 'simple') {
    // Simple math captcha: token format = "answer:timestamp"
    const [answer, ts] = captchaToken.split(':');
    const expectedAnswer = cfg.expectedAnswer;
    if (answer === expectedAnswer && Date.now() - parseInt(ts) < 600000) {
      return res.json({ code: 200, data: { verified: true } });
    }
    return res.json({ code: 4005, message: '验证码错误' });
  }
  
  res.json({ code: 200, data: { verified: true } });
});

mwApi.post('/captcha/config', async (req, res) => {
  const { projectId, provider, siteKey, secretKey } = req.body;
  if (!projectId) return res.status(400).json({ error: 'projectId required' });
  await redis.set(`captcha:${projectId}`, JSON.stringify({ provider: provider || 'recaptcha', siteKey, secretKey }));
  res.json({ code: 200, data: { projectId, provider, siteKey } });
});

mwApi.get('/captcha/config/:pid', async (req, res) => {
  const raw = await redis.get(`captcha:${req.params.pid}`);
  if (!raw) return res.json({ code: 200, data: null });
  const cfg = JSON.parse(raw);
  res.json({ code: 200, data: { provider: cfg.provider, siteKey: cfg.siteKey } }); // don't expose secretKey
});

// ============ WeChat OpenID Anti-Duplicate ============

/**
 * GET /api/middleware/wechat/oauth?pid=xxx
 * Redirect to WeChat OAuth page to get user's OpenID
 */
mwApi.get('/wechat/oauth', async (req, res) => {
  const pid = req.query.pid;
  if (!pid) return res.status(400).json({ error: 'pid (projectId) required' });
  
  if (!CONFIG.WECHAT.appId) {
    // Dev mode: generate a fake OpenID for testing
    const fakeOpenId = 'test_openid_' + crypto.randomBytes(6).toString('hex');
    return res.redirect(`${CONFIG.WECHAT.oauthRedirect}?pid=${pid}&openid=${fakeOpenId}&state=test`);
  }
  
  // Production: redirect to WeChat OAuth
  const redirectUri = encodeURIComponent(`${CONFIG.WECHAT.oauthRedirect}?pid=${pid}`);
  const state = crypto.randomBytes(8).toString('hex');
  
  // Store state for CSRF protection
  await redis.set(`wx_state:${state}`, pid, 'EX', 300); // 5 min
  
  const oauthUrl = `https://open.weixin.qq.com/connect/oauth2/authorize?appid=${CONFIG.WECHAT.appId}&redirect_uri=${redirectUri}&response_type=code&scope=snsapi_base&state=${state}#wechat_redirect`;
  res.redirect(oauthUrl);
});

/**
 * GET /api/middleware/wechat/callback?code=xxx&state=xxx&pid=xxx
 * WeChat OAuth callback — exchange code for OpenID
 */
mwApi.get('/wechat/callback', async (req, res) => {
  const { code, state, pid } = req.query;
  
  if (!pid) return res.status(400).send('Missing pid');
  
  if (!CONFIG.WECHAT.appId || !code) {
    // Dev mode: openid passed directly
    const openid = req.query.openid || 'dev_openid_unknown';
    return res.redirect(`/survey/${pid}?openid=${openid}`);
  }
  
  // Verify state
  const storedPid = await redis.get(`wx_state:${state}`);
  if (!storedPid || storedPid !== pid) {
    return res.status(403).send('Invalid state parameter');
  }
  await redis.del(`wx_state:${state}`);
  
  try {
    // Exchange code for access_token + openid
    const tokenUrl = `https://api.weixin.qq.com/sns/oauth2/access_token?appid=${CONFIG.WECHAT.appId}&secret=${CONFIG.WECHAT.appSecret}&code=${code}&grant_type=authorization_code`;
    const tr = await fetch(tokenUrl);
    const td = await tr.json();
    
    if (td.errcode) {
      console.error('WeChat OAuth error:', td);
      return res.status(502).send('WeChat OAuth failed');
    }
    
    const openid = td.openid;
    res.redirect(`/survey/${pid}?openid=${openid}`);
  } catch (e) {
    console.error('WeChat callback error:', e);
    res.status(500).send('OAuth callback error');
  }
});

/**
 * GET /api/middleware/wechat/verify-openid/:pid?openid=xxx
 * Check if this OpenID has already submitted for this project
 */
mwApi.get('/wechat/verify-openid/:pid', async (req, res) => {
  const { pid } = req.params;
  const openid = req.query.openid;
  
  if (!openid) return res.status(400).json({ error: 'openid query param required' });
  
  const key = `wx_submitted:${pid}:${openid}`;
  const exists = await redis.exists(key);
  
  if (exists) {
    const data = await redis.get(key);
    const parsed = JSON.parse(data);
    return res.json({ 
      code: 200, 
      data: { submitted: true, openid, submittedAt: parsed.submittedAt, answerId: parsed.answerId } 
    });
  }
  
  res.json({ code: 200, data: { submitted: false, openid } });
});

/**
 * POST /api/middleware/wechat/bind
 * Bind OpenID to a submitted answer (called after successful saveAnswer)
 * Body: { projectId, openid, answerId }
 */
mwApi.post('/wechat/bind', async (req, res) => {
  const { projectId, openid, answerId } = req.body;
  if (!projectId || !openid) return res.status(400).json({ error: 'projectId and openid required' });
  
  const key = `wx_submitted:${projectId}:${openid}`;
  const data = JSON.stringify({ openid, answerId: answerId || '', submittedAt: Date.now() });
  await redis.set(key, data); // permanent until manually cleared
  
  res.json({ code: 200, data: { projectId, openid, bound: true } });
});

/**
 * GET /api/middleware/wechat/config/:pid
 * Get WeChat config for a project (for frontend to know appId etc.)
 */
mwApi.get('/wechat/config/:pid', async (req, res) => {
  const raw = await redis.get(`wx_config:${req.params.pid}`);
  if (!raw) {
    return res.json({ code: 200, data: { enabled: false } });
  }
  const cfg = JSON.parse(raw);
  res.json({ code: 200, data: { enabled: true, appId: CONFIG.WECHAT.appId || 'test', ...cfg } });
});

/**
 * POST /api/middleware/wechat/config
 * Configure WeChat settings for a project
 */
mwApi.post('/wechat/config', async (req, res) => {
  const { projectId, enabled, requireOpenId } = req.body;
  if (!projectId) return res.status(400).json({ error: 'projectId required' });
  await redis.set(`wx_config:${projectId}`, JSON.stringify({ enabled: !!enabled, requireOpenId: !!requireOpenId }));
  res.json({ code: 200, data: { projectId, enabled: !!enabled, requireOpenId: !!requireOpenId } });
});

app.use('/api/middleware', mwApi);

// ============ Encrypted Link Survey Access ============
// This endpoint serves surveys via encrypted link (no projectId in URL)
app.get('/s/:linkId', async (req, res) => {
  const raw = await redis.get(`link:${req.params.linkId}`);
  if (!raw) return res.status(404).send('链接不存在或已失效');
  
  const meta = JSON.parse(raw);
  const verification = verifyLinkToken(meta.token);
  if (!verification.valid) {
    await redis.del(`link:${req.params.linkId}`);
    return res.status(410).send(`链接已失效：${verification.reason}`);
  }
  
  if (meta.maxUses > 0 && meta.usedCount >= meta.maxUses) {
    return res.status(410).send('链接已达使用上限');
  }
  
  // Redirect to survey with token parameter
  res.redirect(`/api/public/loadProject?encrypted=${req.params.linkId}`);
});

// ============ saveAnswer pre-check ============
app.post('/api/public/saveAnswer', async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const rawBody = Buffer.concat(chunks).toString();
  
  try {
    const body = JSON.parse(rawBody);
    const { projectId, answer, tempSave } = body;
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    
    if (tempSave !== 1) {
      // 0. WeChat OpenID check (if configured)
      const wxConfig = await redis.get(`wx_config:${projectId}`);
      if (wxConfig) {
        const wxCfg = JSON.parse(wxConfig);
        if (wxCfg.enabled && wxCfg.requireOpenId) {
          const openid = req.headers['x-wechat-openid'] || body.openid;
          if (openid) {
            const wxKey = `wx_submitted:${projectId}:${openid}`;
            if (await redis.exists(wxKey)) {
              return res.json({ code: 4007, message: '您已通过微信提交过此问卷，感谢参与', data: { openid: openid.slice(0, 8) + '...' } });
            }
            // Mark OpenID after successful submission (will be bound after forward)
            body._wxOpenId = openid;
          }
        }
      }
      
      // 1. Basic quota check
      const quota = await getProjectQuota(projectId);
      if (quota.answerLimit > 0) {
        const count = await getAnswerCount(projectId);
        if (count >= quota.answerLimit) {
          return res.json({ code: 4001, message: `问卷已达到回收上限（${quota.answerLimit}份）`, data: { count, limit: quota.answerLimit } });
        }
      }
      
      // 2. Cross-quota check
      const crossCheck = await checkCrossQuota(projectId, answer || {});
      if (crossCheck.exceeded) {
        return res.json({ 
          code: 4006, 
          message: `该群体配额已满（${crossCheck.cellKey}：${crossCheck.currentCount}/${crossCheck.cellLimit}）`,
          data: { cellKey: crossCheck.cellKey, current: crossCheck.currentCount, limit: crossCheck.cellLimit },
        });
      }
      
      // 3. IP limit
      const ipKey = `ip_limit:${projectId}:${ip}`;
      const ipCount = await redis.incr(ipKey);
      if (ipCount === 1) await redis.expire(ipKey, 86400 * 30);
      if (ipCount > (quota.ipLimit || CONFIG.DEFAULT_IP_LIMIT)) {
        return res.json({ code: 4002, message: '您已提交过问卷，感谢参与', data: { count: ipCount, limit: quota.ipLimit } });
      }
      
      // 4. Dedup
      const hash = crypto.createHash('md5').update(JSON.stringify(answer)).digest('hex');
      const dupKey = `submit:${projectId}:${hash}`;
      if (await redis.exists(dupKey)) {
        return res.json({ code: 4003, message: '请勿重复提交相同内容' });
      }
      await redis.set(dupKey, ip, 'EX', 3600);
      
      // 5. Increment cross-quota count (after all checks pass)
      if (!crossCheck.noQuota && crossCheck.cellKey) {
        await incrCrossQuotaCount(projectId, crossCheck.cellKey);
      }
    }
    
    // Forward to SK
    const skRes = await fetch(`${CONFIG.SK_TARGET}/api/public/saveAnswer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Real-IP': ip,
        ...(req.headers.cookie ? { 'Cookie': req.headers.cookie } : {}),
        ...(req.headers.authorization ? { 'Authorization': req.headers.authorization } : {}),
      },
      body: rawBody,
    });
    const skData = await skRes.json();
    
    // Auto-bind WeChat OpenID if present and submission succeeded
    if (skData.code === 200 && body._wxOpenId && tempSave !== 1) {
      const wxKey = `wx_submitted:${projectId}:${body._wxOpenId}`;
      await redis.set(wxKey, JSON.stringify({
        openid: body._wxOpenId,
        answerId: skData.data?.answerId || '',
        submittedAt: Date.now(),
      }));
    }
    
    res.status(skRes.status).json(skData);
    
  } catch (e) {
    console.error('saveAnswer error:', e);
    try {
      const skRes = await fetch(`${CONFIG.SK_TARGET}/api/public/saveAnswer`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: rawBody,
      });
      res.status(skRes.status).json(await skRes.json());
    } catch (e2) {
      res.status(500).json({ code: 500, message: '服务异常' });
    }
  }
});

// ============ Static custom assets ============
app.use('/custom', express.static('/app/static'));

// ============ Proxy all other requests to SK with HTML injection ============
app.use('/', createProxyMiddleware({
  target: CONFIG.SK_TARGET,
  changeOrigin: true,
  selfHandleResponse: true,
  on: {
    proxyReq: (proxyReq, req) => {
      const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      if (ip) proxyReq.setHeader('X-Real-IP', ip);
    },
    proxyRes: (proxyRes, req, res) => {
      const contentType = proxyRes.headers['content-type'] || '';
      if (contentType.includes('text/html')) {
        let body = '';
        proxyRes.on('data', chunk => { body += chunk.toString(); });
        proxyRes.on('end', () => {
          // Inject custom CSS and JS before </head>
          const inject = `
  <link rel="stylesheet" href="/custom/custom.css">
  <script src="/custom/custom.js" defer></script>`;
          body = body.replace('</head>', inject + '</head>');
          delete proxyRes.headers['content-length'];
          res.writeHead(proxyRes.statusCode, proxyRes.headers);
          res.end(body);
        });
      } else {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
      }
    },
  },
}));

// ============ Start ============
init().then(() => {
  app.listen(CONFIG.PORT, () => {
    console.log(`🚀 SK Middleware v4 on port ${CONFIG.PORT} → ${CONFIG.SK_TARGET}`);
    console.log('   Features: quota, ip-limit, randomization, dedup, cross-quota, captcha, encrypted-links');
  });
}).catch(e => { console.error('Startup failed:', e); process.exit(1); });
