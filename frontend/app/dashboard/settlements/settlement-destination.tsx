import { findBankByName } from "@/lib/bank-directory";
import { BankLogo } from "../settings/bank-controls";

export function SettlementDestination({ label }: { label: string }) {
  const account = /^(.*) · ([۰-۹]{4})$/.exec(label);
  if (!account) return <bdi>{label}</bdi>;

  const [, name, tail] = account;
  return (
    <span className="inline-flex max-w-full items-center gap-2 text-start">
      <BankLogo path={findBankByName(name)?.logo} label={name} />
      <bdi dir="ltr" className="whitespace-nowrap tabular-nums" aria-label={`شبا با پایان ${tail}`}>
        IR••••{tail}
      </bdi>
    </span>
  );
}
