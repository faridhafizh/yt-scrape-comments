// popup.js
// Script for YT Super Comments Extension Popup

document.addEventListener('DOMContentLoaded', () => {
  const countEl = document.getElementById('total-scraped-count');

  if (chrome.storage && chrome.storage.local) {
    chrome.storage.local.get({ totalScrapedEver: 0 }, (result) => {
      const targetCount = result.totalScrapedEver;
      animateNumberCount(0, targetCount, 800); // 800ms animation duration
    });
  }

  // Animates the number count smoothly
  function animateNumberCount(start, end, duration) {
    if (start === end) {
      countEl.textContent = end.toLocaleString();
      return;
    }
    
    const range = end - start;
    let current = start;
    const increment = end > start ? 1 : -1;
    const stepTime = Math.abs(Math.floor(duration / range));
    const startTime = new Date().getTime();
    const endTime = startTime + duration;
    let timer;
    
    function run() {
      const now = new Date().getTime();
      const remaining = Math.max((endTime - now) / duration, 0);
      const value = Math.round(end - (remaining * range));
      countEl.textContent = value.toLocaleString();
      
      if (value === end) {
        clearInterval(timer);
      }
    }
    
    // Fallback for extremely high numbers to avoid freezing
    if (stepTime < 1) {
      timer = setInterval(run, 1);
    } else {
      timer = setInterval(run, stepTime);
    }
  }
});
