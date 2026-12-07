import {
  extractContactsFromPdfText,
  type ExtractedContact,
} from "./crm-import";

/**
 * Extração de contatos 100% no aparelho (sem IA, sem servidor):
 * - PDF com texto: lê o texto com unpdf no navegador.
 * - PDF escaneado ou foto: OCR local com tesseract.js (idioma português),
 *   renderizando as páginas do PDF com pdfjs-dist.
 *
 * O arquivo do usuário nunca é enviado para nenhum servidor. Na primeira
 * leitura com OCR, o tesseract.js baixa do CDN padrão o worker, o núcleo
 * WebAssembly e os dados do idioma português (arquivos binários que não
 * podem ser versionados neste repositório); depois ficam em cache.
 *
 * Este módulo deve ser carregado com dynamic import, só quando o modal
 * de importação é usado, para não inchar o bundle principal.
 */

export type ImportProgress = (message: string, percent?: number) => void;

const MAX_OCR_PAGES = 20;
const OCR_TARGET_WIDTH = 2000;

async function extractTextFromPdf(bytes: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes.slice());
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n") : text;
}

async function renderPdfPagesToCanvases(
  bytes: Uint8Array,
  onProgress: ImportProgress,
): Promise<HTMLCanvasElement[]> {
  const pdfjs = await import("pdfjs-dist");
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  if (pdf.numPages > MAX_OCR_PAGES) {
    throw new Error(
      `Este PDF tem ${pdf.numPages} páginas. Para leitura com OCR, envie uma lista de até ${MAX_OCR_PAGES} páginas.`,
    );
  }

  const canvases: HTMLCanvasElement[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    onProgress(`Preparando página ${pageNumber} de ${pdf.numPages}...`);
    const page = await pdf.getPage(pageNumber);
    const baseViewport = page.getViewport({ scale: 1 });
    // Largura-alvo fixa: PDF normal (A4) amplia; scan gigante do celular reduz.
    const scale = Math.min(3, Math.max(0.4, OCR_TARGET_WIDTH / baseViewport.width));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível preparar a imagem da lista neste aparelho.");
    try {
      context.filter = "grayscale(1) contrast(1.1)";
    } catch {
      // Filtro é opcional; OCR funciona sem ele.
    }
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    canvases.push(canvas);
  }
  return canvases;
}

async function ocrImages(
  images: Array<HTMLCanvasElement | File>,
  onProgress: ImportProgress,
): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  let currentPage = 1;
  const worker = await createWorker("por", 1, {
    logger: (message) => {
      if (message.status === "recognizing text") {
        const percent = Math.round(message.progress * 100);
        onProgress(
          images.length > 1
            ? `Lendo página ${currentPage} de ${images.length}... ${percent}%`
            : `Lendo a lista... ${percent}%`,
          percent,
        );
      } else if (message.status.includes("loading") || message.status.includes("initializing")) {
        onProgress("Preparando a leitura (só na primeira vez demora um pouco)...");
      }
    },
  });
  try {
    // PSM 6: bloco uniforme de texto — adequado para listas/tabelas.
    await worker.setParameters({ tessedit_pageseg_mode: "6" as never });
    const texts: string[] = [];
    for (let index = 0; index < images.length; index += 1) {
      currentPage = index + 1;
      const { data } = await worker.recognize(images[index]!);
      texts.push(data.text);
    }
    return texts.join("\n");
  } finally {
    await worker.terminate();
  }
}

/**
 * Extrai contatos de um PDF (com texto ou escaneado) ou de uma foto,
 * tudo no navegador. Lança Error com mensagem clara em português
 * quando não encontra contatos ou o arquivo não é suportado.
 */
export async function extractContactsFromFile(
  file: File,
  onProgress: ImportProgress = () => {},
): Promise<ExtractedContact[]> {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const isImage = file.type.startsWith("image/");
  if (!isPdf && !isImage) {
    throw new Error("Envie um PDF ou uma foto da lista (JPG, PNG ou WebP).");
  }

  let text = "";
  if (isPdf) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    onProgress("Lendo o PDF...");
    try {
      text = await extractTextFromPdf(bytes);
    } catch (err) {
      console.error("[import] Falha ao extrair texto do PDF, tentando OCR:", err);
      text = "";
    }
    const fromText = extractContactsFromPdfText(text);
    if (fromText.length > 0) return fromText;

    // PDF escaneado (sem texto): renderiza e faz OCR local.
    onProgress("PDF escaneado: lendo a imagem da lista...");
    const canvases = await renderPdfPagesToCanvases(bytes, onProgress);
    text = await ocrImages(canvases, onProgress);
  } else {
    onProgress("Lendo a foto da lista...");
    text = await ocrImages([file], onProgress);
  }

  const contacts = extractContactsFromPdfText(text);
  if (contacts.length === 0) {
    throw new Error(
      "Não encontrei contatos com nome e telefone nesta lista. Confira se a foto/scan está nítido, reto e com os telefones legíveis, ou envie um PDF com texto.",
    );
  }
  return contacts;
}
