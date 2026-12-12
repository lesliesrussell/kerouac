import { expect, test } from 'bun:test';
import { isPaletteShortcut, isQuitShortcut } from '../src/ui/shortcuts';
const base = { key: 'x', code: 'KeyX', altKey: false, ctrlKey: false, shiftKey: false, metaKey: false, isComposing: false };
test('Alt-x opens the palette on Windows and Option-x on macOS', () => {
 expect(isPaletteShortcut({...base, altKey: true})).toBe(true);
 expect(isPaletteShortcut({...base, altKey: true, key: '≈'})).toBe(true);
 expect(isPaletteShortcut({...base, altKey: true, code: ''})).toBe(true);
});
test('Ctrl-Shift-p remains available', () => {
 expect(isPaletteShortcut({...base, key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true})).toBe(true);
});
test('typing, AltGr and composition do not open the palette', () => {
 expect(isPaletteShortcut(base)).toBe(false);
 expect(isPaletteShortcut({...base, altKey: true, ctrlKey: true})).toBe(false);
 expect(isPaletteShortcut({...base, altKey: true, isComposing: true})).toBe(false);
 expect(isPaletteShortcut({...base, altKey: true, code: 'KeyC'})).toBe(false);
});

test('quit uses Command-q on Mac and Alt-F4 on Windows', () => {
 const q = {...base, key:'q', code:'KeyQ', metaKey:true};
 const f4 = {...base, key:'F4', code:'F4', altKey:true};
 expect(isQuitShortcut(q,true)).toBe(true);
 expect(isQuitShortcut(q,false)).toBe(false);
 expect(isQuitShortcut(f4,false)).toBe(true);
 expect(isQuitShortcut(f4,true)).toBe(false);
 expect(isQuitShortcut({...q,metaKey:false},true)).toBe(false);
 expect(isQuitShortcut({...q,isComposing:true},true)).toBe(false);
});
