document.addEventListener('DOMContentLoaded', async () => {
  const urlDisplay = document.getElementById('url-display');
  const scanBtn = document.getElementById('scan-btn');
  const statusEl = document.getElementById('status');
  
  let currentUrl = '';

  // Get the active tab's URL using the Chrome Extension activeTab permission
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs.length > 0) {
      currentUrl = tabs[0].url;
      urlDisplay.textContent = currentUrl;
      
      // Auto-validate if it roughly looks like a standard http URL
      if (!currentUrl.startsWith('http')) {
        scanBtn.disabled = true;
        statusEl.textContent = 'Cannot scan system or local pages.';
      }
    } else {
      urlDisplay.textContent = 'Unable to fetch URL.';
      scanBtn.disabled = true;
    }
  } catch (err) {
    urlDisplay.textContent = 'Error fetching URL.';
    scanBtn.disabled = true;
  }

  scanBtn.addEventListener('click', async () => {
    if (!currentUrl) return;
    
    // Morph UI into loading state
    scanBtn.disabled = true;
    scanBtn.innerHTML = '<div class="loader" style="display:block;"></div> Processing...';
    statusEl.textContent = 'Engaging Neural Engine...';
    statusEl.style.color = '#3B82F6'; // blue
    
    try {
      const formData = new FormData();
      formData.append('url', currentUrl);
      
      // Transmit directly to the local python backend orchestration router
      const response = await fetch('http://localhost:8000/api/analyze', {
        method: 'POST',
        body: formData
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.detail || 'Analysis pipeline rejected request.');
      }
      
      statusEl.textContent = 'Scan Complete! Launching dashboard...';
      statusEl.style.color = '#10B981'; // emerald
      scanBtn.innerHTML = 'Scan Complete';
      
      // The absolute magic: Open the React Dashboard Result natively in the browser
      chrome.tabs.create({ url: `http://localhost:5173/result/${data.product_id}` });
      
    } catch (err) {
      statusEl.textContent = `Error: ${err.message}`;
      statusEl.style.color = '#EF4444'; // red
      scanBtn.disabled = false;
      scanBtn.textContent = 'Retry Scan';
    }
  });
});
