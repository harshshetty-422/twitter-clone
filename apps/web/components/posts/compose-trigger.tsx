"use client";
import { Button } from "@/components/ui/button";
import { useComposer } from "./post-composer";

export function ComposeTrigger({ placement }: { placement: "mobile" | "sidebar" }) {
  const composer = useComposer();
  const icon = <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z" /></svg>;
  if (placement === "mobile") return <Button aria-label="Compose post" size="icon" disabled={!composer} onClick={() => composer?.openCompose()} className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-10 size-14 shadow-md md:hidden">{icon}</Button>;
  return <Button aria-label="Compose post" disabled={!composer} onClick={() => composer?.openCompose()} className="mt-4 hidden size-12 p-0 md:inline-flex xl:h-12 xl:w-full xl:px-5"><span className="xl:hidden">{icon}</span><span className="hidden xl:inline">Post</span></Button>;
}
