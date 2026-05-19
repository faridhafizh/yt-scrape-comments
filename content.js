// content.js
// Core Content Script for YT Super Comments

(function () {
  let commentsData = [];
  let isScraping = false;
  let scrapeInterval = null;
  let maxLimit = 200; // Default limit set to 200 based on user feedback
  let lastCommentCount = 0;
  let noNewCommentsCount = 0;
  let currentVideoId = '';
  let activeVideoTitle = '';

  // SVG Icon definitions (Premium Outline Icons)
  const ICONS = {
    brand: `<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 7h8v2H8zm0 4h6v2H8z"/></svg>`,
    close: `<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
    download: `<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>`,
    copy: `<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`,
    play: `<svg viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`,
    stop: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect></svg>`,
    check: `<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
  };

  // Initialize Extension
  function init() {
    checkPageAndSetup();
    setupSPAListeners();
  }

  // Monitor SPA Route & Navigation updates
  function setupSPAListeners() {
    // Listen to YouTube's SPA finish event
    document.addEventListener('yt-navigate-finish', () => {
      checkPageAndSetup();
    });

    // Listen to messages from background service worker as a backup
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.action === 'yt_page_updated') {
        checkPageAndSetup();
      }
    });

    // Setup periodic theme check to match YouTube dark/light mode
    setInterval(updateTheme, 2000);
  }

  // Check if we are on a watch page and inject panel
  function checkPageAndSetup() {
    const urlParams = new URLSearchParams(window.location.search);
    const videoId = urlParams.get('v');

    if (videoId) {
      if (currentVideoId !== videoId) {
        // Video changed or loaded for the first time
        currentVideoId = videoId;
        resetScraperState();
        setTimeout(injectFloatingDashboard, 1500); // Allow YT to render basic elements
      }
    } else {
      // Remove dashboard if navigating away from watch pages
      removeFloatingDashboard();
      currentVideoId = '';
    }
  }

  // Reset internal states when changing videos
  function resetScraperState() {
    stopScrapingProcess();
    commentsData = [];
    lastCommentCount = 0;
    noNewCommentsCount = 0;
    activeVideoTitle = 'YouTube Video';
    updateDashboardUI();
  }

  // Remove elements from DOM
  function removeFloatingDashboard() {
    const container = document.getElementById('yt-sc-floating-container');
    if (container) {
      container.remove();
    }
  }

  // Fetch YouTube video title dynamically
  function getYouTubeVideoTitle() {
    const titleElement = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, ytd-video-primary-info-renderer h1.title yt-formatted-string, #container h1.title');
    if (titleElement) {
      activeVideoTitle = titleElement.textContent.trim();
    } else {
      activeVideoTitle = document.title.replace(' - YouTube', '').trim();
    }
    return activeVideoTitle;
  }

  // Sync Extension theme with YouTube's theme
  function updateTheme() {
    const dashboard = document.querySelector('.yt-sc-dashboard');
    if (!dashboard) return;

    // YouTube sets a 'dark' attribute on <html> when Dark Mode is active
    const isYtDark = document.documentElement.hasAttribute('dark');
    if (isYtDark) {
      dashboard.classList.remove('yt-sc-light');
    } else {
      dashboard.classList.add('yt-sc-light');
    }
  }

  // Inject Floating glassmorphic panel in HTML body
  function injectFloatingDashboard() {
    if (document.getElementById('yt-sc-floating-container')) {
      // Update title card in case title loaded late
      getYouTubeVideoTitle();
      const titleEl = document.querySelector('.yt-sc-video-title');
      if (titleEl) titleEl.textContent = activeVideoTitle;
      return;
    }

    getYouTubeVideoTitle();

    const container = document.createElement('div');
    container.id = 'yt-sc-floating-container';
    
    container.innerHTML = `
      <!-- Minimized Circular Badge -->
      <button class="yt-sc-trigger-badge" title="Open YT Super Comments" aria-label="Open YT Super Comments">
        ${ICONS.brand}
        <span class="yt-sc-badge-count" style="display: none;">0</span>
      </button>

      <!-- Maximized Dashboard Card -->
      <div class="yt-sc-dashboard" role="dialog" aria-label="YT Super Comments Dashboard">
        <!-- Header -->
        <div class="yt-sc-header">
          <div class="yt-sc-brand">
            ${ICONS.brand}
            <h3>YT Super Comments</h3>
          </div>
          <button class="yt-sc-close-btn" title="Minimize" aria-label="Close Dashboard">
            ${ICONS.close}
          </button>
        </div>

        <!-- Body Scrollable -->
        <div class="yt-sc-body">
          <!-- Active Video -->
          <div class="yt-sc-video-info">
            <span class="label">Active Video</span>
            <div class="yt-sc-video-title">${activeVideoTitle}</div>
          </div>

          <!-- Stats Grid -->
          <div class="yt-sc-stats-container">
            <div class="yt-sc-stat-card">
              <span class="yt-sc-stat-val" id="yt-sc-stat-scraped">0</span>
              <span class="yt-sc-stat-label">Scraped</span>
            </div>
            <div class="yt-sc-stat-card">
              <span class="yt-sc-stat-val" id="yt-sc-stat-rendered">0</span>
              <span class="yt-sc-stat-label">Loaded in DOM</span>
            </div>
          </div>

          <!-- Progress Bar -->
          <div class="yt-sc-progress-section">
            <div class="yt-sc-progress-header">
              <span>Scrape Progress</span>
              <span class="yt-sc-progress-status" id="yt-sc-progress-text">Status: Idle</span>
            </div>
            <div class="yt-sc-progress-bar-bg">
              <div class="yt-sc-progress-bar-fill" id="yt-sc-progress-fill"></div>
            </div>
          </div>

          <!-- Config limits -->
          <div class="yt-sc-config-section">
            <div class="yt-sc-config-row">
              <label class="yt-sc-config-label" for="yt-sc-limit-select">Limit Comments</label>
              <select class="yt-sc-select" id="yt-sc-limit-select">
                <option value="100">100</option>
                <option value="200" selected>200 (Default)</option>
                <option value="500">500</option>
                <option value="1000">1000</option>
                <option value="unlimited">Tanpa Batas</option>
              </select>
            </div>
          </div>

          <!-- Main action trigger -->
          <button class="yt-sc-action-button" id="yt-sc-start-btn">
            ${ICONS.play}
            <span>Mulai Gulir & Scrape</span>
          </button>
        </div>

        <!-- Export Action Tray -->
        <div class="yt-sc-export-tray">
          <span class="yt-sc-export-title">Ekspor Hasil Scraping</span>
          
          <button class="yt-sc-export-btn yt-sc-btn-full" id="yt-sc-export-copy" disabled>
            ${ICONS.copy}
            <span>Salin Seluruh Komentar</span>
          </button>
          
          <div class="yt-sc-export-row">
            <button class="yt-sc-export-btn" id="yt-sc-export-txt" disabled>
              ${ICONS.download}
              <span>Unduh TXT</span>
            </button>
            <button class="yt-sc-export-btn" id="yt-sc-export-csv" disabled>
              ${ICONS.download}
              <span>Unduh CSV</span>
            </button>
            <button class="yt-sc-export-btn" id="yt-sc-export-json" disabled>
              ${ICONS.download}
              <span>Unduh JSON</span>
            </button>
          </div>
        </div>

        <!-- Toast Feedback element -->
        <div class="yt-sc-toast" id="yt-sc-toast-alert">
          ${ICONS.check}
          <span id="yt-sc-toast-msg">Copied successfully!</span>
        </div>
      </div>
    `;

    document.body.appendChild(container);
    updateTheme();
    setupDashboardEvents();
  }

  // Set up event listeners for dashboard widgets
  function setupDashboardEvents() {
    const triggerBadge = document.querySelector('.yt-sc-trigger-badge');
    const dashboard = document.querySelector('.yt-sc-dashboard');
    const closeBtn = document.querySelector('.yt-sc-close-btn');
    const startBtn = document.getElementById('yt-sc-start-btn');
    const limitSelect = document.getElementById('yt-sc-limit-select');
    
    const copyBtn = document.getElementById('yt-sc-export-copy');
    const txtBtn = document.getElementById('yt-sc-export-txt');
    const csvBtn = document.getElementById('yt-sc-export-csv');
    const jsonBtn = document.getElementById('yt-sc-export-json');

    // Toggle expand/minimize
    triggerBadge.addEventListener('click', () => {
      dashboard.classList.add('yt-sc-open');
      triggerBadge.style.display = 'none';
    });

    closeBtn.addEventListener('click', () => {
      dashboard.classList.remove('yt-sc-open');
      triggerBadge.style.display = 'flex';
    });

    // Limit change
    limitSelect.addEventListener('change', (e) => {
      const val = e.target.value;
      maxLimit = val === 'unlimited' ? Infinity : parseInt(val, 10);
      updateDashboardUI();
    });

    // Start/Stop scraping click
    startBtn.addEventListener('click', () => {
      if (isScraping) {
        stopScrapingProcess('Diberhentikan');
      } else {
        startScrapingProcess();
      }
    });

    // Export events
    copyBtn.addEventListener('click', () => copyToClipboard());
    txtBtn.addEventListener('click', () => downloadTXTFile());
    csvBtn.addEventListener('click', () => downloadCSVFile());
    jsonBtn.addEventListener('click', () => downloadJSONFile());
  }

  // Update numbers, text, progress bar in the Dashboard UI
  function updateDashboardUI() {
    const scrapedVal = document.getElementById('yt-sc-stat-scraped');
    const renderedVal = document.getElementById('yt-sc-stat-rendered');
    const progressFill = document.getElementById('yt-sc-progress-fill');
    const progressText = document.getElementById('yt-sc-progress-text');
    const badgeCount = document.querySelector('.yt-sc-badge-count');
    
    const copyBtn = document.getElementById('yt-sc-export-copy');
    const txtBtn = document.getElementById('yt-sc-export-txt');
    const csvBtn = document.getElementById('yt-sc-export-csv');
    const jsonBtn = document.getElementById('yt-sc-export-json');

    // Get count currently rendered in the DOM
    const renderedCount = document.querySelectorAll('ytd-comment-thread-renderer').length;

    if (scrapedVal) scrapedVal.textContent = commentsData.length;
    if (renderedVal) renderedVal.textContent = renderedCount;

    // Update floating trigger badge count bubble
    if (badgeCount) {
      if (commentsData.length > 0) {
        badgeCount.textContent = commentsData.length;
        badgeCount.style.display = 'block';
      } else {
        badgeCount.style.display = 'none';
      }
    }

    // Update Progress Bar
    if (progressFill && progressText) {
      const limitLabel = maxLimit === Infinity ? '∞' : maxLimit;
      if (isScraping) {
        progressText.textContent = `Scrolling... (${commentsData.length}/${limitLabel})`;
        const percent = Math.min(100, maxLimit === Infinity ? 50 : (commentsData.length / maxLimit) * 100);
        progressFill.style.width = `${percent}%`;
      } else {
        if (commentsData.length > 0) {
          const percent = Math.min(100, maxLimit === Infinity ? 100 : (commentsData.length / maxLimit) * 100);
          progressFill.style.width = `${percent}%`;
          if (commentsData.length >= maxLimit && maxLimit !== Infinity) {
            progressText.textContent = `Selesai! Limit Tercapai (${commentsData.length})`;
          } else {
            progressText.textContent = `Scraping Selesai (${commentsData.length})`;
          }
        } else {
          progressFill.style.width = '0%';
          progressText.textContent = 'Status: Idle';
        }
      }
    }

    // Toggle export buttons depending on comments availability
    const hasData = commentsData.length > 0;
    if (copyBtn) copyBtn.disabled = !hasData;
    if (txtBtn) txtBtn.disabled = !hasData;
    if (csvBtn) csvBtn.disabled = !hasData;
    if (jsonBtn) jsonBtn.disabled = !hasData;
  }

  // Show small premium feedback toast message
  function showToast(message) {
    const toast = document.getElementById('yt-sc-toast-alert');
    const toastMsg = document.getElementById('yt-sc-toast-msg');
    
    if (toast && toastMsg) {
      toastMsg.textContent = message;
      toast.classList.add('yt-sc-show');
      
      setTimeout(() => {
        toast.classList.remove('yt-sc-show');
      }, 2500);
    }
  }

  // --- Auto-Scroller & Scraping Logic ---

  function startScrapingProcess() {
    isScraping = true;
    noNewCommentsCount = 0;
    lastCommentCount = commentsData.length;

    const startBtn = document.getElementById('yt-sc-start-btn');
    if (startBtn) {
      startBtn.innerHTML = `${ICONS.stop} <span>Hentikan Gulir</span>`;
      startBtn.classList.add('yt-sc-running');
      startBtn.classList.remove('yt-sc-completed');
    }

    // First: Ensure YouTube comments container is in view to trigger load
    const commentsSection = document.getElementById('comments');
    if (commentsSection) {
      commentsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    showToast('Memulai Auto-Scrolling...');

    // Run scrolling loop every 1.5 seconds
    scrapeInterval = setInterval(() => {
      // Scrape current page comments first
      scrapeLoadedComments();

      // Check if we hit the limit
      if (commentsData.length >= maxLimit) {
        stopScrapingProcess('Selesai (Limit Tercapai)');
        showToast('Scraping selesai! Limit tercapai.');
        return;
      }

      // Check if comments section exists. If not, scroll to find it.
      const commentsAnchor = document.getElementById('comments');
      if (!commentsAnchor) {
        window.scrollBy(0, 400);
        return;
      }

      // Perform intelligent auto-scrolling
      // Scroll to bottom of window to trigger dynamic loading of comments
      window.scrollTo(0, document.documentElement.scrollHeight || document.body.scrollHeight);

      // Verify progress
      if (commentsData.length === lastCommentCount) {
        noNewCommentsCount++;
        // If 6 consecutive iterations yield no new comments, we've hit the absolute bottom
        if (noNewCommentsCount >= 6) {
          stopScrapingProcess('Selesai (Akhir Halaman)');
          showToast('Telah mencapai batas akhir semua komentar!');
        }
      } else {
        noNewCommentsCount = 0;
        lastCommentCount = commentsData.length;
      }

      updateDashboardUI();
    }, 1500);

    updateDashboardUI();
  }

  function stopScrapingProcess(statusMessage = 'Diberhentikan') {
    isScraping = false;
    if (scrapeInterval) {
      clearInterval(scrapeInterval);
      scrapeInterval = null;
    }

    const startBtn = document.getElementById('yt-sc-start-btn');
    if (startBtn) {
      startBtn.innerHTML = `${ICONS.play} <span>Lanjutkan Gulir</span>`;
      startBtn.classList.remove('yt-sc-running');
      if (commentsData.length > 0) {
        startBtn.classList.add('yt-sc-completed');
      }
    }

    const progressText = document.getElementById('yt-sc-progress-text');
    if (progressText) {
      progressText.textContent = `${statusMessage} (${commentsData.length} komentar)`;
    }

    updateDashboardUI();
  }

  // Scrapes comments rendered in YouTube DOM
  function scrapeLoadedComments() {
    const threadElements = document.querySelectorAll('ytd-comment-thread-renderer');
    
    threadElements.forEach(thread => {
      // YouTube structures comments in elements like #comment
      const commentEl = thread.querySelector('ytd-comment-renderer, #comment');
      if (!commentEl) return;

      // Extract Content Text
      const contentEl = commentEl.querySelector('#content-text');
      if (!contentEl) return;
      const text = contentEl.textContent.trim();

      // Extract Author Username
      const authorEl = commentEl.querySelector('a#author-text');
      let author = 'Unknown';
      let profileUrl = '';
      if (authorEl) {
        author = authorEl.textContent.trim();
        profileUrl = 'https://youtube.com' + authorEl.getAttribute('href');
      }

      // Extract Date/Published Time
      const dateEl = commentEl.querySelector('#published-time-text a, .published-time-text a');
      const dateText = dateEl ? dateEl.textContent.trim() : '';

      // Extract Like count
      const likeEl = commentEl.querySelector('#vote-count-middle');
      let likes = '0';
      if (likeEl) {
        const rawLikes = likeEl.textContent.trim();
        likes = rawLikes ? rawLikes : '0';
      }

      // Extract Profile Image Avatar
      const imgEl = commentEl.querySelector('#author-thumbnail img');
      const avatarUrl = imgEl ? imgEl.getAttribute('src') : '';

      // Create a unique key to prevent duplicate items
      const uniqueId = `${author}::${text.substring(0, 40)}`;

      // Deduplicate comments
      const exists = commentsData.some(item => item.uniqueId === uniqueId);
      if (!exists && commentsData.length < maxLimit) {
        commentsData.push({
          uniqueId,
          author,
          text,
          date: dateText,
          likes,
          profileUrl,
          avatarUrl
        });

        // Store overall scraping statistics inside chrome storage for extension popup
        saveGlobalScrapeStats();
      }
    });
  }

  // Save stats into chrome storage for the popup
  function saveGlobalScrapeStats() {
    if (chrome.storage && chrome.storage.local) {
      chrome.storage.local.get({ totalScrapedEver: 0 }, (result) => {
        let total = result.totalScrapedEver + 1;
        chrome.storage.local.set({ totalScrapedEver: total });
      });
    }
  }

  // --- File Exporters & Download Utilities ---

  // Generate Filename: Judul-tanggal.txt (Title-YYYY-MM-DD.txt)
  function getCustomFilename(extension) {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const dateString = `${yyyy}-${mm}-${dd}`;

    // Clean activeVideoTitle from invalid filename characters
    let cleanTitle = activeVideoTitle
      .replace(/[\\\/:\*\?"<>\|]/g, '') // Remove invalid chars
      .replace(/\s+/g, '-')             // Replace spaces with dashes
      .substring(0, 100);               // Truncate if extremely long

    if (!cleanTitle) cleanTitle = 'youtube-comments';

    return `${cleanTitle}-${dateString}.${extension}`;
  }

  // 1. Copy All Comments to Clipboard
  function copyToClipboard() {
    if (commentsData.length === 0) return;

    let text = `==================================================\n`;
    text += `YOUTUBE COMMENTS EXPORT\n`;
    text += `Video: ${activeVideoTitle}\n`;
    text += `URL: ${window.location.href}\n`;
    text += `Tanggal Ekspor: ${new Date().toLocaleString()}\n`;
    text += `Total Komentar: ${commentsData.length}\n`;
    text += `==================================================\n\n`;

    commentsData.forEach((item, index) => {
      text += `[${index + 1}] Penulis: ${item.author}\n`;
      text += `Tanggal: ${item.date}\n`;
      text += `Suka (Likes): ${item.likes}\n`;
      text += `Komentar:\n${item.text}\n`;
      text += `--------------------------------------------------\n`;
    });

    navigator.clipboard.writeText(text)
      .then(() => {
        showToast('Komentar berhasil disalin!');
      })
      .catch(err => {
        console.error('Failed to copy comments: ', err);
        showToast('Gagal menyalin komentar.');
      });
  }

  // 2. Download as TXT (Format: Judul-tanggal.txt)
  function downloadTXTFile() {
    if (commentsData.length === 0) return;

    let text = `==================================================\n`;
    text += `YOUTUBE COMMENTS EXPORT\n`;
    text += `Video: ${activeVideoTitle}\n`;
    text += `URL: ${window.location.href}\n`;
    text += `Tanggal Ekspor: ${new Date().toLocaleString()}\n`;
    text += `Total Komentar: ${commentsData.length}\n`;
    text += `==================================================\n\n`;

    commentsData.forEach((item, index) => {
      text += `[${index + 1}] Penulis: ${item.author}\n`;
      text += `Tanggal: ${item.date}\n`;
      text += `Suka (Likes): ${item.likes}\n`;
      text += `Komentar:\n${item.text}\n`;
      text += `--------------------------------------------------\n`;
    });

    const filename = getCustomFilename('txt');
    triggerFileDownload(text, 'text/plain;charset=utf-8', filename);
  }

  // 3. Download as CSV
  function downloadCSVFile() {
    if (commentsData.length === 0) return;

    // Excel CSV format demands escaping quotes properly
    const escapeCSV = (field) => {
      if (field === null || field === undefined) return '';
      let str = String(field);
      // Double up any quotes
      str = str.replace(/"/g, '""');
      // Wrap field in quotes if it contains quotes, commas, or newlines
      if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
        return `"${str}"`;
      }
      return `"${str}"`; // Safer to wrap all in quotes
    };

    let csvContent = '\uFEFF'; // UTF-8 BOM so Excel opens emoji and special characters correctly
    csvContent += `"Index","Author","Comment","Likes","Date","Profile URL"\n`;

    commentsData.forEach((item, index) => {
      csvContent += `${index + 1},`;
      csvContent += `${escapeCSV(item.author)},`;
      csvContent += `${escapeCSV(item.text)},`;
      csvContent += `${escapeCSV(item.likes)},`;
      csvContent += `${escapeCSV(item.date)},`;
      csvContent += `${escapeCSV(item.profileUrl)}\n`;
    });

    const filename = getCustomFilename('csv');
    triggerFileDownload(csvContent, 'text/csv;charset=utf-8', filename);
  }

  // 4. Download as JSON
  function downloadJSONFile() {
    if (commentsData.length === 0) return;

    // Construct meta-enhanced output
    const jsonOutput = {
      meta: {
        videoTitle: activeVideoTitle,
        videoUrl: window.location.href,
        exportDate: new Date().toISOString(),
        totalComments: commentsData.length
      },
      comments: commentsData.map((item, index) => ({
        index: index + 1,
        authorName: item.author,
        commentText: item.text,
        likes: item.likes,
        timeAgo: item.date,
        profileUrl: item.profileUrl,
        avatarUrl: item.avatarUrl
      }))
    };

    const text = JSON.stringify(jsonOutput, null, 2);
    const filename = getCustomFilename('json');
    triggerFileDownload(text, 'application/json;charset=utf-8', filename);
  }

  // Helper to trigger file saving in Chrome Sandbox
  function triggerFileDownload(content, mimeType, filename) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    
    document.body.appendChild(a);
    a.click();
    
    // Clean up
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Berkas berhasil diunduh!');
    }, 100);
  }

  // Run extension on load
  init();
})();
