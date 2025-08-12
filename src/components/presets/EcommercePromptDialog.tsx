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

export function EcommercePromptDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (prompt: string) => void;
}) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [categories, setCategories] = useState("");
  const [products, setProducts] = useState("");
  const [design, setDesign] = useState("");
  const [contact, setContact] = useState("");

  const handleGenerate = () => {
    const categoriesList = categories
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const productsList = products
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const prompt = [
      "Create a complete, production‑quality e‑commerce website.",
      "\n\nBusiness details:",
      `- Name: ${name || "(choose a tasteful brand name)"}`,
      `- Location: ${location || "(unspecified)"}`,
      categoriesList.length
        ? `- Product categories: ${categoriesList.join(", ")}`
        : "- Product categories: (pick 3–5 sensible categories)",
      productsList.length
        ? "- Initial products (one per line):\n  - " + productsList.join("\n  - ")
        : "- Initial products: (seed 8–12 realistic products with images, prices, descriptions)",
      `- Design style: ${design || "modern, clean, responsive"}`,
      `- Contact info: ${contact || "email + contact form"}`,
      "\nRequirements:",
      "- Home page with hero, featured categories/products, value props",
      "- Category listing pages and product detail pages",
      "- Search and basic filters (category, price)",
      "- Cart and checkout (mock checkout + order review)",
      "- About and Contact pages (working contact form)",
      "- Global navigation and footer",
      "- SEO‑friendly meta tags, accessible UI, mobile‑first responsive design",
      "- Reasonable file and component structure",
      "- Seed realistic demo data",
      "\nTech constraints:",
      "- Use React + TypeScript + TailwindCSS + TanStack Router",
      "- Keep code clear and maintainable",
      "\nDeliverables:",
      "- Implement all pages, components, routes, and seed data",
      "- Wire up state for cart, search, and filters",
      "- Provide clear TODOs for any external service integration",
    ].join("\n");

    onSubmit(prompt);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Build an E‑commerce Store</DialogTitle>
          <DialogDescription>
            Fill in a few details. We&apos;ll generate the best possible store for you.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div>
            <label className="text-sm font-medium">Store name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Outfitters" />
          </div>
          <div>
            <label className="text-sm font-medium">Location</label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, Country" />
          </div>
          <div>
            <label className="text-sm font-medium">Categories (comma‑separated)</label>
            <Input value={categories} onChange={(e) => setCategories(e.target.value)} placeholder="Shoes, Apparel, Accessories" />
          </div>
          <div>
            <label className="text-sm font-medium">Design style</label>
            <Input value={design} onChange={(e) => setDesign(e.target.value)} placeholder="Minimal, elegant, bold colors" />
          </div>
          <div>
            <label className="text-sm font-medium">Contact details</label>
            <Input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="support@example.com, +1 555 123 4567" />
          </div>
          <div>
            <label className="text-sm font-medium">Initial products (one per line)</label>
            <textarea
              className="w-full border rounded-md p-2 bg-background"
              rows={5}
              value={products}
              onChange={(e) => setProducts(e.target.value)}
              placeholder={"Classic Sneakers\nLeather Belt\nLinen Shirt"}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleGenerate}>Generate Store</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
