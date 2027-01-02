"use client";

import { MessageSquareWarning } from "lucide-react";
import { useAppPref } from "@/components/app-pref-provider";
import { REPO_URL } from "@/components/brand";
import { MenuRow } from "@/components/panel-fields";

/** Opens an issue with the link to what is on the screen already in it: the link is the whole state of the app. */
export function ReportRow() {
  const { t } = useAppPref();
  const report = () => {
    const body = `${window.location.href}\n\n${t.reportBody}\n`;
    window.open(`${REPO_URL}/issues/new?${new URLSearchParams({ body })}`, "_blank", "noopener");
  };
  return <MenuRow icon={<MessageSquareWarning />} label={t.report} onClick={report} />;
}
