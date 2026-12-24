// File tree in VS Code's modal editor (the popup that Settings opens in), and in the sidebar.
const vscode = require('vscode');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { iconFont, iconFor } = require('./icons');
const { reset: resetColors } = require('./highlight');
const { preview } = require('./preview');

const VIEW_TYPE = 'floatExplorer.tree';
const SIDE_VIEW = 'floatExplorer.side';
const QUICK_TYPE = 'floatExplorer.preview';
const MODAL_GROUP = -4; // VS Code's internal id for the modal editor, not part of the public API

const media = (name) => fs.readFileSync(path.join(__dirname, 'media', name), 'utf8');
const css = media('tree.css');
const js = media('tree.js');
const previewJs = media('preview.js');
const quickJs = media('quick.js');

const expanded = new Set(); // expanded folder URIs, kept between openings
const closedSections = new Set(); // roots of a workspace with several folders
let showHidden = true;
// Where the tree is shown: { webview, close }
let popup; // while it is open
let side; // from the first time it is shown, with its view
let quick; // the preview that the sidebar opens, while it is open
let settings; // kept between sessions: whether the popup has its preview, and the width of its tree if set
let source = {}; // the editor the explorer was opened from
let firstState; // promise of the tree to show when the popup opens

const { Directory, SymbolicLink } = vscode.FileType;

function roots() {
  const folders = vscode.workspace.workspaceFolders;
  if (folders && folders.length) return folders.map((f) => ({ uri: f.uri, name: f.name }));
  if (source.uri && source.uri.scheme !== 'untitled') {
    const uri = vscode.Uri.joinPath(source.uri, '..');
    return [{ uri, name: uri.path.split('/').pop() || '/' }];
  }
  return [];
}

