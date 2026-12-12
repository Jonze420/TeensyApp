export async function loadNativeBleManager(): Promise<never> {
  throw new Error('Use the browser Web Bluetooth API on web.');
}
