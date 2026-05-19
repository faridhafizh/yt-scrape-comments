// popup.js – YT Scrape Comments Extension Popup Controller

document.addEventListener('DOMContentLoaded', () => {
  // ---------- DOM Elements ----------
  const videoTitleEl = document.getElementById('video-title');
  const scrapedCountEl = document.getElementById('scraped-count');
  const renderedCountEl = document.getElementById('rendered-count');
  const globalScrapedCountEl = document.getElementById('global-scraped-count');
  
  const progressContainer = document.getElementById('progress-container');
  const progressTextEl = document.getElementById('progress-text');
  const progressFillEl = document.getElementById('progress-fill');
  
  const limitSelect = document.getElementById('limit-select');
  const actionBtn = document.getElementById('action-btn');
  const actionBtnText = document.getElementById('action-btn-text');
  const btnIconSvg = document.getElementById('btn-icon-svg');
  
  const statusMsg = document.getElementById('status-message');
  const progressBarTrack = document.getElementById('progress-bar-track');
  
  const copyBtn = document.getElementById('export-copy-btn');
  const txtBtn = document.getElementById('export-txt-btn');
  const csvBtn = document.getElementById('export-csv-btn');
  const jsonBtn = document.getElementById('export-json-btn');
  
  const toast = document.getElementById('toast-notification');
  const toastText = document.getElementById('toast-text');

  // ---------- Local State ----------
  let currentTabId = null;
  let activeVideoTitle = 'YouTube Video';
  let isScraping = false;
  let hasScrapedData = false;
  let commentsData = []; // Cache for mock mode or status sync

  // Icon HTML snippets
  const PLAY_ICON = `<polygon points="5 3 19 12 5 21 5 3"></polygon>`;
  const STOP_ICON = `<rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect>`;

  // Check if we are running inside the actual Chrome Extension environment
  const isExtension = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id;

  // ---------- 1. Initialize & Context Setup ----------
  if (isExtension) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (!tab) {
        setErrorState('No active tab detected.');
        return;
      }
      
      currentTabId = tab.id;
      
      // Check if we are on a YouTube watch page
      if (!tab.url || !tab.url.includes('youtube.com/watch')) {
        setErrorState('⛔ Buka video YouTube terlebih dahulu.');
        videoTitleEl.textContent = 'Not on a YouTube watch page';
        updateGlobalStats();
        return;
      }

      // Sync state with content script
      syncStateWithContentScript();
    });

    // Listen for Real-Time Scraper Messages
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === 'UPDATE_TOTAL_COUNT') {
        updateScrapeStats(message.count, message.renderedCount);
      }
      else if (message.type === 'SCRAPE_COMPLETE') {
        setSuccessState(`✅ Scrape selesai! ${message.count} komentar didapat.`);
        syncStateWithContentScript(); // Refresh full state
      }
      else if (message.type === 'SCRAPE_ERROR') {
        setErrorState(`❌ Gagal: ${message.error || 'Terjadi kesalahan.'}`);
        syncStateWithContentScript();
      }
    });
  } else {
    // --- Mock / Demo Mode for testing outside extension context ---
    console.log('Running in Demo Mode (Outside Extension)');
    actionBtn.disabled = false;
    activeVideoTitle = 'Demo: Designing Premium Glassmorphic Web Apps with 60fps Animations';
    videoTitleEl.textContent = activeVideoTitle;
    
    // Set a subtle note about Demo Mode
    statusMsg.textContent = '⬡ Demo Mode · Click Start to simulate scraping.';
    statusMsg.className = 'status-msg loading';
    updateGlobalStats();
  }

  // ---------- 2. Start/Stop Scraper Button Handler ----------
  actionBtn.addEventListener('click', () => {
    if (isExtension) {
      if (!currentTabId) return;

      if (!isScraping) {
        // Start Scraping
        const limit = limitSelect.value;
        chrome.tabs.sendMessage(currentTabId, { type: 'START_SCRAPE', limit }, (response) => {
          if (chrome.runtime.lastError) {
            setErrorState('❌ Gagal menghubungi halaman. Muat ulang video.');
            console.error(chrome.runtime.lastError);
          } else {
            setLoadingState('⏳ Sedang menggulir dan mengambil komentar...');
            isScraping = true;
            updateActionBtnUI();
          }
        });
      } else {
        // Stop Scraping
        chrome.tabs.sendMessage(currentTabId, { type: 'STOP_SCRAPE' }, (response) => {
          if (chrome.runtime.lastError) {
            console.error(chrome.runtime.lastError);
          }
          isScraping = false;
          updateActionBtnUI();
        });
      }
    } else {
      // Mock start/stop
      if (!isScraping) {
        startMockScrape();
      } else {
        stopMockScrape();
      }
    }
  });

  // ---------- 3. Export Buttons Handlers ----------
  copyBtn.addEventListener('click', () => triggerExport('copy'));
  txtBtn.addEventListener('click', () => triggerExport('txt'));
  csvBtn.addEventListener('click', () => triggerExport('csv'));
  jsonBtn.addEventListener('click', () => triggerExport('json'));

  // ---------- 4. Helper Functions ----------

  function syncStateWithContentScript() {
    if (!currentTabId) return;

    chrome.tabs.sendMessage(currentTabId, { type: 'GET_STATUS' }, (response) => {
      if (chrome.runtime.lastError) {
        setErrorState('❌ Gagal menghubungi halaman. Muat ulang video.');
        actionBtn.disabled = true;
        console.error(chrome.runtime.lastError);
        updateGlobalStats();
        return;
      }

      if (response) {
        actionBtn.disabled = false;
        isScraping = response.isScraping;
        activeVideoTitle = response.videoTitle || 'YouTube Video';
        videoTitleEl.textContent = activeVideoTitle;
        commentsData = response.commentsData || [];
        
        // Sync limits select dropdown
        if (response.limit) {
          limitSelect.value = response.limit;
        }

        updateScrapeStats(response.commentsCount, response.renderedCount);
        updateActionBtnUI();
        updateGlobalStats();
      }
    });
  }

  function updateScrapeStats(scrapedCount, renderedCount) {
    // Set counts
    animateNumberCount(scrapedCountEl, scrapedCount);
    animateNumberCount(renderedCountEl, renderedCount);
    
    hasScrapedData = scrapedCount > 0;
    
    // Enable/disable export buttons
    copyBtn.disabled = !hasScrapedData;
    txtBtn.disabled = !hasScrapedData;
    csvBtn.disabled = !hasScrapedData;
    jsonBtn.disabled = !hasScrapedData;

    // Update Progress bar
    const selectedLimit = limitSelect.value;
    const maxLimit = selectedLimit === 'unlimited' ? Infinity : parseInt(selectedLimit, 10);
    
    const limitLabel = maxLimit === Infinity ? '∞' : maxLimit;
    
    if (isScraping) {
      progressTextEl.textContent = `${scrapedCount} / ${limitLabel}`;
      progressTextEl.className = 'progress-status';
      const percent = Math.min(100, maxLimit === Infinity ? 50 : (scrapedCount / maxLimit) * 100);
      progressFillEl.style.width = `${percent}%`;
      if (progressBarTrack) progressBarTrack.setAttribute('aria-valuenow', Math.round(percent));
    } else {
      if (scrapedCount > 0) {
        const percent = Math.min(100, maxLimit === Infinity ? 100 : (scrapedCount / maxLimit) * 100);
        progressFillEl.style.width = `${percent}%`;
        if (progressBarTrack) progressBarTrack.setAttribute('aria-valuenow', Math.round(percent));
        if (scrapedCount >= maxLimit && maxLimit !== Infinity) {
          progressTextEl.textContent = `Done · ${scrapedCount} scraped`;
          progressTextEl.className = 'progress-status done';
        } else {
          progressTextEl.textContent = `Paused · ${scrapedCount} scraped`;
          progressTextEl.className = 'progress-status done';
        }
      } else {
        progressFillEl.style.width = '0%';
        progressTextEl.textContent = 'Idle';
        progressTextEl.className = 'progress-status idle';
        if (progressBarTrack) progressBarTrack.setAttribute('aria-valuenow', 0);
      }
    }
  }

  function updateActionBtnUI() {
    if (isScraping) {
      actionBtn.classList.add('running');
      actionBtnText.textContent = 'Stop';
      btnIconSvg.innerHTML = STOP_ICON;
      limitSelect.disabled = true;
    } else {
      actionBtn.classList.remove('running');
      actionBtnText.textContent = 'Start';
      btnIconSvg.innerHTML = PLAY_ICON;
      limitSelect.disabled = false;
    }
  }

  function updateGlobalStats() {
    if (isExtension) {
      chrome.storage.local.get({ totalScrapedEver: 0 }, (result) => {
        animateNumberCount(globalScrapedCountEl, result.totalScrapedEver);
      });
    } else {
      const localTotal = parseInt(localStorage.getItem('totalScrapedEver'), 10) || 0;
      animateNumberCount(globalScrapedCountEl, localTotal);
    }
  }

  function animateNumberCount(element, endVal) {
    if (!element) return;
    const startVal = parseInt(element.textContent.replace(/,/g, ''), 10) || 0;
    if (startVal === endVal) {
      element.textContent = endVal.toLocaleString();
      return;
    }
    
    const duration = 400;
    let startTime = null;
    
    function step(timestamp) {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const currentVal = Math.round(startVal + (endVal - startVal) * progress);
      element.textContent = currentVal.toLocaleString();
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
  }

  function setErrorState(text) {
    statusMsg.textContent = text;
    statusMsg.className = 'status-msg error';
  }

  function setSuccessState(text) {
    statusMsg.textContent = text;
    statusMsg.className = 'status-msg success';
  }

  function setLoadingState(text) {
    statusMsg.textContent = text;
    statusMsg.className = 'status-msg loading';
  }

  function showToast(message) {
    toastText.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 2500);
  }

  // ---------- 5. Client-Side Export Implementations ----------
  
  function triggerExport(format) {
    if (isExtension) {
      if (!currentTabId) return;

      // Get the most up-to-date comments from content script
      chrome.tabs.sendMessage(currentTabId, { type: 'GET_STATUS' }, (response) => {
        if (chrome.runtime.lastError || !response || !response.commentsData) {
          setErrorState('❌ Gagal mengambil data komentar.');
          return;
        }
        
        const comments = response.commentsData;
        if (comments.length === 0) {
          setErrorState('⚠️ Tidak ada data komentar untuk diekspor.');
          return;
        }

        const title = response.videoTitle || 'YouTube Video';
        
        runFormattedExport(comments, title, format);
      });
    } else {
      // Mock Export
      if (commentsData.length === 0) {
        setErrorState('⚠️ Tidak ada data komentar untuk diekspor.');
        return;
      }
      runFormattedExport(commentsData, activeVideoTitle, format);
    }
  }

  function getActiveTabDetailsAndRun(callback) {
    if (isExtension) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs[0];
        callback(tab ? tab.url : 'https://www.youtube.com', tab ? tab.title : 'YouTube Video');
      });
    } else {
      callback('https://www.youtube.com/watch?v=demo_video_id', activeVideoTitle);
    }
  }

  function runFormattedExport(comments, title, format) {
    getActiveTabDetailsAndRun((url, pageTitle) => {
      const actualTitle = title || pageTitle;
      const actualUrl = url;

      if (format === 'copy') {
        let text = getFormattedTextReport(comments, actualTitle, actualUrl);
        navigator.clipboard.writeText(text)
          .then(() => showToast('Copied to clipboard!'))
          .catch(err => {
            console.error('Failed to copy: ', err);
            setErrorState('Gagal menyalin komentar.');
          });
      } else if (format === 'txt') {
        let text = getFormattedTextReport(comments, actualTitle, actualUrl);
        triggerFileDownload(text, 'text/plain;charset=utf-8', getCustomFilename(actualTitle, 'txt'));
      } else if (format === 'csv') {
        const escapeCSV = (field) => {
          if (field === null || field === undefined) return '';
          let str = String(field).replace(/"/g, '""');
          return `"${str}"`;
        };

        let csvContent = '\uFEFF'; // BOM
        csvContent += `"Index","Author","Comment","Likes","Date","Profile URL"\n`;

        comments.forEach((item, index) => {
          csvContent += `${index + 1},`;
          csvContent += `${escapeCSV(item.author)},`;
          csvContent += `${escapeCSV(item.text)},`;
          csvContent += `${escapeCSV(item.likes)},`;
          csvContent += `${escapeCSV(item.date)},`;
          csvContent += `${escapeCSV(item.profileUrl)}\n`;
        });

        triggerFileDownload(csvContent, 'text/csv;charset=utf-8', getCustomFilename(actualTitle, 'csv'));
      } else if (format === 'json') {
        const jsonOutput = {
          meta: {
            videoTitle: actualTitle,
            videoUrl: actualUrl,
            exportDate: new Date().toISOString(),
            totalComments: comments.length
          },
          comments: comments.map((item, index) => ({
            index: index + 1,
            authorName: item.author,
            commentText: item.text,
            likes: item.likes,
            timeAgo: item.date,
            profileUrl: item.profileUrl,
            avatarUrl: item.avatarUrl
          }))
        };

        triggerFileDownload(JSON.stringify(jsonOutput, null, 2), 'application/json;charset=utf-8', getCustomFilename(actualTitle, 'json'));
      }
    });
  }

  function getFormattedTextReport(comments, title, url) {
    let text = `==================================================\n`;
    text += `YOUTUBE COMMENTS EXPORT\n`;
    text += `Video: ${title}\n`;
    text += `URL: ${url}\n`;
    text += `Tanggal Ekspor: ${new Date().toLocaleString()}\n`;
    text += `Total Komentar: ${comments.length}\n`;
    text += `==================================================\n\n`;

    comments.forEach((item, index) => {
      text += `[${index + 1}] Penulis: ${item.author}\n`;
      text += `Tanggal: ${item.date}\n`;
      text += `Suka (Likes): ${item.likes}\n`;
      text += `Komentar:\n${item.text}\n`;
      text += `--------------------------------------------------\n`;
    });
    return text;
  }

  function getCustomFilename(title, extension) {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const dateString = `${yyyy}-${mm}-${dd}`;

    let cleanTitle = title
      .replace(/[\\\/:\*\?"<>\|]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 100);

    if (!cleanTitle || cleanTitle === 'YouTube Video') cleanTitle = 'youtube-comments';
    return `${cleanTitle}-${dateString}.${extension}`;
  }

  function triggerFileDownload(content, mimeType, filename) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Downloaded successfully!');
    }, 100);
  }

  // ---------- 6. Mock Scraping Engine for Demo ----------
  let mockInterval = null;

  function startMockScrape() {
    isScraping = true;
    updateActionBtnUI();
    setLoadingState('⏳ Simulating scrolling and scraping...');
    
    const limitVal = limitSelect.value;
    const maxLimit = limitVal === 'unlimited' ? 250 : parseInt(limitVal, 10);
    
    commentsData = [];
    let count = 0;
    
    mockInterval = setInterval(() => {
      if (count >= maxLimit) {
        stopMockScrape(true);
        return;
      }
      
      const newBatch = Math.min(12, maxLimit - count);
      count += newBatch;
      
      // Generate some mock comments
      for (let i = 0; i < newBatch; i++) {
        commentsData.push({
          uniqueId: `author_${count - newBatch + i}::1 day ago::Mock comment text ${count - newBatch + i}`,
          author: `Creator User ${count - newBatch + i}`,
          text: `This is a simulated comment #${count - newBatch + i} showing how the scrapers grab comments from the DOM.`,
          date: '1 day ago',
          likes: Math.floor(Math.random() * 250).toString(),
          profileUrl: 'https://youtube.com/channel/demo',
          avatarUrl: ''
        });
      }

      // Update Global storage
      const oldTotal = parseInt(localStorage.getItem('totalScrapedEver'), 10) || 0;
      localStorage.setItem('totalScrapedEver', oldTotal + newBatch);

      updateScrapeStats(count, Math.round(count * 1.1));
      updateGlobalStats();
    }, 600);
  }

  function stopMockScrape(finished = false) {
    isScraping = false;
    if (mockInterval) {
      clearInterval(mockInterval);
      mockInterval = null;
    }
    updateActionBtnUI();
    if (finished) {
      setSuccessState(`✅ Scrape selesai! ${commentsData.length} komentar didapat.`);
    } else {
      setSuccessState(`⚠️ Scrape diberhentikan (${commentsData.length} komentar).`);
    }
    updateScrapeStats(commentsData.length, Math.round(commentsData.length * 1.1));
  }
});