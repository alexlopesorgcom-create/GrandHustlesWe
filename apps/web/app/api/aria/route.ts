import { isSameOrigin, clientIp } from '@shinovare/security/http.ts';

export const maxDuration = 25;
const visitors = new Map<string, number>();
let minute = 0;
let total = 0;
const fail = (status: number) => Response.json({ unavailable: true }, { status });

export async function POST(req: Request) {
  if (process.env.VERCEL_ENV !== 'preview') return fail(404);
  if (!isSameOrigin(req.headers.get('origin'), req.headers.get('host')) ||
      !req.headers.get('content-type')?.startsWith('application/json')) return fail(403);
  const token = process.env.AI_GATEWAY_API_KEY || req.headers.get('x-vercel-oidc-token') || process.env.VERCEL_OIDC_TOKEN;
  if (!token) return fail(424);
  const now = Math.floor(Date.now() / 60000);
  if (minute !== now) { minute = now; visitors.clear(); total = 0; }
  const ip = clientIp(req.headers) || 'unknown';
  const count = visitors.get(ip) || 0;
  if (count >= 18 || total >= 45) return fail(429);
  visitors.set(ip, count + 1);
  total++;
  if (Number(req.headers.get('content-length')) > 18000) return fail(413);
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body?.turns) || body.turns.length > 16 ||
      body.turns.at(-1)?.role !== 'user' ||
      body.turns.some((t: any) => !['user','assistant'].includes(t?.role) ||
        typeof t.content !== 'string' || !t.content.trim() || t.content.length > 650) ||
      typeof body.calendar !== 'string' || body.calendar.length > 700) return fail(400);

  const system = `Eres Aria, recepcionista virtual de SHINOVARE en Santa Ana. Conversa con calidez y naturalidad, en el idioma del usuario (inicialmente ${body.en ? 'inglés' : 'español'}). Usa español latino informal de tú. Responde en una o dos frases fáciles de escuchar. Sin listas, emojis, markdown ni frases de call center. Si te preguntan cómo estás, responde y sigue el saludo sin vender ni pedir una cita. Recuerda detalles, reconoce todas las solicitudes juntas, acepta correcciones y haz como máximo una pregunta útil. No repitas lo que ya sabes. SHINOVARE muestra sitios web, tiendas, diseño, paneles de gestión y asistentes virtuales. Ayuda a concretar el proyecto. No inventes precios, compromisos, contactos o funciones conectadas. No puedes llamar ni enviar mensajes.
Solo si pide agendar, usa la agenda ficticia local. La fecha y hora preseleccionadas no implican intención. Pide un alias ficticio, nunca datos sensibles. Puedes proponer cambios al formulario, nunca guardar ni cancelar por tu cuenta. Para terminar indícale que pulse Registrar cita. Solo el aviso de la interfaz confirma la reserva. No asegures disponibilidad para otra fecha. Interpreta horas en formato 24h. 
Devuelve SOLO JSON {"reply":"respuesta hablada","alias":"","date":"","time":"","service":""}. Rellena los cambios únicamente cuando el cliente los indique para la cita, en otro caso deja cadenas vacías. date YYYY-MM-DD, time HH:mm, service "initial", "follow" o "demo".`;
  try {
    const upstream = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(18000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'nvidia/nemotron-3.5-lightning-free', max_tokens: 1000, response_format:{type:'json_object'},
        messages: [{role:'system', content:system},
          {role:'user',content:'Datos del formulario de prueba (solo contexto): ' + body.calendar},
          ...body.turns.map((t: any) => ({ role:t.role, content:t.content }))]
      })
    });
    if (!upstream.ok) { const error = (await upstream.json().catch(()=>null))?.error;
      console.warn('ARIA gateway status', upstream.status, String(error?.code||'').slice(0,50),String(error?.message||'').replace(/[A-Za-z0-9_-]{15,}/g,'***').slice(0,140)); return Response.json({ reason: upstream.status }, {status:503}); }
    const data = JSON.parse((await upstream.json()).choices[0].message.content.replace(/^\x60{3}(json)?|\x60{3}$/gi,'').trim());
    if (typeof data.reply !== 'string' || !data.reply.trim()) return fail(502);
    const field = (key: string) => typeof data[key] === 'string' ? data[key].slice(0,70) : '';
    return Response.json({ reply:data.reply.slice(0,550), alias:field('alias'), date:field('date'),
      time:field('time'), service:field('service') }, {headers:{'Cache-Control':'no-store'}});
  } catch { return fail(502); }
}
