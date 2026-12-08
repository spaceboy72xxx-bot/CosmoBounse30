import { context as cCtx, reddit as cReddit, redis as cRedis } from '@devvit/web/server';
import {once} from 'node:events'
import type {IncomingMessage, ServerResponse} from 'node:http'
import {context, reddit} from '@devvit/web/server'
import type {
  PartialJsonValue,
  TriggerResponse,
  UiResponse,
} from '@devvit/web/shared'
import {
  Endpoint,
  EndpointMethod,
  type ErrorRsp,
  type GetCounterRsp,
  type IncCounterReq,
  type IncCounterRsp,
} from '../shared/api.ts'
import {dbGetCounter, dbIncCounter} from './db.ts'

type AnyRsp =
  | GetCounterRsp
  | IncCounterRsp
  | UiResponse
  | TriggerResponse
  | ErrorRsp

async function templateOnReq(
  reqMsg: IncomingMessage,
  rspMsg: ServerResponse,
): Promise<void> {
  try {
    await route(reqMsg, rspMsg)
  } catch (err) {
    const msg = `server error; ${err instanceof Error ? err.stack : err}`
    console.error(msg)
    writeJson<ErrorRsp>(500, {error: msg, status: 500}, rspMsg)
  }
}

async function route(
  reqMsg: IncomingMessage,
  rspMsg: ServerResponse,
): Promise<void> {
  const endpoint = reqMsg.url?.slice(1) as Endpoint
  const method = EndpointMethod[endpoint]

  let rsp: AnyRsp
  if (method !== reqMsg.method) {
    rsp = {error: 'not found', status: 404}
  } else {
    switch (endpoint) {
      case Endpoint.GetCounter:
        rsp = await routeGetCounter()
        break
      case Endpoint.IncCounter:
        rsp = await routeInc(reqMsg)
        break
      case Endpoint.OnMenuNewPost:
        rsp = await routeMenuNewPost()
        break
      case Endpoint.OnAppInstall:
        rsp = await routeAppInstall()
        break
      default:
        endpoint satisfies never
        rsp = {error: 'not found', status: 404}
        break
    }
  }

  writeJson<PartialJsonValue>('status' in rsp ? rsp.status : 200, rsp, rspMsg)
}

async function routeGetCounter(): Promise<GetCounterRsp> {
  const t3 = context.postId
  if (!t3) throw Error('no t3')
  return {count: await dbGetCounter(t3)}
}

async function routeInc(reqMsg: IncomingMessage): Promise<IncCounterRsp> {
  const t3 = context.postId
  if (!t3) throw Error('no t3')
  const req = await readJson<IncCounterReq>(reqMsg)
  return {count: await dbIncCounter(t3, req.amount)}
}

async function routeMenuNewPost(): Promise<UiResponse> {
  const post = await reddit.submitCustomPost({title: context.appSlug})
  return {
    showToast: {text: `Post ${post.id} created.`, appearance: 'success'},
    navigateTo: post.url,
  }
}

async function routeAppInstall(): Promise<TriggerResponse> {
  await reddit.submitCustomPost({title: context.appSlug})
  return {}
}

async function readJson<T>(reqMsg: IncomingMessage): Promise<T> {
  const chunks: Uint8Array[] = []
  reqMsg.on('data', chunk => chunks.push(chunk))
  await once(reqMsg, 'end')
  return JSON.parse(`${Buffer.concat(chunks)}`)
}

function writeJson<T extends PartialJsonValue>(
  status: number,
  json: Readonly<T>,
  rsp: ServerResponse,
): void {
  const body = JSON.stringify(json)
  const len = Buffer.byteLength(body)
  rsp.writeHead(status, {
    'Content-Length': len,
    'Content-Type': 'application/json',
  })
  rsp.end(body)
}

async function readBody(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString('utf8');
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}

function sendJson(res: ServerResponse, code: number, data: unknown) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

