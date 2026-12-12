import { afterAll, expect, mock, test } from 'bun:test';
import { Window } from 'happy-dom';
import { WritingDocument } from '../src/shared/document';
import type { Snapshot } from '../src/shared/rpc';

const window = new Window({url:'https://kerouac.local'});
window.document.write(await Bun.file('src/ui/index.html').text());
const stylesheet=window.document.createElement('style');
stylesheet.textContent=await Bun.file('src/ui/style.css').text();
window.document.head.append(stylesheet);
const doc = new WritingDocument();
const edits: string[] = [];
function snapshot(): Snapshot {return {name:'Untitled.md',fileBacked:false,active:doc.active,context:doc.context.filter(l=>l.opacity>0),dirty:true};}
mock.module('electrobun/view',()=>({Electroview:class {
 static defineRPC(){return {request:{state:async()=>snapshot(),edit:async({value}:{value:string})=>{edits.push(value);doc.commit(value);return snapshot();}}};}
}}));
const previous = new Map<string, PropertyDescriptor | undefined>();
for(const [name,value] of Object.entries({document:window.document,navigator:window.navigator,localStorage:window.localStorage,window,getComputedStyle:window.getComputedStyle.bind(window)})){
 previous.set(name,Object.getOwnPropertyDescriptor(globalThis,name));
 Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});
}
await import('../src/ui/main');
const settle=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
await settle();
const editor=window.document.getElementById('editor') as import('happy-dom').HTMLTextAreaElement;
function type(text:string){editor.dispatchEvent(new window.InputEvent('beforeinput',{bubbles:true}));editor.value=text;editor.dispatchEvent(new window.InputEvent('input',{bubbles:true}));}
function enter(){editor.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}));}
afterAll(()=>{mock.restore();for(const [name,descriptor] of previous){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else Reflect.deleteProperty(globalThis,name);}window.close();});

test('Enter moves text into context and immediately starts a blank line',async()=>{
 type('First thought.');await settle();enter();
 expect(editor.value).toBe('');
 await settle();
 expect(edits.at(-1)).toBe('First thought.\n');
 expect(doc.text).toBe('First thought.\n');
 expect(window.document.getElementById('context')!.textContent).toBe('First thought.');
 expect(editor.selectionStart).toBe(0);
 type('Second thought.');enter();enter();await settle();
 expect(editor.value).toBe('');
 expect(doc.text).toBe('First thought.\nSecond thought.\n\n');
});

test('multiline paste keeps newline boundaries before input sanitization',async()=>{
 const clipboard=new window.DataTransfer();clipboard.setData('text/plain','third\r\nfourth\nlast');
 editor.dispatchEvent(new window.ClipboardEvent('paste',{clipboardData:clipboard,bubbles:true,cancelable:true}));
 await settle();
 expect(editor.value).toBe('last');
 expect(doc.text).toEndWith('third\nfourth\nlast');
});

test('soft wrapping uses a multiline control without inserting file newlines',async()=>{
 expect(editor.tagName).toBe('TEXTAREA');
 expect(editor.getAttribute('wrap')).toBe('soft');
 const paragraph='A long paragraph with punctuation, café, and more words. '.repeat(30);
 type(paragraph);await settle();
 expect(editor.value).toBe(paragraph);
 expect(edits.at(-1)).toBe(paragraph);
 expect(doc.active).toBe(paragraph);
 expect(doc.active).not.toContain('\n');
 enter();await settle();
 expect(editor.value).toBe('');
 expect(doc.text).toEndWith(paragraph+'\n');
 const committed=window.document.getElementById('context')!.lastElementChild!;
 expect(committed.textContent).toBe(paragraph);
 const contextStyle=window.getComputedStyle(committed), editorStyle=window.getComputedStyle(editor);
 expect(contextStyle.whiteSpace).toBe('pre-wrap');
 expect(contextStyle.overflowWrap).toBe('anywhere');
 expect(contextStyle.fontSize).toBe(editorStyle.fontSize);
 expect(contextStyle.lineHeight).toBe(editorStyle.lineHeight);
 expect(contextStyle.fontFamily).toBe(editorStyle.fontFamily);
});

test('backward motion, deletion and undo cannot change the writing position',async()=>{
 type('Only forward.');await settle();
 editor.focus();editor.setSelectionRange(editor.value.length,editor.value.length);
 for(const options of [
  {key:'b',ctrlKey:true},{key:'b',altKey:true},{key:'a',ctrlKey:true},
  {key:'ArrowLeft'},{key:'ArrowLeft',metaKey:true},{key:'Home'},
  {key:'ArrowUp'},{key:'PageUp'},{key:'ArrowLeft',shiftKey:true},
  {key:'Backspace'},{key:'Delete'},{key:'u',ctrlKey:true},{key:'w',ctrlKey:true},
  {key:'z',metaKey:true},{key:'z',ctrlKey:true},{key:'/',ctrlKey:true}
 ]){
  const event=new window.KeyboardEvent('keydown',{...options,bubbles:true,cancelable:true});
  editor.dispatchEvent(event);expect(event.defaultPrevented).toBe(true);
  expect(editor.selectionStart).toBe(editor.value.length);
  expect(editor.selectionEnd).toBe(editor.value.length);
 }
 expect(editor.value).toBe('Only forward.');
 expect(window.document.getElementById('backspace')).toBeNull();
});

test('native edit actions are blocked while autocorrect remains available',async()=>{
 for(const inputType of ['deleteContentBackward','deleteWordBackward','deleteContentForward','deleteByCut','historyUndo','historyRedo','insertTranspose']){
  const event=new window.InputEvent('beforeinput',{inputType,bubbles:true,cancelable:true});
  editor.dispatchEvent(event);expect(event.defaultPrevented).toBe(true);
 }
 const correction=new window.InputEvent('beforeinput',{inputType:'insertReplacementText',bubbles:true,cancelable:true});
 editor.dispatchEvent(correction);expect(correction.defaultPrevented).toBe(false);
 const cut=new window.ClipboardEvent('cut',{bubbles:true,cancelable:true});
 editor.dispatchEvent(cut);expect(cut.defaultPrevented).toBe(true);
});

test('selection is returned to the end and paste appends without replacing text',async()=>{
 type('Existing text.');await settle();
 editor.setSelectionRange(0,8);
 editor.dispatchEvent(new window.Event('select',{bubbles:true}));
 expect(editor.selectionStart).toBe(editor.value.length);
 expect(editor.selectionEnd).toBe(editor.value.length);
 const clipboard=new window.DataTransfer();clipboard.setData('text/plain',' Appended.');
 editor.dispatchEvent(new window.ClipboardEvent('paste',{clipboardData:clipboard,bubbles:true,cancelable:true}));
 await settle();expect(editor.value).toBe('Existing text. Appended.');
 expect(doc.active).toBe('Existing text. Appended.');
});
