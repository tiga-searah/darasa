import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	isTextEntryElement,
	KEYBOARD_SHORTCUT_GROUPS,
	resolveNavigationChordTarget,
} from "../app/lib/keyboard-shortcuts";

describe("keyboard-shortcuts helpers", () => {
	it("resolves g-chord navigation keys case-insensitively", () => {
		assert.equal(resolveNavigationChordTarget("h"), "/");
		assert.equal(resolveNavigationChordTarget("H"), "/");
		assert.equal(resolveNavigationChordTarget("e"), "/explore");
		assert.equal(resolveNavigationChordTarget("g"), "/hidden-gem");
		assert.equal(resolveNavigationChordTarget("c"), "/contribute");
		assert.equal(resolveNavigationChordTarget("b"), "/bookmarks");
		assert.equal(resolveNavigationChordTarget("s"), "/settings");
		assert.equal(resolveNavigationChordTarget("z"), null);
	});

	it("detects text entry elements so shortcuts do not hijack typing", () => {
		assert.equal(
			isTextEntryElement({ tagName: "INPUT" } as unknown as EventTarget),
			true,
		);
		assert.equal(
			isTextEntryElement({ tagName: "TEXTAREA" } as unknown as EventTarget),
			true,
		);
		assert.equal(
			isTextEntryElement({ tagName: "SELECT" } as unknown as EventTarget),
			true,
		);
		assert.equal(
			isTextEntryElement({ isContentEditable: true } as unknown as EventTarget),
			true,
		);
		assert.equal(
			isTextEntryElement({
				tagName: "DIV",
				getAttribute: (name: string) => (name === "role" ? "textbox" : null),
			} as unknown as EventTarget),
			true,
		);
		assert.equal(
			isTextEntryElement({ tagName: "BUTTON" } as unknown as EventTarget),
			false,
		);
		assert.equal(isTextEntryElement(null), false);
	});

	it("marks character-only shortcuts for WCAG 2.1.4 toggle visibility", () => {
		const allItems = KEYBOARD_SHORTCUT_GROUPS.flatMap((group) => group.items);
		const slashEntry = allItems.find((item) => item.keys.includes("/"));
		const ctrlKEntry = allItems.find((item) => item.keys.includes("Ctrl / ⌘"));
		assert.equal(slashEntry?.isCharacterShortcut, true);
		assert.equal(Boolean(ctrlKEntry?.isCharacterShortcut), false);
	});
});
