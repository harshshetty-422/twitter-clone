"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Notification } from "@twitter-clone/shared";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

function RelativeTime({ value }: { value: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const timer = setTimeout(() => setNow(Date.now()), 0); return () => clearTimeout(timer); }, []);
  const date = new Date(value); const seconds = now === null ? null : Math.max(0, Math.floor((now - date.getTime()) / 1000));
  const label = seconds === null ? "" : seconds < 60 ? "just now" : seconds < 3600 ? `${Math.floor(seconds / 60)}m ago` : seconds < 86400 ? `${Math.floor(seconds / 3600)}h ago` : seconds < 604800 ? `${Math.floor(seconds / 86400)}d ago` : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  return <time dateTime={value} title={value} className="text-sm text-muted-foreground">{label || value}</time>;
}

export function NotificationItem({ notification, onMarkRead, disabled = false }: { notification: Notification; onMarkRead: (id: string) => void; disabled?: boolean }) {
  const { actor, type, postId, isRead } = notification;
  const target = type === "follow" ? `/profile/${encodeURIComponent(actor.username)}` : postId ? `/post/${encodeURIComponent(postId)}` : null;
  const action = type === "follow" ? "followed you" : type === "like" ? "liked your post" : "replied to your post";
  const icon = <svg aria-hidden="true" viewBox="0 0 24 24" className={`size-7 shrink-0 ${type === "like" ? "text-like" : "text-primary"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{type === "like" ? <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" /> : type === "follow" ? <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M19 8v6m-3-3h6" /></> : <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.5-.7L4 21l1.5-4A8.5 8.5 0 1 1 21 11.5Z" />}</svg>;
  const content = <div className="flex gap-3"><div className="flex w-8 shrink-0 justify-center">{icon}</div><div className="min-w-0 flex-1 space-y-2"><div className={!isRead ? "pr-36" : undefined}><Avatar name={actor.displayName} src={actor.avatarUrl ?? undefined} /></div><p className="break-words"><strong>{actor.displayName}</strong>{" "}{action}{!target && " (destination unavailable)"}{" "}<RelativeTime value={notification.createdAt} /></p><span className="sr-only">{isRead ? "Read notification" : "Unread notification"}</span></div></div>;
  return <article data-notification-type={type} data-read-state={isRead ? "read" : "unread"} className={`relative border-b border-border ${isRead ? "bg-background" : "bg-primary/5"}`}>
    {target ? <Link href={target} className="block cursor-pointer px-page-gutter py-4 transition-colors duration-150 hover:bg-interaction-hover/40 focus-visible:relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-interaction-focus motion-reduce:transition-none sm:px-page-gutter-md">{content}</Link> : <div className="px-page-gutter py-4 sm:px-page-gutter-md">{content}</div>}
    {!isRead && <div className="absolute right-2 top-2 z-10 flex items-center gap-1"><span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-primary" /><Button variant="ghost" size="sm" className="!min-h-11 !rounded-md !px-2 !text-xs !font-medium !text-primary !shadow-none hover:!bg-primary/10 motion-safe:duration-150 motion-reduce:transition-none" disabled={disabled} onClick={() => onMarkRead(notification.id)} aria-label={`Mark notification from ${actor.displayName} as read`}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>Mark as read</Button></div>}
  </article>;
}
