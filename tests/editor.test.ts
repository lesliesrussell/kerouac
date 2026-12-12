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

test('backspace defaults off and blocks keyboard and native backward deletion',async()=>{
 type('Keep these words');await settle();
 const toggle=window.document.getElementById('backspace') as import('happy-dom').HTMLButtonElement;
 expect(toggle.textContent).toBe('Backspace: off');
 for(const options of [
  {key:'Backspace'}, {key:'Backspace',altKey:true}, {key:'Backspace',metaKey:true},
  {key:'u',ctrlKey:true}, {key:'w',ctrlKey:true}
 ]){
  const event=new window.KeyboardEvent('keydown',{...options,bubbles:true,cancelable:true});
  editor.dispatchEvent(event);expect(event.defaultPrevented).toBe(true);
 }
 for(const inputType of ['deleteContentBackward','deleteWordBackward','deleteSoftLineBackward','deleteHardLineBackward']){
  const event=new window.InputEvent('beforeinput',{inputType,bubbles:true,cancelable:true});
  editor.dispatchEvent(event);expect(event.defaultPrevented).toBe(true);
 }
 expect(editor.value).toBe('Keep these words');
 const forward=new window.InputEvent('beforeinput',{inputType:'deleteContentForward',bubbles:true,cancelable:true});
 editor.dispatchEvent(forward);expect(forward.defaultPrevented).toBe(false);
 const correction=new window.InputEvent('beforeinput',{inputType:'insertReplacementText',bubbles:true,cancelable:true});
 editor.dispatchEvent(correction);expect(correction.defaultPrevented).toBe(false);
});

test('the toggle enables backward deletion and remembers the choice',async()=>{
 const toggle=window.document.getElementById('backspace') as import('happy-dom').HTMLButtonElement;
 toggle.click();
 expect(toggle.textContent).toBe('Backspace: on');
 expect(toggle.getAttribute('aria-pressed')).toBe('true');
 expect(window.localStorage.getItem('backspaceEnabled')).toBe('true');
 const key=new window.KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true});
 editor.dispatchEvent(key);expect(key.defaultPrevented).toBe(false);
 const deletion=new window.InputEvent('beforeinput',{inputType:'deleteContentBackward',bubbles:true,cancelable:true});
 editor.dispatchEvent(deletion);expect(deletion.defaultPrevented).toBe(false);
 editor.value=editor.value.slice(0,-1);
 editor.dispatchEvent(new window.InputEvent('input',{inputType:'deleteContentBackward',bubbles:true}));
 await settle();expect(doc.active).toBe('Keep these word');
 toggle.click();
 expect(toggle.textContent).toBe('Backspace: off');
 expect(window.localStorage.getItem('backspaceEnabled')).toBe('false');
});
