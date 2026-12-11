import React from "react";
import { BookPlus } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { PreferredLanguage, VehicleCategory } from "@/features/auth/types";
import {
  useAdminKnowledgeArticles,
  useCreateKnowledgeArticle,
  useUpdateKnowledgePublishStatus,
} from "../admin-api";
import type {
  PublishStatus,
  RecommendedServiceType,
  SeverityLevel,
  SymptomCategory,
} from "../types";
import { AdminLayout } from "../components/admin-layout";
import { formatDateTime, formatErrorMessage } from "../admin-utils";

export function AdminKnowledgeBasePage() {
  const [languageFilter, setLanguageFilter] = React.useState<PreferredLanguage | "">("");
  const [statusFilter, setStatusFilter] = React.useState<PublishStatus | "">("");
  const [query, setQuery] = React.useState("");
  const [bannerMessage, setBannerMessage] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState("");
  const [vehicleCategory, setVehicleCategory] = React.useState<VehicleCategory | "">("");
  const [symptomCategory, setSymptomCategory] = React.useState<SymptomCategory>("ENGINE_NO_START");
  const [language, setLanguage] = React.useState<PreferredLanguage>("EN");
  const [severityLevel, setSeverityLevel] = React.useState<SeverityLevel>("MODERATE_INSPECT");
  const [recommendedServiceType, setRecommendedServiceType] =
    React.useState<RecommendedServiceType>("ROADSIDE_REPAIR");
  const [summary, setSummary] = React.useState("");
  const [symptomsMarkdown, setSymptomsMarkdown] = React.useState("");
  const [safeChecksMarkdown, setSafeChecksMarkdown] = React.useState("");
  const [doNotDoMarkdown, setDoNotDoMarkdown] = React.useState("");
  const [publishStatus, setPublishStatus] = React.useState<PublishStatus>("DRAFT");

  const articlesQuery = useAdminKnowledgeArticles({
    language: languageFilter,
    publishStatus: statusFilter,
    query,
  });
  const createArticle = useCreateKnowledgeArticle();
  const updateStatus = useUpdateKnowledgePublishStatus();

  async function handleCreateArticle(event: React.FormEvent) {
    event.preventDefault();
    setBannerMessage(null);
    const created = await createArticle.mutateAsync({
      title: title.trim(),
      vehicleCategory: vehicleCategory || null,
      symptomCategory,
      language,
      severityLevel,
      recommendedServiceType,
      summary: summary.trim(),
      symptomsMarkdown: symptomsMarkdown.trim(),
      safeChecksMarkdown: safeChecksMarkdown.trim(),
      doNotDoMarkdown: doNotDoMarkdown.trim(),
      publishStatus,
    });
    setTitle("");
    setSummary("");
    setSymptomsMarkdown("");
    setSafeChecksMarkdown("");
    setDoNotDoMarkdown("");
    setBannerMessage(`Created article ${created.slug} (${created.embeddingStatus}).`);
  }

  return (
    <AdminLayout
      title="Repair Knowledge Base (AI RAG Staging)"
      description="Author verified troubleshooting articles in English, Tamil, and Sinhala. Vector embedding indexing activates in Phase 5."
    >
      <Alert variant="info">
        <AlertTitle>AI Vector Indexing Deferred to Phase 5</AlertTitle>
        <AlertDescription>
          Published articles start in PENDING_EMBEDDING status and automatically transition to STALE
          on edits so the Phase 5 Spring AI / pgvector pipeline re-indexes only verified content.
        </AlertDescription>
      </Alert>

      {bannerMessage ? (
        <Alert variant="success">
          <AlertTitle>Knowledge base updated</AlertTitle>
          <AlertDescription>{bannerMessage}</AlertDescription>
        </Alert>
      ) : null}

      {createArticle.error || updateStatus.error ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to save article</AlertTitle>
          <AlertDescription>
            {formatErrorMessage(createArticle.error ?? updateStatus.error)}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Author Verified Troubleshooting Guide</CardTitle>
          <CardDescription>Never claim confirmed remote mechanical diagnosis</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreateArticle(e)} className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="kb-title">Article Title</Label>
              <Input
                id="kb-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Engine clicks rapidly when turning key"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kb-lang">Language</Label>
              <Select
                id="kb-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as PreferredLanguage)}
              >
                <option value="EN">English (EN)</option>
                <option value="TA">Tamil (TA)</option>
                <option value="SI">Sinhala (SI)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kb-symptom">Symptom Category</Label>
              <Select
                id="kb-symptom"
                value={symptomCategory}
                onChange={(e) => setSymptomCategory(e.target.value as SymptomCategory)}
              >
                <option value="ENGINE_NO_START">Engine No Start</option>
                <option value="BATTERY_ELECTRICAL">Battery & Electrical</option>
                <option value="FLAT_TYRE">Flat Tyre</option>
                <option value="OVERHEATING">Overheating</option>
                <option value="FUEL_ISSUE">Fuel Issue</option>
                <option value="BRAKES_STEERING">Brakes & Steering</option>
                <option value="TRANSMISSION">Transmission</option>
                <option value="GENERAL">General</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kb-vehicle">Vehicle Category (optional)</Label>
              <Select
                id="kb-vehicle"
                value={vehicleCategory}
                onChange={(e) => setVehicleCategory(e.target.value as VehicleCategory | "")}
              >
                <option value="">All Vehicle Categories</option>
                <option value="CAR">Car</option>
                <option value="MOTORCYCLE">Motorcycle</option>
                <option value="THREE_WHEELER">Three-Wheeler</option>
                <option value="MINIVAN">Minivan</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kb-severity">Severity Level</Label>
              <Select
                id="kb-severity"
                value={severityLevel}
                onChange={(e) => setSeverityLevel(e.target.value as SeverityLevel)}
              >
                <option value="LOW_DIY_SAFE">Low (Safe User Checks)</option>
                <option value="MODERATE_INSPECT">Moderate (Technician Inspection)</option>
                <option value="HIGH_TOW_RECOMMENDED">High (Tow Recommended)</option>
                <option value="CRITICAL_STOP_DRIVING">Critical (Stop Driving Immediately)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kb-service">Recommended Service</Label>
              <Select
                id="kb-service"
                value={recommendedServiceType}
                onChange={(e) =>
                  setRecommendedServiceType(e.target.value as RecommendedServiceType)
                }
              >
                <option value="ROADSIDE_REPAIR">Roadside Repair</option>
                <option value="TOWING">Towing</option>
                <option value="FUEL_DELIVERY">Fuel Delivery</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kb-publish">Initial Publish Status</Label>
              <Select
                id="kb-publish"
                value={publishStatus}
                onChange={(e) => setPublishStatus(e.target.value as PublishStatus)}
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="kb-summary">Short Summary</Label>
              <Input
                id="kb-summary"
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Safe checks when a 12V battery fails to crank the starter."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kb-symptoms-md">Observed Symptoms (Markdown)</Label>
              <Textarea
                id="kb-symptoms-md"
                required
                value={symptomsMarkdown}
                onChange={(e) => setSymptomsMarkdown(e.target.value)}
                placeholder="- Rapid clicking when turning key"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kb-safe-md">Safe Customer Checks (Markdown)</Label>
              <Textarea
                id="kb-safe-md"
                required
                value={safeChecksMarkdown}
                onChange={(e) => setSafeChecksMarkdown(e.target.value)}
                placeholder="- Confirm gear is in Park or Neutral"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="kb-donot-md">Safety Warnings / Do Not Do</Label>
              <Textarea
                id="kb-donot-md"
                required
                value={doNotDoMarkdown}
                onChange={(e) => setDoNotDoMarkdown(e.target.value)}
                placeholder="- Never reverse jumper cable polarity"
              />
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" size="sm" disabled={createArticle.isPending}>
                <BookPlus className="h-4 w-4" aria-hidden="true" />
                {createArticle.isPending ? "Saving Article..." : "Save Knowledge Article"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base">Articles</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Input
              aria-label="Search knowledge articles"
              className="w-48"
              placeholder="Search title or slug..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Select
              aria-label="Filter articles by language"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value as PreferredLanguage | "")}
            >
              <option value="">All Languages</option>
              <option value="EN">EN</option>
              <option value="TA">TA</option>
              <option value="SI">SI</option>
            </Select>
            <Select
              aria-label="Filter articles by publish status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as PublishStatus | "")}
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {articlesQuery.isLoading ? (
            <div className="p-6">
              <Spinner label="Loading knowledge articles" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 border-b text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Article & Language</th>
                    <th className="px-4 py-3">Symptom & Severity</th>
                    <th className="px-4 py-3">Publish / Embedding</th>
                    <th className="px-4 py-3">Updated</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {!articlesQuery.data || articlesQuery.data.items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-muted-foreground px-4 py-8 text-center">
                        No repair knowledge articles authored yet.
                      </td>
                    </tr>
                  ) : (
                    articlesQuery.data.items.map((article) => (
                      <tr key={article.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium">{article.title}</p>
                          <p className="text-muted-foreground text-xs">
                            {article.language} • {article.slug}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p>{article.symptomCategory.replaceAll("_", " ")}</p>
                          <p className="text-muted-foreground">{article.severityLevel}</p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <Badge
                              variant={
                                article.publishStatus === "PUBLISHED"
                                  ? "success"
                                  : article.publishStatus === "DRAFT"
                                    ? "warning"
                                    : "outline"
                              }
                            >
                              {article.publishStatus}
                            </Badge>
                            <Badge variant="outline">{article.embeddingStatus}</Badge>
                          </div>
                        </td>
                        <td className="text-muted-foreground px-4 py-3 text-xs">
                          {formatDateTime(article.updatedAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {article.publishStatus !== "PUBLISHED" ? (
                            <Button
                              size="sm"
                              onClick={() =>
                                void updateStatus.mutateAsync({
                                  articleId: article.id,
                                  publishStatus: "PUBLISHED",
                                  version: article.version,
                                })
                              }
                            >
                              Publish
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                void updateStatus.mutateAsync({
                                  articleId: article.id,
                                  publishStatus: "ARCHIVED",
                                  version: article.version,
                                })
                              }
                            >
                              Archive
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </AdminLayout>
  );
}
