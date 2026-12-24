/** Markdown-flavoured shortcuts for the writing canvas: "## ", "> ", "- " and friends. */

const SHORTCUTS: Record<string, [command: string, value?: string]> = {
  '##': ['formatBlock', '<H2>'],
  '###': ['formatBlock', '<H3>'],
  '>': ['formatBlock', '<BLOCKQUOTE>'],
  '-': ['insertUnorderedList'],
  '*': ['insertUnorderedList'],
  '1.': ['insertOrderedList'],
  '```': ['formatBlock', '<PRE>'],
  '---': ['insertHorizontalRule'],
};

/**
 * Call when Space is pressed. If the current line so far is only a marker,
 * swaps it for the matching block and returns true.
 */
export function applyBlockShortcut(editor: HTMLElement): boolean {
  const selection = window.getSelection();
  if (!selection || !selection.isCollapsed || selection.rangeCount === 0) return false;
  const caret = selection.getRangeAt(0);
  if (!editor.contains(caret.startContainer)) return false;

  let block: Node = caret.startContainer;
  while (block !== editor && block.parentNode !== editor) block = block.parentNode!;
  // Only plain lines convert; markers typed inside lists or quotes stay literal.
  if (block !== editor && block instanceof HTMLElement && !/^(P|DIV)$/.test(block.tagName)) {
    return false;
  }

  const marker = document.createRange();
  if (block === editor || block.nodeType === Node.TEXT_NODE) {
    if (caret.startContainer.nodeType !== Node.TEXT_NODE) return false;
    marker.setStart(caret.startContainer, 0);
  } else {
    marker.setStart(block, 0);
  }
  marker.setEnd(caret.startContainer, caret.startOffset);

  const shortcut = SHORTCUTS[marker.toString()];
  if (!shortcut) return false;

  selection.removeAllRanges();
  selection.addRange(marker);
  document.execCommand('delete');
  document.execCommand(shortcut[0], false, shortcut[1]);
  return true;
}
