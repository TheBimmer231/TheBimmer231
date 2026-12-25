(function () {
  if (window.__bimbleStaticGalleryLoaded) return;
  window.__bimbleStaticGalleryLoaded = true;

  var BASE = 'https://thebimmer231.github.io/TheBimmer231/static_gallery/';
  var ITEMS = [
    { file: '06_hedgy_office_banner_2x.png', title: 'Hedgy Office Banner', w: 1532, h: 500 },
    { file: '02_industrial_crt_hud_3x.png', title: 'Industrial CRT HUD Panel', w: 387, h: 1617 },
    { file: '04_armored_military_trains_1x.png', title: 'Armored Military Trains', w: 879, h: 313 },
    { file: '03_dead_trees_foliage_set_3x.png', title: 'Gnarled Dead Trees (3 Variants)', w: 1563, h: 639 },
    { file: '05_modern_battle_tanks_3x.png', title: 'Modern Main Battle Tanks', w: 504, h: 1200 },
    { file: '08_gothic_throne_room_1x.png', title: 'Gothic Throne Room', w: 1398, h: 1570 },
    { file: '09_scifi_crates_lockers_and_furniture_5x.png', title: 'Sci-Fi Crates, Lockers & Furniture', w: 1440, h: 1520 },
    { file: '07_dark_fantasy_ensemble_2x.png', title: 'Dark-Fantasy Character & Creature Ensemble', w: 1728, h: 1536 },
    { file: '01_dithered_monochrome_portrait_6x.png', title: 'Dithered Monochrome Portrait', w: 768, h: 768 }
  ];

  var GAP = 10;
  var styleEl = null;
  var galleryEl = null;
  var cardEls = [];
  var ro = null;
  var modalEl = null;
  var modalImg = null;
  var modalCaption = null;
  var activeIdx = 0;

  function injectStyles() {
    if (document.getElementById('static-tetris-style')) return;
    styleEl = document.createElement('style');
    styleEl.id = 'static-tetris-style';
    styleEl.textContent = [
      '#spritesheets-section #gallery02,',
      '#spritesheets-section #gallery03,',
      '#spritesheets-section #gallery01,',
      '#spritesheets-section #merged-bg-title,',
      '#spritesheets-section #merged-gui-title,',
      '#spritesheets-section #text29,',
      '#spritesheets-section #text30 { display: none !important; }',
      '#static-tetris-gallery {',
      '  position: relative;',
      '  width: 100%;',
      '  max-width: 1000px;',
      '  margin: 0 auto 2rem auto;',
      '  box-sizing: border-box;',
      '  z-index: 25;',
      '}',
      '#static-tetris-gallery .stg-card {',
      '  position: absolute;',
      '  margin: 0;',
      '  padding: 0;',
      '  border: 3px solid #FFFFFF;',
      '  background: rgba(0, 0, 0, 0.55);',
      '  box-sizing: border-box;',
      '  cursor: pointer;',
      '  overflow: hidden;',
      '  z-index: 25;',
      '  transition: border-color 0.2s ease;',
      '  opacity: 1 !important;',
      '  visibility: visible !important;',
      '  transform: none !important;',
      '  filter: none !important;',
      '  animation: none !important;',
      '}',
      '#static-tetris-gallery .stg-card:hover,',
      '#static-tetris-gallery .stg-card:focus-visible {',
      '  border-color: #DCFF00;',
      '  outline: none;',
      '}',
      '#static-tetris-gallery .stg-card img {',
      '  display: block;',
      '  width: 100%;',
      '  height: 100%;',
      '  object-fit: contain;',
      '  image-rendering: pixelated;',
      '  image-rendering: crisp-edges;',
      '  margin: 0;',
      '  padding: 0;',
      '  border: 0;',
      '  opacity: 1 !important;',
      '  visibility: visible !important;',
      '  transform: none !important;',
      '  filter: none !important;',
      '  animation: none !important;',
      '}',
      '#stg-modal {',
      '  position: fixed;',
      '  inset: 0;',
      '  z-index: 99999;',
      '  display: none;',
      '  flex-direction: column;',
      '  align-items: center;',
      '  justify-content: center;',
      '  gap: 12px;',
      '  padding: 20px;',
      '  box-sizing: border-box;',
      '  background: rgba(2, 4, 1, 0.94);',
      '}',
      '#stg-modal.open { display: flex; }',
      '#stg-modal-img {',
      '  max-width: 92vw;',
      '  max-height: 80vh;',
      '  width: auto;',
      '  height: auto;',
      '  object-fit: contain;',
      '  border: 3px solid #DCFF00;',
      '  background: rgba(0, 0, 0, 0.65);',
      '  image-rendering: pixelated;',
      '  image-rendering: crisp-edges;',
      '}',
      '#stg-modal-bar {',
      '  display: flex;',
      '  flex-wrap: wrap;',
      '  align-items: center;',
      '  justify-content: center;',
      '  gap: 10px;',
      '  max-width: 92vw;',
      '}',
      '#stg-modal-caption {',
      '  font-family: "Press Start 2P", monospace;',
      '  font-size: 11px;',
      '  color: #DCFF00;',
      '  letter-spacing: 0.04em;',
      '  text-align: center;',
      '}',
      '.stg-mbtn {',
      '  font-family: "Press Start 2P", monospace;',
      '  font-size: 10px;',
      '  color: #FFFFFF;',
      '  background: #0a1004;',
      '  border: 2px solid #FFFFFF;',
      '  padding: 8px 14px;',
      '  cursor: pointer;',
      '  text-transform: uppercase;',
      '}',
      '.stg-mbtn:hover { border-color: #DCFF00; color: #DCFF00; }'
    ].join('\n');
    document.head.appendChild(styleEl);
  }

  function ensureModal() {
    if (modalEl) return;
    modalEl = document.createElement('div');
    modalEl.id = 'stg-modal';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');

    modalImg = document.createElement('img');
    modalImg.id = 'stg-modal-img';
    modalImg.alt = '';

    modalCaption = document.createElement('div');
    modalCaption.id = 'stg-modal-caption';

    var bar = document.createElement('div');
    bar.id = 'stg-modal-bar';

    var prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'stg-mbtn';
    prevBtn.textContent = 'PREV';
    prevBtn.addEventListener('click', function (e) { e.stopPropagation(); showModal(activeIdx - 1); });

    var nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'stg-mbtn';
    nextBtn.textContent = 'NEXT';
    nextBtn.addEventListener('click', function (e) { e.stopPropagation(); showModal(activeIdx + 1); });

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'stg-mbtn';
    closeBtn.textContent = 'CLOSE';
    closeBtn.addEventListener('click', function (e) { e.stopPropagation(); closeModal(); });

    bar.appendChild(prevBtn);
    bar.appendChild(nextBtn);
    bar.appendChild(closeBtn);
    modalEl.appendChild(modalImg);
    modalEl.appendChild(modalCaption);
    modalEl.appendChild(bar);
    modalEl.addEventListener('click', function (e) { if (e.target === modalEl) closeModal(); });
    document.body.appendChild(modalEl);

    document.addEventListener('keydown', function (e) {
      if (!modalEl || !modalEl.classList.contains('open')) return;
      if (e.key === 'Escape') closeModal();
      else if (e.key === 'ArrowLeft') showModal(activeIdx - 1);
      else if (e.key === 'ArrowRight') showModal(activeIdx + 1);
    });
  }

  function showModal(idx) {
    ensureModal();
    activeIdx = (idx + ITEMS.length) % ITEMS.length;
    var item = ITEMS[activeIdx];
    modalImg.src = BASE + item.file;
    modalImg.alt = item.title;
    modalCaption.textContent = (activeIdx + 1) + '/' + ITEMS.length + ' — ' + item.title.toUpperCase();
    modalEl.classList.add('open');
  }

  function closeModal() {
    if (modalEl) modalEl.classList.remove('open');
  }

  function layout() {
    if (!galleryEl) return;
    var width = galleryEl.clientWidth || galleryEl.getBoundingClientRect().width;
    if (!width || width < 10) return;

    var cols = width >= 720 ? 3 : (width >= 440 ? 2 : 1);
    var colW = (width - GAP * (cols - 1)) / cols;
    var colHeights = [];
    for (var k = 0; k < cols; k++) colHeights.push(0);

    for (var i = 0; i < ITEMS.length; i++) {
      var item = ITEMS[i];
      var card = cardEls[i];
      if (!card) continue;

      var aspect = item.w / item.h;
      var span = aspect >= 2.1 ? Math.min(2, cols) : 1;
      var cardW = colW * span + GAP * (span - 1);
      var cardH = Math.round(cardW / aspect);
      if (aspect < 0.35) {
        cardH = Math.min(cardH, Math.round(colW * 2.35));
      }

      var bestCol = 0;
      var bestTop = Infinity;
      for (var c = 0; c <= cols - span; c++) {
        var top = 0;
        for (var s = 0; s < span; s++) {
          if (colHeights[c + s] > top) top = colHeights[c + s];
        }
        if (top < bestTop) {
          bestTop = top;
          bestCol = c;
        }
      }

      var left = Math.round(bestCol * (colW + GAP));
      var wPx = Math.round(cardW);
      var topPx = Math.round(bestTop);
      card.style.left = left + 'px';
      card.style.top = topPx + 'px';
      card.style.width = wPx + 'px';
      card.style.height = cardH + 'px';

      for (var u = 0; u < span; u++) {
        colHeights[bestCol + u] = topPx + cardH + GAP;
      }
    }

    var maxH = 0;
    for (var h = 0; h < colHeights.length; h++) {
      if (colHeights[h] > maxH) maxH = colHeights[h];
    }
    galleryEl.style.height = Math.max(0, maxH - GAP) + 'px';
  }

  function mount() {
    injectStyles();
    var ss = document.getElementById('spritesheets-section');
    if (!ss) return false;

    var title = document.getElementById('text28');
    if (title) title.textContent = 'IMAGE GALLERY';

    var btnBar = document.getElementById('buttons03');
    if (btnBar) {
      var nextLink = btnBar.querySelector('a[href="#backgrounds"]');
      if (nextLink && nextLink.parentNode) nextLink.parentNode.style.display = 'none';
    }

    if (!document.getElementById('static-tetris-gallery')) {
      galleryEl = document.createElement('div');
      galleryEl.id = 'static-tetris-gallery';
      cardEls = [];

      for (var i = 0; i < ITEMS.length; i++) {
        (function (idx, item) {
          var card = document.createElement('div');
          card.className = 'stg-card';
          card.tabIndex = 0;
          card.setAttribute('role', 'button');
          card.setAttribute('aria-label', item.title);

          var img = document.createElement('img');
          img.src = BASE + item.file;
          img.alt = item.title;
          img.title = item.title;
          img.width = item.w;
          img.height = item.h;
          img.decoding = 'async';

          card.appendChild(img);
          card.addEventListener('click', function () { showModal(idx); });
          card.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showModal(idx); }
          });

          galleryEl.appendChild(card);
          cardEls.push(card);
        })(i, ITEMS[i]);
      }

      var anchor = document.getElementById('divider21') || btnBar;
      if (anchor && anchor.parentNode === ss) ss.insertBefore(galleryEl, anchor);
      else ss.appendChild(galleryEl);
    } else {
      galleryEl = document.getElementById('static-tetris-gallery');
      cardEls = Array.prototype.slice.call(galleryEl.querySelectorAll('.stg-card'));
    }

    if (typeof ResizeObserver !== 'undefined' && !ro && galleryEl) {
      ro = new ResizeObserver(function () { layout(); });
      ro.observe(galleryEl);
    }
    layout();
    return true;
  }

  window.bimbleLayoutStaticGallery = function () {
    if (!galleryEl) mount();
    layout();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
  window.addEventListener('resize', layout);
  window.addEventListener('hashchange', function () {
    if (location.hash === '#spritesheets') setTimeout(window.bimbleLayoutStaticGallery, 40);
  });
  window.addEventListener('load', window.bimbleLayoutStaticGallery);
})();
