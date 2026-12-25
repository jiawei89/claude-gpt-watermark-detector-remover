"use client";

import { useState, type FormEvent } from "react";
import type { UiStrings } from "@/lib/ui-strings";

// The contact form the platform contract requires: an email field for the
// reply, a topic select, the message textarea, one submit button and a live
// status line. POSTs to the site's own Worker (/api/_site/contact), which
// stores the message in D1 and answers whether it was kept.
export default function ContactForm({ strings: s }: { strings: UiStrings }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus(s.formSending);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-requested-with": "fetch" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          topic: String(data.get("topic") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      if (res.ok) {
        setStatus(s.formSent);
        form.reset();
      } else if (res.status === 429) {
        setStatus(s.formRateLimited);
      } else {
        setStatus(s.formInvalid);
      }
    } catch {
      setStatus(s.formError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form data-shipsite-contact className="wm-contact-form" onSubmit={onSubmit}>
      <div className="wm-form-duo">
        <div className="wm-field">
          <label htmlFor="contact-email">{s.formEmailLabel}</label>
          <input id="contact-email" name="email" type="email" required autoComplete="email" className="wm-input" />
        </div>
        <div className="wm-field">
          <label htmlFor="contact-topic">{s.formTopicLabel}</label>
          <select id="contact-topic" name="topic" required defaultValue="" className="wm-select">
            <option value="" disabled>{s.formTopicPlaceholder}</option>
            <option value="detection">{s.formTopicDetect}</option>
            <option value="wrong">{s.formTopicBug}</option>
            <option value="privacy">{s.formTopicPrivacy}</option>
            <option value="other">{s.formTopicOther}</option>
          </select>
        </div>
      </div>
      <div className="wm-field">
        <label htmlFor="contact-message">{s.formMessageLabel}</label>
        <textarea id="contact-message" name="message" required minLength={10} rows={6} className="wm-textarea" />
      </div>
      <div className="wm-form-row">
        <button className="wm-btn wm-primary" type="submit" aria-busy={busy} disabled={busy}>
          {s.formSubmit}
        </button>
      </div>
      <p data-shipsite-status role="status" aria-live="polite" className="wm-form-status">
        {status}
      </p>
    </form>
  );
}
