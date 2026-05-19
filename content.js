// content.js – Optimized Scraping Engine for YT Scrape Comments

(function () {
  let commentsData = [];
  let isScraping = false;
  let scrapeInterval = null;
  let maxLimit = 200; // Default limit
  let lastCommentCount = 0;
  let noNewCommentsCount = 0;
  let currentVideoId = '';
  let activeVideoTitle = '';
  let pendingStatsIncrement = 0;
  let isSavingGlobalStats = false;

  // Initialize Extension
  function init() {
    checkPageAndSetup();
    setupSPAListeners();
    setupMessageListener();
  }

  // Monitor SPA Route & Navigation updates
  function setupSPAListeners() {
    document.addEventListener('yt-navigate-finish', () => {
      checkPageAndSetup();
    });

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.action === 'yt_page_updated') {
        checkPageAndSetup();
      }
    });
  }

  // Listen for popup commands
  function setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'START_SCRAPE') {
        const newLimit = message.limit || 200;
        maxLimit = newLimit === 'unlimited' ? Infinity : parseInt(newLimit, 10);
        startScrapingProcess();
        sendResponse({ success: true });
      }
      else if (message.type === 'STOP_SCRAPE') {
        stopScrapingProcess('Diberhentikan dari popup');
        sendResponse({ success: true });
      }
      else if (message.type === 'GET_STATUS') {
        sendResponse({
          isScraping,
          commentsCount: commentsData.length,
          videoTitle: getYouTubeVideoTitle(),
          renderedCount: document.querySelectorAll('ytd-comment-thread-renderer').length,
          commentsData: commentsData,
          limit: maxLimit === Infinity ? 'unlimited' : maxLimit
        });
      }
      return true; // Keep message channel open for async response if needed
    });
  }

  // Check if we are on a watch page
  function checkPageAndSetup() {
    const urlParams = new URLSearchParams(window.location.search);
    const videoId = urlParams.get('v');

    if (videoId) {
      if (currentVideoId !== videoId) {
        currentVideoId = videoId;
        resetScraperState();
      }
    } else {
      currentVideoId = '';
      resetScraperState();
    }
  }

  function resetScraperState() {
    stopScrapingProcess();
    commentsData = [];
    lastCommentCount = 0;
    noNewCommentsCount = 0;
    activeVideoTitle = '';
  }

  function getYouTubeVideoTitle() {
    const titleElement = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, ytd-video-primary-info-renderer h1.title yt-formatted-string, #container h1.title');
    if (titleElement) {
      activeVideoTitle = titleElement.textContent.trim();
    } else {
      activeVideoTitle = document.title.replace(' - YouTube', '').trim();
    }
    return activeVideoTitle || 'YouTube Video';
  }

  // --- Auto-Scroller & Scraping Logic ---

  function startScrapingProcess() {
    isScraping = true;
    noNewCommentsCount = 0;
    lastCommentCount = commentsData.length;

    // Scroll comments section into view to trigger YouTube loading comments
    const commentsSection = document.getElementById('comments');
    if (commentsSection) {
      commentsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    scrapeInterval = setInterval(() => {
      scrapeLoadedComments();
      const renderedCount = document.querySelectorAll('ytd-comment-thread-renderer').length;

      // Broadcast update to popup
      try {
        chrome.runtime.sendMessage({
          type: 'UPDATE_TOTAL_COUNT',
          count: commentsData.length,
          renderedCount
        });
      } catch (e) {
        // Popup might be closed, which is fine
      }

      if (commentsData.length >= maxLimit) {
        stopScrapingProcess('Selesai (Limit Tercapai)');
        return;
      }

      // Scroll down to load more comments
      const commentsAnchor = document.getElementById('comments');
      if (!commentsAnchor) {
        window.scrollBy(0, 400);
        return;
      }

      window.scrollTo(0, document.documentElement.scrollHeight || document.body.scrollHeight);

      // Check if we reached the bottom / no new comments are loading
      if (commentsData.length === lastCommentCount) {
        noNewCommentsCount++;
        if (noNewCommentsCount >= 8) { // 8 checks * 1.5s = 12 seconds of no new comments
          stopScrapingProcess('Selesai (Akhir Halaman)');
        }
      } else {
        noNewCommentsCount = 0;
        lastCommentCount = commentsData.length;
      }
    }, 1500);
  }

  function stopScrapingProcess(statusMessage = 'Diberhentikan') {
    isScraping = false;
    if (scrapeInterval) {
      clearInterval(scrapeInterval);
      scrapeInterval = null;
    }

    // Notify popup that scraping finished
    try {
      chrome.runtime.sendMessage({
        type: 'SCRAPE_COMPLETE',
        count: commentsData.length,
        statusMessage
      });
    } catch (e) {
      // Popup might be closed
    }
  }

  function scrapeLoadedComments() {
    const threadElements = document.querySelectorAll('ytd-comment-thread-renderer');
    let newCommentsAdded = 0;

    threadElements.forEach(thread => {
      const commentEl = thread.querySelector('ytd-comment-renderer, #comment');
      if (!commentEl) return;

      const contentEl = commentEl.querySelector('#content-text');
      if (!contentEl) return;
      const text = contentEl.textContent.trim();

      const authorEl = commentEl.querySelector('a#author-text');
      let author = 'Unknown';
      let profileUrl = '';
      if (authorEl) {
        author = authorEl.textContent.trim();
        const profileHref = authorEl.getAttribute('href');
        if (profileHref) {
          try {
            profileUrl = new URL(profileHref, 'https://www.youtube.com').href;
          } catch (error) {
            profileUrl = '';
          }
        }
      }

      const dateEl = commentEl.querySelector('#published-time-text a, .published-time-text a');
      const dateText = dateEl ? dateEl.textContent.trim() : '';

      const likeEl = commentEl.querySelector('#vote-count-middle');
      let likes = '0';
      if (likeEl) {
        const rawLikes = likeEl.textContent.trim();
        likes = rawLikes ? rawLikes : '0';
      }

      const imgEl = commentEl.querySelector('#author-thumbnail img');
      const avatarUrl = imgEl ? imgEl.getAttribute('src') : '';

      const uniqueId = `${author.replace(/\s+/g, ' ')}::${dateText.replace(/\s+/g, ' ')}::${text.replace(/\s+/g, ' ')}`;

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
        newCommentsAdded += 1;
      }
    });

    saveGlobalScrapeStats(newCommentsAdded);
  }

  function saveGlobalScrapeStats(amount = 0) {
    if (!chrome.storage || !chrome.storage.local) return;

    if (amount > 0) {
      pendingStatsIncrement += amount;
    }

    if (pendingStatsIncrement <= 0 || isSavingGlobalStats) return;

    isSavingGlobalStats = true;
    chrome.storage.local.get({ totalScrapedEver: 0 }, (result) => {
      const increment = pendingStatsIncrement;
      pendingStatsIncrement = 0;
      const total = result.totalScrapedEver + increment;
      chrome.storage.local.set({ totalScrapedEver: total }, () => {
        isSavingGlobalStats = false;
        if (pendingStatsIncrement > 0) {
          saveGlobalScrapeStats();
        }
      });
    });
  }

  // Run content script
  init();
})();