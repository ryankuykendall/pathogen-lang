// `// format-ignore` through the language server VS Code runs: the server the extension
// bundles (packages/vscode-pathogen/server/out/server.js, written by npm run build:vscode),
// started as the extension starts it (stdio) and spoken to in the editor's own protocol.
//
//   npm run build:vscode
//   npx tsx project-docs/developer-experience/format-ignore/verify-language-server.ts
//
// Opens one document, written badly on purpose, with a kept list and a kept pair of
// lines in it, and asks for what VS Code asks for:
//
//   1. textDocument/formatting (Format Document): one edit, whose text is exactly what
//      formatDocument() gives from the source tree, with the kept lines as typed;
//   2. the same request on the formatted text: no edit;
//   3. textDocument/hover on each of the three comments, and on a comment that only
//      looks like one.
//
// This is the server and the compiler bundle the .vsix carries. It is not VS Code
// itself: the editor's window, its Format Document command and its hover box are not
// driven here.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { StringTextDocument } from '../../../src/language-services/document';
import { formatDocument } from '../../../src/language-services/formatter';

const SERVER = join(process.cwd(), 'packages', 'vscode-pathogen', 'server', 'out', 'server.js');
if (!existsSync(SERVER)) throw new Error(`${SERVER} isn't there: run npm run build:vscode first`);

const SOURCE = [
  '// A motif, and two rectangles written in columns.',
  'define ViewBox(0, 0, 100, 100);',
  '',
  "let ink = PathLayer('ink') #{ stroke: #333; fill: none; };",
  '',
  '// format-ignore',
  'let heart = [',
  "  '.X.X.',",
  "  'XXXXX',",
  "  '.XXX.',",
  "  '..X..',",
  '];',
  'let other = [',
  "  '.X.X.',",
  "  'XXXXX',",
  '];',
  'let size   = heart.length; // format-ignore',
  '',
  'ink.apply {',
  '      // format-ignore-start',
  '      M 10 10   h 80   v 60   h -80   z',
  '      M 30 30   h 40   v 20   h -40   z',
  '      // format-ignore-end',
  '      M 0 0   h size',
  '}',
  '',
].join('\n');

const edits = formatDocument(new StringTextDocument(SOURCE));
if (edits.length !== 1) throw new Error('the program is already formatted: the check would show nothing');
const EXPECTED = edits[0].newText;

// --- the protocol: a header with the body's length in bytes, then the body ---

const server = spawn(process.execPath, [SERVER, '--stdio'], { stdio: ['pipe', 'pipe', 'pipe'] });
let stderr = '';
server.stderr.on('data', (chunk: Buffer) => {
  stderr += chunk.toString('utf8');
});

let buffer = Buffer.alloc(0);
const waiting = new Map<number, (message: Record<string, unknown>) => void>();
server.stdout.on('data', (chunk: Buffer) => {
  buffer = Buffer.concat([buffer, chunk]);
  for (;;) {
    const headerEnd = buffer.indexOf('\r\n\r\n');
    if (headerEnd < 0) return;
    const length = Number(/Content-Length: (\d+)/i.exec(buffer.subarray(0, headerEnd).toString('ascii'))?.[1]);
    if (buffer.length < headerEnd + 4 + length) return;
    const message = JSON.parse(buffer.subarray(headerEnd + 4, headerEnd + 4 + length).toString('utf8')) as Record<string, unknown>;
    buffer = buffer.subarray(headerEnd + 4 + length);
    if (typeof message.id === 'number' && waiting.has(message.id) && !('method' in message)) {
      waiting.get(message.id)?.(message);
      waiting.delete(message.id);
    } else if ('method' in message && 'id' in message) {
      // A request from the server (workspace/configuration, client/registerCapability): answer with nothing.
      send({ jsonrpc: '2.0', id: message.id, result: null });
    }
  }
});

function send(message: Record<string, unknown>): void {
  const body = Buffer.from(JSON.stringify(message), 'utf8');
  server.stdin.write(`Content-Length: ${body.length}\r\n\r\n`);
  server.stdin.write(body);
}
let nextId = 1;
function request(method: string, params: unknown): Promise<unknown> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${method} wasn't answered in 20 s. The server said: ${stderr}`)), 20_000);
    waiting.set(id, (message) => {
      clearTimeout(timer);
      if (message.error) reject(new Error(`${method}: ${JSON.stringify(message.error)}`));
      else resolve(message.result);
    });
    send({ jsonrpc: '2.0', id, method, params });
  });
}
const notify = (method: string, params: unknown): void => send({ jsonrpc: '2.0', method, params });

