"use client";
import { useState, useEffect, FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { db } from "../app/data";
import { Button } from "./ui/button";

export default function AccountForm({
  mode,
}: {
  mode: "sign-in" | "create-account";
}) {
  const create = mode === "create-account";
  const [link, setLink] = useState(false),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    document.documentElement.dataset.theme =
      localStorage.getItem("spendy-theme") === "dark" ? "dark" : "light";
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const values = new FormData(e.currentTarget),
      email = String(values.get("email")).trim(),
      password = String(values.get("password") || "");
    if (create && password !== values.get("confirm")) {
      setMessage("Your passwords must match.");
      return;
    }
    setMessage("");
    setBusy(true);
    try {
      if (!db)
        throw Error("Account access is unavailable in this environment.");
      if (link) {
        const { error } = await db.auth.signInWithOtp({
          email,
          options: {
            shouldCreateUser: false,
            emailRedirectTo: location.origin,
          },
        });
        if (error) throw error;
        setMessage("Check your email for your sign-in link.");
        return;
      }
      const { data, error } = create
        ? await db.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: location.origin },
          })
        : await db.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (data.session) {
        location.assign("/");
        return;
      }
      setMessage("Check your email to confirm your account, then sign in.");
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "Could not complete your request. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="authpage">
      <div className="authcard">
        <div className="landscape" aria-hidden="true">
          <div className="sun-disc" />
          <div className="ridge far" />
          <div className="ridge mid" />
          <div className="ridge near" />
        </div>
        <section className="authbody">
          <Link className="authbrand" href="/">
            <img src="/icon.svg" width={28} height={28} alt="" />
            Spendy.
          </Link>
          <h1>{create ? "Create an account" : "Welcome back"}</h1>
          <p>
            {create
              ? "Start tracking your money in a private ledger."
              : "Sign in to your Spendy account."}
          </p>
          <form onSubmit={submit}>
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
              />
            </label>
            {!link && (
              <>
                <label>
                  Password
                  <span className="passwordbox">
                    <input
                      name="password"
                      type={visible ? "text" : "password"}
                      autoComplete={
                        create ? "new-password" : "current-password"
                      }
                      minLength={create ? 8 : undefined}
                      required
                      placeholder={
                        create ? "At least 8 characters" : "Your password"
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setVisible(!visible)}
                      aria-label={visible ? "Hide password" : "Show password"}
                    >
                      {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </label>
                {create && (
                  <label>
                    Confirm password
                    <input
                      name="confirm"
                      type={visible ? "text" : "password"}
                      autoComplete="new-password"
                      required
                    />
                  </label>
                )}
              </>
            )}
            {message && (
              <p role="status" className="notice">
                {message}
              </p>
            )}
            <Button disabled={busy}>
              {busy
                ? "Please wait…"
                : create
                  ? "Create account"
                  : link
                    ? "Email sign-in link"
                    : "Sign in"}
              <ArrowRight size={16} />
            </Button>
          </form>
          {!create && (
            <button
              className="authlink"
              disabled={busy}
              onClick={() => {
                setLink(!link);
                setMessage("");
              }}
            >
              {link ? "Use a password" : "Use an email sign-in link"}
            </button>
          )}
          <p className="switch">
            {create ? "Already have an account?" : "New to Spendy?"}{" "}
            <Link href={create ? "/sign-in" : "/create-account"}>
              {create ? "Sign in" : "Create an account"}
            </Link>
          </p>
          <Link className="back" href="/">
            <ArrowLeft size={14} />
            Back to dashboard
          </Link>
        </section>
      </div>
    </main>
  );
}
