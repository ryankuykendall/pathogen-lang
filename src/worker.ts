// Web Worker entry point for async compilation
// Offloads interpreter execution from main thread

import { postAnswer } from './compile-request';

import type { WorkerRequest } from './compile-request';

export type { FontBuffer, WorkerRequest, WorkerResponse } from './compile-request';

// Handle incoming messages. Each request's awaits settle at once (its imports
// are read from answers it carries), so one request runs to its end before the
// next message is taken: requests are answered in the order they came.
self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  void postAnswer(event.data, (response) => {
    self.postMessage(response);
  });
};
