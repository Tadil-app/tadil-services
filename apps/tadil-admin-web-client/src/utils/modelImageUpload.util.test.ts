import { beforeEach, describe, expect, it, vi } from "vitest";
import { compressModelImage, uploadModelImages } from "./modelImageUpload.util";

const addModelImage = vi.fn();

vi.mock("@/integration", () => ({
  apiClient: {
    modelsControllerAddModelImage: (...args: unknown[]) => addModelImage(...args),
  },
}));

function imageFile(
  name: string,
  type: string,
  bytes: number,
): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

function stubBitmap(width: number, height: number) {
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({
      width,
      height,
      close: vi.fn(),
    })),
  );
}

function stubCanvas(blobBytes: number) {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    fillStyle: "",
    fillRect: vi.fn(),
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
    this: HTMLCanvasElement,
    callback,
  ) {
    canvasSizes.push({ width: this.width, height: this.height });
    callback(new Blob([new Uint8Array(blobBytes)], { type: "image/jpeg" }));
  });
}

const canvasSizes: { width: number; height: number }[] = [];

describe("compressModelImage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    canvasSizes.length = 0;
  });

  it("leaves SVG files unchanged", async () => {
    const file = imageFile("pattern.svg", "image/svg+xml", 2048);
    await expect(compressModelImage(file)).resolves.toBe(file);
  });

  it("scales a large photo to a 1600px JPEG", async () => {
    stubBitmap(3200, 2400);
    stubCanvas(180_000);
    const file = imageFile("phone.jpg", "image/jpeg", 4_000_000);

    const compressed = await compressModelImage(file);

    expect(compressed).not.toBe(file);
    expect(compressed.type).toBe("image/jpeg");
    expect(compressed.name).toBe("phone.jpg");
    expect(compressed.size).toBe(180_000);
    expect(canvasSizes).toEqual([{ width: 1600, height: 1200 }]);
    expect(createImageBitmap).toHaveBeenCalledWith(file);
  });

  it("keeps an already small JPEG that would not shrink", async () => {
    stubBitmap(800, 600);
    stubCanvas(2_000);
    const file = imageFile("thumb.jpg", "image/jpeg", 800);

    await expect(compressModelImage(file)).resolves.toBe(file);
  });

  it("converts a PNG photo to JPEG", async () => {
    stubBitmap(1200, 900);
    stubCanvas(90_000);
    const file = imageFile("front.png", "image/png", 500_000);

    const compressed = await compressModelImage(file);

    expect(compressed.type).toBe("image/jpeg");
    expect(compressed.name).toBe("front.jpg");
    expect(compressed.size).toBe(90_000);
  });

  it("returns the original file when decoding fails", async () => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => {
        throw new Error("decode failed");
      }),
    );
    const file = imageFile("broken.jpg", "image/jpeg", 1200);

    await expect(compressModelImage(file)).resolves.toBe(file);
  });
});

describe("uploadModelImages", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    addModelImage.mockReset();
    addModelImage.mockResolvedValue({ data: undefined });
    canvasSizes.length = 0;
    stubBitmap(3200, 2400);
    stubCanvas(120_000);
  });

  it("compresses then posts one image per request, in order", async () => {
    const files = [
      imageFile("one.jpg", "image/jpeg", 3_000_000),
      imageFile("two.jpg", "image/jpeg", 3_200_000),
    ];

    await uploadModelImages("model-1", files);

    expect(addModelImage).toHaveBeenCalledTimes(2);
    expect(addModelImage.mock.calls[0][0]).toBe("model-1");
    expect(addModelImage.mock.calls[0][1].files).toHaveLength(1);
    expect(addModelImage.mock.calls[0][1].files[0].name).toBe("one.jpg");
    expect(addModelImage.mock.calls[0][1].files[0].size).toBe(120_000);
    expect(addModelImage.mock.calls[1][1].files).toHaveLength(1);
    expect(addModelImage.mock.calls[1][1].files[0].name).toBe("two.jpg");
  });

  it("does nothing when no files are selected", async () => {
    await uploadModelImages("model-1", []);
    expect(addModelImage).not.toHaveBeenCalled();
  });
});
