import type { Metadata } from "next";
import DomainCredentialSettings from "@/components/settings/DomainCredentialSettings";
import { useTranslation } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  // oxlint-disable-next-line rules-of-hooks
  const { t } = await useTranslation();
  return {
    title: `${t("settings.domain_credentials.title")} | Karakeep`,
  };
}

export default function DomainCredentialSettingsPage() {
  return <DomainCredentialSettings />;
}
