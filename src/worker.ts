// Web Worker entry point for async compilation
// Offloads interpreter execution from main thread

import { postAnswer } from './compile-request';
import { answerDataCheck } from './data-check';
import { answerFontRequest, importScriptsDecoder, isFontRequest } from './font-request';
import { answerSvgDetails } from './svg-request';

import type { WorkerRequest } from './compile-request';
import type { DataCheckRequest } from './data-check';
import type { FontRequest } from './font-request';
import type { SvgDetailsRequest } from './svg-request';

export type { FontBuffer, WorkerRequest, WorkerResponse } from './compile-request';

const decoderFor = importScriptsDecoder(self as unknown as Parameters<typeof importScriptsDecoder>[0]);

// Handle incoming messages: a compile, the editor's check of a data file, an
// SVG file's details (SVG import, note 118), or a font file's details or
// decode (font files, note 110). Each compile's awaits settle at once (its
// imports are read from answers it carries), so one request runs to its end
// before the next message is taken: requests are answered in the order they came.
self.onmessage = (event: MessageEvent<WorkerRequest | DataCheckRequest | FontRequest | SvgDetailsRequest>) => {
  const request = event.data;
  if (request.type === 'checkData') {
    self.postMessage(answerDataCheck(request));
    return;
  }
  if (request.type === 'svgDetails') {
    self.postMessage(answerSvgDetails(request));
    return;
  }
  if (isFontRequest(request)) {
    void answerFontRequest(request, decoderFor).then((response) => {
      // The decoded font goes back without a copy: the worker keeps nothing of it.
      if (response.type === 'decodeWoff2' && response.success) {
        self.postMessage(response, { transfer: [response.bytes.buffer] });
      } else self.postMessage(response);
    });
    return;
  }
  void postAnswer(request, (response) => {
    self.postMessage(response);
  });
};
