"use client";

import { create } from "zustand";

import { fetchPublicAnnouncement, type PublicAnnouncement } from "@/lib/api";

const DISMISSED_VERSION_STORAGE_KEY = "yanai:announcement:dismissed-version";
const SESSION_DISMISSED_STORAGE_KEY = "yanai:announcement:session-dismissed-version";

function readStorage(storage: "local" | "session", key: string): string {
  if (typeof window === "undefined") {
    return "";
  }
  try {
    return (storage === "local" ? window.localStorage : window.sessionStorage).getItem(key) || "";
  } catch {
    return "";
  }
}

function writeStorage(storage: "local" | "session", key: string, value: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    (storage === "local" ? window.localStorage : window.sessionStorage).setItem(key, value);
  } catch {
    // Ignore quota or privacy mode errors.
  }
}

function hasActiveAnnouncement(announcement: PublicAnnouncement | null): announcement is PublicAnnouncement {
  return Boolean(announcement && announcement.enabled && announcement.content.trim());
}

function isDismissedVersion(version: string): boolean {
  if (!version) {
    return false;
  }
  return readStorage("local", DISMISSED_VERSION_STORAGE_KEY) === version;
}

function isSessionDismissedVersion(version: string): boolean {
  if (!version) {
    return false;
  }
  return readStorage("session", SESSION_DISMISSED_STORAGE_KEY) === version;
}

export function shouldSkipAutoPopupPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return normalized === "/" || normalized === "/oauth/callback" || normalized === "/settings";
}

type AnnouncementStore = {
  announcement: PublicAnnouncement | null;
  loaded: boolean;
  isLoading: boolean;
  isOpen: boolean;
  hasUnread: boolean;
  loadAnnouncement: (options?: { force?: boolean; pathname?: string }) => Promise<PublicAnnouncement | null>;
  syncRouteAutoOpen: (pathname: string) => void;
  openDialog: () => void;
  closeDialog: (rememberDismiss: boolean) => void;
};

let inflightRequest: Promise<PublicAnnouncement | null> | null = null;

export const useAnnouncementStore = create<AnnouncementStore>((set, get) => ({
  announcement: null,
  loaded: false,
  isLoading: false,
  isOpen: false,
  hasUnread: false,

  loadAnnouncement: async (options = {}) => {
    const { force = false, pathname = "" } = options;
    const state = get();
    if (!force && state.loaded) {
      if (pathname) {
        get().syncRouteAutoOpen(pathname);
      }
      return state.announcement;
    }
    if (!force && inflightRequest) {
      const result = await inflightRequest;
      if (pathname) {
        get().syncRouteAutoOpen(pathname);
      }
      return result;
    }

    set({ isLoading: true });
    const pending = fetchPublicAnnouncement()
      .then((data) => {
        const next = data?.announcement ?? null;
        const active = hasActiveAnnouncement(next);
        const version = active ? next.version : "";
        const unread = active ? !isDismissedVersion(version) : false;
        const shouldAutoOpen =
          active &&
          unread &&
          !isSessionDismissedVersion(version) &&
          !shouldSkipAutoPopupPath(pathname || (typeof window !== "undefined" ? window.location.pathname : ""));

        set((current) => ({
          announcement: active ? next : null,
          loaded: true,
          isLoading: false,
          hasUnread: unread,
          isOpen: active ? (current.isOpen || shouldAutoOpen) : false,
        }));
        return active ? next : null;
      })
      .catch(() => {
        set({ loaded: true, isLoading: false });
        return null;
      })
      .finally(() => {
        if (inflightRequest === pending) {
          inflightRequest = null;
        }
      });

    inflightRequest = pending;
    return pending;
  },

  syncRouteAutoOpen: (pathname) => {
    const { announcement, loaded, isOpen } = get();
    if (!loaded || isOpen || !hasActiveAnnouncement(announcement)) {
      return;
    }
    if (shouldSkipAutoPopupPath(pathname)) {
      return;
    }
    const version = announcement.version;
    if (!isDismissedVersion(version) && !isSessionDismissedVersion(version)) {
      set({ isOpen: true, hasUnread: true });
    }
  },

  openDialog: () => {
    const { announcement } = get();
    if (!hasActiveAnnouncement(announcement)) {
      return;
    }
    set({ isOpen: true });
  },

  closeDialog: (rememberDismiss) => {
    const { announcement } = get();
    const version = announcement?.version || "";
    if (version) {
      writeStorage("session", SESSION_DISMISSED_STORAGE_KEY, version);
      if (rememberDismiss) {
        writeStorage("local", DISMISSED_VERSION_STORAGE_KEY, version);
      }
    }
    set({
      isOpen: false,
      hasUnread: rememberDismiss ? false : get().hasUnread,
    });
  },
}));
