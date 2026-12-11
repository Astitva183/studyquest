import multer from "multer";
import { HttpError } from "./http";

export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });

/** Text from an uploaded PDF, .txt or .md file. */
export async function fileToText(file: Express.Multer.File): Promise<string> {
  const name = file.originalname.toLowerCase();
  if (file.mimetype === "application/pdf" || name.endsWith(".pdf")) {
    try {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(file.buffer));
      const { text } = await extractText(pdf, { mergePages: true });
      return Array.isArray(text) ? text.join("\n") : text;
    } catch {
      throw new HttpError(400, "Could not read that PDF. Try another PDF, or paste your notes instead.", "bad_pdf");
    }
  }
  if (file.mimetype.startsWith("text/") || /\.(txt|md|markdown)$/.test(name)) return file.buffer.toString("utf8");
  throw new HttpError(415, "Upload a PDF, .txt or .md file.", "bad_file_type");
}
