// background.js
// Chrome Extension Background Service Worker for YT Super Comments

// Listen for tab updates (especially URL changes on YouTube SPA navigation)
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url && tab.url.includes('youtube.com')) {
    // Notify content script that the URL has updated or finished loading
    chrome.tabs.sendMessage(tabId, {
      action: 'yt_page_updated',
      url: tab.url
    }).catch(err => {
      // Ignore errors when content script is not yet active or loaded
      // console.log("Content script not active yet: ", err);
    });
  }
});
