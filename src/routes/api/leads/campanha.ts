import { createFileRoute } from "@tanstack/react-router";

/**
 * POST /api/leads/campanha
 * Recebe lead de campanha (Meta Lead Ads via Make/Pabbly). O handler e o
 * cliente admin do Supabase são importados dinamicamente dentro do handler
 * para nunca entrarem no bundle do navegador. Ver docs/campanha-leads.md.
 */
export const Route = createFileRoute("/api/leads/campanha")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleCampaignLeadRequest } = await import("@/lib/crm-campaign-lead.server");
        return handleCampaignLeadRequest(request);
      },
      GET: async () =>
        new Response(JSON.stringify({ ok: false, error: "method_not_allowed" }), {
          status: 405,
          headers: { "content-type": "application/json; charset=utf-8" },
        }),
    },
  },
});
