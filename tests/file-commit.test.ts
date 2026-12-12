import { afterAll, expect, mock, test } from 'bun:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Snapshot } from '../src/shared/rpc';
const root=await mkdtemp(join(tmpdir(),'kerouac-commit-'));
const previousAppData=process.env.LOCALAPPDATA;
if(process.platform==='win32')process.env.LOCALAPPDATA=root;
let requests: Record<string,(params?:any)=>Promise<Snapshot>>;
mock.module('node:os',()=>({homedir:()=>root}));
mock.module('electrobun/main',()=>({
 BrowserView:{defineRPC:(config:any)=>{requests=config.handlers.requests;return {request:{}};}},
 BrowserWindow:class {},
 ApplicationMenu:{setApplicationMenu:()=>{},on:()=>{}},
 Utils:{openFileDialog:async()=>[root]}
}));
await import('../src/bun/index');
afterAll(async()=>{mock.restore();if(previousAppData===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=previousAppData;await rm(root,{recursive:true,force:true});});
test('Enter writes completed text and a newline to the chosen Markdown file',async()=>{
 await requests.edit({value:'First thought.'});
 await requests.save({as:false,name:'writing.md'});
 const result=await requests.edit({value:'First thought.\n'});
 expect(result.active).toBe('');
 expect(result.context.at(-1)?.text).toBe('First thought.');
 expect(await readFile(join(root,'writing.md'),'utf8')).toBe('First thought.\n');
 await requests.edit({value:'Second thought.'});
 await requests.edit({value:'Second thought.\n'});
 expect(await readFile(join(root,'writing.md'),'utf8')).toBe('First thought.\nSecond thought.\n');
});
test('a conflicting external edit is preserved and the new line stays in recovery',async()=>{
 await writeFile(join(root,'writing.md'),'external writing\n');
 const result=await requests.edit({value:'Keep this thought.\n'});
 expect(result.active).toBe('');
 expect(result.saveError).toContain('File not saved');
 expect(await readFile(join(root,'writing.md'),'utf8')).toBe('external writing\n');
 const recovery=process.platform==='win32'?join(process.env.LOCALAPPDATA||root,'kerouac','draft.json'):join(root,'Library','Application Support','kerouac','draft.json');
 const draft=JSON.parse(await readFile(recovery,'utf8'));
 expect(draft.prefix).toEndWith('Keep this thought.\n');
});
