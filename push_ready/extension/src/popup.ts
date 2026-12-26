import type { ScanReport } from '@shared/types';

const enginePill = document.getElementById('engine-pill')!;
const scanPageBtn = document.getElementById('scan-page') as HTMLButtonElement;
const scanSelBtn = document.getElementById('scan-selection') as HTMLButtonElement;
const xrayBtn = document.getElementById('page-xray') as HTMLButtonElement;
const resultBox = document.getElementById('result-box')!;
const riskLabel = document.getElementById('risk-label')!;
const durationLabel = document.getElementById('duration-label')!;
const findingsList = document.getElementById('findings-list')!;
const limitsText = document.getElementById('limits-text')!;
const statusMsg = document.getElementById('status-msg')!;
const openOptions = document.getElementById('open-options')!;

openOptions.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

chrome.runtime.sendMessage({ type: 'HEALTH_CHECK' }, (res: { ok: boolean; badToken: boolean }) => {
  if (res?.ok) {
    enginePill.textContent = 'Deep (local)';
  } else if (res?.badToken) {
    enginePill.textContent = 'Check token';
  } else {
    enginePill.textContent = 'Quick (browser)';
  }
});

function renderReport(report: ScanReport, warning?: string) {
  resultBox.hidden = false;
  enginePill.textContent = report.engine === 'deep' ? 'Deep (local)' : 'Quick (browser)';
  riskLabel.textContent = `${report.risk_level} (${report.findings.length})`;
  durationLabel.textContent = `${report.duration_ms} ms`;
  limitsText.textContent = report.limits_statement;
  statusMsg.textContent = warning ?? '';

  findingsList.textContent = '';
  for (const f of report.findings) {
    const item = document.createElement('div');
    item.className = 'finding';

    const title = document.createElement('div');
    title.textContent = `${f.category} · ${f.severity} (${f.location})`;
    title.style.fontWeight = '600';

    const desc = document.createElement('div');
    desc.className = 'muted';
    desc.textContent = f.explanation;

    item.appendChild(title);
    item.appendChild(desc);
    findingsList.appendChild(item);
  }
}

async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

scanPageBtn.addEventListener('click', async () => {
  const tab = await getActiveTab();
  if (!tab?.id) return;
  statusMsg.textContent = 'Reading page…';
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => document.documentElement.outerHTML,
    });
    chrome.runtime.sendMessage(
      { type: 'SCAN_TEXT', name: 'page.html', text: result ?? '', format: 'html', tabId: tab.id },
      (resp: { report: ScanReport; warning?: string }) => {
        if (resp?.report) renderReport(resp.report, resp.warning);
      },
    );
  } catch {
    statusMsg.textContent = 'Cannot inspect this page (restricted browser page or PDF viewer).';
  }
});

scanSelBtn.addEventListener('click', async () => {
  const tab = await getActiveTab();
  if (!tab?.id) return;
  statusMsg.textContent = 'Reading selection…';
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.getSelection()?.toString() ?? '',
    });
    if (!result) {
      statusMsg.textContent = 'No text selected on this page.';
      return;
    }
    chrome.runtime.sendMessage(
      { type: 'SCAN_TEXT', name: 'selection.txt', text: result, format: 'txt', tabId: tab.id },
      (resp: { report: ScanReport; warning?: string }) => {
        if (resp?.report) renderReport(resp.report, resp.warning);
      },
    );
  } catch {
    statusMsg.textContent = 'Cannot read selection on this page.';
  }
});

xrayBtn.addEventListener('click', async () => {
  const tab = await getActiveTab();
  if (!tab?.id) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });
    statusMsg.textContent = 'Page X-ray panel opened on the page.';
  } catch {
    statusMsg.textContent = 'Cannot run Page X-ray on this page.';
  }
});
