import { AnnotationMode, getDocument, GlobalWorkerOptions } from "./vendor/pdfjs/pdf.min.mjs";

const pdfAssets = "/assets/vendor/pdfjs/";
GlobalWorkerOptions.workerSrc = `${pdfAssets}pdf.worker.min.mjs`;

export async function openGuide(article, guide) {
  const status = article.querySelector(".guide-reader-status");
  const view = article.querySelector(".guide-page-view");
  const controls = article.querySelector(".guide-reader-controls");
  const form = controls.querySelector("form");
  const input = form.elements.page;
  const previous = controls.querySelector('[data-page-step="-1"]');
  const next = controls.querySelector('[data-page-step="1"]');
  const zoom = controls.querySelector("select");
  const title = article.querySelector("h1");
  title.textContent = guide.label;
  article.querySelector(".guide-reference").textContent = `Personal copy · ${guide.reference}`;
  article.hidden = false;
  title.focus({ preventScroll: true });
  status.textContent = "Loading your guide…";

  try {
    const response = await fetch(`/api/guides?action=document&guide=${encodeURIComponent(guide.slug)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error("document_unavailable");
    const pdf = await getDocument({
      data: await response.arrayBuffer(),
      cMapUrl: `${pdfAssets}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${pdfAssets}standard_fonts/`,
      wasmUrl: `${pdfAssets}wasm/`,
      iccUrl: `${pdfAssets}iccs/`,
      isEvalSupported: false,
    }).promise;
    input.max = pdf.numPages;
    controls.querySelector(".guide-page-total").textContent = `of ${pdf.numPages}`;
    view.hidden = false;

    let current = 1;
    let width = view.clientWidth;
    let renderVersion = 0;

    async function render(pageNumber) {
      const version = ++renderVersion;
      const page = await pdf.getPage(pageNumber);
      const original = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: width * Number(zoom.value) / original.width });
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2, 2200 / viewport.width, 3200 / viewport.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width * pixelRatio);
      canvas.height = Math.ceil(viewport.height * pixelRatio);
      canvas.style.width = `${viewport.width}px`;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", `${guide.label}, page ${pageNumber} of ${pdf.numPages}`);

      await page.render({
        canvas,
        viewport,
        transform: [pixelRatio, 0, 0, pixelRatio, 0, 0],
        annotationMode: AnnotationMode.DISABLE,
      }).promise;
      if (version !== renderVersion) return;
      view.replaceChildren(canvas);
      input.value = pageNumber;
      previous.disabled = pageNumber <= 1;
      next.disabled = pageNumber >= pdf.numPages;
      status.textContent = `Page ${pageNumber} of ${pdf.numPages}`;
    }

    function redraw() {
      render(current).catch(() => {
        status.textContent = "This page couldn’t be displayed. Reload the guide to try again.";
      });
    }

    function goTo(value) {
      current = Math.min(pdf.numPages, Math.max(1, value));
      view.scrollLeft = 0;
      if (view.getBoundingClientRect().top < controls.offsetHeight) {
        view.scrollIntoView({ block: "start" });
      }
      redraw();
    }

    await render(current);
    controls.hidden = false;
    previous.addEventListener("click", () => goTo(current - 1));
    next.addEventListener("click", () => goTo(current + 1));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (Number.isInteger(input.valueAsNumber)) goTo(input.valueAsNumber);
    });
    zoom.addEventListener("change", redraw);
    new ResizeObserver(() => {
      if (!view.clientWidth || view.clientWidth === width) return;
      width = view.clientWidth;
      redraw();
    }).observe(view);
  } catch {
    view.hidden = true;
    status.textContent = "The guide couldn’t open. Reload this page to try again.";
    const support = document.createElement("a");
    support.href = "/contact";
    support.textContent = "Contact support";
    status.append(" ", support, ".");
  }
}
