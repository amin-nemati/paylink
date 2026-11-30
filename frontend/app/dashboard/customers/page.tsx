import type { Metadata } from "next";
import Link from "next/link";
import { Plus, UsersRound } from "lucide-react";
import { listCustomers } from "@/server/customers";
import { requireDashboardSeller } from "../session";

export const metadata: Metadata = { title: "مشتریان | پی‌لینک" };

export default async function Customers() {
  const seller = await requireDashboardSeller();
  const customers = await listCustomers(seller);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 lg:mb-8">
        <h1 className="text-2xl font-extrabold lg:text-3xl">مشتریان</h1>
        <Link href="/dashboard/customers/new" className="btn btn-secondary">
          <Plus size={18} aria-hidden="true" /> ثبت مشتری
        </Link>
      </div>
      <section aria-label="دفترچهٔ مشتریان" className="card overflow-hidden border border-base-300 bg-base-100">
        {customers.length ? (
          <table className="table table-fixed">
            <thead className="bg-base-200 text-neutral">
              <tr>
                <th scope="col" className="ps-4 sm:ps-6">نام مشتری</th>
                <th scope="col" className="w-1/2 pe-4 sm:pe-6">اطلاعات تماس</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-300">
              {customers.map(customer => (
                <tr key={customer.id}>
                  <th scope="row" className="py-3 ps-4 sm:ps-6">
                    <Link href={`/dashboard/customers/${customer.id}`} className="wrap-anywhere font-semibold text-secondary hover:underline">
                      {customer.name}
                    </Link>
                  </th>
                  <td className="pe-4 text-neutral sm:pe-6">
                    <bdi className="wrap-anywhere">{customer.contact ?? "ثبت نشده"}</bdi>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="grid justify-items-center gap-3 px-4 py-12 text-center">
            <UsersRound size={24} className="text-neutral" aria-hidden="true" />
            <p className="text-sm text-neutral">هنوز مشتری‌ای ثبت نشده است.</p>
          </div>
        )}
      </section>
    </>
  );
}
