type ShortcutEvent = Pick<KeyboardEvent, 'key' | 'code' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing'>;

export function isPaletteShortcut(event: ShortcutEvent): boolean {
 if (event.isComposing || event.metaKey) return false;
 // Option-x produces “≈” on macOS: use the physical key when available.
 const isKey = (code: string, key: string) => event.code ? event.code === code : event.key.toLowerCase() === key;
 return (event.altKey && !event.ctrlKey && !event.shiftKey && isKey('KeyX', 'x')) ||
  (event.ctrlKey && event.shiftKey && !event.altKey && isKey('KeyP', 'p'));
}

export function isQuitShortcut(event: ShortcutEvent, mac: boolean): boolean {
 if (event.isComposing || event.ctrlKey || event.shiftKey) return false;
 return mac
  ? event.metaKey && !event.altKey && (event.code ? event.code === 'KeyQ' : event.key.toLowerCase() === 'q')
  : event.altKey && !event.metaKey && event.key === 'F4';
}