async function getCosmoState(username: string) {
  const today = new Date().toISOString().slice(0, 10);
  const rawUser = await cRedis.get(`cosmo:u:${username}`);
  let u = { best: 0, bestDay: '', streak: 0, lastDay: '', unlockedLevel: 1 };
  if (rawUser) { try { u = { ...u, ...JSON.parse(rawUser) }; } catch {} }
  const raidRaw = await cRedis.get(`cosmo:raid:${today}`);
  const raidTotal = Number(raidRaw || 0);
  let leaderboard: Array<{ member: string; score: number }> = [];
  try {
    leaderboard = await cRedis.zRange(`cosmo:lb:${today}`, 0, 4, { by: 'rank', reverse: true });
  } catch {}
  return {
    username,
    today,
    dailyBest: u.bestDay === today ? u.best : 0,
    streak: u.streak || 0,
    unlockedLevel: u.unlockedLevel || 1,
    raidTotal,
    leaderboard
  };
}

export async function onReq(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/api/cosmo/state' && req.method === 'GET') {
    try {
      const username = (await cReddit.getCurrentUsername()) ?? 'Redditor';
      return sendJson(res, 200, await getCosmoState(username));
    } catch (e: any) {
      return sendJson(res, 500, { error: String(e?.message || e) });
    }
  }
  if (url.pathname === '/api/cosmo/save' && req.method === 'POST') {
    try {
      const username = (await cReddit.getCurrentUsername()) ?? 'Redditor';
      const body = await readBody(req);
      const score = Math.max(0, Number(body.score || 0));
      const level = Math.max(1, Math.min(30, Number(body.level || 1)));
      const won = Boolean(body.won);
      const killed = Math.max(0, Math.min(200, Number(body.aliensKilled || 0)));
      const today = new Date().toISOString().slice(0, 10);

      const rawUser = await cRedis.get(`cosmo:u:${username}`);
      let u = { best: 0, bestDay: '', streak: 0, lastDay: '', unlockedLevel: 1 };
      if (rawUser) { try { u = { ...u, ...JSON.parse(rawUser) }; } catch {} }

      if (won && level >= u.unlockedLevel && level < 30) u.unlockedLevel = level + 1;
      if (u.bestDay !== today || score > u.best) {
        u.best = score;
        u.bestDay = today;
      }
      if (won && u.lastDay !== today) {
        u.streak = (u.streak || 0) + 1;
        u.lastDay = today;
      }
      await cRedis.set(`cosmo:u:${username}`, JSON.stringify(u));
      if (score > 0 && u.bestDay === today) {
        await cRedis.zAdd(`cosmo:lb:${today}`, { member: username, score: u.best });
      }
      if (killed > 0) {
        await cRedis.incrBy(`cosmo:raid:${today}`, killed);
      }
      if (username !== 'Redditor' && cCtx.subredditName) {
        try {
          await cReddit.setUserFlair({
            subredditName: cCtx.subredditName,
            username,
            text: `🛸 Lv.${u.unlockedLevel} • 🔥 ${u.streak}d`
          });
        } catch {}
      }
      return sendJson(res, 200, await getCosmoState(username));
    } catch (e: any) {
      return sendJson(res, 500, { error: String(e?.message || e) });
    }
  }
  if (url.pathname === '/api/cosmo/share' && req.method === 'POST') {
    try {
      const username = (await cReddit.getCurrentUsername()) ?? 'Redditor';
      const body = await readBody(req);
      const text = String(body.text || '').slice(0, 400);
      if (!text || !cCtx.postId) return sendJson(res, 400, { ok: false, error: 'Missing postId or text' });
      const cdKey = `cosmo:cd:${username}`;
      if (await cRedis.get(cdKey)) return sendJson(res, 429, { ok: false, error: 'Please wait 20s before sharing again.' });
      await cRedis.set(cdKey, '1', { expiration: new Date(Date.now() + 20000) });
      await cReddit.submitComment({ id: cCtx.postId, text: `**u/${username}** played **CosmoBounce 30**:\n\n${text}` });
      return sendJson(res, 200, { ok: true });
    } catch (e: any) {
      return sendJson(res, 500, { ok: false, error: String(e?.message || e) });
    }
  }
  return templateOnReq(req, res);
}
