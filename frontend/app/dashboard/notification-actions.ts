"use server";

import { database } from "@/server/db";
import { isUuid } from "@/server/payment-rules";
import { requireDashboardSeller } from "./session";

export type PaymentNotification = { id: string; title: string; finishedAt: Date; read: boolean; state: "success" | "failure" };

export async function hasUnreadNotifications() {
  const { businessId } = await requireDashboardSeller();
  const { rows: [result] } = await database().query<{ unread: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM payment_attempt a JOIN payment_link l ON l.id = a.link_id
       WHERE l.business_id = $1 AND a.notify_in_panel AND a.notification_read_at IS NULL
     ) AS unread`, [businessId],
  );
  return result.unread;
}

export async function listNotifications() {
  const { businessId } = await requireDashboardSeller();
  const { rows } = await database().query<PaymentNotification>(
    `SELECT a.id, l.title, a.state, a.finished_at AS "finishedAt", a.notification_read_at IS NOT NULL AS read
     FROM payment_link l JOIN payment_attempt a ON l.id = a.link_id
     WHERE l.business_id = $1 AND a.notify_in_panel
     ORDER BY a.finished_at DESC, a.id DESC`,
    [businessId],
  );
  return rows;
}

export async function markNotificationsRead(ids: string[]) {
  const { businessId } = await requireDashboardSeller();
  if (!Array.isArray(ids) || !ids.every(id => typeof id === "string" && isUuid(id))) return [];
  const { rows } = await database().query<{ id: string }>(
    `UPDATE payment_attempt a SET notification_read_at = COALESCE(a.notification_read_at, statement_timestamp())
     FROM payment_link l WHERE a.link_id = l.id AND l.business_id = $1 AND a.id = ANY($2::uuid[]) AND a.notify_in_panel
     RETURNING a.id`,
    [businessId, ids],
  );
  return rows.map(({ id }) => id);
}
