import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { GoogleAuth } from "npm:google-auth-library@9.15.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const PACKAGES: Record<string, number> = {
  nan_diamond_049: 540,
  nan_diamond_099: 1090,
  nan_diamond_299: 3290,
  nan_diamond_699: 7690,
  nan_diamond_3499: 38490,
  nan_diamond_8499: 93490,
  nan_diamond_24999: 274990,
};

Deno.serve(async (req) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!jwt) return json({ error: "សូម Login មុនទិញពេជ្រ" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const serviceAccountRaw = Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON");
    const packageName = Deno.env.get("GOOGLE_PLAY_PACKAGE_NAME") || "com.nanparty.app";
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json({ error: "Supabase server configuration is incomplete" }, 500);
    }
    if (!serviceAccountRaw) {
      return json({ error: "មិនទាន់ភ្ជាប់ Google Play Developer API service account ទេ" }, 503);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: "Bearer " + jwt } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ error: "Session មិនត្រឹមត្រូវ សូម Login ម្តងទៀត" }, 401);

    const body = await req.json();
    const productId = String(body?.productId || "");
    const purchaseToken = String(body?.purchaseToken || "");
    const diamonds = PACKAGES[productId];
    if (!diamonds || purchaseToken.length < 10 || purchaseToken.length > 8192) {
      return json({ error: "ព័ត៌មានការទិញមិនត្រឹមត្រូវ" }, 400);
    }

    const credentials = JSON.parse(serviceAccountRaw);
    const googleAuth = new GoogleAuth({
      credentials,
      scopes: ["https://www.googleapis.com/auth/androidpublisher"],
    });
    const authClient = await googleAuth.getClient();
    const access = await authClient.getAccessToken();
    const accessToken = typeof access === "string" ? access : access.token;
    if (!accessToken) throw new Error("Google Play API authentication failed");

    const base = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/"
      + encodeURIComponent(packageName) + "/purchases/products/"
      + encodeURIComponent(productId) + "/tokens/" + encodeURIComponent(purchaseToken);
    const verifyResponse = await fetch(base, {
      headers: { Authorization: "Bearer " + accessToken },
    });
    if (!verifyResponse.ok) {
      const detail = await verifyResponse.text();
      console.error("Google Play purchase lookup failed:", verifyResponse.status, detail);
      return json({ error: "Google Play មិនអាចផ្ទៀងផ្ទាត់ការទិញនេះបានទេ" }, 402);
    }

    const purchase = await verifyResponse.json();
    if (Number(purchase.purchaseState) !== 0) {
      return json({ error: "ការទូទាត់មិនទាន់បានបញ្ចប់ទេ។ សូមពិនិត្យ Google Play ម្តងទៀត" }, 409);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: credited, error: creditError } = await admin.rpc(
      "nan_party_credit_google_play_diamonds",
      {
        p_user_id: authData.user.id,
        p_purchase_token: purchaseToken,
        p_product_id: productId,
        p_diamonds: diamonds,
        p_order_id: purchase.orderId || null,
        p_purchase_time: purchase.purchaseTimeMillis
          ? new Date(Number(purchase.purchaseTimeMillis)).toISOString()
          : null,
      },
    );
    if (creditError) {
      console.error("Diamond credit failed:", creditError);
      return json({ error: "ផ្ទៀងផ្ទាត់បាន ប៉ុន្តែបញ្ចូលពេជ្រមិនបានទេ។ សូមទាក់ទង Support" }, 500);
    }

    let consumePending = false;
    if (Number(purchase.consumptionState) === 0) {
      const consumeResponse = await fetch(base + ":consume", {
        method: "POST",
        headers: { Authorization: "Bearer " + accessToken },
      });
      if (!consumeResponse.ok) {
        consumePending = true;
        console.error("Google Play consume pending:", consumeResponse.status, await consumeResponse.text());
      }
    }

    return json({
      success: true,
      diamonds: Number(credited?.diamonds || diamonds),
      balance: Number(credited?.balance || 0),
      alreadyCredited: !!credited?.already_credited,
      consumePending,
    });
  } catch (error) {
    console.error("verify-play-purchase:", error);
    return json({ error: error instanceof Error ? error.message : "Unexpected server error" }, 500);
  }
});
