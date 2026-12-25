"use client";

import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useState, type FormEvent } from "react";
import { Overlay } from "@/components/datamatics/Overlay";
import { ERROR_TEXT, INPUT, TEXTAREA } from "@/components/datamatics/styles";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";

function AddLeadForm({ onClose }: { onClose: () => void }) {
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
          : "Couldn't save the lead. Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid gap-5 p-5 sm:grid-cols-2">
        <label className="space-y-2 sm:col-span-2">
          <span className="signal-label block">Name</span>
          <input
            className={INPUT}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={200}
            autoFocus
          />
        </label>
        <label className="space-y-2">
          <span className="signal-label block">Email</span>
          <input
            className={INPUT}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={320}
          />
        </label>
        <label className="space-y-2">
          <span className="signal-label block">Phone</span>
          <input
            className={INPUT}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={50}
          />
        </label>
        <label className="space-y-2 sm:col-span-2">
          <span className="signal-label block">Notes</span>
          <textarea
            className={TEXTAREA}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Context for your team"
            maxLength={5000}
          />
        </label>
        {error && (
          <p role="alert" className={`${ERROR_TEXT} sm:col-span-2`}>
            {error}
          </p>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving" : "Save lead"}
        </Button>
      </div>
    </form>
  );
}

export function AddLeadPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Overlay
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Add a lead"
      description="A lead with the same email is updated, not added twice."
      className="max-w-lg"
    >
      <AddLeadForm onClose={onClose} />
    </Overlay>
  );
}
