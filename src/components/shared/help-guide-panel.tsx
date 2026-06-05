"use client";

import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  USER_GUIDE_SECTIONS,
  ROLE_MATRIX,
  type GuideSection,
} from "@/lib/content/userGuide";
import { downloadUserGuidePDF } from "@/components/pdf/user-guide-pdf";

interface HelpGuidePanelProps {
  className?: string;
  showDownload?: boolean;
}

export function HelpGuidePanel({ className, showDownload = true }: HelpGuidePanelProps) {
  const [activeId, setActiveId] = useState(USER_GUIDE_SECTIONS[0].id);
  const [search, setSearch] = useState("");

  const filteredSections = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return USER_GUIDE_SECTIONS;
    return USER_GUIDE_SECTIONS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.summary?.toLowerCase().includes(q) ||
        s.paragraphs?.some((p) => p.toLowerCase().includes(q)) ||
        s.bullets?.some((b) => b.toLowerCase().includes(q)) ||
        s.steps?.some((st) => st.title.toLowerCase().includes(q) || st.description.toLowerCase().includes(q)) ||
        s.children?.some((c) => c.title.toLowerCase().includes(q) || c.bullets.some((b) => b.toLowerCase().includes(q)))
    );
  }, [search]);

  const active = filteredSections.find((s) => s.id === activeId) ?? filteredSections[0];

  const handleDownload = async () => {
    try {
      await downloadUserGuidePDF();
      toast.success("User guide PDF downloaded");
    } catch {
      toast.error("Failed to generate PDF");
    }
  };

  return (
    <div className={cn("flex flex-col h-full", className)}>
      <div className="flex flex-wrap items-center gap-2 border-b pb-3 mb-3 shrink-0">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-8 pl-8 text-xs"
            placeholder="Search guide..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {showDownload && (
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handleDownload}>
            <Download className="h-3.5 w-3.5 mr-1" /> Download PDF
          </Button>
        )}
        <Link href="/dashboard/guide" className="text-xs text-primary hover:underline self-center">
          Full page
        </Link>
      </div>

      <div className="flex flex-1 min-h-0 gap-4 flex-col md:flex-row">
        <nav className="md:w-44 shrink-0 space-y-0.5 overflow-y-auto max-h-48 md:max-h-none border-b md:border-b-0 md:border-r pb-3 md:pb-0 md:pr-3">
          {filteredSections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => setActiveId(section.id)}
              className={cn(
                "w-full text-left rounded-md px-2.5 py-1.5 text-xs transition-colors",
                active?.id === section.id
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {section.title}
            </button>
          ))}
          {filteredSections.length === 0 && (
            <p className="text-xs text-muted-foreground px-2">No sections match</p>
          )}
        </nav>

        <div className="flex-1 overflow-y-auto min-h-0 pr-1">
          {active && <SectionContent section={active} />}
        </div>
      </div>
    </div>
  );
}

function SectionContent({ section }: { section: GuideSection }) {
  return (
    <article className="space-y-4 text-sm">
      <div>
        <h2 className="text-base font-semibold">{section.title}</h2>
        {section.summary && (
          <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{section.summary}</p>
        )}
      </div>

      {section.paragraphs?.map((p) => (
        <p key={p.slice(0, 40)} className="text-xs leading-relaxed text-foreground/90">{p}</p>
      ))}

      {section.bullets && section.bullets.length > 0 && (
        <ul className="list-disc pl-4 space-y-1.5 text-xs text-foreground/90">
          {section.bullets.map((b) => (
            <li key={b.slice(0, 50)}>{b}</li>
          ))}
        </ul>
      )}

      {section.steps && section.steps.length > 0 && (
        <ol className="space-y-3">
          {section.steps.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                {i + 1}
              </span>
              <div>
                <p className="text-xs font-medium">{step.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      )}

      {section.children?.map((child) => (
        <div key={child.title} className="rounded-lg border bg-muted/30 p-3">
          <h3 className="text-xs font-semibold mb-2">{child.title}</h3>
          <ul className="list-disc pl-4 space-y-1 text-xs text-foreground/90">
            {child.bullets.map((b) => (
              <li key={b.slice(0, 40)}>{b}</li>
            ))}
          </ul>
        </div>
      ))}

      {(section.id === "getting-started" || section.id === "roles-permissions") && (
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-muted/50 border-b">
                <th className="px-3 py-2 text-left font-medium">Role</th>
                <th className="px-3 py-2 text-left font-medium">Access</th>
              </tr>
            </thead>
            <tbody>
              {ROLE_MATRIX.map((r) => (
                <tr key={r.role} className="border-b last:border-0">
                  <td className="px-3 py-2 font-medium">{r.role}</td>
                  <td className="px-3 py-2 text-muted-foreground">{r.access}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
