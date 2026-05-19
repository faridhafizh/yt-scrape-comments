// background.js – YouTube SPA page watcher for YT Scrape Comments

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // Only send the message when the page has fully loaded
  // and the URL is indeed a YouTube page.
  if (changeInfo.status === 'complete' && tab.url?.includes('youtube.com')) {
    chrome.tabs.sendMessage(tabId, {
      action: 'yt_page_updated',
      url: tab.url
    }).catch(() => {
      // The content script may not be injected yet – safe to ignore.
    });
  }
});