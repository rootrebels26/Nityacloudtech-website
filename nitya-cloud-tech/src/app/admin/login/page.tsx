import { redirect } from "next/navigation";

export default async function AdminLoginRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  const next = sp?.next && sp.next.startsWith("/") ? `?next=${encodeURIComponent(sp.next)}` : "";
  redirect(`/login${next}`);
}
