import React, { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type { ProfileResponse } from "@twitter-clone/shared";

const mocks = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn(), update: vi.fn(), fetchProfile: vi.fn(), reload: vi.fn(), authCallback: null as null | ((event: string, session: { user: { id: string } } | null) => void) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }) }));
vi.mock("next/link", () => ({ default: (props: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => React.createElement("a", props) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth: { onAuthStateChange: (callback: typeof mocks.authCallback) => { mocks.authCallback = callback; return { data: { subscription: { unsubscribe: () => { mocks.authCallback = null; } } } }; } } }) }));
vi.mock("@/lib/profile-edit", async (importOriginal) => ({ ...(await importOriginal<typeof import("../lib/profile-edit")>()), updateProfile: mocks.update, reloadAccountHome: mocks.reload }));
vi.mock("@/lib/profile", async (importOriginal) => ({ ...(await importOriginal<typeof import("../lib/profile")>()), fetchProfile: mocks.fetchProfile }));
vi.mock("@/components/profile/profile-view", () => ({
  ProfileLoading: () => React.createElement("div", { role: "status" }, "Loading profile"),
  ProfileProblem: ({ notFound }: { notFound?: boolean }) => React.createElement("div", { role: "alert" }, notFound ? "Profile not found" : "Could not load profile"),
  ProfileView: ({ editControl, hidden }: { editControl?: React.ReactNode; hidden?: boolean }) => React.createElement("main", { hidden }, "Loaded profile", editControl),
}));

import { QueryProvider, usePrivateSession } from "../components/query-provider";
import { ProfileEditDialog } from "../components/profile/profile-edit-dialog";
import { ProfileQuery } from "../components/profile/profile-query";
import { ApiClientError } from "../lib/api-client";
import { queryKeys } from "../lib/query-keys";
import { sessionMutationOptions } from "../lib/session-mutation";

const a: ProfileResponse = { id: "11111111-1111-4111-8111-111111111111", username: "alex", displayName: "Alex", bio: null, avatarUrl: null, followerCount: 0, followingCount: 0, isFollowing: false };
const b: ProfileResponse = { ...a, id: "22222222-2222-4222-8222-222222222222", username: "sam", displayName: "Sam" };
let root: Root; let host: HTMLDivElement; let cache: QueryClient;
let asyncGate: Promise<void>; let callbackStarted: () => void;
function AsyncProbe() {
  const session = usePrivateSession()!;
  const mutation = useMutation(sessionMutationOptions<string, Error, void, unknown>(session, { mutationFn: async () => "saved" }, {
    onSuccess: async (effects) => { callbackStarted(); await asyncGate; effects.commit(() => { mocks.replace("/stale"); return undefined; }); },
  }));
  return <button onClick={() => mutation.mutate()}>Start async callback</button>;
}
function Harness({ profile, asyncProbe = false }: { profile: ProfileResponse; asyncProbe?: boolean }) {
  const client = useQueryClient(); const session = usePrivateSession();
  useEffect(() => { cache = client; client.setQueryData(queryKeys.profile(profile.id, profile.username), profile); }, [client, profile]);
  return <><p>Signed in: {profile.username}</p><button onClick={() => session?.deactivate()}>Simulate logout</button><ProfileEditDialog profile={profile} />{asyncProbe && <AsyncProbe />}</>;
}
function ProfileQueryHarness({ viewerId, username }: { viewerId: string; username: string }) {
  const client = useQueryClient();
  client.setQueryDefaults(queryKeys.profile(viewerId, username), { staleTime: 0 });
  useEffect(() => { cache = client; }, [client]);
  return <ProfileQuery viewerId={viewerId} username={username} />;
}
async function render(profile: ProfileResponse, asyncProbe = false) { await act(async () => { root.render(<QueryProvider key={profile.id} userId={profile.id}><Harness profile={profile} asyncProbe={asyncProbe} /></QueryProvider>); }); }
async function renderProfileQuery(viewerId = a.id, username = a.username) { await act(async () => { root.render(<QueryProvider key={viewerId} userId={viewerId}><ProfileQueryHarness viewerId={viewerId} username={username} /></QueryProvider>); }); }
async function mountAmbiguousRecovery() {
  let storedProfile: ProfileResponse | null = a;
  mocks.fetchProfile.mockImplementation(async (_api: unknown, username: string) => {
    if (storedProfile?.username === username) return storedProfile;
    if (username === b.username) return b;
    throw new ApiClientError("NOT_FOUND", 404, "safe");
  });
  mocks.update.mockImplementation(async () => {
    storedProfile = { ...a, username: "renamed" };
    throw new ApiClientError("NETWORK_ERROR", null, "safe");
  });
  await renderProfileQuery();
  await vi.waitFor(() => expect(button("Edit profile")).toBeTruthy());
  await userEvent.click(button("Edit profile"));
  const username = Array.from(document.body.querySelectorAll("input")).find((element) => document.querySelector(`label[for="${CSS.escape(element.id)}"]`)?.textContent === "Username");
  expect(username).toBeTruthy(); await userEvent.clear(username!); await userEvent.fill(username!, "renamed");
  await userEvent.click(button("Save changes"));
  await vi.waitFor(() => expect(document.body.textContent).toContain("may have been saved"));
  cache.setQueryData(queryKeys.profile(a.id, a.username), a, { updatedAt: Date.now() - 1 });
  await act(async () => { cache.getQueryCache().onFocus(); });
  await vi.waitFor(() => expect(document.body.textContent).toContain("Profile not found"));
  expect(document.body.textContent).toContain("may have been saved");
}
async function openAndEdit(field = "Display name", value = "Changed") {
  await userEvent.click(document.body.querySelector("button")!.parentElement!.querySelectorAll("button")[1]!);
  const input = Array.from(document.body.querySelectorAll("input, textarea")).find((element) => element.id && document.querySelector(`label[for="${CSS.escape(element.id)}"]`)?.textContent === field) as HTMLInputElement;
  expect(input).toBeTruthy(); await userEvent.clear(input); await userEvent.fill(input, value);
}
function button(text: string) { const result = Array.from(document.body.querySelectorAll("button")).find((element) => element.textContent?.includes(text)); if (!result) throw new Error(`Missing button: ${text}`); return result; }
function deferred<T>() { let resolve!: (value: T) => void; let reject!: (reason: Error) => void; const promise = new Promise<T>((ok, fail) => { resolve = ok; reject = fail; }); return { promise, resolve, reject }; }

