// Web Worker entry point for async compilation
// Offloads interpreter execution from main thread

import { postAnswer } from './compile-request';
import { answerDataCheck } from './data-check';

import type { WorkerRequest } from './compile-request';
import type { DataCheckRequest } from './data-check';

export type { FontBuffer, WorkerRequest, WorkerResponse } from './compile-request';

// Handle incoming messages: a compile, or the editor's check of a data file.
// Each compile's awaits settle at once (its imports are read from answers it
// carries), so one request runs to its end before the next message is taken:
// requests are answered in the order they came.
self.onmessage = (event: MessageEvent<WorkerRequest | DataCheckRequest>) => {
  const request = event.data;
  if (request.type === 'checkData') {
    self.postMessage(answerDataCheck(request));
    return;
  }
  void postAnswer(request, (response) => {
    self.postMessage(response);
  });
};
