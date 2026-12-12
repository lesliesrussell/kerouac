import {describe,it,expect} from 'bun:test';
import {WritingDocument} from '../src/shared/document';
describe('forward-only writing',()=>{
 it('preserves the original file bytes and starts on a new blank line',()=>{
  for(const source of ['# Heading\n\nThought.','first\r\nsecond\r\n','']){
   const doc=new WritingDocument(source);
   expect(doc.active).toBe('');expect(doc.text.startsWith(source)).toBe(true);
   if(source)expect(doc.text.endsWith('\n')).toBe(true);
  }
 });
 it('editing and erasing the active line cannot change sealed writing',()=>{
  const doc=new WritingDocument();doc.commit('First thought.\n');doc.commit('second');doc.commit('');
  expect(doc.text).toBe('First thought.\n');expect(doc.context[0]?.text).toBe('First thought.');
 });
 it('reaches total invisibility after five commits and discards older context',()=>{
  const doc=new WritingDocument();for(let i=1;i<=7;i++)doc.commit(`line ${i}\n`);
  expect(doc.context.map(l=>l.text)).toEqual(['line 3','line 4','line 5','line 6','line 7']);
  expect(doc.context.map(l=>l.opacity)).toEqual([0,0.19999999999999996,0.4,0.6,0.8]);
  expect(doc.text).toContain('line 1\n');expect(doc.active).toBe('');
 });
 it('seals pasted multiline text and retains punctuation, Unicode and Markdown',()=>{
  const doc=new WritingDocument();doc.commit('# Thought\r\n“café”—yes! 🪷\r\n**keep going**');
  expect(doc.prefix).toBe('# Thought\n“café”—yes! 🪷\n');expect(doc.active).toBe('**keep going**');
 });
 it('does not reopen the final saved line for editing',()=>{
  const doc=new WritingDocument('finished\nunfinished');doc.commit('new thought');
  expect(doc.text).toBe('finished\nunfinished\nnew thought');expect(doc.context.at(-1)?.text).toBe('unfinished');
 });
});
