import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

beforeEach(() => {
  // Minden teszt tiszta, memóriában futó böngésző-API-val (storage, alarms, runtime…) indul.
  fakeBrowser.reset();
});

afterEach(() => {
  cleanup();
});
