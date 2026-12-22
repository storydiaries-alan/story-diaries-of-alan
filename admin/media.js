// Shrinks photos and videos in the browser before upload, so the server only stores small files.
const PHOTO_MAX_SIDE = 2400;
const PHOTO_QUALITY = 0.8;
const VIDEO_SHORT_SIDE = 720;
const POSTER_MAX_SIDE = 1920;

export class UnsupportedError extends Error {}

const stem = (name) => name.replace(/\.\w+$/, "");

// WebP where the browser can encode it, JPEG otherwise.
async function canvasToFile(canvas, name) {
  for (const [type, ext] of [["image/webp", "webp"], ["image/jpeg", "jpg"]]) {
    const blob = await new Promise((done) => canvas.toBlob(done, type, PHOTO_QUALITY));
    if (blob?.type === type) return new File([blob], `${stem(name)}.${ext}`, { type });
  }
  throw new UnsupportedError("This browser cannot prepare photos. Please use Chrome, Edge or Safari.");
}

function drawScaled(source, width, height, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(width * scale), height: Math.round(height * scale) });
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function compressPhoto(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`“${file.name}” could not be read. Please use a JPG, PNG or WebP photo.`);
  }
  const canvas = drawScaled(bitmap, bitmap.width, bitmap.height, PHOTO_MAX_SIDE);
  bitmap.close();
  return canvasToFile(canvas, file.name);
}

// Re-encodes to H.264 MP4 at 720p (short side) and grabs a cover frame. Uses WebCodecs via Mediabunny.
export async function compressVideo(file, onProgress) {
  const mb = await import("./vendor/mediabunny.min.mjs");
  const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(file) });
  const track = await input.getPrimaryVideoTrack().catch(() => null);
  if (!track) throw new Error(`“${file.name}” could not be read as a video.`);
  const { displayWidth: w, displayHeight: h } = track;
  const size = w >= h ? { height: Math.min(h, VIDEO_SHORT_SIDE) } : { width: Math.min(w, VIDEO_SHORT_SIDE) };

  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
  const conversion = await mb.Conversion.init({
    input,
    output,
    video: { ...size, codec: "avc", bitrate: mb.QUALITY_MEDIUM },
    // AAC plays everywhere; Opus where the browser has no AAC encoder (e.g. Chrome on Linux)
    audio: { codec: (await mb.getFirstEncodableAudioCodec(["aac", "opus"])) ?? "aac", bitrate: 96e3 },
    showWarnings: false,
  });
  // Extra tracks may be dropped, but never the picture or the sound because the browser cannot encode it
  if (!conversion.isValid || conversion.discardedTracks.some((t) => !t.reason.startsWith("max_track_count"))) {
    throw new UnsupportedError("This browser cannot compress this video.");
  }
  conversion.onProgress = onProgress;
  await conversion.execute();
  const video = new File([output.target.buffer], `${stem(file.name)}.mp4`, { type: "video/mp4" });

  const frame = await new mb.CanvasSink(track).getCanvas(Math.min(1, (await track.computeDuration()) / 2));
  const poster = frame && (await canvasToFile(drawScaled(frame.canvas, frame.canvas.width, frame.canvas.height, POSTER_MAX_SIDE), `${stem(file.name)}-cover`));
  return { video, poster };
}

// Upload with progress (fetch cannot report upload progress).
export function upload(file, csrf, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const body = new FormData();
    body.append("file", file, file.name);
    xhr.open("POST", "../api/media.php");
    xhr.setRequestHeader("X-CSRF-Token", csrf);
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status === 200 && xhr.response ? resolve(xhr.response) : reject(new Error(xhr.response?.error || `Upload failed (${xhr.status}). Please try again.`)));
    xhr.onerror = () => reject(new Error("Upload failed. Check the internet connection and try again."));
    xhr.send(body);
  });
}
