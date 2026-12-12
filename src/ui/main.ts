import { isPaletteShortcut, isQuitShortcut } from './shortcuts';
import { Electroview } from 'electrobun/view';
import type { AppRPC, Snapshot } from '../shared/rpc';
const rpc=Electroview.defineRPC<AppRPC>({maxRequestTime:120000,handlers:{requests:{prepareQuit:async()=>{editor.disabled=true;await pending;return true;}},messages:{}}});
new Electroview({rpc});
const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const editor=$<HTMLTextAreaElement>('editor'), palette=$<HTMLDialogElement>('palette'), query=$<HTMLInputElement>('query'), help=$<HTMLDialogElement>('help-dialog');
let state: Snapshot, prefix=false, selected=0, busy=false, sessionWords=0;
let pending:Promise<unknown>=Promise.resolve();
let contextSignature='';
let composing=false;
function pinCaret(){
 if(composing)return;
 const end=editor.value.length;
 if(editor.selectionStart!==end || editor.selectionEnd!==end)editor.setSelectionRange(end,end);
}
editor.addEventListener('compositionstart',()=>{composing=true;});
editor.addEventListener('compositionend',()=>{composing=false;pinCaret();layoutEditor();});
editor.addEventListener('select',pinCaret);
document.addEventListener('selectionchange',()=>{if(document.activeElement===editor)pinCaret();});
editor.addEventListener('pointerdown',event=>{if(event.button===0){event.preventDefault();editor.focus();pinCaret();}});
editor.addEventListener('cut',event=>event.preventDefault());
editor.addEventListener('dragstart',event=>event.preventDefault());
editor.addEventListener('drop',event=>event.preventDefault());
// Measure only the active paragraph; visual wraps never become file newlines.
const mirror=document.createElement('div');
mirror.setAttribute('aria-hidden','true');
mirror.style.cssText='position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;white-space:pre-wrap;overflow-wrap:anywhere;';
document.body.append(mirror);
function layoutEditor(){
 editor.style.height='44px';
 editor.style.height=Math.max(44,editor.scrollHeight)+'px';
 editor.scrollLeft=0;
 const style=getComputedStyle(editor);
 mirror.style.width=editor.clientWidth+'px';
 mirror.style.font=style.font;
 mirror.style.lineHeight=style.lineHeight;
 mirror.style.letterSpacing=style.letterSpacing;
 const caret=document.createElement('span');
 caret.textContent='\u200b';
 mirror.replaceChildren(document.createTextNode(editor.value.slice(0,editor.selectionEnd ?? editor.value.length)),caret);
 $('page').style.top=`calc(50% - ${caret.offsetTop + 22}px)`;
}
window.addEventListener('resize',layoutEditor);
editor.addEventListener('select',layoutEditor);
editor.addEventListener('keyup',layoutEditor);
editor.addEventListener('click',layoutEditor);
function status(text:string){$('status').textContent=text;}
function render(next:Snapshot, reset=false){
 state=next;
 if(reset){editor.value=next.active;pinCaret();sessionWords=0;}
 $('filename').textContent=next.name; status(next.saveError || (next.dirty?'Unsaved · draft protected':'Saved'));
 const signature=JSON.stringify(next.context);
 if(signature!==contextSignature){
  contextSignature=signature;
  const fragment=document.createDocumentFragment();
  for(const line of next.context){const node=document.createElement('div');node.textContent=line.text||'\u00a0';node.style.opacity=String(line.opacity);fragment.append(node);}
  $('context').replaceChildren(fragment);
 }
 if(reset)layoutEditor();
 $('count').textContent=String(sessionWords + editor.value.trim().split(/\s+/).filter(Boolean).length);
}
function send(value:string){
 pending=pending.then(async()=>{render(await rpc.request.edit({value}));}).catch(error=>status('Draft error: '+String(error)));
}
function changed(previous:string, incoming=editor.value){
 const value=incoming.replace(/\r\n?/g,'\n');
 if(value.includes('\n')){
  sessionWords+=value.slice(0,value.lastIndexOf('\n')).trim().split(/\s+/).filter(Boolean).length;
 }
 editor.value=value.split('\n').at(-1)!;
 pinCaret();
 layoutEditor();
 send(value);
}
let before='';
let blockedInput=false;
editor.addEventListener('beforeinput',event=>{
 before=editor.value;
 blockedInput=!event.isComposing && (/^delete/.test(event.inputType) || ['historyUndo','historyRedo','insertTranspose'].includes(event.inputType));
 if(blockedInput)event.preventDefault();
 // Native autocorrect and IME can replace their current word. Ordinary typing appends.
 else if(!event.isComposing && event.inputType!=='insertReplacementText')pinCaret();
});
editor.addEventListener('input',event=>{
 if(blockedInput && !(event as InputEvent).isComposing){
  blockedInput=false;editor.value=before;pinCaret();layoutEditor();return;
 }
 changed(before);
});
editor.addEventListener('paste',event=>{
 event.preventDefault();const text=event.clipboardData?.getData('text/plain')||'';
 const old=editor.value;
 changed(old,old+text);
 pinCaret();layoutEditor();
});
function showHelp(){help.showModal();}
async function command(id:string){
 palette.close();prefix=false;
 if(id==='help'){showHelp();return;}
 if(id==='recovery'){try{await rpc.request.recovery();}catch(error){status(String(error));}return;}
 if(id==='theme'){document.body.classList.toggle('dark');localStorage.setItem('theme',document.body.classList.contains('dark')?'dark':'light');editor.focus();return;}
 if(busy)return;
 busy=true;editor.disabled=true;status('Working…');
 try{
  await pending;
  if(id==='quit'){await rpc.request.quit();return;}
  let next:Snapshot;
  if(id==='save'||id==='save-as'){
   let name:string|undefined;
   if(id==='save-as'||!state.fileBacked){
    const answer=await askName();if(answer===null)return;name=answer;
   }
   next=await rpc.request.save({as:id==='save-as',name});
  }else if(id==='open')next=await rpc.request.open();
  else next=await rpc.request.fresh();
  render(next,id==='open'||id==='new');
 }catch(error){status(String(error));}
 finally{busy=false;editor.disabled=false;editor.focus();}
}
// An app-owned filename prompt works consistently in WKWebView and WebView2.
function askName():Promise<string|null>{return new Promise(resolve=>{
 const dialog=document.createElement('dialog');dialog.id='name-dialog';dialog.innerHTML='<form method="dialog" style="padding:26px"><h2>Save file</h2><label>Markdown filename<input id="save-name" style="display:block;margin:18px 0;padding:10px;width:100%" value="Untitled.md" required></label><p>Next, choose the folder to save in.</p><button value="cancel" formnovalidate>Cancel</button><button value="save" style="float:right">Choose folder</button></form>';
 document.body.append(dialog);dialog.showModal();const input=dialog.querySelector('input')!;input.focus();input.select();
 dialog.addEventListener('close',()=>{const result=dialog.returnValue==='save'?input.value:null;dialog.remove();resolve(result);},{once:true});
});}
const commands=[{id:'save',label:'Save writing',key:'C-x C-s'},{id:'open',label:'Open Markdown file',key:'C-x C-f'},{id:'new',label:'New document',key:'C-x b'},{id:'save-as',label:'Save as…',key:'C-x C-w'},{id:'recovery',label:'Show recovery drafts in Finder / Explorer',key:''},{id:'theme',label:'Toggle light / dark',key:''},{id:'help',label:'Show keyboard guide',key:'C-h'},{id:'quit',label:'Quit kerouac',key:/Mac/i.test(navigator.platform)?'Cmd-q':'Alt-F4'}];
function matches(){return commands.filter(c=>(c.label+' '+c.id).toLowerCase().includes(query.value.toLowerCase()));}
function results(){const list=matches();selected=Math.max(0,Math.min(selected,list.length-1));$('results').replaceChildren(...list.map((c,i)=>{const button=document.createElement('button');button.className=i===selected?'selected':'';button.setAttribute('role','option');button.setAttribute('aria-selected',String(i===selected));const label=document.createElement('span');label.textContent=c.label;const key=document.createElement('kbd');key.textContent=c.key;button.append(label,key);button.onclick=()=>void command(c.id);return button;}));if(!list.length)$('results').textContent='No matching commands';}
function showPalette(){query.value='';selected=0;results();palette.showModal();query.focus();}
query.oninput=()=>{selected=0;results();};query.onkeydown=event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();selected+=(event.key==='ArrowDown'?1:-1);results();}if(event.key==='Enter'){event.preventDefault();const item=matches()[selected];if(item)void command(item.id);}};
$('commands').onclick=showPalette;$('help').onclick=showHelp;$('close-help').onclick=()=>help.close();
for(const dialog of [palette,help])dialog.addEventListener('close',()=>editor.focus());
let prefixTimer:ReturnType<typeof setTimeout>;
document.addEventListener('keydown',event=>{
 const key=event.key.toLowerCase(),ctrl=event.ctrlKey,meta=event.altKey;
 if(isQuitShortcut(event,/Mac/i.test(navigator.platform))){event.preventDefault();void command('quit');return;}
 if(ctrl&&key==='g'){event.preventDefault();prefix=false;clearTimeout(prefixTimer);if(palette.open)palette.close();if(help.open)help.close();status('Cancelled');return;}
 if(isPaletteShortcut(event)){event.preventDefault();if(!document.querySelector('dialog[open]'))showPalette();return;}
 if(document.querySelector('dialog[open]'))return;
 if(ctrl&&key==='h'){event.preventDefault();showHelp();return;}
 if(prefix){event.preventDefault();prefix=false;clearTimeout(prefixTimer);const id=ctrl?({'s':'save','f':'open','w':'save-as'} as Record<string,string>)[key]:key==='b'?'new':undefined;if(id)void command(id);else status('Unknown C-x command');return;}
 if(ctrl&&key==='x'){event.preventDefault();prefix=true;status('C-x …');prefixTimer=setTimeout(()=>{prefix=false;status('Command timed out');},4000);return;}
 if((event.metaKey||ctrl)&&key==='s'){event.preventDefault();void command('save');return;}
 if(event.target!==editor||busy)return;
 if(event.isComposing)return;
 const blockedKey=['Backspace','Delete','ArrowLeft','ArrowUp','ArrowDown','Home','PageUp','PageDown'].includes(event.key)
  || (ctrl && ['a','b','d','k','n','p','t','u','w','y','z','/','_'].includes(key))
  || (meta && ['b','d','v','<','>'].includes(key))
  || (event.metaKey && ['a','x','z','y'].includes(key));
 if(blockedKey){event.preventDefault();pinCaret();return;}
 if(key==='enter'){event.preventDefault();const line=editor.value;changed(line,line+'\n');return;}
 if((ctrl && ['e','f'].includes(key)) || (meta && key==='f') || ['End','ArrowRight'].includes(event.key)){
  event.preventDefault();pinCaret();return;
 }
 pinCaret();
});
// There is no document scrollback; browser find cannot expose sealed lines.
document.addEventListener('wheel',event=>{if(!document.querySelector('dialog[open]'))event.preventDefault();},{passive:false});
if(localStorage.getItem('theme')==='dark')document.body.classList.add('dark');
rpc.request.state().then(next=>{render(next,true);editor.disabled=false;editor.focus();}).catch(error=>status('Unable to connect: '+String(error)));
