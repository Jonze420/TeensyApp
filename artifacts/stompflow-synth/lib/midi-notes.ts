const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function noteToMidi(note: string): number {
  const match = /^([A-G])(#?)(-?\d+)$/.exec(note);
  if (!match) return 60;
  const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (Number(match[3]) + 1) * 12 + semitones[match[1]] + (match[2] ? 1 : 0);
  return Math.max(0, Math.min(127, midi));
}

export function midiToNote(midi: number): string {
  const safeMidi = Math.max(0, Math.min(127, Math.round(midi)));
  return `${NOTE_NAMES[safeMidi % 12]}${Math.floor(safeMidi / 12) - 1}`;
}
