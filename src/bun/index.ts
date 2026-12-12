import { BrowserWindow, BrowserView, Utils, ApplicationMenu } from 'electrobun/main';
import { mkdir, readFile, writeFile, rename, stat } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { homedir } from 'node:os';
import { WritingDocument } from '../shared/document';
import type { AppRPC, Snapshot } from '../shared/rpc';
const dataDir = join(process.platform === 'win32' ? (process.env.LOCALAPPDATA || homedir()) : join(homedir(), 'Library', 'Application Support'), 'kerouac');
// Preserve drafts created before the app was renamed.
try { await stat(dataDir); }
catch (error: any) {
 if (error.code !== 'ENOENT') throw error;
 try { await rename(join(dataDir, '..', 'Goracle'), dataDir); }
 catch (migrationError: any) { if (migrationError.code !== 'ENOENT') throw migrationError; }
}
await mkdir(dataDir, {recursive:true});
const recovery = join(dataDir, 'draft.json');
let doc = new WritingDocument(), path = '', saved = '', dirty = false;
let saveError: string | undefined;
try {
 const draft = JSON.parse(await readFile(recovery, 'utf8'));
 if (typeof draft.prefix === 'string' && typeof draft.active === 'string') {
  doc.prefix = draft.prefix; doc.active = draft.active; path = draft.path || ''; saved = draft.saved || ''; dirty = draft.dirty === true;
 }
} catch (error: any) { if (error.code !== 'ENOENT') console.error('Could not restore draft', error); }
function snapshot(): Snapshot { return {name:path ? basename(path) : 'Untitled.md', fileBacked:!!path, context:doc.context.filter(l=>l.opacity>0), active:doc.active, dirty, saveError}; }
async function persist() {
 await writeFile(recovery+'.tmp', JSON.stringify({prefix:doc.prefix, active:doc.active, path, saved, dirty}), 'utf8');
 await rename(recovery+'.tmp', recovery);
}
async function mayLeave() {
 if (!dirty) return true;
 const {response} = await Utils.showMessageBox({type:'question',title:'Keep this writing?',message:'Continue to another document? Your unsaved writing will be kept in a recovery draft.',detail:'To save a Markdown file instead, cancel and use Save (C-x C-s).',buttons:['Keep draft and continue','Cancel'],defaultId:1,cancelId:1});
 if (response !== 0) return false;
 await writeFile(join(dataDir, 'draft-' + Date.now() + '-' + crypto.randomUUID() + '.md'), doc.text, {encoding:'utf8',flag:'wx'});
 return true;
}
async function save(as: boolean, name?: string) {
 let target = path;
 if (!target || as) {
  if (!name || !/^[^<>:"/\\|?*\x00-\x1f]+\.md$/i.test(name) || name === '..') throw new Error('Choose a filename ending in .md, without folder separators.');
  const folders = await Utils.openFileDialog({canChooseFiles:false,canChooseDirectory:true,allowsMultipleSelection:false});
  if (!folders[0]) return snapshot();
  target = join(folders[0], name);
 }
 let existing: string | null = null;
 try { existing = await readFile(target,'utf8'); } catch(error:any) { if(error.code!=='ENOENT') throw error; }
 if (target === path) {
  if (existing !== saved) throw new Error('The file changed outside kerouac. Use Save as to preserve both versions.');
 } else if (existing !== null) throw new Error('That file already exists. Choose another name; existing writing is never overwritten.');
 // Write a sibling first so interrupted saves leave the previous file intact.
 const temporary = target + '.kerouac-' + crypto.randomUUID() + '.tmp';
 await writeFile(temporary, doc.text, {encoding:'utf8',flag:'wx'});
 await rename(temporary,target);
 path = target; saved = doc.text; dirty = false; saveError=undefined; await persist(); return snapshot();
}
// Serialize every operation, including dialogs, so edits and saves cannot race.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(operation:()=>Promise<T>):Promise<T> { const next=queue.then(operation); queue=next.catch(()=>{}); return next; }
async function quitApp(): Promise<boolean> {
 // Let the renderer finish sending edits before draining the native write queue.
 await rpc.request.prepareQuit();
 await serial(persist);
 // Allow the quit RPC response to leave before native shutdown begins.
 setTimeout(() => Utils.quit(), 50);
 return true;
}
const rpc = BrowserView.defineRPC<AppRPC>({maxRequestTime:120000,handlers:{requests:{
 quit:()=>quitApp(),
 recovery:async()=>Utils.openPath(dataDir),
 state:()=>serial(async()=>snapshot()),
 edit:({value})=>serial(async()=>{
  if(typeof value!=='string') throw new Error('Invalid text');
  doc.commit(value);dirty=doc.text!==saved;await persist();
  // Enter commits to the chosen Markdown file as well as the recovery draft.
  if(path && /[\r\n]/.test(value)) {
   try { await save(false); }
   catch(error) { saveError='File not saved: '+String(error)+' · recovery draft protected'; }
  }
  return snapshot();
 }),
 save:({as,name})=>serial(()=>save(as,name)),
 open:()=>serial(async()=>{
  if(!await mayLeave()) return snapshot();
  const files=await Utils.openFileDialog({allowedFileTypes:'md,markdown,txt',canChooseFiles:true,canChooseDirectory:false,allowsMultipleSelection:false});
  if(!files[0]) return snapshot();
  const text=await readFile(files[0],'utf8');
  saveError=undefined;doc=new WritingDocument(text);path=files[0];saved=text;dirty=doc.text!==text;await persist();return snapshot();
 }),
 fresh:()=>serial(async()=>{if(await mayLeave()){saveError=undefined;doc=new WritingDocument();path='';saved='';dirty=false;await persist();}return snapshot();})
},messages:{}}});
new BrowserWindow({title:'kerouac',url:'views://main/index.html',frame:{x:120,y:100,width:1120,height:800},spellCheck:true,rpc});

if (process.platform === 'darwin') {
 ApplicationMenu.setApplicationMenu([
  {label:'kerouac',submenu:[{label:'Quit kerouac',action:'quit-kerouac',accelerator:'q'}]},
  {label:'Edit',submenu:[{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]}
 ]);
 ApplicationMenu.on('application-menu-clicked', (event: unknown) => {
  if ((event as {data?: {action?: string}}).data?.action === 'quit-kerouac') {
   void quitApp().catch(error => Utils.showMessageBox({type:'error',title:'Could not protect draft',message:String(error)}));
  }
 });
}
