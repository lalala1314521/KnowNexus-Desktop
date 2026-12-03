import test from "node:test";
import assert from "node:assert/strict";
import {
  autoLinkPaste,
  continueList,
  indentLines,
  toggleLinePrefix,
  wrapSelection,
} from "../src/v2/lib/markdownEdit.ts";

test("wrapSelection wraps, unwraps, handles empty selection and reversed range", () => {
  const wrapped = wrapSelection("hello world", 6, 11, "**");
  assert.equal(wrapped.text, "hello **world**");
  assert.equal(wrapped.selectionStart, 8);
  assert.equal(wrapped.selectionEnd, 13);

  const unwrapped = wrapSelection(wrapped.text, wrapped.selectionStart, wrapped.selectionEnd, "**");
  assert.equal(unwrapped.text, "hello world");
  assert.equal(unwrapped.selectionStart, 6);
  assert.equal(unwrapped.selectionEnd, 11);

  const reversed = wrapSelection("hello world", 11, 6, "*");
  assert.equal(reversed.text, "hello *world*");

  const collapsed = wrapSelection("abc", 1, 1, "`");
  assert.equal(collapsed.text, "a``bc");
  assert.equal(collapsed.selectionStart, 2);
  assert.equal(collapsed.selectionEnd, 2);
});

test("toggleLinePrefix toggles headings, ordered lists, quotes, and preserves CRLF", () => {
  const h2 = toggleLinePrefix("标题行", 0, 3, "## ");
  assert.equal(h2.text, "## 标题行");
  const h3 = toggleLinePrefix(h2.text, 3, 6, "### ");
  assert.equal(h3.text, "### 标题行");
  const off = toggleLinePrefix(h3.text, 4, 7, "### ");
  assert.equal(off.text, "标题行");

  const ordered = toggleLinePrefix("第一项\r\n第二项", 0, 8, "1. ");
  assert.equal(ordered.text, "1. 第一项\r\n2. 第二项");
  const unordered = toggleLinePrefix(ordered.text, 0, ordered.text.length, "1. ");
  assert.equal(unordered.text, "第一项\r\n第二项");
});

test("continueList continues bullet, ordered, task, quote and exits on empty item", () => {
  const bullet = continueList("- 第一条", 5);
  assert.ok(bullet);
  assert.equal(bullet.text, "- 第一条\n- ");

  const ordered = continueList("3. 第三条", 6);
  assert.ok(ordered);
  assert.equal(ordered.text, "3. 第三条\n4. ");

  const task = continueList("- [x] 完成项", 9);
  assert.ok(task);
  assert.equal(task.text, "- [x] 完成项\n- [ ] ");

  const exitBullet = continueList("- ", 2);
  assert.ok(exitBullet);
  assert.equal(exitBullet.text, "");
  assert.equal(exitBullet.selectionStart, 0);

  const crlfList = continueList("1. 第一行\r\n2. 第二行", 14);
  assert.ok(crlfList);
  assert.equal(crlfList.text, "1. 第一行\r\n2. 第二行\r\n3. ");

  assert.equal(continueList("普通段落", 4), null);
});

test("indentLines indents and outdents single and multi-line selections", () => {
  const single = indentLines("abc", 1, 1, 1);
  assert.equal(single.text, "a  bc");
  assert.equal(single.selectionStart, 3);

  const multi = indentLines("line1\nline2", 0, 11, 1);
  assert.equal(multi.text, "  line1\n  line2");

  const out = indentLines(multi.text, 0, multi.text.length, -1);
  assert.equal(out.text, "line1\nline2");
});

test("autoLinkPaste turns selected text + URL into Markdown link and ignores non-URLs", () => {
  assert.equal(autoLinkPaste("官方文档", "https://example.com/docs"), "[官方文档](https://example.com/docs)");
  assert.equal(autoLinkPaste("", "https://example.com"), null);
  assert.equal(autoLinkPaste("文本", "not a url"), null);
  assert.equal(autoLinkPaste("文本", "javascript:alert(1)"), null);
});
