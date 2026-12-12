import type { RPCSchema } from 'electrobun';
export type Snapshot = { name: string; fileBacked: boolean; context: {text: string; opacity: number}[]; active: string; dirty: boolean; saveError?: string };
export type AppRPC = {
 bun: RPCSchema<{ requests: {
  quit: {params: undefined; response: boolean};
  recovery: {params: undefined; response: boolean};
  state: {params: undefined; response: Snapshot};
  edit: {params: {value: string}; response: Snapshot};
  save: {params: {as: boolean; name?: string}; response: Snapshot};
  open: {params: undefined; response: Snapshot};
  fresh: {params: undefined; response: Snapshot};
 }; messages: {} }>;
 webview: RPCSchema<{requests: {prepareQuit: {params: undefined; response: boolean}}; messages: {}}>;
};
