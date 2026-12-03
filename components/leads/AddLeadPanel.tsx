"use client";

import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { Loader2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";

const INPUT_CLASS =
  "h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

export function AddLeadPanel({ onClose }: { onClose: () => void }) {
  const createLead = useMutation(api.leads.createOrUpdateLead);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await createLead({
        ...(name.trim() ? { name } : {}),
        ...(email.trim() ? { email } : {}),
        ...(phone.trim() ? { phone } : {}),
        ...(notes.trim() ? { notes } : {}),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof ConvexError
          ? String(err.data)
          : "Could not save lead. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-card p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Add a lead</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            An existing lead with the same email is updated instead of
            duplicated.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Close add lead form"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="space-y-1.5">
          <span className="text-xs font-medium text-foreground">Name</span>
          <input
            className={INPUT_CLASS}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jordan Lee"
            maxLength={200}
            autoFocus
          />
        </label>
        <label className="space-y-1.5">
          <span className="text-xs font-medium text-foreground">Email</span>
          <input
            className={INPUT_CLASS}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="jordan@company.com"
            maxLength={320}
          />
        </label>
        <label className="space-y-1.5">
          <span className="text-xs font-medium text-foreground">Phone</span>
          <input
            className={INPUT_CLASS}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 555 0100"
            maxLength={50}
          />
        </label>
      </div>
      <label className="mt-3 block space-y-1.5">
        <span className="text-xs font-medium text-foreground">Notes</span>
        <textarea
          className={`${INPUT_CLASS} h-20 resize-none py-2`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Context for your team (optional)"
          maxLength={5000}
        />
      </label>

      {error && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {error}
        </p>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save lead
        </Button>
      </div>
    </form>
  );
}
