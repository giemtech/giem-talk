// Vubby - função "livekit-token" (Supabase Edge Function)
// Gera a "senha" temporária para entrar numa sala de voz/vídeo,
// só para quem está logado e faz parte do servidor ou da conversa.
import { createClient } from "npm:@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Não autorizado" }, 401);

    const { room } = await req.json();
    const [kind, id] = String(room).split("_");

    // Confere permissão usando as regras de segurança do banco
    if (kind === "ch") {
      const { data } = await supabase.from("channels").select("id,type").eq("id", id).maybeSingle();
      if (!data || data.type !== "voice") return json({ error: "Sem acesso a essa sala" }, 403);
    } else if (kind === "dm") {
      const { data } = await supabase.from("dms").select("id").eq("id", id).maybeSingle();
      if (!data) return json({ error: "Sem acesso a essa conversa" }, 403);
    } else if (kind === "lfg") {
      // sala do time montado no mural "Procurando time": só quem montou ou entrou no time
      const { data } = await supabase.rpc("lfg_in", { pid: id });
      if (!data) return json({ error: "Você não está nesse time" }, 403);
    } else if (kind === "mix") {
      // sala de cada time do mix: mix_<id>_a ou mix_<id>_b, só para quem está nesse time
      const team = String(room).split("_")[2];
      const { data } = await supabase.rpc("mix_team_of", { mid: id });
      if (!data || data !== team) return json({ error: "Essa sala é do outro time" }, 403);
    } else {
      return json({ error: "Sala inválida" }, 400);
    }

    const { data: profile } = await supabase.from("profiles").select("username,display_name,avatar_color").eq("id", user.id).single();

    if (!Deno.env.get("LIVEKIT_API_KEY") || !Deno.env.get("LIVEKIT_API_SECRET")) return json({ error: "Chaves do LiveKit não configuradas no Supabase" }, 500);
    const at = new AccessToken(Deno.env.get("LIVEKIT_API_KEY")!, Deno.env.get("LIVEKIT_API_SECRET")!, {
      identity: user.id,
      name: profile?.display_name || profile?.username || "usuário",
      metadata: JSON.stringify({ color: profile?.avatar_color }),
      ttl: "8h",
    });
    at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true });

    return json({ token: await at.toJwt() });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
