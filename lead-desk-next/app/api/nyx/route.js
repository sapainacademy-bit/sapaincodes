import Anthropic from '@anthropic-ai/sdk';
import { getMember } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_TURNS = 20;
const MAX_CHARS = 60000;

// Nyx, the Lead Desk guide. Streams Claude's answer back as plain text.
// Only signed-in team members can use it; the Claude API key never leaves the server.
export async function POST(request) {
  const { member } = await getMember();
  if (!member) return Response.json({ error: 'Not signed in' }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: 'Nyx is not set up yet (ANTHROPIC_API_KEY missing).' }, { status: 503 });

  let turns;
  try { ({ turns } = await request.json()); } catch { return Response.json({ error: 'Bad request' }, { status: 400 }); }
  if (!Array.isArray(turns) || !turns.length) return Response.json({ error: 'No messages' }, { status: 400 });

  const messages = turns.slice(-MAX_TURNS)
    .filter((t) => t && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string' && t.content.trim())
    .map((t) => ({ role: t.role, content: t.content }));
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (!messages.length) return Response.json({ error: 'No messages' }, { status: 400 });
  if (messages.reduce((n, m) => n + m.content.length, 0) > MAX_CHARS) return Response.json({ error: 'Too long' }, { status: 413 });

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const stream = client.messages.stream({
    model: process.env.NYX_MODEL || 'claude-haiku-5-5',
    max_tokens: 1024,
    messages,
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      stream.on('text', (delta) => controller.enqueue(encoder.encode(delta)));
      stream.on('end', () => controller.close());
      stream.on('error', (err) => { console.error('Nyx error', err); controller.error(err); });
    },
    cancel() { stream.abort(); },
  });
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}
