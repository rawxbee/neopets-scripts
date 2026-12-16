// ==UserScript==
// @name         Neopets: HTML Lutari Talisman
// @author       rawbeee
// @version      1.0.7
// @description  Displays Lutari Talisman in HTML with details about benefits and beads.
// @match        *://www.neopets.com/mobile/yourtali.phtml
// @icon         https://images.neopets.com/themes/h5/altadorcup/images/settings-icon.png
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';

    let originalBenefitsHTML = '';

    const ASSET_BASE = 'https://cdn.jsdelivr.net/gh/rawxbee/neopets-scripts@main/assets/';
    const TALISMAN_BG = ASSET_BASE + 'lutariTalisman.png';
    const BEAD_SPRITE = ASSET_BASE + 'bead_sprite_sheet.png';
    const INFO_BG = ASSET_BASE + 'infoBackground.png';

    const SPRITE = { cellW: 53, cellH: 56, sheetW: 265, sheetH: 224, scale: 0.5 };
    const SPRITE_ROWS = { yellow: 0, red: 1, green: 2, blue: 3 };
    const SPRITE_COLS = { tongi: 0, oranu: 1, ranaka: 2, matu: 3, urapa: 4 };

    const beadDescriptions = {
        'yellow': 'Some people say this bead brings you speed. Others say it could spell your doom. Do you really want to find out whos right?',
        'blue': 'Some people say this bead brings you diplomacy. Others say it could spell your doom. Do you really want to find out whos right?',
        'red': 'Some people say this bead brings you strength. Others say it could spell your doom. Do you really want to find out whos right?',
        'green': 'Some people say this bead brings you good luck. Others say it could spell your doom. Do you really want to find out whos right?'
    };

    const beadImageURLs = {
        'blue': {
            'matu': 'https://images.neopets.com/items/lutari_bead_20.gif',
            'oranu': 'https://images.neopets.com/items/lutari_bead_19.gif',
            'ranaka': 'https://images.neopets.com/items/lutari_bead_17.gif',
            'tongi': 'https://images.neopets.com/items/lutari_bead_16.gif',
            'urapa': 'https://images.neopets.com/items/lutari_bead_18.gif'
        },
        'green': {
            'matu': 'https://images.neopets.com/items/lutari_bead_15.gif',
            'oranu': 'https://images.neopets.com/items/lutari_bead_14.gif',
            'ranaka': 'https://images.neopets.com/items/lutari_bead_12.gif',
            'tongi': 'https://images.neopets.com/items/lutari_bead_11.gif',
            'urapa': 'https://images.neopets.com/items/lutari_bead_13.gif'
        },
        'red': {
            'matu': 'https://images.neopets.com/items/lutari_bead_5.gif',
            'oranu': 'https://images.neopets.com/items/lutari_bead_4.gif',
            'ranaka': 'https://images.neopets.com/items/lutari_bead_2.gif',
            'tongi': 'https://images.neopets.com/items/lutari_bead_1.gif',
            'urapa': 'https://images.neopets.com/items/lutari_bead_3.gif'
        },
        'yellow': {
            'matu': 'https://images.neopets.com/items/lutari_bead_10.gif',
            'oranu': 'https://images.neopets.com/items/lutari_bead_9.gif',
            'ranaka': 'https://images.neopets.com/items/lutari_bead_7.gif',
            'tongi': 'https://images.neopets.com/items/lutari_bead_6.gif',
            'urapa': 'https://images.neopets.com/items/lutari_bead_8.gif'
        }
    };

    function countNonZeroBeads(beadSet) {
        return (beadSet || []).filter(bead => bead !== 0).length;
    }

    function isPremiumUser() {
        return document.getElementById('ssw__2020') !== null;
    }

    function addTooltipStyle() {
        if (document.getElementById('lutariTooltipStyle')) return;
        const style = document.createElement('style');
        style.id = 'lutariTooltipStyle';
        style.textContent = `
            .tooltip {
                position: relative;
                display: inline-block;
                border-bottom: 1px dashed #fff;
                cursor: help;
            }

            .tooltip .tooltiptext {
                visibility: hidden;
                width: 250px;
                background-color: #333;
                color: #fff;
                text-align: center;
                border-radius: 6px;
                padding: 5px;
                position: absolute;
                z-index: 1;
                bottom: 125%;
                left: 50%;
                transform: translateX(-50%);
                opacity: 0;
                transition: opacity 0.3s;
                font-size: 12px;
                box-shadow: 0 3px 10px rgba(0, 0, 0, 0.5);
                border: 1px solid #fff;
            }

            .tooltip .tooltiptext::after {
                content: "";
                position: absolute;
                top: 100%;
                left: 50%;
                margin-left: -5px;
                border-width: 5px;
                border-style: solid;
                border-color: #333 transparent transparent transparent;
            }

            .tooltip:hover .tooltiptext {
                visibility: visible;
                opacity: 1;
            }

            .tooltip-table {
                width: 100%;
                border-collapse: collapse;
                color: white;
                margin-top: 0px;
            }

            .tooltip-table th, .tooltip-table td {
                padding: 3px;
                text-align: center;
                border: 1px solid #555;
            }

            .tooltip-table th {
                background-color: #444;
            }

            .tooltip-table tr:nth-child(even) {
                background-color: #3a3a3a;
            }
        `;
        document.head.appendChild(style);
    }

    function createTooltip(type, content) {
        let tooltipContent = '';

        if (type === 'red') {
            tooltipContent = `
                <table class="tooltip-table">
                    <tr>
                        <th>Beads</th>
                        <th>Discount</th>
                    </tr>
                    <tr>
                        <td>1/5</td>
                        <td>2%</td>
                    </tr>
                    <tr>
                        <td>2/5</td>
                        <td>4%</td>
                    </tr>
                    <tr>
                        <td>3/5</td>
                        <td>6%</td>
                    </tr>
                    <tr>
                        <td>4/5</td>
                        <td>8%</td>
                    </tr>
                    <tr>
                        <td>5/5</td>
                        <td>10%</td>
                    </tr>
                </table>
            `;
        } else if (type === 'green') {
            tooltipContent = `
                <table class="tooltip-table">
                    <tr>
                        <th>Beads</th>
                        <th>Bonus</th>
                    </tr>
                    <tr>
                        <td>1/5</td>
                        <td>10%</td>
                    </tr>
                    <tr>
                        <td>2/5</td>
                        <td>25%</td>
                    </tr>
                    <tr>
                        <td>3/5</td>
                        <td>50%</td>
                    </tr>
                    <tr>
                        <td>4/5</td>
                        <td>75%</td>
                    </tr>
                    <tr>
                        <td>5/5</td>
                        <td>100%</td>
                    </tr>
                </table>
            `;
        }

        return `
            <span class="tooltip">${content}
                <span class="tooltiptext">
                    ${tooltipContent}
                </span>
            </span>
        `;
    }

    function openSSW(itemName) {
        const ssw = document.getElementById('ssw__2020');
        if (!ssw) return;

        if (getComputedStyle(ssw).display === 'none' && typeof window.toggleSSW__2020 === 'function') {
            window.toggleSSW__2020();
        }

        const searchPanel = document.getElementById('ssw-tabs-1');
        const resultsPanel = document.getElementById('ssw-tabs-2');
        if (searchPanel) searchPanel.classList.remove('ssw-hide');
        if (resultsPanel) resultsPanel.classList.add('ssw-hide');

        const searchInput = document.getElementById('searchstr');
        if (searchInput) {
            searchInput.value = itemName;
            searchInput.focus();
        }
    }

    function init() {
        const stage = document.getElementById('lutaritaliStage');
        if (!stage) {
            console.warn("#lutaritaliStage not found.");
            return;
        }

        let xmlStr = null;
        try {
            const config = JSON.parse(stage.dataset.config);
            xmlStr = config && config.parameters && config.parameters.XML_str;
        } catch (e) {
            console.warn("Could not parse #lutaritaliStage data-config.", e);
        }

        if (!xmlStr) {
            console.warn("XML_str missing from #lutaritaliStage data-config.");
            return;
        }

        parseBeadSets(xmlStr);
    }

    function parseBeadSets(xmlStr) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlStr, "application/xml");

        const beadSetVars = {};
        const beadSetNodes = xmlDoc.querySelectorAll("member > name");

        beadSetNodes.forEach((nameNode) => {
            const name = nameNode.textContent.trim();
            if (name.startsWith("beadSet")) {
                const values = [];
                const dataNodes = nameNode.parentElement.querySelectorAll("array > data > value > int");
                dataNodes.forEach(intNode => {
                    values.push(parseInt(intNode.textContent));
                });
                beadSetVars[name.replace(" ", "")] = values;
            }
        });

        const { beadSet1, beadSet2, beadSet3, beadSet4 } = beadSetVars;

        if (!beadSet1 || !beadSet2 || !beadSet3 || !beadSet4) {
            console.warn("Bead sets missing from XML.");
            return;
        }

        renderTalisman(beadSet1, beadSet2, beadSet3, beadSet4);

        const yellowBeadsCount = countNonZeroBeads(beadSet1);
        const redBeadsCount = countNonZeroBeads(beadSet2);
        const greenBeadsCount = countNonZeroBeads(beadSet3);
        const blueBeadsCount = countNonZeroBeads(beadSet4);

        createInfoBox(yellowBeadsCount, redBeadsCount, greenBeadsCount, blueBeadsCount);

        addTooltipStyle();
    }

    function guardStage(stage, container) {
        const observer = new MutationObserver(() => {
            observer.disconnect();
            Array.from(stage.childNodes).forEach(node => {
                if (node !== container) node.remove();
            });
            if (!stage.contains(container)) stage.appendChild(container);
            observer.observe(stage, { childList: true });
        });
        observer.observe(stage, { childList: true });
    }

    function renderTalisman(beadSet1, beadSet2, beadSet3, beadSet4) {
        const container = document.createElement("div");
        container.style.position = "relative";
        container.style.width = "610px";
        container.style.height = "613px";
        container.style.backgroundImage = `url('${TALISMAN_BG}')`;
        container.style.backgroundSize = "cover";
        container.style.margin = "20px auto";

        const isPremium = isPremiumUser();

        const sets = [
            { name: 'yellow', beads: beadSet1, color: 'yellow', positions: [[367,93],[299,161],[333,127],[299,93],[367,161]] },
            { name: 'red', beads: beadSet2, color: 'red', positions: [[251,208],[183,276],[217,242],[183,208],[251,276]] },
            { name: 'green', beads: beadSet3, color: 'green', positions: [[367,208],[299,276],[333,242],[299,208],[367,276]] },
            { name: 'blue', beads: beadSet4, color: 'blue', positions: [[251,93],[183,161],[217,127],[183,93],[251,161]] }
        ];

        const beadNames = ['tongi', 'oranu', 'ranaka', 'matu', 'urapa'];

        sets.forEach(set => {
            set.positions.forEach((pos, i) => {
                let value = set.beads.find(v => {
                    if (set.name === 'red') {
                        if (i === 0) return v === 4;
                        if (i === 3) return v === 1;
                    }
                    return v === i + 1;
                }) || 0;

                const beadType = beadNames[i];

                const label = `${set.color.charAt(0).toUpperCase() + set.color.slice(1)} ${beadType.charAt(0).toUpperCase() + beadType.slice(1)} Bead`;
                const w = SPRITE.cellW * SPRITE.scale;
                const h = SPRITE.cellH * SPRITE.scale;
                const bgX = -SPRITE_COLS[beadType] * w;
                const bgY = -SPRITE_ROWS[set.color] * h;

                const beadImg = document.createElement("div");
                beadImg.alt = label;
                beadImg.title = label;
                beadImg.style.position = "absolute";
                beadImg.style.width = `${w}px`;
                beadImg.style.height = `${h}px`;
                beadImg.style.left = `${pos[0] - w / 2}px`;
                beadImg.style.top = `${pos[1] - h / 2}px`;
                beadImg.style.backgroundImage = `url('${BEAD_SPRITE}')`;
                beadImg.style.backgroundSize = `${SPRITE.sheetW * SPRITE.scale}px ${SPRITE.sheetH * SPRITE.scale}px`;
                beadImg.style.backgroundPosition = `${bgX}px ${bgY}px`;
                beadImg.style.backgroundRepeat = "no-repeat";
                beadImg.style.cursor = "pointer";

                if (!value) {
                    beadImg.style.filter = "grayscale(100%)";
                }

                beadImg.addEventListener('click', function() {
                    showBeadInfo(beadImg.alt, beadType, set.color, beadImg.style.filter);
                });

                if (isPremium) {
                    beadImg.addEventListener('dblclick', function(e) {
                        e.preventDefault();
                        openSSW(label);
                    });
                }

                container.appendChild(beadImg);
            });
        });

        const target = document.getElementById('lutaritaliStage');
        if (target) {
            target.innerHTML = '';
            target.style.backgroundColor = "transparent";
            target.style.display = "block";
            target.style.width = "auto";
            target.style.height = "auto";
            target.style.minHeight = "0";
            target.style.maxWidth = "none";
            target.style.aspectRatio = "auto";
            target.appendChild(container);
            target.classList.add("HTML_Talisman");
            guardStage(target, container);
        } else {
            console.warn("#lutaritaliStage element not found.");
        }
    }

    function createInfoBox(yellowCount, redCount, greenCount, blueCount) {
        let redBenefit = 0;
        if (redCount === 1) redBenefit = 2;
        if (redCount === 2) redBenefit = 4;
        if (redCount === 3) redBenefit = 6;
        if (redCount === 4) redBenefit = 8;
        if (redCount === 5) redBenefit = 10;

        let greenBenefit = 0;
        if (greenCount === 1) greenBenefit = 10;
        if (greenCount === 2) greenBenefit = 25;
        if (greenCount === 3) greenBenefit = 50;
        if (greenCount === 4) greenBenefit = 75;
        if (greenCount === 5) greenBenefit = 100;

        const yellowMessage = yellowCount === 0 ? "You have none, but the effects are unknown anyway!" : `It is unknown if Yellow beads have an effect.`;

        const redMessage = redCount === 0
            ? `Occasional ${createTooltip('red', '0%')} discount in Neopian Shops (not user shops).`
            : `Occasional ${createTooltip('red', redBenefit + '%')} discount in Neopian Shops (not user shops).`;

        const greenMessage = greenCount === 0
            ? `Occasional ${createTooltip('green', '0%')} bonus to NP earned from flash games.`
            : `Occasional ${createTooltip('green', greenBenefit + '%')} bonus to NP earned from flash games.`;

        const blueMessage = blueCount === 0 ? "You have none, but the effects are unknown anyway!" : `It is unknown if Blue beads have an effect.`;

        const beadInfoContent = `
            <h3 style="margin-top: 5px; margin-bottom: 5px;">Current Benefits</h3>
            <div style="display: grid; grid-template-columns: max-content 1fr; row-gap: 8px; column-gap: 10px; align-items: center; padding: 10px;">
                <span style="background: #3a2fcc91; padding: 3px; border-radius: 5px;">Blue:</span>
                <span style="text-align: left;">${blueMessage}</span>

                <span style="background: #ffcc0091; padding: 3px; border-radius: 5px;">Yellow:</span>
                <span style="text-align: left;">${yellowMessage}</span>

                <span style="background: #99000091; padding: 3px; border-radius: 5px;">Red:</span>
                <span style="text-align: left;">${redMessage}</span>

                <span style="background: #33990091; padding: 3px; border-radius: 5px;">Green:</span>
                <span style="text-align: left;">${greenMessage}</span>
            </div>
        `;

        const beadInfo = `
            <div id="infoBox" style="width:660px; height: 180px; margin: 0 auto; border: 2px solid black; border-radius: 8px; position: relative; background: url('${INFO_BG}') no-repeat; background-size: cover; background-position: top;">
                <img id="infoLutari" src="https://images.neopets.com/randomevents/images/lutari_headdress.png" style="position: absolute; left: -11px; top: 40px;">
                <div id="beadInfo" style="width: 500px; height: 160px; border-radius: 8px; position: absolute;left: 150px; top: 10px; background: rgba(0, 0, 0, 0.8); color: white; font-weight: 600;">
                    ${beadInfoContent}
                </div>
            </div>
        `;

        const target = document.querySelector('.HTML_Talisman');
        if (target) {
            const existing = document.getElementById('infoBox');
            if (existing) existing.remove();

            target.insertAdjacentHTML('beforebegin', beadInfo);

            originalBenefitsHTML = beadInfoContent;

            document.getElementById('infoLutari').addEventListener('click', function() {
                document.getElementById('beadInfo').innerHTML = originalBenefitsHTML;
                this.style.filter = '';
                this.style.cursor = '';
            });
        } else {
            console.warn(".HTML_Talisman element not found.");
        }
    }

    function showBeadInfo(beadName, beadType, color, status) {
        const beadFullName = `${color.charAt(0).toUpperCase() + color.slice(1)} ${beadType.charAt(0).toUpperCase() + beadType.slice(1)} Bead`;
        const description = beadDescriptions[color.toLowerCase()];
        const imageUrl = beadImageURLs[color.toLowerCase()][beadType.toLowerCase()];
        const collected = status === 'grayscale(100%)' ? '30px' : '0px';
        const collectedAlt = collected === '30px' ? 'Not Collected' : 'Collected';

        const isPremium = isPremiumUser();

        const sswButtonHTML = isPremium ?
            `<img id="sswIcon" width="35px" src="http://images.neopets.com/premium/shopwizard/ssw-icon.svg" style="cursor: pointer;" data-itemname="${beadFullName}">` :
            '';

        const beadInfoHTML = `
            <img src="${imageUrl}" style="position: absolute; left: 20px; top: 40px; border-radius: 8px; border: 2px solid black;">
            <div alt="${collectedAlt}" title="${collectedAlt}" style="background: url('https://images.neopets.com/charity/toydrive/item_states.png') white;position: absolute;left: 45px;top: 105px;width: 30px;height: 30px;background-position-x: ${collected};border-radius: 8px;border: 2px solid black;"></div>
            <div style="width: 360px; position: absolute;left: 120px; top: 6px;">
                <h3>${beadFullName}</h3>
                ${description}
                <div id="beadDetails" style="margin-top: 10px;">
                    ${sswButtonHTML}
                    <a target="_blank" href="http://www.neopets.com/shops/wizard.phtml?string=${encodeURIComponent(beadFullName)}">
                        <img src="http://images.neopets.com/themes/h5/basic/images/shopwizard-icon.png" width="35px">
                    </a>
                    <a target="_blank" href="http://www.neopets.com/island/tradingpost.phtml?type=browse&criteria=item_exact&search_string=${encodeURIComponent(beadFullName)}">
                        <img src="http://images.neopets.com/themes/h5/basic/images/tradingpost-icon.png" width="35px">
                    </a>
                    <a target="_blank" href="http://www.neopets.com/genie.phtml?type=process_genie&criteria=exact&auctiongenie=${encodeURIComponent(beadFullName)}">
                        <img src="http://images.neopets.com/themes/h5/basic/images/auction-icon.png" width="35px">
                    </a>
                    <a target="_blank" href="http://www.neopets.com/safetydeposit.phtml?obj_name=${encodeURIComponent(beadFullName)}&category=0">
                        <img src="https://images.neopets.com/themes/h5/basic/images/v3/safetydeposit-icon.svg" width="35px">
                    </a>
                    <a target="_blank" href="https://itemdb.com.br/item/${color.toLowerCase()}-${beadType.toLowerCase()}-bead">
                        <img src="https://itemdb.com.br/logo_icon.svg" height="35px">
                    </a>
                </div>
            </div>
        `;

        const beadInfoDiv = document.getElementById('beadInfo');
        if (beadInfoDiv) {
            beadInfoDiv.innerHTML = beadInfoHTML;

            const lutariImage = document.getElementById('infoLutari');
            if (lutariImage) {
                lutariImage.style.filter = 'drop-shadow(2px 4px 6px white)';
                lutariImage.style.cursor = 'pointer';
            }

            const sswIcon = document.getElementById('sswIcon');
            if (sswIcon) {
                sswIcon.addEventListener('click', function() {
                    const itemName = this.getAttribute('data-itemname');
                    openSSW(itemName);
                });
            }
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
