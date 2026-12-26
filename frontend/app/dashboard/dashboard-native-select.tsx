import type { ComponentProps } from "react";
import { ChevronDownIcon } from "@/components/icons";

export function DashboardNativeSelect(props: ComponentProps<"select">) {
  return (
    <div className="dashboard-native-select relative grid min-w-0">
      <select {...props} />
      <ChevronDownIcon className="dropdown-chevron pointer-events-none absolute end-2 top-1/2 hidden size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
