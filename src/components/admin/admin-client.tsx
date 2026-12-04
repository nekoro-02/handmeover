"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { cn, formatRelativeDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { ClothingItem, Profile, Report } from "@/types/database";

interface AdminClientProps {
  reports: Report[];
  users: Profile[];
  listings: (ClothingItem & { owner?: Pick<Profile, "username" | "display_name"> })[];
}

export function AdminClient({ reports, users, listings }: AdminClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"reports" | "listings" | "users">("reports");
  const [busy, setBusy] = useState<string | null>(null);

  async function postModeration(body: Record<string, unknown>, successMsg: string, key: string) {
    setBusy(key);
    try {
      const res = await fetch("/api/admin/moderate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Moderation action failed");
      toast.success(successMsg);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[#E4DDD1] pb-4">
        {(
          [
            { key: "reports", label: `Reports (${reports.filter((r) => r.status === "open").length} open)` },
            { key: "listings", label: `Listings (${listings.length})` },
            { key: "users", label: `Users (${users.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-xs font-medium cursor-pointer",
              tab === t.key
                ? "border-[#141210] bg-[#141210] text-[#FAF7F2]"
                : "border-[#CFC5B4] bg-white text-[#4E4942]"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "reports" && (
        <div className="space-y-4">
          {reports.length === 0 ? (
            <div className="rounded-lg border border-[#E4DDD1] bg-white p-10 text-center text-sm text-[#4E4942]">
              No reports have been submitted.
            </div>
          ) : (
            reports.map((report) => (
              <div
                key={report.id}
                className="rounded-lg border border-[#E4DDD1] bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        report.status === "open"
                          ? "danger"
                          : report.status === "resolved"
                            ? "success"
                            : "neutral"
                      }
                    >
                      {report.status}
                    </Badge>
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#787168]">
                      {report.target_type}
                    </span>
                    <span className="text-xs text-[#787168]">
                      {formatRelativeDate(report.created_at)}
                    </span>
                  </div>
                  {report.target_item_id && (
                    <Link
                      href={`/items/${report.target_item_id}`}
                      className="text-xs font-medium text-[#D9381E] underline"
                    >
                      Inspect listing
                    </Link>
                  )}
                </div>

                <p className="text-sm font-semibold text-[#141210]">{report.reason}</p>
                {report.details && (
                  <p className="text-sm text-[#4E4942]">{report.details}</p>
                )}

                {report.status === "open" || report.status === "reviewing" ? (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={busy === report.id}
                      onClick={() =>
                        postModeration(
                          {
                            action: "resolve_report",
                            reportId: report.id,
                            status: "resolved",
                            resolutionNote: "Actioned by moderator",
                          },
                          "Report marked resolved",
                          report.id
                        )
                      }
                    >
                      Mark resolved
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy === report.id}
                      onClick={() =>
                        postModeration(
                          {
                            action: "resolve_report",
                            reportId: report.id,
                            status: "dismissed",
                            resolutionNote: "No violation found",
                          },
                          "Report dismissed",
                          report.id
                        )
                      }
                    >
                      Dismiss
                    </Button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "listings" && (
        <div className="overflow-x-auto rounded-lg border border-[#E4DDD1] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E4DDD1] bg-[#FAF7F2] text-xs uppercase text-[#787168]">
              <tr>
                <th className="px-4 py-3">Listing</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EDE4]">
              {listings.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/items/${item.id}`} className="hover:text-[#D9381E]">
                      {item.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4E4942]">
                    @{item.owner?.username ?? "unknown"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        item.availability_status === "removed" ? "danger" : "neutral"
                      }
                    >
                      {item.availability_status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {item.availability_status !== "removed" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={busy === item.id}
                        onClick={() =>
                          postModeration(
                            { action: "remove_listing", itemId: item.id },
                            "Listing removed",
                            item.id
                          )
                        }
                      >
                        Remove
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy === item.id}
                        onClick={() =>
                          postModeration(
                            { action: "restore_listing", itemId: item.id },
                            "Listing restored",
                            item.id
                          )
                        }
                      >
                        Restore
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "users" && (
        <div className="overflow-x-auto rounded-lg border border-[#E4DDD1] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E4DDD1] bg-[#FAF7F2] text-xs uppercase text-[#787168]">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EDE4]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <Link href={`/u/${u.username}`} className="font-medium hover:text-[#D9381E]">
                      {u.display_name}
                    </Link>
                    <p className="text-xs text-[#787168]">@{u.username}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#4E4942]">
                    {[u.city, u.region].filter(Boolean).join(", ") || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={u.account_status === "active" ? "success" : "danger"}
                    >
                      {u.account_status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.account_status === "active" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={busy === u.id}
                        onClick={() =>
                          postModeration(
                            {
                              action: "set_user_status",
                              targetUserId: u.id,
                              status: "suspended",
                            },
                            `Suspended @${u.username}`,
                            u.id
                          )
                        }
                      >
                        Suspend
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy === u.id}
                        onClick={() =>
                          postModeration(
                            {
                              action: "set_user_status",
                              targetUserId: u.id,
                              status: "active",
                            },
                            `Reactivated @${u.username}`,
                            u.id
                          )
                        }
                      >
                        Reactivate
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="inline-flex items-center gap-1.5 text-xs text-[#787168]">
        <ShieldCheck className="h-3.5 w-3.5 text-[#D9381E]" />
        Every moderation action is verified server-side against <code>admin_roles</code>.
      </p>
    </div>
  );
}
