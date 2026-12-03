import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleAuth } from "npm:google-auth-library@9.15.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  try {
    const authHeader = req.headers.get("Authorization") || "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "");
    if (!jwt) return json({ error: "Unauthorized" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: `Bearer ${jwt}` } } });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ error: "Unauthorized" }, 401);

    const body = await req.json();
    if (body.type !== "direct_message" || !body.conversation_id) return json({ error: "Unsupported notification type" }, 400);

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: conversation, error: conversationError } = await admin
      .from("direct_conversations").select("user_one,user_two").eq("id", body.conversation_id).maybeSingle();
    if (conversationError || !conversation) return json({ error: "Conversation not found" }, 404);
    const senderId = authData.user.id;
    const recipientId = conversation.user_one === senderId ? conversation.user_two :
      conversation.user_two === senderId ? conversation.user_one : null;
    if (!recipientId) return json({ error: "Not a conversation participant" }, 403);

    const { data: message } = await admin.from("direct_messages")
      .select("body").eq("conversation_id", body.conversation_id)
      .eq("sender_id", senderId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const { data: sender } = await admin.from("profiles").select("display_name").eq("id", senderId).maybeSingle();
    const { data: tokens, error: tokenError } = await admin.from("push_subscriptions")
      .select("fcm_token").eq("user_id", recipientId);
    if (tokenError) throw tokenError;
    if (!tokens?.length) return json({ sent: 0, message: "Recipient has no registered devices" });

    const serviceAccountRaw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT");
    if (!serviceAccountRaw) return json({ error: "Missing FIREBASE_SERVICE_ACCOUNT secret" }, 500);
    const serviceAccount = JSON.parse(serviceAccountRaw);
    const googleAuth = new GoogleAuth({ credentials: serviceAccount, scopes: ["https://www.googleapis.com/auth/firebase.messaging"] });
    const authClient = await googleAuth.getClient();
    const access = await authClient.getAccessToken();
    const accessToken = typeof access === "string" ? access : access.token;
    if (!accessToken) throw new Error("Could not obtain Firebase access token");

    const title = sender?.display_name || "មិត្តភក្តិ";
    const text = String(message?.body || "អ្នកមានសារថ្មី").slice(0, 120);
    const results = await Promise.all(tokens.map(async ({ fcm_token }) => {
      const response = await fetch(`https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ message: { token: fcm_token, data: { title: "សារថ្មី · NAN PARTY", body: `${title}: ${text}`, url: "/" } } }),
      });
      if (response.status === 404 || response.status === 400) {
        const details = await response.text();
        if (/UNREGISTERED|NOT_FOUND|registration-token-not-registered/i.test(details)) {
          await admin.from("push_subscriptions").delete().eq("fcm_token", fcm_token);
        }
      }
      return response.ok;
    }));
    return json({ sent: results.filter(Boolean).length, total: results.length });
  } catch (error) {
    console.error("send-push-notification:", error);
    return json({ error: error instanceof Error ? error.message : "Unexpected error" }, 500);
  }
});
