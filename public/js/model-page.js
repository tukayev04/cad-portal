import { initViewer } from './viewer.js';

const container = document.getElementById('viewer');
initViewer(container, container.dataset.url, container.dataset.format);
