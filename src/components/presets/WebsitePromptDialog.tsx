import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function WebsitePromptDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (prompt: string) => void;
}) {
  const [siteName, setSiteName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [design, setDesign] = useState("");
  const [structure, setStructure] = useState("Home, About, Services, Contact");
  const [audience, setAudience] = useState("");
  const [extraNotes, setExtraNotes] = useState("");

  const handleGenerate = () => {
    const pages = structure
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const prompt = [
      "Create a complete, modern marketing website.",
      "\n\nProject details:",
      `- Name: ${siteName || "(choose a tasteful site name)"}`,
      `- Purpose: ${purpose || "present offering and convert visitors"}`,
      `- Target audience: ${audience || "general"}`,
      `- Design style: ${design || "clean, trustworthy, responsive"}`,
      pages.length
        ? `- Preferred structure/pages: ${pages.join(", ")}`
        : "- Preferred structure/pages: Home, About, Services, Contact",
      extraNotes ? `- Notes: ${extraNotes}` : undefined,
      "\nRequirements:",
      "- Implement all listed pages with compelling copy placeholders",
      "- Global navigation and footer",
      "- A hero section with clear call‑to‑action",
      "- At least one page with a form (e.g., contact) and client‑side validation",
      "- Mobile‑first responsive design and accessible components",
      "- Basic SEO (meta tags, headings, semantic HTML)",
      "\nTech constraints:",
      "- Use React + TypeScript + TailwindCSS + TanStack Router",
      "- Keep code structured, readable, and easy to extend",
      "\nDeliverables:",
      "- Pages/components/routes built out per structure",
      "- Sample content and assets wired up",
      "- Clear TODOs for any integrations",
    ]
      .filter(Boolean)
      .join("\n");

    onSubmit(prompt);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Build a Website</DialogTitle>
          <DialogDescription>
            Answer a few questions. We&apos;ll generate the best possible website for you.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div>
            <label className="text-sm font-medium">Site name</label>
            <Input value={siteName} onChange={(e) => setSiteName(e.target.value)} placeholder="Acme Consulting" />
          </div>
          <div>
            <label className="text-sm font-medium">Purpose</label>
            <Input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Generate leads for services" />
          </div>
          <div>
            <label className="text-sm font-medium">Target audience</label>
            <Input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="Startups, SMBs, etc." />
          </div>
          <div>
            <label className="text-sm font-medium">Design style</label>
            <Input value={design} onChange={(e) => setDesign(e.target.value)} placeholder="Minimal, bold typography, pastel palette" />
          </div>
          <div>
            <label className="text-sm font-medium">Structure (comma‑separated pages)</label>
            <Input value={structure} onChange={(e) => setStructure(e.target.value)} placeholder="Home, About, Services, Contact" />
          </div>
          <div>
            <label className="text-sm font-medium">Extra notes (optional)</label>
            <textarea
              className="w-full border rounded-md p-2 bg-background"
              rows={4}
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder="Include a testimonials section on Home; add a pricing page later"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleGenerate}>Generate Website</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
