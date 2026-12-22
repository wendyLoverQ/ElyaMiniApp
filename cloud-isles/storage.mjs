// 云岛跃迁 · 宿主存储快照（gzip JSON）
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

const FORMAT = 'cloud-isles-gzip-v1';
const MAX_INFLATED = 2 * 1024 * 1024;

export async function encodeSnapshot(save, maxBytes) {
  const source = new TextEncoder().encode(JSON.stringify(save));
  const compressed = await new Response(new Blob([source]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const bytes = new Uint8Array(compressed);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 4096) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 4096));
  }
  const value = { format: FORMAT, payload: btoa(binary) };
  if (new TextEncoder().encode(JSON.stringify(value)).length > maxBytes) {
    const error = new Error('WEB_PET_STORAGE_LIMIT');
    error.code = 'WEB_PET_STORAGE_LIMIT';
    throw error;
  }
  return value;
}

export async function decodeSnapshot(value) {
  if (!value || typeof value !== 'object' || value.format !== FORMAT || typeof value.payload !== 'string') {
    throw new Error('INVALID_SNAPSHOT');
  }
  const binary = atob(value.payload);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value: chunk, done } = await reader.read();
    if (done) break;
    size += chunk.byteLength;
    if (size > MAX_INFLATED) {
      await reader.cancel();
      throw new Error('INVALID_SNAPSHOT');
    }
    chunks.push(chunk);
  }
  return JSON.parse(await new Blob(chunks).text());
}