async function listFolder(uri, parent, depth, sizes) {
  let entries;
  try {
    entries = await vscode.workspace.fs.readDirectory(uri);
  } catch (error) {
    return [{ id: `${uri}#error`, parent, kind: 'note', name: error.message, depth }];
  }
  if (!showHidden) entries = entries.filter(([name]) => !name.startsWith('.'));
  entries = entries.map(([name, type]) => ({ name, dir: !!(type & Directory), link: !!(type & SymbolicLink) }));
  entries.sort((a, b) => b.dir - a.dir || a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  const rows = await Promise.all(
    entries.map(async ({ name, dir, link }) => {
      const child = vscode.Uri.joinPath(uri, name);
      const id = child.toString();
      const open = dir && expanded.has(id);
      const [stat, children] = await Promise.all([
        sizes && vscode.workspace.fs.stat(child).then((s) => s, () => undefined), // fails for broken symlinks
        open ? listFolder(child, id, depth + 1, sizes) : [],
      ]);
      const row = { id, parent, kind: dir ? 'dir' : 'file', name, size: stat?.size, link, open, depth };
      return [{ ...row, icon: iconFor(name, dir, open) }, ...children];
    })
  );
  return rows.flat();
}

// Line height and letter spacing of the editor in pixels. VS Code only gives webviews its font
function metrics() {
  const { fontSize, lineHeight, letterSpacing } = vscode.workspace.getConfiguration('editor');
  const height = lineHeight === 0 ? 1.5 : lineHeight; // 0 is automatic, and below 8 multiplies the size
  return { lineHeight: Math.round(height < 8 ? height * fontSize : height), letterSpacing };
}

// The rows to show, and the id of the row to put the cursor on. Each icon is sent once.
// Only the popup has room for file sizes. A single folder has no row of its own: its name is in the title
async function buildState(cursor, sizes = false) {
  const rows = [];
  const all = roots();
  for (const { uri, name } of all) {
    const id = `root:${uri}`;
    const open = !closedSections.has(id);
    if (all.length > 1) rows.push({ id, kind: 'section', name, open, depth: 0 });
    if (open) rows.push(...(await listFolder(uri, id, 1, sizes)));
  }
  const icons = [...new Set(rows.map((row) => row.icon).filter(Boolean))];
  for (const row of rows) row.icon = icons.indexOf(row.icon);
  return { rows, icons, cursor, root: all[0] && `root:${all[0].uri}`, ...metrics() };
}

const projectName = () => vscode.workspace.name || roots()[0]?.name || 'Explorer';

// Expand the folders from the project root down to this file or folder
function reveal(uri) {
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  if (!folder) return;
  const relative = uri.path.slice(folder.uri.path.length).split('/').filter(Boolean);
  let parent = folder.uri;
  for (const part of relative.slice(0, -1)) {
    parent = vscode.Uri.joinPath(parent, part);
    expanded.add(parent.toString());
  }
}

async function openFile(target, id, how) {
  const uri = vscode.Uri.parse(id, true);
  let { viewColumn } = source;
  if (target === side) {
    viewColumn = quick ? quick.viewColumn : vscode.window.tabGroups.activeTabGroup.viewColumn;
    quick?.close(false);
  }
  await target.close();
  if (how === 'split' || how === 'vsplit') {
    if (viewColumn) await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
    const split = how === 'split' ? 'newGroupBelow' : 'newGroupRight';
    await vscode.commands.executeCommand(`workbench.action.${split}`);
    await vscode.commands.executeCommand('vscode.open', uri, { preview: false });
  } else {
    await vscode.commands.executeCommand('vscode.open', uri, { viewColumn, preview: false });
  }
}

const exists = (uri) => vscode.workspace.fs.stat(uri).then(() => true, () => false);

// File operations return the id of the row to put the cursor on
const operations = {
  // A name that ends in / is a folder. Missing parent folders are created too.
  async create({ folder, name }) {
    const uri = vscode.Uri.joinPath(vscode.Uri.parse(folder.replace(/^root:/, ''), true), name);
    const isFolder = name.endsWith('/');
    const target = isFolder ? uri.with({ path: uri.path.replace(/\/+$/, '') }) : uri;
    if (await exists(target)) throw new Error(`${name} already exists`);
    if (isFolder) {
      await vscode.workspace.fs.createDirectory(target);
    } else {
      await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(target, '..'));
      await vscode.workspace.fs.writeFile(target, new Uint8Array());
    }
    if (!folder.startsWith('root:')) expanded.add(folder);
    reveal(target);
    return target.toString();
  },
  async rename({ id, name }) {
    const from = vscode.Uri.parse(id, true);
    const to = vscode.Uri.joinPath(from, '..', name);
    // On a case-insensitive disk, readme -> README already "exists"
    const sameFile = from.path.toLowerCase() === to.path.toLowerCase();
    if (!sameFile && (await exists(to))) throw new Error(`${name} already exists`);
    // A workspace edit, unlike fs.rename, also updates open editors
    const edit = new vscode.WorkspaceEdit();
    edit.renameFile(from, to);
    if (!(await vscode.workspace.applyEdit(edit))) throw new Error(`Cannot rename to ${name}`);
    if (expanded.delete(id)) expanded.add(to.toString());
    reveal(to);
    return to.toString();
  },
  // Moves to the trash, so it can be undone from there
  async delete({ id, next }) {
    await vscode.workspace.fs.delete(vscode.Uri.parse(id, true), { recursive: true, useTrash: true });
    expanded.delete(id);
    return next;
  },
};

// Show the file or folder of a row. A newer request cancels this one
function showPreview(target, id) {
  const request = (target.request = {});
  const screen = target === side ? quick : target;
  const cancelled = () => target.request !== request || (screen !== quick && screen !== popup);
  if (!screen) return;
  const show = (data) => screen.webview.postMessage({ preview: data });
  return preview(vscode.Uri.parse(id.replace(/^root:/, ''), true), show, cancelled);
}

async function onMessage(target, message) {
  const { type, id, kind } = message;
  if (type === 'preview') return showPreview(target, id);
  if (type === 'previewing') return settings.update('preview', message.on);
  if (type === 'treeWidth') return settings.update('treeWidth', message.width);
  if (type === 'quick') return quick ? quick.close() : openQuick();
  if (type === 'close') return target.close();
  if (type === 'open') return openFile(target, id, message.how);
  if (type === 'leave') return vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
  if (type === 'popup') return toggle();
  if (type === 'activityBar') return vscode.commands.executeCommand('workbench.action.toggleActivityBarVisibility');
  if (type === 'side') {
    if (target === popup) await target.close();
    return toggleSide();
  }
  let cursor = id;
  let error;
  if (type === 'hidden') showHidden = !showHidden;
  if (type === 'fold') {
    if (kind === 'section') message.open ? closedSections.delete(id) : closedSections.add(id);
    else message.open ? expanded.add(id) : expanded.delete(id);
  }
  if (operations[type]) {
    try {
      cursor = await operations[type](message);
    } catch (e) {
      error = e.message;
    }
  }
  const state = await buildState(cursor, target === popup);
  if (target === popup || target === side) target.webview.postMessage({ ...state, error });
}