const results: { check: string; pass: boolean }[] = [];
function record(check: string, pass: boolean, detail = ''): void {
  results.push({ check, pass });
  console.log(`${pass ? 'pass' : 'FAIL'}  ${check}${detail ? `: ${detail}` : ''}`);
}

type Edit = { range: { start: { line: number; character: number }; end: { line: number; character: number } }; newText: string };
type Hover = { contents: { value?: string } | string } | null;
const said = (hover: Hover): string => (hover === null ? '' : typeof hover.contents === 'string' ? hover.contents : (hover.contents.value ?? JSON.stringify(hover.contents)));
/** Where in `text` the middle of the `nth` `find` is. */
function placeOf(text: string, find: string, nth = 0): { line: number; character: number } {
  let offset = -1;
  for (let i = 0; i <= nth; i++) offset = text.indexOf(find, offset + 1);
  if (offset < 0) throw new Error(`the text doesn't hold ${find}`);
  const before = text.slice(0, offset + Math.floor(find.length / 2)).split('\n');
  return { line: before.length - 1, character: before[before.length - 1].length };
}

try {
  const root = pathToFileURL(join(process.cwd(), 'tmp', 'format-ignore')).href;
  const init = (await request('initialize', {
    processId: process.pid,
    rootUri: root,
    capabilities: { textDocument: { hover: { contentFormat: ['markdown', 'plaintext'] } } },
    workspaceFolders: [{ uri: root, name: 'format-ignore' }],
  })) as { capabilities: Record<string, unknown> };
  notify('initialized', {});
  record('the server says it formats and hovers', init.capabilities.documentFormattingProvider === true && init.capabilities.hoverProvider === true);

  const uri = `${root}/main.pathogen`;
  notify('textDocument/didOpen', { textDocument: { uri, languageId: 'pathogen', version: 1, text: SOURCE } });

  // 1. Format Document.
  const first = (await request('textDocument/formatting', { textDocument: { uri }, options: { tabSize: 2, insertSpaces: true } })) as Edit[];
  record('Format Document answers with one edit', first.length === 1, `${first.length} edit(s)`);
  const lines = SOURCE.split('\n');
  const whole = first[0]?.range.start.line === 0 && first[0]?.range.start.character === 0 && first[0]?.range.end.line === lines.length - 1;
  record('the edit replaces the whole document', whole, JSON.stringify(first[0]?.range));
  record('its text is what formatDocument() gives from the source tree', first[0]?.newText === EXPECTED, first[0]?.newText === EXPECTED ? `${EXPECTED.split('\n').length} lines` : `\n${first[0]?.newText}`);
  for (const piece of [
    "// format-ignore\nlet heart = [\n  '.X.X.',\n  'XXXXX',\n  '.XXX.',\n  '..X..',\n];",
    "let other = ['.X.X.', 'XXXXX'];",
    'let size = heart.length; // format-ignore',
    '  // format-ignore-start\n  M 10 10   h 80   v 60   h -80   z\n  M 30 30   h 40   v 20   h -40   z\n  // format-ignore-end\n  M 0 0\n  h size\n}',
  ]) {
    record(`it holds ${JSON.stringify(piece.split('\n')[0])}…`, (first[0]?.newText ?? '').includes(piece));
  }

  // 2. Again, on the formatted text.
  notify('textDocument/didChange', { textDocument: { uri, version: 2 }, contentChanges: [{ text: EXPECTED }] });
  const second = (await request('textDocument/formatting', { textDocument: { uri }, options: { tabSize: 2, insertSpaces: true } })) as Edit[];
  record('Format Document on the formatted text answers with no edit', second.length === 0, `${second.length} edit(s)`);

  // 3. Hover.
  const hover = async (find: string, nth = 0): Promise<string> =>
    said((await request('textDocument/hover', { textDocument: { uri }, position: placeOf(EXPECTED, find, nth) })) as Hover);
  const next = await hover('// format-ignore\n');
  record('hover on // format-ignore', next.includes('Format Document leaves the next statement as you wrote it'), next.slice(0, 80));
  const start = await hover('// format-ignore-start');
  record('hover on // format-ignore-start', start.includes('leaves everything from here to'), start.slice(0, 80));
  const end = await hover('// format-ignore-end');
  record('hover on // format-ignore-end', end.includes('Ends the code'), end.slice(0, 80));
  const ordinary = await hover('; // format-ignore\n');
  record('no such hover on the comment at the end of a line of code', !ordinary.includes('Format Document'), ordinary.slice(0, 80));

  await request('shutdown', null);
  notify('exit', null);
} finally {
  server.kill();
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length} of ${results.length} pass`);
if (failed.length > 0) process.exitCode = 1;
