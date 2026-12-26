import { getTicketAttachment } from "@/server/support";
import { requireDashboardSeller } from "../../../../session";

export async function GET(request: Request, { params }: RouteContext<"/dashboard/support/tickets/[id]/attachment">) {
  const [seller, { id }] = await Promise.all([requireDashboardSeller(), params]);
  const attachment = await getTicketAttachment(seller, id, new URL(request.url).searchParams.get("message") ?? undefined);
  if (!attachment) return new Response(null, { status: 404 });
  const filename = encodeURIComponent(attachment.name).replace(/['()*]/g, character =>
    `%${character.charCodeAt(0).toString(16)}`);
  return new Response(new Uint8Array(attachment.content), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${filename}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
