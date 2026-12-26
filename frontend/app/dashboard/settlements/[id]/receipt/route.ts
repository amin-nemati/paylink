import { renderTablePdf } from "../../../table-export-pdf";
import { getSeller } from "@/server/seller";
import { getSettlement } from "@/server/settlements";
import { settlementReceiptFields, settlementReceiptTitle } from "../../receipt-fields";

export async function GET(request: Request, { params }: RouteContext<"/dashboard/settlements/[id]/receipt">) {
  const seller = await getSeller(request.headers);
  if (!seller) return new Response("ابتدا وارد حساب شوید.", { status: 401 });
  const { id } = await params;
  const item = await getSettlement(seller, id);
  if (!item) return new Response("رسید پیدا نشد.", { status: 404 });

  const pdf = await renderTablePdf(settlementReceiptTitle, ["شرح", "جزئیات"],
    settlementReceiptFields(item).map(({ label, value }) => [label, value]));
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="paylink-settlement-${item.id}.pdf"`,
    },
  });
}
