import { apiClient } from "@/integration";

const MAX_IMAGE_SIDE = 1600;
const JPEG_QUALITY = 0.82;

function isSvgFile(file: File): boolean {
  return (
    file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")
  );
}

function canvasToJpegBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY);
  });
}

export async function compressModelImage(file: File): Promise<File> {
  if (isSvgFile(file)) return file;

  try {
    const bitmap = await createImageBitmap(file);
    try {
      const longestSide = Math.max(bitmap.width, bitmap.height);
      const scale = Math.min(1, MAX_IMAGE_SIDE / longestSide);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) return file;

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);

      const blob = await canvasToJpegBlob(canvas);
      if (!blob) return file;
      if (
        blob.size >= file.size &&
        scale === 1 &&
        file.type === "image/jpeg"
      ) {
        return file;
      }

      const baseName = file.name.replace(/\.[^.]+$/, "") || "model-image";
      return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
    } finally {
      bitmap.close();
    }
  } catch {
    return file;
  }
}

export async function uploadModelImages(
  modelId: string,
  files: File[]
): Promise<void> {
  for (const file of files) {
    const compressed = await compressModelImage(file);
    await apiClient.modelsControllerAddModelImage(modelId, {
      files: [compressed],
    });
  }
}
