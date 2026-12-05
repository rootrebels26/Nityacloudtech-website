"use client";

import React, { useMemo, useState } from "react";
import {
  Camera,
  Check,
  Compass,
  Eye,
  Heart,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { Badge, Button, Input } from "@/Components/ui";
import {
  EXPERIENCE_LEVELS,
  TEMPLATE_CATEGORIES,
  TEMPLATES,
} from "./engine/templateRegistry";
import { PhotoUploadModal } from "./engine/PhotoUploadModal";
import { ScaledTemplatePreview } from "./engine/ScaledTemplatePreview";
import { TemplateQuickPreviewModal } from "./engine/TemplateQuickPreviewModal";
import { recommendTemplates } from "./engine/templateRecommender";
import type { StudioResumeData } from "./types";

type RegistryTemplate = {
  id: string;
  name: string;
  category: string;
  categoryId?: string;
  layout?: string;
  atsScore?: number;
  atsFriendly?: boolean;
  experienceLevels?: string[];
  photoPolicy?: string;
  photoRequired?: boolean;
  roles?: string[];
  tags?: string[];
  description?: string;
};

function hasResumeContent(data: StudioResumeData): boolean {
  return Boolean(
    data.personalInfo?.fullName?.trim() ||
      data.professionalSummary?.trim() ||
      data.experience?.length ||
      data.education?.length ||
      data.projects?.length ||
      data.skills?.length,
  );
}

export function TemplateGalleryModal({
  selectedTemplateId,
  resumeData,
  onSelect,
  onUpdatePhoto,
  onClose,
}: {
  selectedTemplateId: string;
  resumeData: StudioResumeData;
  onSelect: (templateId: string) => void;
  onUpdatePhoto?: (photoUrl: string) => void;
  onClose: () => void;
}) {
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [experienceLevel, setExperienceLevel] = useState<string>("all");
  const [photoPolicy, setPhotoPolicy] = useState<string>("all");
  const [onlyAts, setOnlyAts] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<"popular" | "ats" | "name">("popular");
  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("resume_favorite_templates") || "[]");
    } catch {
      return [];
    }
  });

  const [previewTpl, setPreviewTpl] = useState<RegistryTemplate | null>(null);
  const [pendingPhotoTpl, setPendingPhotoTpl] = useState<RegistryTemplate | null>(null);
  const [showRecommender, setShowRecommender] = useState(false);

  const handleChooseTemplate = (tpl: RegistryTemplate) => {
    const needsPhoto = tpl.photoPolicy === "required" || tpl.photoRequired;
    if (needsPhoto && !resumeData.personalInfo?.photo) {
      setPendingPhotoTpl(tpl);
      return;
    }
    onSelect(tpl.id);
    onClose();
  };
  const [recRole, setRecRole] = useState(
    resumeData.personalInfo?.professionalTitle || "",
  );
  const [recLevel, setRecLevel] = useState("mid");
  const [recResults, setRecResults] = useState<RegistryTemplate[] | null>(null);

  const previewPayload = useMemo(
    () => (hasResumeContent(resumeData) ? resumeData : null),
    [resumeData],
  );

  const toggleFavorite = (tplId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = prev.includes(tplId)
        ? prev.filter((id) => id !== tplId)
        : [...prev, tplId];
      try {
        localStorage.setItem("resume_favorite_templates", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleRecommend = () => {
    if (!recRole.trim()) return;
    const res = recommendTemplates({
      jobTitle: recRole,
      careerLevel: recLevel,
      limit: 6,
    }) as { recommendations?: Array<{ template?: RegistryTemplate }> | RegistryTemplate[] } | RegistryTemplate[];
    if (Array.isArray(res)) {
      setRecResults(res);
    } else if (Array.isArray(res?.recommendations)) {
      setRecResults(
        res.recommendations.map((r) =>
          "template" in r && r.template ? r.template : (r as RegistryTemplate),
        ),
      );
    }
  };

  const templates = useMemo(() => {
    const all = TEMPLATES as RegistryTemplate[];
    const q = query.trim().toLowerCase();
    const filtered = all.filter((tpl) => {
      if (onlyFavorites && !favorites.includes(tpl.id)) return false;
      if (
        category !== "all" &&
        tpl.categoryId !== category &&
        tpl.category !== category
      ) {
        return false;
      }
      if (
        experienceLevel !== "all" &&
        tpl.experienceLevels &&
        !tpl.experienceLevels.includes(experienceLevel)
      ) {
        return false;
      }
      if (photoPolicy !== "all") {
        if (photoPolicy === "required" && tpl.photoPolicy !== "required" && !tpl.photoRequired) return false;
        if (photoPolicy === "no_photo" && tpl.photoPolicy !== "no_photo") return false;
        if (photoPolicy === "optional" && tpl.photoPolicy !== "optional") return false;
      }
      if (onlyAts && (!tpl.atsFriendly || (tpl.atsScore && tpl.atsScore < 98))) {
        return false;
      }
      if (q) {
        const hit =
          tpl.name.toLowerCase().includes(q) ||
          tpl.id.toLowerCase().includes(q) ||
          (tpl.description || "").toLowerCase().includes(q) ||
          (tpl.category || "").toLowerCase().includes(q) ||
          (tpl.roles || []).some((r) => r.toLowerCase().includes(q)) ||
          (tpl.tags || []).some((t) => t.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });

    if (sortBy === "ats") {
      return [...filtered].sort((a, b) => (b.atsScore || 95) - (a.atsScore || 95));
    }
    if (sortBy === "name") {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    return filtered;
  }, [
    category,
    query,
    experienceLevel,
    photoPolicy,
    onlyAts,
    sortBy,
    onlyFavorites,
    favorites,
  ]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Choose a resume template"
    >
      <div className="flex h-[90vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-[var(--ui-text)]">
              Resume Templates ({templates.length} of {(TEMPLATES as unknown[]).length})
            </h2>
            <p className="text-xs text-[var(--ui-muted)]">
              Filter by role, experience level, ATS score, or preview full-screen before applying.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowRecommender((v) => !v)}
            >
              <Compass className="h-3.5 w-3.5" />
              {showRecommender ? "Hide Role Matcher" : "Best for My Role"}
            </Button>
            <div className="relative w-52 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ui-muted)]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search role, template, tag..."
                className="pl-8 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[var(--ui-muted)] hover:bg-[var(--ui-bg)] hover:text-[var(--ui-text)]"
              aria-label="Close template gallery"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Role Recommender Drawer */}
        {showRecommender && (
          <div className="border-b border-[var(--ui-border)] bg-[var(--ui-bg)] px-5 py-3 text-xs">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[200px] flex-1">
                <label className="mb-1 block font-medium text-[var(--ui-text)]">
                  Target Job Role
                </label>
                <Input
                  value={recRole}
                  onChange={(e) => setRecRole(e.target.value)}
                  placeholder="e.g. Data Engineer, Product Manager, React Developer"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--ui-text)]">
                  Level
                </label>
                <select
                  value={recLevel}
                  onChange={(e) => setRecLevel(e.target.value)}
                  className="h-9 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
                >
                  <option value="student">Student</option>
                  <option value="fresher">Fresher</option>
                  <option value="mid">Mid-Level</option>
                  <option value="senior">Senior</option>
                  <option value="executive">Executive</option>
                </select>
              </div>
              <Button size="sm" onClick={handleRecommend}>
                Find Matches
              </Button>
            </div>
            {recResults && recResults.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {recResults.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      onSelect(tpl.id);
                      onClose();
                    }}
                    className="rounded-lg border border-[var(--ui-brand)]/40 bg-[var(--ui-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ui-text)] hover:bg-[var(--ui-brand)] hover:text-white"
                  >
                    {tpl.name} ({tpl.atsScore || 95}% ATS)
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--ui-border)] bg-[var(--ui-bg)] px-5 py-2 text-xs">
          <select
            value={experienceLevel}
            onChange={(e) => setExperienceLevel(e.target.value)}
            aria-label="Experience level"
            className="h-8 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
          >
            <option value="all">All Levels</option>
            {(EXPERIENCE_LEVELS as Array<{ id: string; label: string }>).map(
              (lv) => (
                <option key={lv.id} value={lv.id}>
                  {lv.label}
                </option>
              ),
            )}
          </select>

          <select
            value={photoPolicy}
            onChange={(e) => setPhotoPolicy(e.target.value)}
            aria-label="Photo policy"
            className="h-8 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
          >
            <option value="all">All Photo Policies</option>
            <option value="no_photo">No Photo (ATS Standard)</option>
            <option value="optional">Photo Optional</option>
            <option value="required">With Photo</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "popular" | "ats" | "name")
            }
            aria-label="Sort templates"
            className="h-8 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
          >
            <option value="popular">Sort: Popular</option>
            <option value="ats">Sort: Highest ATS</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyAts((v) => !v)}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 font-medium ${
              onlyAts
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-muted)]"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            ATS 98%+
          </button>

          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 font-medium ${
              onlyFavorites
                ? "border-rose-500 bg-rose-500 text-white"
                : "border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-muted)]"
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            Favorites ({favorites.length})
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-5 py-2">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              category === "all"
                ? "bg-[var(--ui-brand)] text-white"
                : "text-[var(--ui-muted)] hover:bg-[var(--ui-bg)] hover:text-[var(--ui-text)]"
            }`}
          >
            All ({(TEMPLATES as unknown[]).length})
          </button>
          {(
            TEMPLATE_CATEGORIES as Array<{
              id: string;
              name: string;
              count?: number;
            }>
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                category === cat.id
                  ? "bg-[var(--ui-brand)] text-white"
                  : "text-[var(--ui-muted)] hover:bg-[var(--ui-bg)] hover:text-[var(--ui-text)]"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          {templates.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 text-sm text-[var(--ui-muted)]">
              <span>No templates match the active filters.</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setCategory("all");
                  setQuery("");
                  setExperienceLevel("all");
                  setPhotoPolicy("all");
                  setOnlyAts(false);
                  setOnlyFavorites(false);
                }}
              >
                Reset Filters
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {templates.map((tpl) => {
                const isSelected = tpl.id === selectedTemplateId;
                const isFav = favorites.includes(tpl.id);
                return (
                  <div
                    key={tpl.id}
                    className={`group flex flex-col overflow-hidden rounded-xl border transition-all ${
                      isSelected
                        ? "border-[var(--ui-brand)] ring-2 ring-[var(--ui-brand)]/25"
                        : "border-[var(--ui-border)] hover:border-[var(--ui-brand)]/60"
                    }`}
                  >
                    <div
                      onClick={() => handleChooseTemplate(tpl)}
                      className="relative aspect-[210/297] w-full cursor-pointer overflow-hidden bg-white"
                    >
                      <ScaledTemplatePreview
                        template={tpl}
                        resumeData={previewPayload}
                        accentColor={
                          resumeData.preferences?.accentColor || undefined
                        }
                      />
                      <div className="absolute right-2 top-2 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewTpl(tpl);
                          }}
                          title="Full-screen preview"
                          className="rounded-full bg-slate-900/75 p-1.5 text-white hover:bg-slate-900"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => toggleFavorite(tpl.id, e)}
                          title="Favorite template"
                          className={`rounded-full p-1.5 ${
                            isFav
                              ? "bg-rose-500 text-white"
                              : "bg-slate-900/75 text-white hover:bg-slate-900"
                          }`}
                        >
                          <Heart className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {isSelected && (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[var(--ui-brand)] px-2 py-0.5 text-[10px] font-semibold text-white shadow">
                          <Check className="h-3 w-3" /> Active
                        </span>
                      )}
                      {!isSelected && (tpl.photoPolicy === "required" || tpl.photoRequired || tpl.photoPolicy === "optional") && (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white shadow">
                          <Camera className="h-3 w-3" /> Photo
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleChooseTemplate(tpl)}
                      className="flex items-center justify-between gap-2 border-t border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2.5 text-left"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--ui-text)]">
                          {tpl.name}
                        </div>
                        <div className="truncate text-[11px] text-[var(--ui-muted)]">
                          {tpl.layout || "single-column"}
                        </div>
                      </div>
                      {typeof tpl.atsScore === "number" && (
                        <Badge tone="success">{tpl.atsScore}% ATS</Badge>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {previewTpl && (
        <TemplateQuickPreviewModal
          template={previewTpl}
          isOpen={Boolean(previewTpl)}
          onClose={() => setPreviewTpl(null)}
          onSelect={(tpl: RegistryTemplate) => {
            setPreviewTpl(null);
            handleChooseTemplate(tpl);
          }}
        />
      )}

      {pendingPhotoTpl && (
        <PhotoUploadModal
          isOpen={Boolean(pendingPhotoTpl)}
          onClose={() => setPendingPhotoTpl(null)}
          onConfirm={(url: string) => {
            if (onUpdatePhoto) onUpdatePhoto(url);
            const targetId = pendingPhotoTpl.id;
            setPendingPhotoTpl(null);
            onSelect(targetId);
            onClose();
          }}
          currentPhoto={resumeData.personalInfo?.photo || null}
          templateName={pendingPhotoTpl.name}
        />
      )}
    </div>
  );
}