// Everything is inline, so that a page needs a single load
function page(webview, { className = '', body, constants, scripts }) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const font = iconFont();
  const fontFace = font ? `@font-face { font-family: 'theme-icons'; src: url('${font}'); }` : '';
  const values = Object.entries(constants).map(([name, value]) => `const ${name} = ${JSON.stringify(value).replace(/</g, '\\u003c')};`);
  webview.html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<title>Explorer</title>
<style nonce="${nonce}">${fontFace}
${css}</style>
</head>
<body class="${className}">
${body}
<script nonce="${nonce}">${values.join('\n')}
${scripts.join('\n')}</script>
</body>
</html>`;
}

async function load(target, state) {
  const { webview } = target;
  webview.options = { enableScripts: true, localResourceRoots: [] };
  webview.onDidReceiveMessage((message) => onMessage(target, message));
  const isSide = target === side;
  page(webview, {
    className: isSide ? 'side' : '',
    body: `<main>
<div id="tree" role="tree" aria-label="Files" tabindex="0"></div>
${isSide ? '' : '<div id="divider" hidden></div>\n<div id="preview" aria-label="Preview" hidden></div>'}
</main>
<div id="prompt" hidden><label for="input"></label><input id="input" type="text" spellcheck="false" autocomplete="off"></div>
<div id="message" role="status" hidden></div>`,
    constants: { INITIAL: { ...(await state), previewing: settings.get('preview', true), treeWidth: settings.get('treeWidth') }, SIDE: isSide },
    scripts: [previewJs, js],
  });
}

// ---- Popup

const provider = {
  openCustomDocument: (uri) => ({ uri, dispose() {} }),
  resolveCustomEditor(_document, panel) {
    const target = { webview: panel.webview, close: () => panel.dispose() };
    popup = target;
    panel.onDidDispose(() => {
      if (popup === target) popup = undefined;
    });
    return load(target, firstState || buildState(undefined, true));
  },
};

async function toggle() {
  if (popup) return popup.close();
  const group = vscode.window.tabGroups.activeTabGroup;
  source = { viewColumn: group.viewColumn, uri: group.activeTab?.input?.uri };
  if (source.uri) reveal(source.uri);
  firstState = buildState(source.uri?.toString(), true);
  const uri = vscode.Uri.from({ scheme: 'float-explorer', path: `/${projectName()}` });
  return vscode.commands.executeCommand('_workbench.openWith', uri, VIEW_TYPE, [MODAL_GROUP, {}]);
}

// ---- Preview window of the sidebar

const quickProvider = {
  openCustomDocument: (uri) => ({ uri, dispose() {} }),
  resolveCustomEditor(_document, panel) {
    const { webview } = panel;
    let refocus = true;
    const target = {
      webview,
      viewColumn: source.viewColumn,
      close(backToTree = true) {
        refocus = backToTree;
        panel.dispose();
      },
    };
    quick = target;
    panel.onDidDispose(() => {
      if (quick === target) quick = undefined;
      side?.webview.postMessage({ previewing: false });
      if (refocus && side?.view.visible) vscode.commands.executeCommand(`${SIDE_VIEW}.focus`);
    });
    webview.options = { enableScripts: true, localResourceRoots: [] };
    webview.onDidReceiveMessage(({ type, key }) => {
      if (type === 'close') target.close();
      if (type === 'ready') side?.webview.postMessage({ previewing: true });
      if (type === 'key') side?.webview.postMessage({ key });
    });
    page(webview, {
      body: '<div id="path"></div>\n<div id="preview" aria-label="Preview" tabindex="0"></div>',
      constants: { INITIAL: metrics() },
      scripts: [previewJs, quickJs],
    });
  },
};

function openQuick() {
  source = { ...source, viewColumn: vscode.window.tabGroups.activeTabGroup.viewColumn };
  const uri = vscode.Uri.from({ scheme: 'float-explorer-preview', path: '/Preview' });
  return vscode.commands.executeCommand('_workbench.openWith', uri, QUICK_TYPE, [MODAL_GROUP, {}]);
}

// ---- Sidebar

let sideFile; // the file that the cursor was last put on

// Put the cursor on the file of the active editor, unless it is still the same one
function sideState(force) {
  const uri = vscode.window.tabGroups.activeTabGroup.activeTab?.input?.uri;
  const changed = uri && !uri.scheme.startsWith('float-explorer') && (force || uri.toString() !== sideFile);
  if (!changed) return buildState();
  sideFile = uri.toString();
  source = { ...source, uri };
  reveal(uri);
  return buildState(sideFile);
}

async function refreshSide(force) {
  if (!side?.view.visible) return;
  side.webview.postMessage(await sideState(force));
  showTitle();
}

// The buttons on the title of the sidebar
const titleCommands = {
  newFile: () => sideKey('a'),
  newFolder: () => sideKey('A'),
  refresh: () => sideKey('R'),
  async collapse() {
    expanded.clear();
    side?.webview.postMessage(await buildState());
  },
};

async function sideKey(key) {
  await vscode.commands.executeCommand(`${SIDE_VIEW}.focus`);
  side?.webview.postMessage({ key });
}

const sideProvider = {
  resolveWebviewView(view) {
    side = {
      view,
      webview: view.webview,
      async close() {
        await vscode.commands.executeCommand('workbench.action.closeSidebar');
        await vscode.commands.executeCommand('workbench.action.focusActiveEditorGroup');
      },
    };
    view.onDidChangeVisibility(() => refreshSide(true));
    view.onDidDispose(() => { side = undefined; });
    return load(side, sideState(true));
  },
};

const toggleSide = () => (side?.view.visible ? side.close() : vscode.commands.executeCommand(`${SIDE_VIEW}.focus`));

// The title of the sidebar shows the name of the project, as VS Code's explorer does, and is as high as the
// editor tabs, so that the first rows are level. VS Code has no API for either, but it does not check the CSS
// of a text decoration: this registers one that is never used, with the rules nested in it. The :not(&) lets them
// apply outside of the decoration, and the #none makes them win over VS Code's own
let titleStyle;
let titleName;
function showTitle() {
  const name = projectName();
  if (name === titleName) return;
  titleName = name;
  titleStyle?.dispose();
  const compact = vscode.workspace.getConfiguration('window').get('density.editorTabHeight') === 'compact';
  const title = '.part.sidebar:has(> .content > [id="workbench.view.extension.floatExplorerSide"]) > .title';
  const label = `${title} > .title-label h2`;
  const rules = [
    compact ? `${title}:not(&, #none) { height: 29px !important; }` : '',
    `${label}:not(&, #none) { font-size: 0; }`,
    `${label}:not(&, #none)::after { content: ${JSON.stringify(name)}; font-size: 11px; font-weight: 700; }`,
  ];
  titleStyle = vscode.window.createTextEditorDecorationType({ textDecoration: `none; ${rules.join(' ')}` });
}

exports.activate = (context) => {
  settings = context.globalState;
  showTitle();
  context.subscriptions.push(
    { dispose: () => titleStyle?.dispose() },
    ...Object.entries(titleCommands).map(([name, run]) => vscode.commands.registerCommand(`floatExplorer.${name}`, run)),
    vscode.workspace.onDidChangeWorkspaceFolders(() => refreshSide()),
    vscode.commands.registerCommand('floatExplorer.toggle', toggle),
    vscode.commands.registerCommand('floatExplorer.toggleSide', toggleSide),
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, provider),
    vscode.window.registerCustomEditorProvider(QUICK_TYPE, quickProvider),
    vscode.window.onDidChangeActiveColorTheme(resetColors),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('editor.tokenColorCustomizations')) resetColors();
    }),
    vscode.window.registerWebviewViewProvider(SIDE_VIEW, sideProvider, { webviewOptions: { retainContextWhenHidden: true } }),
    vscode.window.tabGroups.onDidChangeTabs(() => refreshSide()),
    vscode.window.tabGroups.onDidChangeTabGroups(() => refreshSide())
  );
  iconFor('', false, false); // load the icon theme now, not when the popup first opens
};
