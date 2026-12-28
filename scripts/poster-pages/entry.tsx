import React from "react";
import { createRoot } from "react-dom/client";
import { PosterForm } from "@/components/poster-form";
import { parseDesignDoc } from "@/lib/design/types";
import "../../app/canvas-fonts";
import "poster-theme.css";

const rootElement = document.getElementById("poster-root")!;
const root = createRoot(rootElement);
const boot = document.getElementById("story-boot");

function watchStoryReady(overlay: HTMLElement) {
  function done() {
    clearTimeout(deadline);
    observer.disconnect();
    rootElement.removeEventListener("load", ready, true);
    overlay.remove();
  }
  function ready() {
    const frame = rootElement.querySelector("[data-poster-controls-ready]");
    const art = frame?.querySelector<HTMLImageElement>(".poster-art img");
    if (art?.complete && art.naturalWidth > 0) done();
  }
  const observer = new MutationObserver(ready);
  observer.observe(rootElement, { childList: true, subtree: true, attributes: true,
    attributeFilter: ["data-poster-controls-ready", "src"] });
  rootElement.addEventListener("load", ready, true);
  // Don't cover the error or fallback UI indefinitely if artwork can't render.
  const deadline = window.setTimeout(done, 15_000);
  return done;
}

const finishBoot = boot ? watchStoryReady(boot) : undefined;

async function start() {
  const response = await fetch(new URL("./poster.json", document.baseURI), { cache: "no-cache", signal: boot ? AbortSignal.timeout?.(14_000) : undefined });
  if (!response.ok) throw new Error("Missing published poster");
  const { title, doc } = await response.json();
  const result = parseDesignDoc(doc);
  if (!result.ok || typeof title !== "string") throw new Error("Invalid published poster");
  document.title = title;
  root.render(<PosterForm title={title} doc={result.value} responsive={result.value.posterLayout === "responsive"} presentation defaultControls />);
}

void start().catch(() => {
  finishBoot?.();
  root.render(<main role="alert" className="p-5">پوستر باز نشد. صفحه را دوباره بارگذاری کن.</main>);
});
