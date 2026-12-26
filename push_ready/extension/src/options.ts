const tokenInput = document.getElementById('token-input') as HTMLInputElement;
const saveBtn = document.getElementById('save-btn') as HTMLButtonElement;
const testBtn = document.getElementById('test-btn') as HTMLButtonElement;
const statusOut = document.getElementById('status-out')!;

chrome.storage.local.get(['agentcage_token'], (data) => {
  if (typeof data.agentcage_token === 'string') {
    tokenInput.value = data.agentcage_token;
  }
});

saveBtn.addEventListener('click', () => {
  const token = tokenInput.value.trim();
  chrome.storage.local.set({ agentcage_token: token }, () => {
    statusOut.textContent = token ? 'Token saved.' : 'Token cleared.';
  });
});

testBtn.addEventListener('click', () => {
  statusOut.textContent = 'Testing 127.0.0.1:8000…';
  chrome.runtime.sendMessage(
    { type: 'TEST_PAIRING', token: tokenInput.value.trim() },
    (res: { ok: boolean; message: string }) => {
      statusOut.textContent = res?.message ?? 'No response from service worker.';
    },
  );
});
