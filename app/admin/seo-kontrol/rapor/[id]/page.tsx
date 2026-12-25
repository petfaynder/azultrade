import { redirect } from "next/navigation";

export default async function AmuraAliasSeoReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/admin/seo-command/rapor/${encodeURIComponent(id)}`);
}
