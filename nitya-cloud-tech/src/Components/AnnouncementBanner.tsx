import Link from "next/link";

export type HomepageBannerConfig = {
  enabled: boolean;
  badge_text: string;
  message: string;
  secondary_cta_text: string | null;
  secondary_cta_url: string | null;
  primary_cta_text: string | null;
  primary_cta_url: string | null;
};

export const DEFAULT_HOMEPAGE_BANNER: HomepageBannerConfig = {
  enabled: true,
  badge_text: "Enrolment open",
  message: "Upcoming live batches for Microsoft Fabric, Databricks & Cloud Data Engineering.",
  secondary_cta_text: "Browse programs",
  secondary_cta_url: "/programs",
  primary_cta_text: "Book Consultation →",
  primary_cta_url: "/contact?type=consulting",
};

function sanitizeHref(url: string | null | undefined, fallback: string): string {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (trimmed.startsWith("https://")) return trimmed;
  return fallback;
}

function BannerActionLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: React.ReactNode;
}) {
  if (href.startsWith("https://")) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export default function AnnouncementBanner({
  banner = DEFAULT_HOMEPAGE_BANNER,
}: {
  banner?: HomepageBannerConfig;
}) {
  if (!banner.enabled) {
    return null;
  }

  return (
    <div className="w-full border-b-2 border-[#111111] bg-[#111111] px-4 py-2.5 text-white sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
        <p className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-[13px]">
          {banner.badge_text ? (
            <span className="font-y2k-mono rounded border border-[#111111] bg-[#7CFF00] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#111111]">
              {banner.badge_text}
            </span>
          ) : null}
          <span className="text-slate-200">{banner.message}</span>
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {banner.secondary_cta_text && banner.secondary_cta_url ? (
            <BannerActionLink
              href={sanitizeHref(banner.secondary_cta_url, "/programs")}
              className="rounded-lg border border-white/30 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              {banner.secondary_cta_text}
            </BannerActionLink>
          ) : null}
          {banner.primary_cta_text && banner.primary_cta_url ? (
            <BannerActionLink
              href={sanitizeHref(banner.primary_cta_url, "/contact?type=consulting")}
              className="rounded-lg border border-[#111111] bg-[#7CFF00] px-3 py-1 text-xs font-bold text-[#111111] transition hover:bg-[#9B6BFF] hover:text-white"
            >
              {banner.primary_cta_text}
            </BannerActionLink>
          ) : null}
        </div>
      </div>
    </div>
  );
}
