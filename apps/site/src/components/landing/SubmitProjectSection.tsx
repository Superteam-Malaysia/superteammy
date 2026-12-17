"use client";

import { useId, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useInView } from "react-intersection-observer";
import { cn } from "@/lib/utils";

/**
 * "Submit your project" — the last section of the home page. Two paths:
 *   building     → the founder blurb as fields (name | one-liner, description, traction, team, 𝕏, website, pitch)
 *   exploring    → not building yet: who you are and what you're into
 * Everyone leaves an email and Telegram (required) so the team can reach them; their own 𝕏 and LinkedIn are optional.
 * Posts to /api/submit-project, which forwards to STMY OS, where the team approves or denies it.
 */

type Kind = "building" | "exploring";
type Status = "idle" | "sending" | "sent";

const PERSONAS: [string, string][] = [
  ["founder", "Founder (idea stage)"],
  ["engineer", "Engineer"],
  ["developer", "Developer"],
  ["creator", "Creator"],
  ["business", "Business / ops"],
  ["investor", "Investor"],
  ["policy", "Policy / legal"],
];

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition-colors focus:border-solana-purple/70 focus:bg-white/[0.06] aria-[invalid=true]:border-red-400/70";

function Field({
  label,
  name,
  required,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  name: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = `${useId()}-${name}`;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-medium uppercase tracking-wider text-white/70">
        {label}
        {required ? <span className="text-solana-green"> *</span> : <span className="normal-case tracking-normal text-white/35"> (optional)</span>}
      </label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy })}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-red-400">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-white/40">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function wordCount(s: string): number {
  return s.trim() ? s.trim().split(/\s+/).length : 0;
}

