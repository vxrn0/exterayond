/**
 * The 075 menu-composition surfaces: the text-style keys over the composer
 * formatting tooltip (MENU-06), the media viewer menu's Forward row (MENU-07)
 * and the selection bar's forward button (MENU-08). Each is a composition
 * toggle over an existing owner — off = the stock surface — and each owner
 * re-reads the store live: the tooltip on every open (its show() rewrite of
 * the per-button `hide`), the viewer on every visibility pass (which rewrites
 * each menu item's `verify`), the selection bar on every selection session
 * (which rebuilds the bar). The mapping table is the store's
 * `FORMAT_TOOLTIP_TOGGLE_KEYS`; the three consumption points are pinned the
 * way the audio glyph suite pins its row (a source contract, the mounts being
 * chat/manager-heavy).
 */

import {readFile} from 'fs/promises';

const TOOLTIP_PATH = 'src/components/chat/markupTooltip.ts';
const VIEWER_PATH = 'src/components/mediaViewer/index.ts';
const SELECTION_PATH = 'src/components/chat/selection.ts';

describe('FORMAT_TOOLTIP_TOGGLE_KEYS (MENU-06)', () => {
  test('maps the twelve tooltip buttons the Android Text* keys own', async() => {
    const {FORMAT_TOOLTIP_TOGGLE_KEYS} = await import('@stores/exterayondSettings');
    // * the persisted Android names are the contract (NaConfig, all bool
    // * default true): TextBold, TextItalic, TextUnderline, TextStrikethrough,
    // * TextQuote, TextSpoiler, TextLink, TextCreateDate, TextMonospace,
    // * TextHighlight, TextSubscript, TextSuperscript
    expect(FORMAT_TOOLTIP_TOGGLE_KEYS).toEqual({
      bold: 'TextBold',
      italic: 'TextItalic',
      underline: 'TextUnderline',
      strikethrough: 'TextStrikethrough',
      quote: 'TextQuote',
      spoiler: 'TextSpoiler',
      link: 'TextLink',
      date: 'TextCreateDate',
      monospace: 'TextMonospace',
      highlight: 'TextHighlight',
      subscript: 'TextSubscript',
      superscript: 'TextSuperscript'
    });
  });

  test('the tooltip re-reads the toggle on every open, in the same pass that hides unavailable buttons', async() => {
    const source = await readFile(TOOLTIP_PATH, 'utf-8');
    // * the hidden computation composes the mapping and reads the store live
    // * (a captured boolean would freeze the gate at the first open)
    expect(source).toMatch(/FORMAT_TOOLTIP_TOGGLE_KEYS\[type as keyof typeof FORMAT_TOOLTIP_TOGGLE_KEYS\]/);
    expect(source).toMatch(/!!formatToggle && !exterayondSettings\[formatToggle\]/);
    // * the monospace, highlight, subscript and superscript buttons have no
    // * 1:1 Android key and must stay out of the mapping
    expect(source).not.toMatch(/monospace.*TextMonospace/);
  });
});

describe('the media viewer menu gate (MENU-07)', () => {
  const BASE_PATH = 'src/components/mediaViewer/base.ts';

  test('the Forward menu item composes the toggle into every visibility pass', async() => {
    const source = await readFile(VIEWER_PATH, 'utf-8');
    // * setMessageActionVisibility rewrites each menu item's verify per
    // * message using the unified [buttons, hide, menuAllowed] table.
    expect(source).toMatch(/\[\[this\.buttons\.forward, this\.btnMenuForward\], options\.cantForward, exterayondSettings\.MediaViewerMenuItemForward\]/);
    expect(source).toMatch(/const hidden = hide \|\| !menuAllowed;/);
    expect(source).toMatch(/button\.verify = \(\) => !hide && menuAllowed;/);
  });

  test('the toggle also gates the topbar forward button — the desktop surface of the same row', async() => {
    const [source, baseSource] = await Promise.all([
      readFile(VIEWER_PATH, 'utf-8'),
      readFile(BASE_PATH, 'utf-8')
    ]);
    // * why: the more menu carrying Android's Forward row is a handheld
    // * surface — its trigger is built `onlyMobile` (`.only-handhelds`, hidden
    // * above the handheld breakpoint in base.scss). On the desktop viewer the
    // * same action is the topbar button, so the pass must gate it too or the
    // * hub row does nothing where this client runs
    expect(baseSource).toMatch(/buttonOptions:\s*\{\s*onlyMobile:\s*true\s*\}/);
    // * the unified actions loop gates both HTMLElement buttons and menu items
    expect(source).toMatch(/button\.classList\.toggle\('hide', hidden\);/);
    for(const key of [
      'MediaViewerMenuItemEdit',
      'MediaViewerMenuItemForward',
      'MediaViewerMenuItemCopy',
      'MediaViewerMenuItemDownload',
      'MediaViewerMenuItemDelete',
      'MediaViewerMenuItemRotate'
    ]) {
      expect(source).toContain(`exterayondSettings.${key}`);
    }
  });
});

describe('the selection bar gate (MENU-08)', () => {
  test('the forward button is built with the toggle applied and re-read on every selection update', async() => {
    const source = await readFile(SELECTION_PATH, 'utf-8');
    // * the gate sits at the build of each action bar button — the first paint —
    // * and in onUpdateContainer, which runs on every selection change
    expect(source.match(/selectionForwardBtn\?\.classList\.toggle\('hide', !exterayondSettings\.ActionBarButtonForward\)|selectionForwardBtn\.classList\.toggle\('hide', !exterayondSettings\.ActionBarButtonForward\)/g)).toHaveLength(2);
    expect(source.match(/selectionSendNowBtn\?\.classList\.toggle\('hide', !exterayondSettings\.ActionBarButtonSendNow\)|selectionSendNowBtn\.classList\.toggle\('hide', !exterayondSettings\.ActionBarButtonSendNow\)/g)).toHaveLength(2);
    expect(source.match(/selectionDeleteBtn\?\.classList\.toggle\('hide', !exterayondSettings\.ActionBarButtonDelete\)|selectionDeleteBtn\.classList\.toggle\('hide', !exterayondSettings\.ActionBarButtonDelete\)/g)).toHaveLength(2);
    expect(source.match(/selectionCopyBtn\?\.classList\.toggle\('hide', !exterayondSettings\.ActionBarButtonCopy\)|selectionCopyBtn\.classList\.toggle\('hide', !exterayondSettings\.ActionBarButtonCopy\)/g)).toHaveLength(2);
    expect(source.match(/selectionSaveBtn\?\.classList\.toggle\('hide', !exterayondSettings\.ActionBarButtonSave\)|selectionSaveBtn\.classList\.toggle\('hide', !exterayondSettings\.ActionBarButtonSave\)/g)).toHaveLength(2);
  });
});

describe('the formatting shortcuts (MENU-06)', () => {
  test('the keyboard shortcut path applies the markup directly, never through the gated buttons', async() => {
    // * hiding a tooltip button must not take the action with it: the
    // * shortcuts (ctrl+B/I/U/S/M/P/K) route through handleMarkdownShortcut →
    // * applyMarkdown → the editor, with no tooltip button or gate in between
    const source = await readFile('src/helpers/dom/markdown.ts', 'utf-8');
    expect(source).toMatch(/applyMarkdown\(\{input, type: markdownType\}\)/);
    expect(source).not.toMatch(/exterayondSettings|FORMAT_TOOLTIP_TOGGLE_KEYS|this\.buttons/);
  });
});
