/** The sealed prefix never becomes editable again, including on reopen. */
export class WritingDocument {
 prefix = '';
 active = '';
 constructor(text = '') { this.prefix = text + (text && !text.endsWith('\n') ? '\n' : ''); }
 get text() { return this.prefix + this.active; }
 commit(value: string) {
  const lines = value.replace(/\r\n?/g, '\n').split('\n');
  this.active = lines.pop()!;
  this.prefix += lines.map(line => line + '\n').join('');
 }
 get context() {
  const lines = this.prefix.split('\n');
  lines.pop();
  return lines.slice(-5).map((text, i, list) => ({ text, opacity: Math.max(0, 1 - (list.length - i) / 5) }));
 }
}
