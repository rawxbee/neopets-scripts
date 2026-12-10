// ==UserScript==
// @name         Neopets: Album Overview
// @author       rawbeee
// @version      1.2.1
// @description  Revamps the stamp Overview page
// @match        *://www.neopets.com/stamps.phtml?type=progress
// @icon         https://images.neopets.com/themes/h5/altadorcup/images/settings-icon.png
// ==/UserScript==

/*    =============================================================================================
      Description:
          Revamps the Overview page (https://www.neopets.com/stamps.phtml?type=progress) to better
          display progress for each album, including how many stamps are currently available and
          whether an avatar is tied to the album. No need to update for new stamp releases.
          Albums can be shown as a grid or as a list, filtered, and sorted.
      =============================================================================================
      Other scripts:
          https://github.com/rawxbee/neopets-scripts
          https://github.com/rawxbee/neoboard-enhancement-suite
          https://github.com/moonbathr/neopets
      =============================================================================================
      Questions/Issues:
          https://www.neopets.com/neomessages.phtml?type=send&recipient=rawbeee
      =============================================================================================
      Thanks:
          https://itemdb.com.br/ - The gist is kept up-to-date using data sourced from itemdb.
      =============================================================================================*/

(function () {
    'use strict';

    const PLACEHOLDER_AVATAR = "https://images.neopets.com/neggfest/2018/hub/icons/question.png";

    const SETTINGS_KEY = "neopets_album_overview_settings";
    const DEFAULT_SETTINGS = { 'progress-view': 'number', 'layout-view': 'grid', 'progress-filter': 'all', 'avatar-filter': 'all', 'sort-by': 'release', 'sort-dir': 'default' };
    const LEGACY_SETTING_KEYS = { progress: 'progress-view', view: 'layout-view', filter: 'progress-filter', avatar: 'avatar-filter' };

    const DATA_URL = "https://gist.githubusercontent.com/rawxbee/406b49844f6664acbd4f1a0af87546d3/raw";
    const DATA_CACHE_KEY = "neopets_album_overview_data";
    const DATA_TTL_MS = 60 * 60 * 1000;
    const FONT_URL = "https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,100..900;1,100..900&display=swap";

    const TIERS = [
        [20, '#FF6F6F'],
        [40, '#FFB47A'],
        [60, '#FFF19C'],
        [80, '#A4E389'],
        [100, '#64D12D']
    ];
    const ICON_GRID = '<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><rect x="1" y="1" width="7" height="7" rx="1.5"/><rect x="10" y="1" width="7" height="7" rx="1.5"/><rect x="1" y="10" width="7" height="7" rx="1.5"/><rect x="10" y="10" width="7" height="7" rx="1.5"/></svg>';
    const ICON_LIST = '<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><rect x="1" y="2" width="16" height="3.5" rx="1.5"/><rect x="1" y="7.25" width="16" height="3.5" rx="1.5"/><rect x="1" y="12.5" width="16" height="3.5" rx="1.5"/></svg>';
    const ICON_HASH = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 2L5 16M13 2l-1.5 14M2.5 6.5h13.5M2 11.5h13.5"/></svg>';
    const ICON_PERCENT = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="5" r="2.5"/><circle cx="13" cy="13" r="2.5"/><path d="M14 3L4 15"/></svg>';
    const ICON_REFRESH = '<svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 9a6.5 6.5 0 1 1-2-4.7"/><path d="M15.5 2.5v3h-3"/></svg>';
    const COMPLETE_GREEN = '#009E25';
    const tierColor = pct => (TIERS.find(([max]) => pct < max) || [0, COMPLETE_GREEN])[1];

    function overallBarStyle(pct) {
        if (pct >= 100) {
            return {
                barColor: 'url(\'https://images.neopets.com/quests/images/bg-stars-pattern.png\'), linear-gradient(to right, rgb(255, 165, 0) 0%, rgb(255, 242, 133) 50%, rgb(255, 165, 0) 100%)',
                borderColor: '#CC8400'
            };
        }
        return { barColor: tierColor(pct), borderColor: '#929292' };
    }

    function loadSettings() {
        try {
            const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
            for (const [oldKey, newKey] of Object.entries(LEGACY_SETTING_KEYS)) {
                if (oldKey in stored) {
                    if (!(newKey in stored)) stored[newKey] = stored[oldKey];
                    delete stored[oldKey];
                }
            }
            return { ...DEFAULT_SETTINGS, ...stored };
        } catch (e) {
            return { ...DEFAULT_SETTINGS };
        }
    }

    function getSetting(key) {
        return loadSettings()[key];
    }

    function setSetting(key, value) {
        const settings = loadSettings();
        settings[key] = value;
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) {}
    }

    function readDataCache() {
        try {
            const cached = JSON.parse(localStorage.getItem(DATA_CACHE_KEY));
            return (cached && cached.data && typeof cached.ts === 'number') ? cached : null;
        } catch (e) {
            return null;
        }
    }

    function writeDataCache(data) {
        try {
            localStorage.setItem(DATA_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
        } catch (e) {}
    }

    async function loadAlbumDetails() {
        const cached = readDataCache();
        if (cached && Date.now() - cached.ts < DATA_TTL_MS) return cached.data;

        try {
            const response = await fetch(`${DATA_URL}?cb=${Date.now()}`);
            if (!response.ok) throw new Error('Could not retrieve data');
            const data = await response.json();
            writeDataCache(data);
            return data;
        } catch (error) {
            if (cached) return cached.data;
            throw error;
        }
    }

    function getAlbumKey(row, index) {
        const link = row.querySelector('a[href*="page_id="]');
        if (link) {
            const id = parseInt(new URL(link.getAttribute('href'), window.location.origin).searchParams.get('page_id'), 10);
            if (!isNaN(id)) return id;
        }
        return index + 1;
    }

    function renderGridCard(cardData) {
        return `
<a href="https://www.neopets.com/stamps.phtml?type=album&page_id=${cardData.key}"
   id="album-${cardData.key}" data-complete="${cardData.complete ? 1 : 0}" data-avatar="${cardData.hasAvatar ? 1 : 0}" data-empty="${cardData.empty ? 1 : 0}"
   style="text-decoration: none; color: inherit; display: inline-block;">

  <div class="albumCard" style="--glow: ${cardData.glowColor}; display: grid; grid-template-rows: 0fr; align-content: space-between; justify-content: center;
              width: 125px; border: 2px solid ${cardData.borderColor}; border-radius: 10px; background: ${cardData.bgColor}; padding: 5px; cursor: pointer;">

    <div class="roboto-text" style="display: grid; align-content: center; justify-content: center;
      height: 45px; margin: 5px; text-align: center; font-size: 12pt;">
      <b>${cardData.album}</b>
    </div>

    <div style="display: grid; justify-content: center; align-content: center; height: 50px; text-align: center;">
      <img style="filter: ${cardData.filter}; opacity: ${cardData.avatarOpacity}; margin-top: -4px;" src="${cardData.avatar}">
    </div>

    <div style="display: grid; align-content: center; justify-content: center; height: 50px;">
      <div class="border" style="border: 2px solid ${cardData.barBorderColor}; border-radius: 10px;
        background: ${cardData.barMissing}; overflow: hidden; width: 100px; margin: auto auto; text-align: center;">

        <div style="height: 25px; width: ${cardData.percentage}%; background: ${cardData.barColor};"></div>

        <div style="height: 25px; width: 100px; margin-top: -25px;">
          <div style="margin-left: ${cardData.missing}px; height: 100%; width: 100%; background: #A4A4A4;"></div>
        </div>

        <div class="roboto-text album-progress-text" data-count-text="${cardData.countText}" data-pct-text="${cardData.pctText}" style="display: block; color: black; width: 100px; margin-top: -25px; font-size: 12pt;">
          ${cardData.countText}
        </div>
      </div>
    </div>

  </div>
</a>
`;
    }

    function renderListRow(cardData) {
        return `
<a href="https://www.neopets.com/stamps.phtml?type=album&page_id=${cardData.key}"
   id="album-list-${cardData.key}" data-complete="${cardData.complete ? 1 : 0}" data-avatar="${cardData.hasAvatar ? 1 : 0}" data-empty="${cardData.empty ? 1 : 0}"
   style="text-decoration: none; color: inherit; display: block;">

  <div class="albumRow" style="--glow: ${cardData.glowColor}; display: flex; align-items: center; gap: 14px; box-sizing: border-box; width: 100%;
              border: 2px solid ${cardData.borderColor}; border-radius: 10px; background: ${cardData.bgColor}; padding: 5px 12px; cursor: pointer;">

    <div style="width: 50px; height: 50px; flex: none; display: flex; justify-content: center; align-items: center;">
      <img style="filter: ${cardData.filter}; opacity: ${cardData.avatarOpacity};" src="${cardData.avatar}">
    </div>

    <div class="roboto-text" style="flex: 1; font-size: 12pt; text-align: left;">
      <b>${cardData.album}</b>
    </div>

    <div class="border" style="flex: none; border: 2px solid ${cardData.barBorderColor}; border-radius: 10px;
      background: ${cardData.barMissing}; overflow: hidden; width: 220px; text-align: center;">

      <div style="height: 25px; width: ${cardData.percentage}%; background: ${cardData.barColor};"></div>

      <div style="height: 25px; width: 100%; margin-top: -25px;">
        <div style="margin-left: ${cardData.missing}%; height: 100%; width: 100%; background: #A4A4A4;"></div>
      </div>

      <div class="roboto-text album-progress-text" data-count-text="${cardData.countText}" data-pct-text="${cardData.pctText}" style="display: block; color: black; width: 100%; margin-top: -25px; font-size: 12pt;">
        ${cardData.countText}
      </div>
    </div>

  </div>
</a>
`;
    }

    function extractStampData() {
        let table = document.querySelector('table[border="1"][cellpadding="3"][cellspacing="0"]');
        if (!table) return;

        const fontLink = document.createElement('link');
        fontLink.rel = 'stylesheet';
        fontLink.href = FONT_URL;
        document.head.appendChild(fontLink);

        const styleEl = document.createElement('style');
        styleEl.textContent = `
  .roboto-text {
    font-family: "Roboto", sans-serif;
    font-optical-sizing: auto;
    font-weight: 500;
    font-style: normal;
    font-variation-settings: "wdth" 100;
  }
  #layout-view-switch svg, #progress-view-switch svg {
    display: block;
  }
  .album-hidden {
    display: none !important;
  }
  .sort-arrow {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
  }
  .albumCard, .albumRow {
    transition: all 0.3s;
  }
  .albumCard {
    z-index: 1;
  }
  .albumCard:hover {
    box-shadow: 0 0 10px 4px var(--glow);
    transform: scale(1.05);
    z-index: 10;
  }
  .albumRow:hover {
    box-shadow: 0 0 10px 3px var(--glow);
  }
  .albumCard:hover img, .albumRow:hover img {
    filter: none !important;
  }
  #album-refresh-btn {
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border: 3px solid #929292;
    border-radius: 50%;
    cursor: pointer;
    user-select: none;
    transition: background 0.2s;
  }
  #album-refresh-btn:hover {
    background: #b8b8b8;
  }
  #album-refresh-btn svg {
    display: block;
  }
  #album-refresh-btn.spinning svg {
    animation: album-spin 0.8s linear infinite;
  }
  @keyframes album-spin {
    to { transform: rotate(360deg); }
  }
`;
        document.head.appendChild(styleEl);

        let rows = Array.from(table.querySelectorAll('tr'));
        let grandTotal = 0;
        let stampData = {};

        rows.forEach((row, index) => {
            let cells = row.querySelectorAll('td');
            if (cells.length < 4) return;

            let album = cells[0].textContent.trim();
            let stamps = parseInt(cells[2].textContent.trim(), 10) || 0;
            grandTotal += stamps;
            let percentage = parseInt(cells[3].textContent.trim(), 10) || 0;

            stampData[getAlbumKey(row, index)] = { "album": album, "stamps": stamps, "percentage": percentage };
        });

        let albumDetails = '';

        loadAlbumDetails()
            .then(data => {
                albumDetails = data;

                let allStampDivs = '';
                let allListRows = '';
                let trueTotal = 0;
                let avatarsPossible = 0;
                let avatarsEarned = 0;
                let albumStats = [];

                for (let key in stampData) {
                    let album = stampData[key].album;
                    let collected = stampData[key].stamps;
                    let percentage = stampData[key].percentage;

                    if (!albumDetails[key]) {
                        console.log(
                            `Album ${key} (${album}) missing from albumDetails JSON. Using dummy data.`
                        );
                        albumDetails[key] = {
                            album: album,
                            avatar: PLACEHOLDER_AVATAR,
                            total: 0
                        };
                    }

                    let total = albumDetails[key].total;
                    let effectiveTotal = Math.max(total, collected);
                    let avatar = (effectiveTotal < 25) ? PLACEHOLDER_AVATAR : (albumDetails[key].avatar || PLACEHOLDER_AVATAR);
                    let avatarOpacity = (avatar === PLACEHOLDER_AVATAR) ? 0.5 : 1;
                    trueTotal += effectiveTotal;

                    let albumComplete = (effectiveTotal > 0 && collected >= total);

                    let hasAvatar = (effectiveTotal === 25);

                    if (hasAvatar) {
                        avatarsPossible++;
                        if (albumComplete) {
                            avatarsEarned++;
                        }
                    }

                    let countText = `${collected}/${effectiveTotal}`;
                    let true_pct = effectiveTotal > 0 ? Math.floor((collected / effectiveTotal) * 100) : 0;
                    let pctText = `${true_pct}%`;

                    let bgColor = 'url(\'https://images.neopets.com/quests/images/bg-stars-pattern.png\'), linear-gradient(#B7B7B7 0%, #e5e5e5 50%, #b7b7b7 100%)';
                    let filter = 'grayscale(1)';
                    let missing = Math.floor((effectiveTotal / 25) * 100) || 0;
                    let barColor = tierColor(true_pct);
                    let glowColor = barColor;
                    let borderColor = '#929292';
                    let barBorderColor = '#929292';
                    let barMissing = '#FEFEFE';

                    if (albumComplete && effectiveTotal >= 25) {
                        barColor = 'transparent';
                        glowColor = '#FFBF00';
                        filter = 'none';
                        countText = 'Complete!';
                        pctText = 'Complete!';
                        bgColor = 'url(\'https://images.neopets.com/quests/images/bg-stars-pattern.png\'), linear-gradient(rgb(255, 165, 0) 0%, rgb(255, 242, 133) 50%, rgb(255, 165, 0) 100%)';
                        borderColor = '#CC8400';
                        barBorderColor = 'transparent';
                        barMissing = 'transparent';
                    }

                    let cardData = {
                        key, album, avatar, percentage, missing,
                        countText, pctText, filter, avatarOpacity, hasAvatar,
                        bgColor, barColor, glowColor, borderColor, barBorderColor, barMissing,
                        complete: albumComplete, empty: effectiveTotal === 0
                    };

                    allStampDivs += renderGridCard(cardData);
                    allListRows += renderListRow(cardData);
                    albumStats.push({
                        key, id: Number(key), album,
                        ratio: effectiveTotal > 0 ? collected / effectiveTotal : 0,
                        collected, total: effectiveTotal, complete: albumComplete, hasAvatar, empty: effectiveTotal === 0
                    });
                }

                let medtext = [...document.querySelectorAll('p')].filter(p => p.textContent.includes('You have a total of'));
                if (medtext[0]) {
                    medtext[0].remove();
                }

                let overviewHeading = [...document.querySelectorAll('p')].filter(p => p.textContent.trim() === 'Overview of Collection');
                if (overviewHeading[0]) {
                    overviewHeading[0].remove();
                }

                let ads = false;
                let stampContent;
                let adDiv = document.querySelector('div[style*="position: relative; float: right; width: 160px; height: 630px;"]');
                if (adDiv) {
                    ads = true;
                    stampContent = adDiv.nextElementSibling;
                    adDiv.remove();
                }

                let total_pct = trueTotal > 0 ? Math.floor((grandTotal / trueTotal) * 100) : 0;
                let avatar_pct = avatarsPossible > 0 ? Math.floor((avatarsEarned / avatarsPossible) * 100) : 0;
                let { barColor, borderColor } = overallBarStyle(total_pct);

                let overallCountText = `${grandTotal} / ${trueTotal}`;
                let overallPctText = `${total_pct}%`;
                let avatarCountText = `${avatarsEarned} of the ${avatarsPossible} completable albums`;
                let avatarPctText = `${avatar_pct}% of the completable albums`;

                let switchStyle = 'display: inline-flex; align-items: stretch; height: 30px; box-sizing: border-box; border: 3px solid #929292; border-radius: 15px; overflow: hidden; min-height: 30px; max-height: 30px; cursor: pointer; user-select: none; font-size: 12pt; font-weight: bold;';
                let textPad = 'padding: 0 20px;';
                let sortPad = 'padding: 0 10px;';
                let optStyle = 'display: flex; align-items: center; justify-content: center; line-height: 1; padding: 0 14px; min-width: 22px; flex: 1; white-space: nowrap;';

                let finalDiv = document.createElement("div");
                finalDiv.style.cssText = 'width: 628px; margin: 0 auto;';
                finalDiv.innerHTML = `
        <div style="display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 8px; width: 628px; margin: 0 auto 8px auto;">
          <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 100%;">
            <div class="roboto-text" style="font-size: 14pt; font-weight: bold;">Overview of Collection</div>
            <div id="album-refresh-btn" title="Refresh album data">${ICON_REFRESH}</div>
          </div>
          <div style="display: grid; grid-template-columns: repeat(2, 309px); grid-auto-rows: 30px; gap: 8px 10px; justify-content: center; margin-top: 5px;">
            <div style="display: flex; gap: 10px;">
              <div class="roboto-text" id="layout-view-switch" style="${switchStyle} flex: 1;">
                <div id="layout-view-option-grid" title="Grid view" style="${optStyle}">${ICON_GRID}</div>
                <div id="layout-view-option-list" title="List view" style="${optStyle}">${ICON_LIST}</div>
              </div>
              <div class="roboto-text" id="progress-view-switch" style="${switchStyle} flex: 1;">
                <div id="progress-view-option-number" title="Show raw numbers" style="${optStyle}">${ICON_HASH}</div>
                <div id="progress-view-option-percent" title="Show percentages" style="${optStyle}">${ICON_PERCENT}</div>
              </div>
            </div>
            <div class="roboto-text" id="sort-switch" style="${switchStyle}">
              <div id="sort-option-release" title="Sort by release order (click again to reverse)" style="${optStyle} ${sortPad} position: relative;"><span>Release</span><span class="sort-arrow"></span></div>
              <div id="sort-option-alpha" title="Sort alphabetically (click again to reverse)" style="${optStyle} ${sortPad} position: relative;"><span>A-Z</span><span class="sort-arrow"></span></div>
              <div id="sort-option-progress" title="Sort by progress (click again to reverse)" style="${optStyle} ${sortPad} position: relative;"><span>Progress</span><span class="sort-arrow"></span></div>
            </div>
            <div class="roboto-text" id="progress-filter-switch" style="${switchStyle}">
              <div id="progress-filter-option-all" title="Show all albums" style="${optStyle} ${textPad}">All</div>
              <div id="progress-filter-option-incomplete" title="Show only albums that are incomplete" style="${optStyle} ${textPad}">Incomplete</div>
              <div id="progress-filter-option-complete" title="Show only albums that are complete" style="${optStyle} ${textPad}">Complete</div>
            </div>
            <div class="roboto-text" id="avatar-filter-switch" style="${switchStyle}">
              <div id="avatar-filter-option-all" title="Show all albums" style="${optStyle} ${textPad}">All</div>
              <div id="avatar-filter-option-no" title="Show only albums without an avatar" style="${optStyle} ${textPad}">No Avatar</div>
              <div id="avatar-filter-option-yes" title="Show only albums with an avatar" style="${optStyle} ${textPad}">Avatar</div>
            </div>
          </div>
        </div>
        <div style="display: grid; align-content: center; justify-content: center;
                height: 50px; width: 100%; margin-top: -5px;">
                <div class="border" id="overall-progress-bar" style="border: 3px solid ${borderColor}; border-radius: 25px;
                  background: #fefefe; overflow: hidden;
                  width: 628px; margin: auto auto; text-align: center;">
                    <div id="overall-progress-fill" style="height: 25px; width: ${total_pct}%; background: ${barColor};">
                    </div>
                  <div class="roboto-text overall-progress-text" data-count-text="${overallCountText}" data-pct-text="${overallPctText}" style="display: block; color: black; width: 100%; margin-top: -25px;
                    font-size: 14pt;">
                      <b>${overallCountText}</b>
                  </div>
                </div>
              </div>
        </div>
        <div class="roboto-text avatar-progress-text" data-count-text="${avatarCountText}" data-pct-text="${avatarPctText}" style="text-align: center; width: 628px; margin: 0 auto 0 auto; font-size: 12pt;">
          You have completed ${avatarCountText}.
        </div>
        <div id="stamps" style="display: grid; gap: 25px 40px; grid-template-columns: 125px 125px 125px 125px; justify-content: center; justify-items: center; margin: 13px auto;">
        ${allStampDivs}
        </div>
        <div id="stamps-list" style="display: none; flex-direction: column; gap: 8px; width: 628px; margin: 13px auto;">
        ${allListRows}
        </div>
        <div class="roboto-text" style="text-align: center; width: 628px; margin: 13px auto 0 auto; font-size: 9pt; font-weight: 400; color: #666;">
          This script fetches data from a gist that is updated once daily using data sourced from <a href="https://itemdb.com.br/" target="_blank">itemdb</a>.<br>As such, stamp counts may not immediately reflect the current totals.
        </div>`;
                table.replaceWith(finalDiv);

                if (ads === true && stampContent) {
                    stampContent.outerHTML = stampContent.innerHTML;
                }

                let refreshBtn = document.getElementById('album-refresh-btn');
                if (refreshBtn) {
                    refreshBtn.addEventListener('click', async () => {
                        if (refreshBtn.dataset.busy) return;
                        refreshBtn.dataset.busy = '1';
                        refreshBtn.classList.add('spinning');
                        try {
                            const response = await fetch(`${DATA_URL}?cb=${Date.now()}`, { cache: 'no-store' });
                            if (!response.ok) throw new Error('Could not retrieve data');
                            writeDataCache(await response.json());
                            window.location.reload();
                        } catch (e) {
                            refreshBtn.classList.remove('spinning');
                            delete refreshBtn.dataset.busy;
                            refreshBtn.title = 'Refresh failed, try again later';
                        }
                    });
                }

                function setSwitchState(activeEl, inactiveEl) {
                    if (!activeEl || !inactiveEl) return;
                    activeEl.style.background = '#b8b8b8';
                    inactiveEl.style.background = 'transparent';
                }

                function applyProgressView(mode) {
                    let useCount = (mode === 'number');

                    document.querySelectorAll('.album-progress-text').forEach(el => {
                        el.textContent = useCount ? el.dataset.countText : el.dataset.pctText;
                    });

                    let overallEl = document.querySelector('.overall-progress-text');
                    if (overallEl) {
                        overallEl.innerHTML = `<b>${useCount ? overallEl.dataset.countText : overallEl.dataset.pctText}</b>`;
                    }

                    let avatarEl = document.querySelector('.avatar-progress-text');
                    if (avatarEl) {
                        let value = useCount ? avatarEl.dataset.countText : avatarEl.dataset.pctText;
                        avatarEl.textContent = `You have completed ${value}.`;
                    }

                    let numberOption = document.getElementById('progress-view-option-number');
                    let percentOption = document.getElementById('progress-view-option-percent');
                    if (useCount) {
                        setSwitchState(numberOption, percentOption);
                    } else {
                        setSwitchState(percentOption, numberOption);
                    }
                }

                function applyLayoutView(mode) {
                    let isList = (mode === 'list');

                    let gridEl = document.getElementById('stamps');
                    let listEl = document.getElementById('stamps-list');
                    if (gridEl) gridEl.style.display = isList ? 'none' : 'grid';
                    if (listEl) listEl.style.display = isList ? 'flex' : 'none';

                    let gridOption = document.getElementById('layout-view-option-grid');
                    let listOption = document.getElementById('layout-view-option-list');
                    if (isList) {
                        setSwitchState(listOption, gridOption);
                    } else {
                        setSwitchState(gridOption, listOption);
                    }
                }

                let progressNumberOption = document.getElementById('progress-view-option-number');
                let progressPercentOption = document.getElementById('progress-view-option-percent');

                if (progressNumberOption) {
                    progressNumberOption.addEventListener('click', () => {
                        setSetting('progress-view', 'number');
                        applyProgressView('number');
                    });
                }
                if (progressPercentOption) {
                    progressPercentOption.addEventListener('click', () => {
                        setSetting('progress-view', 'percent');
                        applyProgressView('percent');
                    });
                }

                let layoutGridOption = document.getElementById('layout-view-option-grid');
                let layoutListOption = document.getElementById('layout-view-option-list');

                if (layoutGridOption) {
                    layoutGridOption.addEventListener('click', () => {
                        setSetting('layout-view', 'grid');
                        applyLayoutView('grid');
                    });
                }
                if (layoutListOption) {
                    layoutListOption.addEventListener('click', () => {
                        setSetting('layout-view', 'list');
                        applyLayoutView('list');
                    });
                }

                function isHidden(complete, hasAv, empty, progressFilter, avatarFilter) {
                    return (progressFilter !== 'all' && empty)
                        || (progressFilter === 'incomplete' && complete) || (progressFilter === 'complete' && !complete)
                        || (avatarFilter === 'yes' && !hasAv) || (avatarFilter === 'no' && hasAv);
                }

                function updateOverallProgress(progressFilter, avatarFilter) {
                    let shownCollected = 0;
                    let shownTotal = 0;
                    albumStats.forEach(a => {
                        if (isHidden(a.complete, a.hasAvatar, a.empty, progressFilter, avatarFilter)) return;
                        shownCollected += a.collected;
                        shownTotal += a.total;
                    });
                    let pct = shownTotal > 0 ? Math.floor((shownCollected / shownTotal) * 100) : 0;
                    let style = overallBarStyle(pct);

                    let barEl = document.getElementById('overall-progress-bar');
                    let fillEl = document.getElementById('overall-progress-fill');
                    let textEl = document.querySelector('.overall-progress-text');
                    if (!barEl || !fillEl || !textEl) return;

                    barEl.style.borderColor = style.borderColor;
                    fillEl.style.width = `${pct}%`;
                    fillEl.style.background = style.barColor;
                    textEl.dataset.countText = `${shownCollected} / ${shownTotal}`;
                    textEl.dataset.pctText = `${pct}%`;
                    applyProgressView(getSetting('progress-view'));
                }

                function applyFilters() {
                    let progressFilter = getSetting('progress-filter');
                    let avatarFilter = getSetting('avatar-filter');

                    document.querySelectorAll('[data-complete]').forEach(el => {
                        let complete = el.dataset.complete === '1';
                        let hasAv = el.dataset.avatar === '1';
                        let empty = el.dataset.empty === '1';
                        el.classList.toggle('album-hidden', isHidden(complete, hasAv, empty, progressFilter, avatarFilter));
                    });

                    updateOverallProgress(progressFilter, avatarFilter);

                    [['progress-filter-option-', ['all', 'incomplete', 'complete'], progressFilter],
                     ['avatar-filter-option-', ['all', 'yes', 'no'], avatarFilter]].forEach(([prefix, modes, current]) => {
                        modes.forEach(m => {
                            let opt = document.getElementById(prefix + m);
                            if (opt) opt.style.background = (m === current) ? '#b8b8b8' : 'transparent';
                        });
                    });
                }

                ['all', 'incomplete', 'complete'].forEach(m => {
                    let opt = document.getElementById(`progress-filter-option-${m}`);
                    if (opt) {
                        opt.addEventListener('click', () => {
                            setSetting('progress-filter', m);
                            applyFilters();
                        });
                    }
                });

                ['all', 'yes', 'no'].forEach(m => {
                    let opt = document.getElementById(`avatar-filter-option-${m}`);
                    if (opt) {
                        opt.addEventListener('click', () => {
                            setSetting('avatar-filter', m);
                            applyFilters();
                        });
                    }
                });

                const SORT_LABELS = { release: 'Release', alpha: 'A-Z', progress: 'Progress' };

                function applySort() {
                    let by = SORT_LABELS[getSetting('sort-by')] ? getSetting('sort-by') : 'release';
                    let reversed = getSetting('sort-dir') === 'reversed';
                    let byRelease = (a, b) => a.id - b.id;
                    let comparators = {
                        release: byRelease,
                        alpha: (a, b) => a.album.localeCompare(b.album, undefined, { sensitivity: 'base', numeric: true }) || byRelease(a, b),
                        progress: (a, b) => (b.ratio - a.ratio) || (b.total - a.total) || byRelease(a, b)
                    };
                    let sorted = [...albumStats].sort(comparators[by]);
                    if (reversed) sorted.reverse();

                    let gridEl = document.getElementById('stamps');
                    let listEl = document.getElementById('stamps-list');
                    sorted.forEach(a => {
                        let gridItem = document.getElementById(`album-${a.key}`);
                        if (gridItem && gridEl) gridEl.appendChild(gridItem);
                        let listItem = document.getElementById(`album-list-${a.key}`);
                        if (listItem && listEl) listEl.appendChild(listItem);
                    });

                    Object.keys(SORT_LABELS).forEach(m => {
                        let opt = document.getElementById(`sort-option-${m}`);
                        if (!opt) return;
                        let active = (m === by);
                        let arrowEl = opt.querySelector('.sort-arrow');
                        if (arrowEl) arrowEl.textContent = active ? (reversed ? '\u2191' : '\u2193') : '';
                        opt.style.background = active ? '#b8b8b8' : 'transparent';
                    });
                }

                Object.keys(SORT_LABELS).forEach(m => {
                    let opt = document.getElementById(`sort-option-${m}`);
                    if (opt) {
                        opt.addEventListener('click', () => {
                            if (getSetting('sort-by') === m) {
                                setSetting('sort-dir', getSetting('sort-dir') === 'reversed' ? 'default' : 'reversed');
                            } else {
                                setSetting('sort-by', m);
                                setSetting('sort-dir', 'default');
                            }
                            applySort();
                        });
                    }
                });

                applyProgressView(getSetting('progress-view'));
                applyLayoutView(getSetting('layout-view'));
                applySort();
                applyFilters();
            })
            .catch(error => {
                console.error("Request Failed: ", error);

                if (table.isConnected && !document.getElementById('album-overview-error')) {
                    const note = document.createElement('div');
                    note.id = 'album-overview-error';
                    note.className = 'roboto-text';
                    note.style.cssText = 'text-align: center; margin: 8px auto; padding: 6px 12px; width: fit-content; border: 2px solid #FF6F6F; border-radius: 10px; background: #FFF0F0; font-size: 11pt;';
                    note.textContent = 'Album Overview: could not load album data. Showing the default table.';
                    table.insertAdjacentHTML('beforebegin', note.outerHTML);
                }
            });
    }

    if (window.location.href.includes("/stamps.phtml?type=progress")) {
        if (document.readyState === 'complete') {
            extractStampData();
        } else {
            window.addEventListener('load', extractStampData);
        }
    }
})();
