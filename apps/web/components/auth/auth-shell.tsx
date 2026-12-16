"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthLandingPrototype } from "./auth-landing-prototype";
import { BrandArtwork } from "./brand-artwork";
import { GoogleSignIn } from "./google-sign-in";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type AuthShellProps = { title: string; description: string; children: ReactNode; backHref?: string };
const desktopQuery = "(min-width: 700px)";
const emptySubscribe = () => () => {};

function useDesktopAuthLayout() {
  return useSyncExternalStore(
    (notify) => { const media = window.matchMedia(desktopQuery); media.addEventListener("change", notify); window.addEventListener("resize", notify); return () => { media.removeEventListener("change", notify); window.removeEventListener("resize", notify); }; },
    () => window.matchMedia(desktopQuery).matches,
    () => false,
  );
}

function useClientReady() {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

function BackIcon() { return <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="m15 18-6-6 6-6" /></svg>; }
function CloseIcon() { return <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" d="m6 6 12 12M18 6 6 18" /></svg>; }

export function AuthShell({ title, description, children, backHref }: AuthShellProps) {
  const desktop = useDesktopAuthLayout();
  const router = useRouter();
  // Radix deliberately omits dialog content during SSR. Reveal the desktop
  // backdrop only with the hydrated dialog, never by timer.
  const interactive = useClientReady();
  const close = () => router.push("/");

  return <>
    <div className={`hidden min-[700px]:block ${interactive ? "" : "invisible"}`} aria-hidden="true"><AuthLandingPrototype desktopOnly signUpHref="/register" signInHref="/login" renderGoogleControl={() => <GoogleSignIn />} /></div>
    <Dialog modal={desktop} open onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent portal={false} showCloseButton={false} overlayClassName="hidden min-[700px]:block" className="inset-0 h-[100dvh] max-h-none w-full max-w-none translate-x-0 translate-y-0 gap-0 overflow-y-auto rounded-none border-0 bg-background p-0 shadow-none min-[700px]:bottom-auto min-[700px]:right-auto min-[700px]:left-1/2 min-[700px]:top-1/2 min-[700px]:h-auto min-[700px]:max-h-[calc(100dvh-2rem)] min-[700px]:w-[calc(100%-2rem)] min-[700px]:max-w-[600px] min-[700px]:-translate-x-1/2 min-[700px]:-translate-y-1/2 min-[700px]:rounded-[28px] min-[700px]:border min-[700px]:border-border min-[700px]:shadow-card">
        <div className="sticky top-0 z-10 flex h-16 items-center justify-between bg-background/95 px-5 backdrop-blur">
          <span className="min-[700px]:hidden">{backHref ? <Link href={backHref} aria-label="Back" className={buttonVariants({ size: "icon", variant: "ghost" })}><BackIcon /></Link> : <Button aria-label="Close authentication" onClick={close} size="icon" variant="ghost"><BackIcon /></Button>}</span>
          <span className="hidden min-[700px]:inline-flex"><Button aria-label="Close authentication" onClick={close} size="icon" variant="ghost"><CloseIcon /></Button></span>
          <p className="text-sm font-semibold tracking-[0.2em] text-primary">TWITTR</p>
          <ThemeToggle />
        </div>
        <div className="px-5 pb-10 pt-7 sm:px-8 min-[700px]:px-16 min-[700px]:pt-2">
          <DialogHeader className="gap-2 pr-0"><DialogTitle className="text-[2rem] font-extrabold tracking-[-0.04em]">{title}</DialogTitle><DialogDescription className="leading-6">{description}</DialogDescription></DialogHeader>
          <div className="mt-8 [&_input]:h-12 [&_input]:text-base">{children}</div>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}

export function AuthStatusPanel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="grid gap-4 py-3 text-center" aria-live="polite"><div className="mx-auto w-28"><BrandArtwork compact /></div><h2 className="text-2xl font-extrabold tracking-[-0.035em]">{title}</h2><div className="text-sm leading-6 text-muted-foreground">{children}</div></section>;
}