beforeEach(async () => { vi.clearAllMocks(); mocks.authCallback = null; host = document.createElement("div"); document.body.append(host); root = createRoot(host); await render(a); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

test("mounted dialog updates cache and refreshes shell", async () => {
  mocks.update.mockResolvedValue({ ...a, displayName: "Changed" }); await openAndEdit(); await userEvent.click(button("Save changes"));
  await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
  expect(cache.getQueryData(queryKeys.profile(a.id, a.username))).toMatchObject({ displayName: "Changed" });
  expect(document.body.querySelector('[role="dialog"]')).toBeNull();
});

test("mounted username change removes old cache and navigates", async () => {
  mocks.update.mockResolvedValue({ ...a, username: "renamed" }); await openAndEdit("Username", "renamed"); await userEvent.click(button("Save changes"));
  await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/profile/renamed"));
  expect(mocks.refresh).toHaveBeenCalledOnce(); expect(cache.getQueryData(queryKeys.profile(a.id, "alex"))).toBeUndefined();
  expect(cache.getQueryData(queryKeys.profile(a.id, "renamed"))).toMatchObject({ username: "renamed" });
});

test("mounted form clears a whitespace-only stored bio to null", async () => {
  const profile = { ...a, bio: "\u0085\u2003" }; await render(profile); mocks.update.mockResolvedValue({ ...a, bio: null });
  await userEvent.click(button("Edit profile"));
  const bio = Array.from(document.body.querySelectorAll("textarea")).find((element) => document.querySelector(`label[for="${CSS.escape(element.id)}"]`)?.textContent === "Bio");
  expect(bio).toBeTruthy(); await userEvent.clear(bio!); await userEvent.click(button("Save changes"));
  await vi.waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
  expect(mocks.update.mock.calls[0]?.[2]).toEqual({ bio: null });
});

test("mounted dialog prevents duplicate submission and never retries failed mutations", async () => {
  const pending = deferred<ProfileResponse>(); mocks.update.mockReturnValue(pending.promise); await openAndEdit();
  await userEvent.dblClick(button("Save changes")); expect(mocks.update).toHaveBeenCalledTimes(1);
  await act(async () => pending.reject(new ApiClientError("SERVICE_UNAVAILABLE", 503, "safe")));
  await vi.waitFor(() => expect(document.body.textContent).toContain("may have been saved")); expect(mocks.update).toHaveBeenCalledTimes(1);
  expect(button("Save changes").disabled).toBe(true);
});

test("mounted recovery requests full home reload even if old username no longer exists", async () => {
  mocks.update.mockRejectedValue(new ApiClientError("NETWORK_ERROR", null, "safe")); await openAndEdit("Username", "renamed"); await userEvent.click(button("Save changes"));
  await vi.waitFor(() => expect(document.body.textContent).toContain("may have been saved"));
  expect(mocks.update).toHaveBeenCalledTimes(1); expect(button("Save changes").disabled).toBe(true);
  await userEvent.click(button("Return home and refresh")); expect(mocks.reload).toHaveBeenCalledOnce();
});

test("profile recovery dialog survives stale focus refetch returning 404 after an ambiguous username update", async () => {
  let storedProfile: ProfileResponse | null = a;
  mocks.fetchProfile.mockImplementation(async (_api: unknown, username: string) => {
    if (storedProfile?.username === username) return storedProfile;
    throw new ApiClientError("NOT_FOUND", 404, "safe");
  });
  mocks.update.mockImplementation(async () => {
    storedProfile = { ...a, username: "renamed" };
    throw new ApiClientError("NETWORK_ERROR", null, "safe");
  });
  await renderProfileQuery();
  await vi.waitFor(() => expect(button("Edit profile")).toBeTruthy());
  await userEvent.click(button("Edit profile"));
  const username = Array.from(document.body.querySelectorAll("input")).find((element) => document.querySelector(`label[for="${CSS.escape(element.id)}"]`)?.textContent === "Username");
  expect(username).toBeTruthy(); await userEvent.clear(username!); await userEvent.fill(username!, "renamed");
  await userEvent.click(button("Save changes"));
  await vi.waitFor(() => expect(document.body.textContent).toContain("may have been saved"));
  expect(button("Save changes").disabled).toBe(true);

  await act(async () => {
    cache.setQueryData(queryKeys.profile(a.id, a.username), a, { updatedAt: Date.now() - 1 });
    cache.getQueryCache().onFocus();
  });
  await vi.waitFor(() => expect(mocks.fetchProfile).toHaveBeenCalledTimes(2));
  await vi.waitFor(() => expect(document.body.textContent).toContain("Profile not found"));
  expect(document.body.textContent).toContain("may have been saved");
  expect(document.querySelector("main")?.hidden).toBe(true);
  expect(button("Save changes").disabled).toBe(true);
  await userEvent.click(button("Return home and refresh"));
  expect(mocks.reload).toHaveBeenCalledOnce();
});

test("logout discards active profile recovery state", async () => {
  await mountAmbiguousRecovery();
  expect(document.body.querySelector('[role="dialog"]')).toBeTruthy();
  await act(async () => { mocks.authCallback?.("SIGNED_OUT", null); });
  await vi.waitFor(() => expect(document.body.querySelector('[role="dialog"]')).toBeNull());
  expect(document.body.textContent).toContain("Your session changed");
  expect(document.body.textContent).not.toContain("may have been saved");
});

test("account switching discards the previous profile recovery state", async () => {
  await mountAmbiguousRecovery();
  await act(async () => { mocks.authCallback?.("SIGNED_IN", { user: { id: b.id } }); });
  await vi.waitFor(() => expect(document.body.querySelector('[role="dialog"]')).toBeNull());
  await renderProfileQuery(b.id, b.username);
  await vi.waitFor(() => expect(document.body.textContent).toContain("Loaded profile"));
  expect(document.body.textContent).not.toContain("may have been saved");
});

test("leaving the profile route unmounts its recovery dialog", async () => {
  await mountAmbiguousRecovery();
  await act(async () => { root.render(<QueryProvider key={a.id} userId={a.id}><p>Another route</p></QueryProvider>); });
  expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  expect(document.body.textContent).toContain("Another route");
});

test("mounted async mutation callback rechecks session after invalidation", async () => {
  const pending = deferred<void>(); const started = deferred<void>(); asyncGate = pending.promise; callbackStarted = () => started.resolve();
  await render(a, true); await userEvent.click(button("Start async callback")); await started.promise;
  await act(async () => { mocks.authCallback?.("SIGNED_OUT", null); }); mocks.replace.mockClear(); mocks.refresh.mockClear();
  await act(async () => pending.resolve()); expect(mocks.replace).not.toHaveBeenCalled(); expect(mocks.refresh).not.toHaveBeenCalled();
});

for (const transition of ["logout", "switch"] as const) for (const outcome of ["success", "error"] as const) {
  test(`mounted ${transition} ignores delayed mutation ${outcome}`, async () => {
    const pending = deferred<ProfileResponse>(); mocks.update.mockReturnValue(pending.promise); await openAndEdit(); await userEvent.click(button("Save changes"));
    expect(mocks.update).toHaveBeenCalledTimes(1); const oldCache = cache;
    if (transition === "logout") await act(async () => { mocks.authCallback?.("SIGNED_OUT", null); });
    else { await act(async () => { mocks.authCallback?.("SIGNED_IN", { user: { id: b.id } }); }); await render(b); }
    mocks.replace.mockClear(); mocks.refresh.mockClear();
    await act(async () => { if (outcome === "success") pending.resolve({ ...a, username: "renamed" }); else pending.reject(new ApiClientError("SERVICE_UNAVAILABLE", 503, "safe")); });
    expect(oldCache.getQueryData(queryKeys.profile(a.id, "renamed"))).toBeUndefined(); expect(mocks.replace).not.toHaveBeenCalled(); expect(mocks.refresh).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain("may have been saved"); expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    if (transition === "switch") { expect(document.body.textContent).toContain("Signed in: sam"); expect(cache.getQueryData(queryKeys.profile(b.id, b.username))).toEqual(b); }
  });
}


test("profile preview shows draft without saving and returns to editing", async () => {
  await openAndEdit("Display name", "Draft name");
  await userEvent.click(button("Preview")); expect(document.body.textContent).toContain("Draft name");
  expect(document.body.textContent).toContain("Previewing unsaved profile details"); expect(mocks.update).not.toHaveBeenCalled();
  await userEvent.click(Array.from(document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')).find((item) => item.textContent === "Edit")!); expect(document.querySelector<HTMLInputElement>('input[name="displayName"]')?.value).toBe("Draft name");
  await userEvent.click(document.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!); expect(mocks.update).not.toHaveBeenCalled();
});


test("profile preview keeps the photo draft and hides editing controls", async () => {
  await userEvent.click(button("Edit profile"));
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
  const avatar = dialog.querySelector<HTMLElement>('[data-slot="avatar"]')!;
  expect(avatar.className).toContain("aspect-square"); expect(avatar.parentElement?.className).toContain("sm:size-28");
  const canvas = document.createElement("canvas"); canvas.width = 2; canvas.height = 2;
  const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), "image/png"));
  await userEvent.upload(dialog.querySelector<HTMLInputElement>('input[type="file"]')!, new File([blob], "photo.png", { type: "image/png" }));
  await vi.waitFor(() => expect(Array.from(dialog.querySelectorAll("button")).some((item) => item.textContent === "Save photo")).toBe(true));
  await userEvent.click(button("Preview"));
  expect(dialog.querySelector('input[type="file"]')).toBeNull(); expect(dialog.textContent).not.toContain("Save photo"); expect(mocks.update).not.toHaveBeenCalled();
  await userEvent.click(Array.from(dialog.querySelectorAll("button")).find((item) => item.textContent === "Edit")!);
  expect(Array.from(dialog.querySelectorAll("button")).some((item) => item.textContent === "Save photo")).toBe(true);
  await userEvent.click(Array.from(dialog.querySelectorAll("button")).find((item) => item.textContent?.includes("Cancel selection"))!);
  expect(dialog.textContent).not.toContain("Save photo");
});

test("profile dialog keeps its header fixed above a scrollable body", async () => {
  await userEvent.click(button("Edit profile"));
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
  const header = dialog.querySelector<HTMLElement>('[data-slot="dialog-header"]')!;
  const body = header.nextElementSibling as HTMLElement;
  expect(dialog.className).toContain("flex-col"); expect(header.className).toContain("shrink-0"); expect(body.className).toContain("overflow-y-auto");
  expect(dialog.querySelector('textarea[name="bio"]')).not.toBeNull();
});
