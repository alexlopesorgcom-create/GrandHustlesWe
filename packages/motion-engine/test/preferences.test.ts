import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { documentMotionReduced, onDocumentMotionChange } from '../src/index';

/**
 * The page's motion setting: the visitor's choice on `html[data-motion]` wins in both directions,
 * and without it the operating system preference decides. These tests run in Node, so the page is a
 * small fake: a document element with a dataset, a media query whose answer the test sets, and a
 * MutationObserver that the test fires by hand.
 */
const g = globalThis as unknown as Record<string, unknown>;
let osReduced: boolean;
let mediaListeners: Array<() => void>;
let attributeObservers: Array<() => void>;
let dataset: Record<string, string>;

function setAttribute(value: 'reduced' | 'full' | undefined) {
  if (value) dataset.motion = value;
  else delete dataset.motion;
  for (const notify of [...attributeObservers]) notify();
}
function setOs(reduced: boolean) {
  osReduced = reduced;
  for (const notify of [...mediaListeners]) notify();
}

beforeEach(() => {
  osReduced = false;
  mediaListeners = [];
  attributeObservers = [];
  dataset = {};
  g.document = { documentElement: { dataset } };
  g.window = {
    matchMedia: () => ({
      get matches() {
        return osReduced;
      },
      addEventListener: (_: string, h: () => void) => mediaListeners.push(h),
      removeEventListener: (_: string, h: () => void) => {
        mediaListeners = mediaListeners.filter((x) => x !== h);
      },
    }),
  };
  g.MutationObserver = class {
    constructor(private readonly cb: () => void) {}
    observe() {
      attributeObservers.push(this.cb);
    }
    disconnect() {
      attributeObservers = attributeObservers.filter((x) => x !== this.cb);
    }
  };
});

afterEach(() => {
  delete g.document;
  delete g.window;
  delete g.MutationObserver;
});

describe('documentMotionReduced', () => {
  it('follows the operating system when the page has no setting', () => {
    expect(documentMotionReduced()).toBe(false);
    osReduced = true;
    expect(documentMotionReduced()).toBe(true);
  });

  it("lets the visitor's choice win over the operating system, in both directions", () => {
    dataset.motion = 'reduced';
    expect(documentMotionReduced()).toBe(true);
    dataset.motion = 'full';
    osReduced = true;
    expect(documentMotionReduced()).toBe(false);
  });

  it('answers "not reduced" where there is no document (server rendering)', () => {
    delete g.document;
    expect(documentMotionReduced()).toBe(false);
  });
});

describe('onDocumentMotionChange', () => {
  it('reports each change of the page setting once, and nothing when the answer stays the same', () => {
    const calls: boolean[] = [];
    const off = onDocumentMotionChange((r) => calls.push(r));
    setAttribute('reduced');
    setAttribute('reduced');
    setAttribute('full');
    // From "full" to no setting with the OS not reducing: still full motion, so no call.
    setAttribute(undefined);
    expect(calls).toEqual([true, false]);
    off();
  });

  it('reports a change of the operating system preference only while the page has no setting', () => {
    const calls: boolean[] = [];
    const off = onDocumentMotionChange((r) => calls.push(r));
    setOs(true);
    expect(calls).toEqual([true]);
    setAttribute('full');
    setOs(false);
    setOs(true);
    expect(calls).toEqual([true, false]);
    off();
  });

  it('stops listening when unsubscribed', () => {
    const calls: boolean[] = [];
    const off = onDocumentMotionChange((r) => calls.push(r));
    off();
    setAttribute('reduced');
    setOs(true);
    expect(calls).toEqual([]);
    expect(attributeObservers).toHaveLength(0);
    expect(mediaListeners).toHaveLength(0);
  });
});
