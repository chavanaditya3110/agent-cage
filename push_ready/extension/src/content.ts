import { quickScan } from '@shared/quickscan';

const PANEL_ID = 'agentcage-xray-panel';
const OUTLINE_ATTR = 'data-agentcage-outline';

interface XRayFinding {
  element: Element;
  reason: string;
  hiddenText: string;
  findingSummary: string;
}

function isHiddenElement(el: Element): string | null {
  const style = window.getComputedStyle(el);
  if (style.display === 'none') return 'display: none';
  if (style.visibility === 'hidden') return 'visibility: hidden';
  if (parseFloat(style.opacity) <= 0.05) return 'opacity near 0';
  if (parseFloat(style.fontSize) < 4) return 'font-size under 4px';
  const rect = el.getBoundingClientRect();
  if (rect.right < 0 || rect.bottom < 0 || rect.left > window.innerWidth + 200) {
    return 'off-screen';
  }
  if (style.color && style.backgroundColor && style.color === style.backgroundColor) {
    return 'text color matches background';
  }
  return null;
}

function findNearestVisible(el: Element): HTMLElement | null {
  let cur: Element | null = el;
  while (cur) {
    if (cur instanceof HTMLElement) {
      const rect = cur.getBoundingClientRect();
      const style = window.getComputedStyle(cur);
      if (style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0) {
        return cur;
      }
    }
    cur = cur.parentElement;
  }
  return null;
}

function clearXRay() {
  document.getElementById(PANEL_ID)?.remove();
  document.querySelectorAll(`[${OUTLINE_ATTR}]`).forEach((node) => {
    if (node instanceof HTMLElement) {
      node.style.outline = '';
      node.removeAttribute(OUTLINE_ATTR);
    }
  });
}

function runPageXRay() {
  clearXRay();

  const matches: XRayFinding[] = [];
  let harmlessHiddenCount = 0;

  const elements = document.querySelectorAll('body *');
  for (const el of elements) {
    if (el.closest(`#${PANEL_ID}`)) continue;
    const hideReason = isHiddenElement(el);
    if (!hideReason) continue;

    const text = (el.textContent ?? '').trim();
    if (!text) continue;

    const report = quickScan({ name: 'dom-fragment.txt', text, format: 'txt' });
    if (report.findings.length > 0) {
      matches.push({
        element: el,
        reason: hideReason,
        hiddenText: text.slice(0, 240),
        findingSummary: `${report.findings[0].category}: ${report.findings[0].explanation}`,
      });
    } else {
      harmlessHiddenCount += 1;
    }
  }

  const panel = document.createElement('aside');
  panel.id = PANEL_ID;
  panel.style.position = 'fixed';
  panel.style.bottom = '16px';
  panel.style.right = '16px';
  panel.style.zIndex = '2147483647';
  panel.style.width = '340px';
  panel.style.maxHeight = '65vh';
  panel.style.overflowY = 'auto';
  panel.style.background = '#FFFFFF';
  panel.style.color = '#151821';
  panel.style.border = '1px solid #DDE1E9';
  panel.style.borderRadius = '16px';
  panel.style.padding = '14px';
  panel.style.boxShadow = '0 18px 48px rgba(21,24,33,0.22)';
  panel.style.fontFamily = 'system-ui, -apple-system, sans-serif';
  panel.style.fontSize = '13px';

  const header = document.createElement('div');
  header.style.display = 'flex';
  header.style.justifyContent = 'space-between';
  header.style.alignItems = 'center';
  header.style.marginBottom = '8px';

  const title = document.createElement('strong');
  title.textContent = `AgentCage Page X-ray (${matches.length} findings)`;

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.textContent = 'Clear';
  clearBtn.style.border = '1px solid #DDE1E9';
  clearBtn.style.borderRadius = '999px';
  clearBtn.style.padding = '4px 10px';
  clearBtn.style.background = '#F4F6F9';
  clearBtn.style.cursor = 'pointer';
  clearBtn.addEventListener('click', clearXRay);

  header.appendChild(title);
  header.appendChild(clearBtn);
  panel.appendChild(header);

  const summary = document.createElement('div');
  summary.style.color = '#5A6171';
  summary.style.fontSize = '12px';
  summary.style.marginBottom = '10px';
  summary.textContent = `${harmlessHiddenCount} harmless hidden element(s) ignored.`;
  panel.appendChild(summary);

  if (matches.length === 0) {
    const empty = document.createElement('div');
    empty.textContent = 'No suspicious hidden instructions found on this page.';
    panel.appendChild(empty);
  } else {
    for (const m of matches) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.display = 'block';
      btn.style.width = '100%';
      btn.style.textAlign = 'left';
      btn.style.marginBottom = '8px';
      btn.style.padding = '8px';
      btn.style.border = '1px solid #DDE1E9';
      btn.style.borderRadius = '10px';
      btn.style.background = '#F4F6F9';
      btn.style.cursor = 'pointer';

      const line1 = document.createElement('div');
      line1.style.fontWeight = '600';
      line1.textContent = `${m.reason} — ${m.findingSummary}`;

      const box = document.createElement('pre');
      box.style.margin = '6px 0 0';
      box.style.whiteSpace = 'pre-wrap';
      box.style.wordBreak = 'break-word';
      box.style.fontFamily = 'monospace';
      box.style.fontSize = '11px';
      box.textContent = m.hiddenText;

      btn.appendChild(line1);
      btn.appendChild(box);
      btn.addEventListener('click', () => {
        const target = findNearestVisible(m.element);
        if (target) {
          target.style.outline = '2px solid #C4302B';
          target.setAttribute(OUTLINE_ATTR, '1');
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });

      panel.appendChild(btn);
    }
  }

  document.body.appendChild(panel);
}

runPageXRay();
