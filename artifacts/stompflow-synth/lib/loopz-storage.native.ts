import { File, Paths } from 'expo-file-system';

function fileFor(id: string) {
  return new File(Paths.document, `stompflow-loopz-${id}.wav`);
}

export async function writeLoopAudio(id: string, bytes: Uint8Array) {
  const file = fileFor(id);
  file.create({ overwrite: true });
  await file.write(bytes);
}

export async function readLoopAudio(id: string): Promise<Uint8Array | null> {
  const file = fileFor(id);
  if (!file.exists) return null;
  return new Uint8Array(await file.arrayBuffer());
}

export async function deleteLoopAudio(id: string) {
  const file = fileFor(id);
  if (file.exists) file.delete();
}
