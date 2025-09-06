import './style.css';
import type { MessageFromWorker } from 'src/types/save-parse.type.ts';
import { formatDuration } from '~/utils.ts';
import '@alenaksu/json-viewer';

const fileInput = document.getElementById('fileInput') as HTMLInputElement;
const statusDiv = document.getElementById('status') as HTMLDivElement;
const resultsDiv = document.getElementById('results') as HTMLPreElement;
const progressBar = document.getElementById('progressBar') as HTMLProgressElement;
const container = document.getElementById('json-viewer-container') as HTMLDivElement;

if (window.Worker) {
  const myWorker = new Worker(new URL('./save-parse-worker.ts', import.meta.url), {
    type: 'module'
  });

  fileInput.addEventListener('change', (event: Event) => {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];

    if (file) {
      statusDiv.textContent = `Sending "${ file.name }"`;
      resultsDiv.textContent = 'Analyzing file';
      progressBar.style.display = 'block';
      progressBar.value = 0;

      myWorker.postMessage(file);
    }
  });

  myWorker.onmessage = (e: MessageEvent<MessageFromWorker>) => {
    for (const child of container.children ?? []) {
      container.removeChild(child);
    }

    const { type, payload } = e.data;

    switch (type) {
      case 'progress':
        statusDiv.textContent = `${ payload.key } (${ payload.value }%)`;
        progressBar.value = payload.value;
        break;

      case 'result':
        statusDiv.textContent = `Analyse finished !`;
        resultsDiv.style.display = 'none';
        progressBar.value = 100;

        const viewer = document.createElement('json-viewer');
        viewer.data = {
          ...payload,
          header: { ...payload.header, playTime: formatDuration(payload.header.playTime) }
        };
        viewer.setAttribute('theme', 'dark');
        viewer.expandAll();
        container.appendChild(viewer);
        break;

      case 'error':
        statusDiv.textContent = 'An error occurred.';
        resultsDiv.textContent = payload;
        progressBar.style.display = 'none';
        break;
    }
  };
} else {
  statusDiv.textContent = "Sorry, your browser does not support required feature for this website.";
  fileInput.disabled = true;
}
