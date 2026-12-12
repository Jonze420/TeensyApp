export async function writeLoopAudio(_id: string, _bytes: Uint8Array): Promise<void> {
  throw new Error('This platform does not provide offline LOOPZ audio storage.');
}

export async function readLoopAudio(_id: string): Promise<Uint8Array | null> {
  throw new Error('This platform does not provide offline LOOPZ audio storage.');
}

export async function deleteLoopAudio(_id: string): Promise<void> {
  throw new Error('This platform does not provide offline LOOPZ audio storage.');
}
