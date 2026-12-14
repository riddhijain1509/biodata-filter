import { config } from "./config.js";

(() => {
  const params = new URLSearchParams(window.location.search);
  const source = params.get("src");
  const storagePath = params.get("path");
  const canvasContainer = document.querySelector("#pdfCanvasContainer");
  const status = document.querySelector("#pdfStatus");
  const fallback = document.querySelector("#pdfFallback");
  const drivePreviewFrame = document.querySelector("#drivePreviewFrame");
  const pageStatus = document.querySelector("#pageStatus");
  const zoomStatus = document.querySelector("#zoomStatus");
  const prevPage = document.querySelector("#prevPage");
  const nextPage = document.querySelector("#nextPage");
  const zoomOut = document.querySelector("#zoomOut");
  const zoomIn = document.querySelector("#zoomIn");
  let pdfDocument = null;
  let currentPage = 1;
  let zoom = 1;

  function driveDownloadUrl(value) {
    try {
      const url = new URL(value, window.location.href);
      const match = url.pathname.match(/\/file\/d\/([^/]+)/i);
      const id = match?.[1] || url.searchParams.get("id");
      if (id && url.hostname.includes("drive.google.com")) {
        return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;
      }
    } catch {}
    return value;
  }

  function setStatus(message) { if (status) status.textContent = message; }

  function showFallback() {
    canvasContainer.hidden = true;
    fallback.hidden = false;
    if (drivePreviewFrame && source) drivePreviewFrame.src = source;
    setStatus("Secure preview mode");
  }

  function updateControls() {
    const pageCount = pdfDocument?.numPages || 0;
    pageStatus.textContent = pageCount ? `Page ${currentPage} of ${pageCount}` : "PDF preview";
    zoomStatus.textContent = `${Math.round(zoom * 100)}%`;
    prevPage.disabled = !pdfDocument || currentPage <= 1;
    nextPage.disabled = !pdfDocument || currentPage >= pageCount;
    zoomOut.disabled = !pdfDocument || zoom <= 0.7;
    zoomIn.disabled = !pdfDocument || zoom >= 2;
  }

  async function renderPage() {
    if (!pdfDocument) return;
    const page = await pdfDocument.getPage(currentPage);
    const viewport = page.getViewport({ scale: zoom });
    canvasContainer.replaceChildren();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(viewport.width * ratio);
    canvas.height = Math.floor(viewport.height * ratio);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;
    canvas.setAttribute("aria-label", `PDF page ${currentPage}`);
    canvasContainer.append(canvas);
    await page.render({ canvasContext: context, viewport, transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null }).promise;
    updateControls();
  }

  async function loadPdf() {
    if ((!source && !storagePath) || !window.pdfjsLib) return showFallback();
    pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    try {
      let pdfSource = source ? driveDownloadUrl(source) : "";
      if (storagePath) {
        const response = await fetch(`${config.supabaseUrl}/functions/v1/get-pdf-url`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: storagePath }),
        });
        if (!response.ok) throw new Error(`Signed PDF URL failed: ${response.status}`);
        pdfSource = (await response.json()).url;
      }
      pdfDocument = await pdfjsLib.getDocument({ url: pdfSource, withCredentials: false }).promise;
      setStatus("Preview only — downloading is disabled in this viewer.");
      await renderPage();
      updateControls();
    } catch (error) {
      console.warn("PDF.js preview failed", error);
      showFallback();
    }
  }

  prevPage.addEventListener("click", async () => { if (currentPage > 1) { currentPage -= 1; await renderPage(); } });
  nextPage.addEventListener("click", async () => { if (pdfDocument && currentPage < pdfDocument.numPages) { currentPage += 1; await renderPage(); } });
  zoomOut.addEventListener("click", async () => { zoom = Math.max(.7, zoom - .1); await renderPage(); });
  zoomIn.addEventListener("click", async () => { zoom = Math.min(2, zoom + .1); await renderPage(); });
  loadPdf();
})();