export function SubmitProjectSection() {
  const { ref, inView } = useInView({ triggerOnce: true, threshold: 0.1 });
  const [kind, setKind] = useState<Kind>("building");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [oneLiner, setOneLiner] = useState("");

  const err = (k: string) => fields[k];
  const words = wordCount(oneLiner);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "sending") return;
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { kind };
    for (const [k, v] of fd.entries()) if (typeof v === "string") body[k] = v;
    body.contact_consent = fd.get("contact_consent") === "on";

    setStatus("sending");
    setError(null);
    setFields({});
    try {
      const res = await fetch("/api/submit-project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> };
      if (!res.ok) {
        setStatus("idle");
        setError(data.error || "Something went wrong. Please try again.");
        setFields(data.fields ?? {});
        return;
      }
      setStatus("sent");
    } catch {
      setStatus("idle");
      setError("Network error. Please try again.");
    }
  }

  return (
    <section id="submit" className="relative py-14 md:py-24 lg:py-32">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center max-w-3xl mx-auto"
        >
          <span className="inline-block text-sm font-semibold uppercase tracking-wider mb-3 text-solana-green">
            Building or not, say hi
          </span>
          <h2 className="font-[family-name:var(--font-orbitron)] text-[28px] sm:text-3xl md:text-4xl lg:text-5xl font-black text-white uppercase tracking-wide mb-4">
            Submit your project
          </h2>
          <p className="text-[15px] md:text-base text-white/75">
            Building something? Tell us about it. Not building yet? Tell us who you are and what you&apos;re into. The
            Superteam Malaysia team reads every submission and will reach out on Telegram or email.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="max-w-3xl mx-auto mt-8 md:mt-12 rounded-2xl border border-white/10 bg-white/[0.02] p-5 sm:p-8"
        >
          {status === "sent" ? (
            <div role="status" className="flex flex-col items-center gap-3 py-10 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-solana-green/15 text-solana-green">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </span>
              <p className="font-[family-name:var(--font-orbitron)] text-lg font-bold uppercase text-white">Got it, thanks!</p>
              <p className="max-w-md text-sm text-white/70">
                The team will review it and reach out on Telegram or email. You don&apos;t need to send it again.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStatus("idle");
                  setOneLiner("");
                }}
                className="mt-2 text-xs uppercase tracking-wider text-white/50 underline underline-offset-4 hover:text-white"
              >
                Submit another
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="flex flex-col gap-8">
              {/* Building or not */}
              <div role="radiogroup" aria-label="Are you building something?" className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 p-1">
                {(
                  [
                    ["building", "I'm building"],
                    ["exploring", "Not building yet"],
                  ] as [Kind, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={kind === k}
                    onClick={() => {
                      setKind(k);
                      setFields({});
                      setError(null);
                    }}
                    className={cn(
                      "rounded-lg px-3 py-3 text-xs sm:text-sm font-semibold uppercase tracking-wider transition-colors cursor-pointer",
                      kind === k ? "bg-white text-black" : "text-white/60 hover:text-white hover:bg-white/5"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Honeypot: hidden from people, tempting to bots. */}
              <div aria-hidden="true" className="absolute -left-[10000px] h-0 w-0 overflow-hidden">
                <label>
                  Company website
                  <input type="text" name="company_site" tabIndex={-1} autoComplete="off" defaultValue="" />
                </label>
              </div>

              {/* key: switching tabs starts that tab's fields fresh (no text carried between them). */}
              {kind === "building" ? (
                <fieldset key="building" className="flex flex-col gap-4">
                  <legend className="mb-3 font-[family-name:var(--font-orbitron)] text-sm font-bold uppercase tracking-wider text-white">
                    Your project
                  </legend>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Project name" name="project_name" required error={err("project_name")}>
                      {(p) => <input {...p} name="project_name" maxLength={120} required autoComplete="organization" className={inputClass} />}
                    </Field>
                    <Field
                      label="One-liner"
                      name="one_liner"
                      error={err("one_liner")}
                      hint={
                        <span className={words > 5 ? "text-accent-gold" : undefined}>
                          5 words or less{words ? ` · ${words} ${words === 1 ? "word" : "words"}` : ""}
                        </span>
                      }
                    >
                      {(p) => (
                        <input
                          {...p}
                          name="one_liner"
                          maxLength={200}
                          value={oneLiner}
                          onChange={(e) => setOneLiner(e.target.value)}
                          placeholder="e.g. Payments for kopitiams"
                          className={inputClass}
                        />
                      )}
                    </Field>
                  </div>
                  <Field label="What you're building" name="description" error={err("description")} hint="A paragraph or two: the problem, who it's for, how it works.">
                    {(p) => <textarea {...p} name="description" rows={5} maxLength={4000} className={cn(inputClass, "resize-y")} />}
                  </Field>
                  <Field label="Traction" name="traction" error={err("traction")} hint="One sentence, if you have any.">
                    {(p) => <input {...p} name="traction" maxLength={140} placeholder="e.g. $10k MRR since launching 2 months ago" className={inputClass} />}
                  </Field>
                  <Field label="Team" name="team_line" error={err("team_line")} hint="One sentence on past experience or wins, if it's strong.">
                    {(p) => <input {...p} name="team_line" maxLength={300} placeholder="e.g. Ex-Grab engineers; won a Solana hackathon" className={inputClass} />}
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="Project 𝕏" name="project_x_handle" error={err("project_x_handle")}>
                      {(p) => <input {...p} name="project_x_handle" maxLength={80} placeholder="x.com/yourproject" className={inputClass} />}
                    </Field>
                    <Field label="Website" name="website" error={err("website")}>
                      {(p) => <input {...p} name="website" inputMode="url" maxLength={500} placeholder="yoursite.com" className={inputClass} />}
                    </Field>
                    <Field label="Pitch deck" name="deck_url" error={err("deck_url")}>
                      {(p) => <input {...p} name="deck_url" inputMode="url" maxLength={500} placeholder="Link to your deck" className={inputClass} />}
                    </Field>
                  </div>
                </fieldset>
              ) : (
                <fieldset key="exploring" className="flex flex-col gap-4">
                  <legend className="mb-3 font-[family-name:var(--font-orbitron)] text-sm font-bold uppercase tracking-wider text-white">
                    About you
                  </legend>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="I'm a" name="persona" required error={err("persona")}>
                      {(p) => (
                        <select {...p} name="persona" required defaultValue="" className={cn(inputClass, "appearance-none cursor-pointer")}>
                          <option value="" disabled className="bg-background">
                            Pick one
                          </option>
                          {PERSONAS.map(([v, l]) => (
                            <option key={v} value={v} className="bg-background">
                              {l}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                    <Field label="Website / portfolio" name="website" error={err("website")}>
                      {(p) => <input {...p} name="website" inputMode="url" maxLength={500} placeholder="yoursite.com" className={inputClass} />}
                    </Field>
                  </div>
                  <Field label="What are you into?" name="note" error={err("note")} hint="What you'd like to build, learn or find (a team, a job, a co-founder…).">
                    {(p) => <textarea {...p} name="note" rows={4} maxLength={1000} className={cn(inputClass, "resize-y")} />}
                  </Field>
                </fieldset>
              )}

              <fieldset className="flex flex-col gap-4 border-t border-white/10 pt-6">
                <legend className="mb-3 font-[family-name:var(--font-orbitron)] text-sm font-bold uppercase tracking-wider text-white">
                  How we reach you
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Your name" name="full_name" required error={err("full_name")}>
                    {(p) => <input {...p} name="full_name" maxLength={120} required autoComplete="name" className={inputClass} />}
                  </Field>
                  <Field label="Email" name="email" required error={err("email")}>
                    {(p) => <input {...p} type="email" name="email" maxLength={200} required autoComplete="email" className={inputClass} />}
                  </Field>
                  <Field label="Telegram" name="telegram_handle" required error={err("telegram_handle")}>
                    {(p) => <input {...p} name="telegram_handle" maxLength={80} required placeholder="@username" autoComplete="off" className={inputClass} />}
                  </Field>
                  <Field label="Your 𝕏" name="x_handle" error={err("x_handle")}>
                    {(p) => <input {...p} name="x_handle" maxLength={80} placeholder="@you" autoComplete="off" className={inputClass} />}
                  </Field>
                  <Field label="LinkedIn" name="linkedin_url" error={err("linkedin_url")} className="sm:col-span-2">
                    {(p) => <input {...p} name="linkedin_url" inputMode="url" maxLength={300} placeholder="linkedin.com/in/you" className={inputClass} />}
                  </Field>
                </div>
              </fieldset>

              <div className="flex flex-col gap-4">
                <label className="flex items-start gap-3 text-sm text-white/75 cursor-pointer">
                  <input
                    type="checkbox"
                    name="contact_consent"
                    required
                    aria-invalid={Boolean(err("contact_consent"))}
                    className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[#14F195]"
                  />
                  <span>
                    Superteam Malaysia can keep these details and contact me about this submission.
                    {err("contact_consent") ? <span className="block text-xs text-red-400">{err("contact_consent")}</span> : null}
                  </span>
                </label>

                {error ? (
                  <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-300">
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={status === "sending"}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold uppercase tracking-wider text-black transition-colors hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer sm:self-end"
                >
                  {status === "sending" ? (
                    <>
                      <span className="size-4 rounded-full border-2 border-black/30 border-t-black animate-spin" aria-hidden="true" />
                      Sending…
                    </>
                  ) : (
                    "Submit"
                  )}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </section>
  );
}
