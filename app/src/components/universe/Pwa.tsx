// Registers the service worker, applies new versions quietly (no pop-up), and offers installation
// when the browser supports it. Nothing here touches learning data.
import { useEffect, useState } from "react";

import { useLearner } from "../../lib/store";
import { Icon } from "./icons";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
const DISMISS = "edu_install_dismissed_v1";

export function PwaManager() {
  const { tx, account } = useLearner();
  const [install, setInstall] = useState<InstallEvent | null>(null);

  useEffect(() => {
    if (
      !("serviceWorker" in navigator) ||
      !(
        location.protocol === "https:" ||
        location.hostname === "localhost" ||
        location.hostname === "127.0.0.1"
      )
    )
      return;
    // New versions apply quietly: the waiting worker takes over, and the page reloads only while the tab is
    // hidden, so nobody loses a quiz or a half-typed question. Otherwise the new version is there on the next visit.
    let reloading = false;
    let pending = false;
    const reloadIfHidden = () => {
      if (pending && !reloading && document.visibilityState === "hidden") {
        reloading = true;
        location.reload();
      }
    };
    const onChange = () => {
      pending = true;
      reloadIfHidden();
    };
    document.addEventListener("visibilitychange", reloadIfHidden);
    const activate = (w: ServiceWorker) => w.postMessage("SKIP_WAITING");
    navigator.serviceWorker.addEventListener("controllerchange", onChange);
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        const hadController = !!navigator.serviceWorker.controller;
        if (reg.waiting && hadController) activate(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const w = reg.installing;
          w?.addEventListener("statechange", () => {
            if (w.state === "installed" && navigator.serviceWorker.controller) activate(w);
          });
        });
        // Check for a new version when the student comes back to the tab.
        const check = () => {
          if (document.visibilityState === "visible") void reg.update().catch(() => undefined);
        };
        document.addEventListener("visibilitychange", check);
      })
      .catch(() => undefined);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onChange);
      document.removeEventListener("visibilitychange", reloadIfHidden);
    };
  }, []);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      try {
        if (window.localStorage.getItem(DISMISS)) return;
      } catch {
        /* ignore */
      }
      setInstall(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (install && account) {
    return (
      <div
        role="dialog"
        aria-label={tx("Install IntelliHorizon", "ইন্টেলিহরাইজন ইনস্টল করো")}
        className="edu-pop fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-[18px] border border-line bg-sheet p-3 pl-4 shadow-[var(--shadow-lift)] lg:bottom-6"
      >
        <img src="/icon-192.png" alt="" width={36} height={36} className="rounded-[10px]" />
        <span className="flex-1 text-[15px]">
          {tx(
            "Add IntelliHorizon to your home screen for quicker access.",
            "দ্রুত খুলতে ইন্টেলিহরাইজন হোম স্ক্রিনে যোগ করো।",
          )}
        </span>
        <button
          type="button"
          onClick={async () => {
            await install.prompt();
            setInstall(null);
          }}
          className="h-10 rounded-[12px] bg-brand px-4 text-[15px] font-semibold text-ink"
        >
          {tx("Install", "ইনস্টল")}
        </button>
        <button
          type="button"
          aria-label={tx("Not now", "এখন না")}
          onClick={() => {
            try {
              window.localStorage.setItem(DISMISS, "1");
            } catch {
              /* ignore */
            }
            setInstall(null);
          }}
          className="flex h-10 w-10 items-center justify-center rounded-[12px] text-ink-mid hover:bg-lilac"
        >
          <Icon name="close" size={18} />
        </button>
      </div>
    );
  }
  return null;
}
