"use client";

import { Alert, AlertAction, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function DashboardError({ retry }: { retry: () => void }) {
  return (
    <Alert role="alert" color="destructive">
      <AlertTitle>اطلاعات داشبورد بارگذاری نشد.</AlertTitle>
      <AlertAction>
        <Button type="button" size="sm" onClick={retry}>تلاش دوباره</Button>
      </AlertAction>
    </Alert>
  );
}
