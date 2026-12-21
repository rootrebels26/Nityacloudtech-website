"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, Download, ExternalLink, Printer } from "lucide-react";

import { Badge, Button, Card, EmptyState, ErrorState, SkeletonTable, buttonClasses } from "@/Components/ui";

type CertRow = {
  id: number;
  course_title: string;
  certificate_code: string;
  notes: string | null;
  has_file?: boolean;
  download_url?: string | null;
  issued_at: string;
};

export default function StudentCertificatesPage() {
  const [items, setItems] = useState<CertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/user/proxy/lms/me/certificates", { cache: "no-store" });
      if (!res.ok) {
        setError(true);
        return;
      }
      const json = (await res.json()) as { items?: CertRow[] };
      setItems(json.items ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Certificates
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Verified completion credentials issued by Nitya CloudTech administrators.
          </p>
        </div>
        {items.length > 0 ? (
          <Button size="sm" variant="secondary" onClick={() => window.print()}>
            <Printer size={14} /> Print certificate
          </Button>
        ) : null}
      </header>

      {loading ? (
        <Card>
          <SkeletonTable rows={2} />
        </Card>
      ) : error ? (
        <ErrorState description="Certificates unavailable right now." onRetry={load} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Award size={20} />}
            title="No certificates issued yet"
            description="Complete your enrolled course requirements to receive a verified certificate."
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((cert) => (
            <Card key={cert.id} className="space-y-3 border-[var(--ui-accent)]/30">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="success">
                  <Award size={12} /> Verified
                </Badge>
                <span className="font-mono text-xs text-[var(--ui-text-muted)]">
                  {cert.certificate_code}
                </span>
              </div>
              <h2 className="text-base font-semibold text-[var(--ui-text)]">
                {cert.course_title}
              </h2>
              {cert.notes ? (
                <p className="text-xs text-[var(--ui-text-muted)]">{cert.notes}</p>
              ) : null}
              <p className="text-xs text-[var(--ui-text-muted)]">
                Issued on {new Date(cert.issued_at).toLocaleDateString("en-IN")}
              </p>
              {cert.has_file || cert.download_url ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={`${cert.download_url || `/api/user/proxy/lms/certificates/${cert.id}/download`}?inline=1`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClasses({ size: "sm", variant: "secondary" })}
                  >
                    <ExternalLink size={13} /> View PDF
                  </a>
                  <a
                    href={cert.download_url || `/api/user/proxy/lms/certificates/${cert.id}/download`}
                    download
                    className={buttonClasses({ size: "sm", variant: "primary" })}
                  >
                    <Download size={13} /> Download PDF
                  </a>
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
