const pages = Array.from(document.querySelectorAll("[data-page]"));
const pageLinks = Array.from(document.querySelectorAll("[data-page-link]"));
const portfolioPages = Array.from(document.querySelectorAll("[data-portfolio-page]"));
const portfolioControllers = new Map();

function setupOptionalImage(image) {
  const container = image.parentElement;

  function markMissing() {
    image.hidden = true;
    container.classList.add("is-missing");
  }

  function markLoaded() {
    image.hidden = false;
    container.classList.remove("is-missing");
  }

  image.addEventListener("error", markMissing);
  image.addEventListener("load", markLoaded);

  if (image.complete) {
    if (image.naturalWidth > 0) {
      markLoaded();
    } else {
      markMissing();
    }
  }
}

document.querySelectorAll("[data-optional-image]").forEach(setupOptionalImage);

portfolioPages.forEach((page) => {
  const projectCards = Array.from(page.querySelectorAll("[data-project-card]"));
  const previewImage = page.querySelector(".preview-image");
  const previewPlaceholder = page.querySelector(".preview-placeholder");
  const previewTitle = page.querySelector(".preview-title");
  const previewMeta = page.querySelector(".preview-meta");
  const indexView = page.querySelector("[data-index-view]");
  const detailView = page.querySelector("[data-detail-view]");
  const detailBack = page.querySelector("[data-detail-back]");
  // 상세페이지 안에서만 찾기: 목록 카드도 같은 data-detail-* 속성을 갖고 있어서
  // page 전체에서 찾으면 첫 번째 카드(01)를 잘못 집어 내용을 덮어씀
  const detailNumber = detailView?.querySelector("[data-detail-number]");
  const detailTitle = detailView?.querySelector("[data-detail-title]");
  const detailDescription = detailView?.querySelector("[data-detail-description]");
  const carousel = page.querySelector("[data-auto-carousel]");
  const carouselTrack = carousel?.querySelector(".carousel-track");
  let carouselSlides = carousel
    ? Array.from(carousel.querySelectorAll(".carousel-slide"))
    : [];
  const carouselIndex = carousel?.querySelector("[data-carousel-index]");
  const carouselTotal = carousel?.querySelector("[data-carousel-total]");
  const carouselPrev = carousel?.querySelector("[data-carousel-prev]");
  const carouselNext = carousel?.querySelector("[data-carousel-next]");
  const zoomLens = carousel?.querySelector("[data-zoom-lens]");
  const carouselDelay = 6000;
  const carouselTransitionDuration = 1000;
  let carouselPosition = carouselSlides.length > 1 ? 1 : 0;
  let carouselTimer = null;
  let carouselResetTimer = null;
  let carouselLocked = false;
  let previewRequestId = 0;

  function addCarouselClones() {
    if (!carouselTrack || carouselSlides.length < 2) {
      return;
    }

    const firstSlideClone = carouselSlides[0].cloneNode(true);
    const lastSlideClone = carouselSlides.at(-1).cloneNode(true);
    firstSlideClone.setAttribute("aria-hidden", "true");
    lastSlideClone.setAttribute("aria-hidden", "true");
    firstSlideClone.dataset.carouselClone = "";
    lastSlideClone.dataset.carouselClone = "";
    carouselTrack.prepend(lastSlideClone);
    carouselTrack.append(firstSlideClone);
  }

  addCarouselClones();

  function renderCarousel() {
    if (!carouselTrack) {
      return;
    }

    carouselTrack.style.transform = `translateX(-${carouselPosition * 100}%)`;

    if (carouselIndex) {
      const visibleIndex = (
        (carouselPosition - 1 + carouselSlides.length) % carouselSlides.length
      );
      carouselIndex.textContent = String(visibleIndex + 1).padStart(2, "0");
    }
  }

  renderCarousel();

  function updateDetailContent(card) {
    if (detailNumber && card.dataset.detailNumber) {
      detailNumber.textContent = card.dataset.detailNumber;
    }

    if (detailTitle && card.dataset.detailTitle) {
      detailTitle.textContent = card.dataset.detailTitle;
    }

    if (detailDescription && card.dataset.detailDescription) {
      detailDescription.textContent = card.dataset.detailDescription;
    }

    const imagePaths = card.dataset.detailImages
      ?.split("|")
      .map((path) => path.trim())
      .filter(Boolean);

    if (!carouselTrack || !imagePaths?.length) {
      return;
    }

    stopCarousel(false);
    zoomLens?.classList.remove("is-visible");
    carouselTrack.replaceChildren();

    carouselSlides = imagePaths.map((imagePath, index) => {
      const figure = document.createElement("figure");
      const image = document.createElement("img");

      figure.className = "carousel-slide";
      image.src = imagePath;
      image.alt = `${card.dataset.detailTitle || "Project"} detail ${index + 1}`;
      image.loading = "lazy";
      image.decoding = "async";
      figure.append(image);
      carouselTrack.append(figure);
      return figure;
    });

    if (carouselTotal) {
      carouselTotal.textContent = String(carouselSlides.length).padStart(2, "0");
    }

    carousel?.classList.toggle("is-single-slide", carouselSlides.length < 2);

    addCarouselClones();
    carouselPosition = carouselSlides.length > 1 ? 1 : 0;
    carouselTrack.classList.add("is-resetting");
    renderCarousel();
    carouselTrack.offsetWidth;
    carouselTrack.classList.remove("is-resetting");
  }

  function resetCarouselBoundary() {
    if (!carouselTrack) {
      return;
    }

    if (carouselPosition === 0) {
      carouselPosition = carouselSlides.length;
    } else if (carouselPosition === carouselSlides.length + 1) {
      carouselPosition = 1;
    } else {
      return;
    }

    carouselTrack.classList.add("is-resetting");
    renderCarousel();
    carouselTrack.offsetWidth;
    carouselTrack.classList.remove("is-resetting");
  }

  function moveCarousel(direction) {
    if (!carouselTrack || carouselLocked || carouselSlides.length < 2) {
      return;
    }

    carouselLocked = true;
    zoomLens?.classList.remove("is-visible");
    window.clearTimeout(carouselResetTimer);
    carouselPosition += direction;
    renderCarousel();

    carouselResetTimer = window.setTimeout(() => {
      resetCarouselBoundary();
      carouselLocked = false;
      carouselResetTimer = null;
    }, carouselTransitionDuration + 20);
  }

  function stopCarousel(reset = false) {
    window.clearInterval(carouselTimer);
    window.clearTimeout(carouselResetTimer);
    carouselTimer = null;
    carouselResetTimer = null;
    carouselLocked = false;

    if (reset) {
      carouselPosition = carouselSlides.length > 1 ? 1 : 0;
      carouselTrack?.classList.add("is-resetting");
      renderCarousel();
      carouselTrack?.offsetWidth;
      carouselTrack?.classList.remove("is-resetting");
    }
  }

  function pauseCarousel() {
    window.clearInterval(carouselTimer);
    carouselTimer = null;
  }

  function startCarousel(reset = true) {
    if (carouselSlides.length < 2) {
      return;
    }

    if (reset) {
      stopCarousel(true);
    } else {
      pauseCarousel();
    }

    carouselTimer = window.setInterval(() => {
      moveCarousel(1);
    }, carouselDelay);
  }

  if (carousel) {
    carousel.addEventListener("pointerenter", () => {
      pauseCarousel();
    });

    carousel.addEventListener("pointermove", (event) => {
      if (!zoomLens || carouselLocked || carouselSlides.length === 0) {
        zoomLens?.classList.remove("is-visible");
        return;
      }

      const visibleIndex = (
        (carouselPosition - 1 + carouselSlides.length) % carouselSlides.length
      );
      const activeImage = carouselSlides[visibleIndex].querySelector("img");
      const imageBounds = activeImage.getBoundingClientRect();

      const isOverImage = event.clientX >= imageBounds.left
        && event.clientX <= imageBounds.right
        && event.clientY >= imageBounds.top
        && event.clientY <= imageBounds.bottom;

      if (!isOverImage) {
        zoomLens.classList.remove("is-visible");
        return;
      }

      const carouselBounds = carousel.getBoundingClientRect();
      const lensSize = zoomLens.offsetWidth;
      const cursorX = event.clientX - carouselBounds.left;
      const cursorY = event.clientY - carouselBounds.top;
      const lensLeft = Math.min(
        Math.max(0, cursorX - lensSize / 2),
        carouselBounds.width - lensSize,
      );
      const lensTop = Math.min(
        Math.max(0, cursorY - lensSize / 2),
        carouselBounds.height - lensSize,
      );
      const sourceX = event.clientX - imageBounds.left;
      const sourceY = event.clientY - imageBounds.top;
      const pointerInLensX = cursorX - lensLeft;
      const pointerInLensY = cursorY - lensTop;
      const zoom = 3;

      zoomLens.style.left = `${lensLeft}px`;
      zoomLens.style.top = `${lensTop}px`;
      zoomLens.style.backgroundImage = `url("${activeImage.currentSrc || activeImage.src}")`;
      zoomLens.style.backgroundSize = `${imageBounds.width * zoom}px ${imageBounds.height * zoom}px`;
      zoomLens.style.backgroundPosition = `${pointerInLensX - sourceX * zoom}px ${pointerInLensY - sourceY * zoom}px`;
      zoomLens.classList.add("is-visible");
    });

    carousel.addEventListener("pointerleave", () => {
      zoomLens?.classList.remove("is-visible");

      if (!detailView.hidden) {
        startCarousel(false);
      }
    });

    carouselPrev?.addEventListener("click", () => {
      pauseCarousel();
      moveCarousel(-1);
    });

    carouselNext?.addEventListener("click", () => {
      pauseCarousel();
      moveCarousel(1);
    });
  }

  function closeDetail() {
    stopCarousel(true);
    detailView.hidden = true;
    indexView.classList.add("is-active");
    window.scrollTo(0, 0);
  }

  function showPreviewPlaceholder() {
    previewImage.hidden = true;
    previewPlaceholder.hidden = false;
  }

  function showPreviewImage() {
    previewImage.hidden = false;
    previewPlaceholder.hidden = true;
  }

  async function loadPreviewImage(imagePath) {
    const requestId = ++previewRequestId;

    showPreviewPlaceholder();

    if (previewImage.getAttribute("src") !== imagePath) {
      previewImage.src = imagePath;
    }

    // decode()는 숨겨진 이미지에서 브라우저(특히 Safari)에 따라 실패할 수 있어서
    // 일반 load 이벤트로 기다림
    if (!previewImage.complete) {
      await new Promise((resolve) => {
        previewImage.addEventListener("load", resolve, { once: true });
        previewImage.addEventListener("error", resolve, { once: true });
      });
    }

    if (requestId === previewRequestId && previewImage.naturalWidth > 0) {
      showPreviewImage();
    }
  }

  loadPreviewImage(previewImage.getAttribute("src"));

  function updateProjectPreview(card) {
    const imagePath = card.dataset.previewImage;

    projectCards.forEach((item) => {
      item.classList.toggle("is-selected", item === card);
    });

    previewTitle.textContent = card.dataset.previewTitle;
    previewMeta.textContent = card.dataset.previewMeta;

    if (imagePath) {
      loadPreviewImage(imagePath);
    } else {
      previewRequestId += 1;
      showPreviewPlaceholder();
    }
  }

  const detailCards = projectCards.filter((card) => card.hasAttribute("data-opens-detail"));
  const detailNext = page.querySelector("[data-detail-next]");
  let currentDetailCard = null;

  function openDetail(card) {
    currentDetailCard = card;
    updateProjectPreview(card);
    updateDetailContent(card);
    indexView.classList.remove("is-active");
    detailView.hidden = false;
    window.scrollTo(0, 0);
    detailView.querySelector(".detail-gallery")?.scrollTo?.(0, 0);
    startCarousel();
  }

  projectCards.forEach((card) => {
    card.addEventListener("pointerenter", () => updateProjectPreview(card));
    card.addEventListener("focus", () => updateProjectPreview(card));
    card.addEventListener("click", () => {
      if (card.hasAttribute("data-opens-detail")) {
        openDetail(card);
      } else {
        updateProjectPreview(card);
      }
    });
  });

  // NEXT →: 상세페이지가 있는 다음 프로젝트로 (마지막이면 처음으로)
  if (detailNext) {
    detailNext.hidden = detailCards.length < 2;
    detailNext.addEventListener("click", () => {
      const index = detailCards.indexOf(currentDetailCard);
      openDetail(detailCards[(index + 1) % detailCards.length]);
    });
  }

  detailBack.addEventListener("click", closeDetail);
  portfolioControllers.set(page.dataset.page, { closeDetail });
});

function showPage(pageName, updateHash = true) {
  const requestedPage = pages.some((page) => page.dataset.page === pageName)
    ? pageName
    : "home";

  pages.forEach((page) => {
    page.classList.toggle("is-active", page.dataset.page === requestedPage);
  });

  pageLinks.forEach((link) => {
    const isActive = link.dataset.pageLink === requestedPage;
    link.classList.toggle("is-active", isActive);
    link.setAttribute("aria-current", isActive ? "page" : "false");
  });

  portfolioControllers.forEach((controller, pageName) => {
    if (pageName !== requestedPage) {
      controller.closeDetail();
    }
  });

  document.title = requestedPage === "home"
    ? "9GU9G9G9G Portfolio"
    : `${requestedPage.replace("-", " ").toUpperCase()} | 9GU9G9G9G`;

  window.scrollTo(0, 0);

  if (requestedPage === "about") {
    document.querySelector(".about-page")?.scrollTo(0, 0);
  }

  if (updateHash && window.location.hash !== `#${requestedPage}`) {
    window.history.pushState(null, "", `#${requestedPage}`);
  }
}

pageLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();

    portfolioControllers.get(link.dataset.pageLink)?.closeDetail();

    showPage(link.dataset.pageLink);
  });
});

window.addEventListener("popstate", () => {
  showPage(window.location.hash.slice(1) || "home", false);
});

const gridCanvas = document.querySelector(".cursor-grid");
const gridContext = gridCanvas.getContext("2d");
const trail = [];
const cellSize = 4;
const maxTrail = 960;
const trailDuration = 4200;
let activeCell = null;
let animationFrame = null;

function resizeGridCanvas() {
  const pixelRatio = window.devicePixelRatio || 1;

  gridCanvas.width = Math.ceil(window.innerWidth * pixelRatio);
  gridCanvas.height = Math.ceil(window.innerHeight * pixelRatio);
  gridCanvas.style.width = `${window.innerWidth}px`;
  gridCanvas.style.height = `${window.innerHeight}px`;
  gridContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  drawGridTrail();
}

function addTrailCell(x, y) {
  const cell = {
    x: Math.floor(x / cellSize),
    y: Math.floor(y / cellSize),
    time: performance.now(),
  };
  const lastCell = trail[trail.length - 1];

  activeCell = cell;

  if (!lastCell || lastCell.x !== cell.x || lastCell.y !== cell.y) {
    trail.push(cell);
  }

  while (trail.length > maxTrail) {
    trail.shift();
  }

  if (!animationFrame) {
    animationFrame = requestAnimationFrame(drawGridTrail);
  }
}

function drawGridTrail() {
  const now = performance.now();
  const width = window.innerWidth;
  const height = window.innerHeight;

  animationFrame = null;
  gridContext.clearRect(0, 0, width, height);
  gridContext.strokeStyle = "rgba(21, 21, 21, 0.035)";
  gridContext.lineWidth = 1;

  for (let x = 0; x <= width; x += cellSize) {
    gridContext.beginPath();
    gridContext.moveTo(x, 0);
    gridContext.lineTo(x, height);
    gridContext.stroke();
  }

  for (let y = 0; y <= height; y += cellSize) {
    gridContext.beginPath();
    gridContext.moveTo(0, y);
    gridContext.lineTo(width, y);
    gridContext.stroke();
  }

  trail.forEach((cell, index) => {
    const age = now - cell.time;
    const fade = Math.max(0, 1 - age / trailDuration);
    const sequence = (index + 1) / trail.length;
    const alpha = Math.min(0.29, fade * (0.05 + sequence * 0.23));

    gridContext.fillStyle = `rgba(0, 0, 0, ${alpha})`;
    gridContext.fillRect(cell.x * cellSize, cell.y * cellSize, cellSize, cellSize);
  });

  if (activeCell) {
    gridContext.fillStyle = "rgba(10, 10, 10, 0.36)";
    gridContext.fillRect(
      activeCell.x * cellSize,
      activeCell.y * cellSize,
      cellSize,
      cellSize,
    );
  }

  for (let index = trail.length - 1; index >= 0; index -= 1) {
    if (now - trail[index].time > trailDuration) {
      trail.splice(index, 1);
    }
  }

  if (trail.length) {
    animationFrame = requestAnimationFrame(drawGridTrail);
  }
}

window.addEventListener("pointermove", (event) => {
  addTrailCell(event.clientX, event.clientY);
});

window.addEventListener("pointerleave", () => {
  activeCell = null;
  drawGridTrail();
});

window.addEventListener("resize", resizeGridCanvas);
showPage(window.location.hash.slice(1) || "home", false);
resizeGridCanvas();

// 도용방지 워터마크: 작업물이 보이면 작업물 중앙, 아니면 화면 중앙 (겹치는 글자·사진은 색 반전)
const watermark = document.querySelector(".site-watermark");
const headerHeight = 36;
let watermarkFrame = null;

function getWatermarkTarget() {
  const page = document.querySelector(".site-page.is-active");

  if (page?.hasAttribute("data-p3d-page")) {
    const p3dScrollView = page.querySelector("[data-p3d-scroll]:not([hidden])");

    if (p3dScrollView) {
      // 세로 스크롤형: 사진마다 따라다니지 않고 항상 화면 정중앙에 고정
      return null;
    }

    const p3dDetail = page.querySelector("[data-p3d-detail]:not([hidden])");
    return p3dDetail ? p3dDetail.querySelector("[data-p3d-main]") : null;
  }

  if (!page || !page.hasAttribute("data-portfolio-page")) {
    return null;
  }

  const detail = page.querySelector("[data-detail-view]:not([hidden])");

  if (detail) {
    return detail.querySelector(".detail-gallery");
  }

  return page.querySelector("[data-index-view].is-active .preview-frame");
}

function updateWatermark() {
  watermarkFrame = null;

  const target = getWatermarkTarget();
  const viewTop = headerHeight;
  const viewBottom = window.innerHeight;
  let x = window.innerWidth / 2;
  let y = viewTop + (viewBottom - viewTop) / 2;
  let width = "";
  let onArtwork = false;

  if (target) {
    const rect = target.getBoundingClientRect();
    const top = Math.max(rect.top, viewTop);
    const bottom = Math.min(rect.bottom, viewBottom);

    if (rect.width > 0 && bottom > top) {
      onArtwork = true;
      x = rect.left + rect.width / 2;
      y = top + (bottom - top) / 2;
      width = `${Math.min(rect.width * 0.196, Math.max(42, Math.min(window.innerWidth * 0.0616, 100.8)))}px`;
    }
  }

  // 사진 가운데에 맞추는 경우가 아니면 조금 위로 (styles.css의 --wm-lift)
  if (!onArtwork) {
    y -= parseFloat(getComputedStyle(watermark).getPropertyValue("--wm-lift")) || 0;
  }

  watermark.classList.toggle("is-on-artwork", onArtwork);
  watermark.style.setProperty("--wm-x", `${x}px`);
  watermark.style.setProperty("--wm-y", `${y}px`);

  if (width) {
    watermark.style.setProperty("--wm-width", width);
  } else {
    watermark.style.removeProperty("--wm-width");
  }

  // 사진과 겹치면 투명도 없이 완전 반전, 그 외에는 반투명
  watermark.classList.toggle("is-over-photo", onArtwork || isWatermarkOverPhoto());
}

function isWatermarkOverPhoto() {
  const page = document.querySelector(".site-page.is-active");

  if (!page) {
    return false;
  }

  const mark = watermark.getBoundingClientRect();

  return Array.from(page.querySelectorAll("img")).some((image) => {
    if (image.hidden || !image.complete || image.naturalWidth === 0) {
      return false;
    }

    const rect = image.getBoundingClientRect();

    return (
      rect.width > 0 &&
      rect.left < mark.right &&
      rect.right > mark.left &&
      rect.top < mark.bottom &&
      rect.bottom > mark.top
    );
  });
}

function scheduleWatermarkUpdate() {
  if (!watermarkFrame) {
    watermarkFrame = requestAnimationFrame(updateWatermark);
  }
}

if (watermark) {
  window.addEventListener("resize", scheduleWatermarkUpdate);
  document.addEventListener("load", scheduleWatermarkUpdate, true);
  document.addEventListener("scroll", scheduleWatermarkUpdate, { capture: true, passive: true });
  new MutationObserver(scheduleWatermarkUpdate).observe(document.querySelector(".site-pages"), {
    attributes: true,
    attributeFilter: ["class", "hidden"],
    subtree: true,
  });
  updateWatermark();
}

// HOME 전체 프로젝트 더미: 상세페이지가 있는 모든 프로젝트의 이미지를 섞어서 촘촘히 배치
const homePile = document.querySelector("[data-home-pile]");

function toThumbPath(path) {
  if (path.includes("/thumb/")) {
    return path;
  }

  if (path.includes("/web/")) {
    return path.replace("/web/", "/thumb/");
  }

  const slash = path.lastIndexOf("/");
  const dir = path.slice(0, slash);
  const name = path.slice(slash + 1).replace(/\.[^.]+$/, "");
  return `${dir}/thumb/${name}.jpg`;
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [items[index], items[swap]] = [items[swap], items[index]];
  }
  return items;
}

function buildHomePile() {
  if (!homePile) {
    return;
  }

  const tiles = [];

  portfolioPages.forEach((page) => {
    page.querySelectorAll("[data-project-card][data-opens-detail]").forEach((card) => {
      // 프로젝트마다 대표(메인) 사진 한 장만: 목록 카드에 쓰인 사진
      const cover = card.querySelector("img")?.getAttribute("src");

      if (cover) {
        tiles.push({ path: toThumbPath(cover), card, pageName: page.dataset.page });
      }
    });
  });

  // 3D PROJECT는 프로젝트마다 대표(메인) 사진 한 장만: 목록 카드에 쓰인 사진
  document.querySelectorAll("[data-p3d-card]").forEach((card) => {
    const pageName = card.closest("[data-page]")?.dataset.page;
    const cover = card.querySelector("img")?.getAttribute("src");

    if (cover) {
      tiles.push({ path: toThumbPath(cover), card, pageName });
    }
  });

  const fragment = document.createDocumentFragment();

  shuffle(tiles).forEach(({ path, card, pageName }) => {
    const title = card.dataset.previewTitle || card.dataset.title || card.textContent.trim();
    const button = document.createElement("button");
    const image = document.createElement("img");

    button.type = "button";
    button.className = "home-pile-item";
    button.dataset.title = card.dataset.title || title;
    button.setAttribute("aria-label", `${title} 상세 보기`);
    image.src = path;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.draggable = false;
    image.addEventListener("error", () => button.remove(), { once: true });

    button.addEventListener("click", () => {
      showPage(pageName);
      card.click();
    });

    // HOME 더미는 사진만 (이름표·박스 없음)
    button.append(image);
    fragment.append(button);
  });

  homePile.append(fragment);
}

buildHomePile();

// 3D PROJECT: 목록 → 상세(큰 이미지 슬라이드 + 하단 썸네일). 자동 넘김 간격은 PLASTER 상세와 같은 6초
// 3D PROJECT / INTERIOR 공통: 목록 → 상세(슬라이드형 또는 세로 스크롤형)
document.querySelectorAll("[data-p3d-page]").forEach((p3dPage) => {
  const p3dDelay = 6000;
  const p3dCards = Array.from(p3dPage.querySelectorAll("[data-p3d-card]"));
  const p3dIndex = p3dPage.querySelector("[data-p3d-index]");
  const p3dDetail = p3dPage.querySelector("[data-p3d-detail]");
  const p3dMain = p3dPage.querySelector("[data-p3d-main]");
  const p3dStrip = p3dPage.querySelector("[data-p3d-strip]");
  const p3dTitle = p3dPage.querySelector("[data-p3d-title]");
  const p3dMeta = p3dPage.querySelector("[data-p3d-meta]");
  const p3dCount = p3dPage.querySelector("[data-p3d-count]");
  let p3dImages = [];
  let p3dCurrent = 0;
  let p3dTimer = null;
  let p3dCard = null;

  const pad = (number) => String(number).padStart(2, "0");

  function p3dShow(index) {
    if (!p3dImages.length) {
      return;
    }

    p3dCurrent = (index + p3dImages.length) % p3dImages.length;
    const path = p3dImages[p3dCurrent];

    if (p3dMain.getAttribute("src") !== path) {
      p3dMain.classList.remove("is-shown");
      p3dMain.src = path;
    }

    if (p3dMain.complete && p3dMain.naturalWidth > 0) {
      p3dMain.classList.add("is-shown");
    }

    p3dMain.alt = `${p3dCard?.dataset.title || "Project"} ${p3dCurrent + 1}`;
    p3dCount.textContent = `${pad(p3dCurrent + 1)} / ${pad(p3dImages.length)}`;

    Array.from(p3dStrip.children).forEach((thumb, thumbIndex) => {
      const isActive = thumbIndex === p3dCurrent;
      thumb.classList.toggle("is-active", isActive);

      if (isActive) {
        p3dStrip.scrollTo({
          left: thumb.offsetLeft - (p3dStrip.clientWidth - thumb.offsetWidth) / 2,
          behavior: "smooth",
        });
      }
    });

    // 다음 이미지를 미리 받아둠
    const nextImage = new Image();
    nextImage.src = p3dImages[(p3dCurrent + 1) % p3dImages.length];
  }

  p3dMain.addEventListener("load", () => p3dMain.classList.add("is-shown"));

  function p3dStop() {
    clearInterval(p3dTimer);
    p3dTimer = null;
  }

  function p3dRestart() {
    p3dStop();

    if (!p3dDetail.hidden && p3dImages.length > 1) {
      p3dTimer = setInterval(() => p3dShow(p3dCurrent + 1), p3dDelay);
    }
  }

  function p3dGo(step) {
    p3dShow(p3dCurrent + step);
    p3dRestart();
  }

  // 세로 스크롤형 상세: data-sections="파트명::a.jpg|b.jpg;;파트명::c.jpg"
  const p3dScroll = p3dPage.querySelector("[data-p3d-scroll]");
  const p3dScrollParts = p3dPage.querySelector("[data-p3d-scroll-parts]");
  const p3dScrollToc = p3dPage.querySelector("[data-p3d-scroll-toc]");
  const p3dScrollCover = p3dPage.querySelector("[data-p3d-scroll-cover]");
  // 도면·평면 이미지는 다른 사진과 나란히 두지 않고 따로 한 줄
  const isDrawing = (path) => /(평면|도면|panel|패널)/i.test(path);

  // 줄 사이 간격(px) 목록: 줄마다 다르게
  const p3dRowGaps = [36, 240, 88, 320, 56, 180, 130, 280, 24, 150];
  // 줄 흐름 패턴: pair = 두 장 / single-left·single-right = 한 장만 왼쪽·오른쪽
  const p3dFlows = [
    ["pair", "single-right", "pair", "single-left", "single-right", "pair", "single-left"],
    ["single-left", "pair", "single-right", "pair", "pair", "single-left", "single-right"],
    ["pair", "pair", "single-left", "single-right", "pair", "single-right", "single-left"],
  ];
  let p3dSliderTimers = [];
  const p3dSliderDelay = 2000;

  // 한 구역 안에서 여러 장이 자동으로 바뀌고(2초), 클릭하면 다음 장
  function p3dBuildSlider(images) {
    const slider = document.createElement("div");
    const counter = document.createElement("span");
    let current = 0;

    slider.className = "p3d-slider";
    counter.className = "p3d-slider-count";
    images.forEach((image, index) => image.classList.toggle("is-shown", index === 0));
    images[0].loading = "eager";

    const show = (index) => {
      current = (index + images.length) % images.length;
      images.forEach((image, imageIndex) => image.classList.toggle("is-shown", imageIndex === current));
      counter.textContent = `${pad(current + 1)} / ${pad(images.length)}`;
    };
    let timer = setInterval(() => show(current + 1), p3dSliderDelay);
    p3dSliderTimers.push(() => clearInterval(timer));

    slider.addEventListener("click", (event) => {
      const rect = slider.getBoundingClientRect();
      show(current + (event.clientX < rect.left + rect.width / 3 ? -1 : 1));
      clearInterval(timer);
      timer = setInterval(() => show(current + 1), p3dSliderDelay);
    });

    slider.append(...images, counter);
    show(0);
    return slider;
  }

  // 매칭 사진: 첫 사진 크기의 틀 안에서 좌우로 넘어가는 작은 슬라이드 (매칭 사진은 틀에 맞춰 잘림)
  // - 3초마다 다음 사진, 마우스를 올려 둔 동안은 멈춤
  // - 틀 왼쪽/오른쪽 절반 클릭, 휴대폰·트랙패드는 밀어서 넘김
  // - 오른쪽 아래에 "1 / 3" 장수 표시
  const p3dMatchDelay = 3000;


  function p3dBuildFade(images) {
    const box = document.createElement("div");
    const view = document.createElement("div");
    const strip = document.createElement("div");
    const counter = document.createElement("span");
    const [sizer] = images;
    // 마지막 다음에 첫 사진 복제본을 붙여서 끊김 없이 처음으로 돌아감
    const slides = [...images.map((image) => image.cloneNode(true)), images[0].cloneNode(true)];
    const count = images.length;
    let timer = null;
    let hovering = false;
    let settleTimer = null;

    box.className = "p3d-fade";
    sizer.classList.add("p3d-fade-main");
    view.className = "p3d-fade-view";
    strip.className = "p3d-fade-strip";
    counter.className = "p3d-fade-count";
    slides.forEach((slide) => {
      slide.className = "p3d-fade-slide";
      slide.loading = "eager";
      slide.removeAttribute("width");
      slide.removeAttribute("height");
    });
    strip.append(...slides);
    view.append(strip);

    const position = () => (view.clientWidth ? Math.round(view.scrollLeft / view.clientWidth) : 0);
    const showCount = (index = position()) => {
      counter.textContent = `${(((index % count) + count) % count) + 1} / ${count}`;
    };
    const jump = (index) => {
      view.scrollTo({ left: index * view.clientWidth, behavior: "auto" });
    };
    const slideTo = (index) => {
      view.scrollTo({ left: index * view.clientWidth, behavior: "smooth" });
    };

    const go = (step) => {
      let index = position();
      // 맨 끝 복제본에 있으면 진짜 첫 사진으로 먼저 옮김
      if (index >= count) {
        index = 0;
        jump(0);
      }
      if (index === 0 && step < 0) {
        index = count;
        jump(count);
      }
      slideTo(index + step);
      showCount(index + step);
    };

    // 스크롤이 멈추면: 복제본이면 첫 사진으로 바꿔치기, 장수 표시 갱신
    view.addEventListener("scroll", () => {
      showCount(position());
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        if (position() >= count) {
          jump(0);
        }
        showCount(position());
      }, 120);
    }, { passive: true });

    let onScreen = false;
    let firstTimer = null;
    // firstDelay: 처음 화면에 보였을 때 첫 사진이 머무는 시간 (평소의 절반)
    const restart = (firstDelay = p3dMatchDelay) => {
      clearInterval(timer);
      clearTimeout(firstTimer);
      if (!hovering && onScreen) {
        firstTimer = setTimeout(() => {
          go(1);
          timer = setInterval(() => go(1), p3dMatchDelay);
        }, firstDelay);
      }
    };

    // 처음 화면에 보일 때(40% 이상)는 첫 사진에서 잠깐(1.5초) 머문 뒤 시작, 그 뒤로는 스크롤 중이든 화면 밖이든 계속 자동으로 넘어감
    const watcher = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.intersectionRatio >= 0.4 && !onScreen) {
          onScreen = true;
          restart(p3dMatchDelay / 2);
          watcher.disconnect();
        }
      });
    }, { threshold: [0, 0.4] });
    watcher.observe(box);
    box.addEventListener("mouseenter", () => {
      hovering = true;
      clearInterval(timer);
      clearTimeout(firstTimer);
    });
    box.addEventListener("mouseleave", () => {
      hovering = false;
      restart();
    });
    // 손가락으로 밀었을 때도 2초 타이머를 처음부터
    box.addEventListener("touchend", () => restart(), { passive: true });

    const makeHit = (side, step) => {
      const hit = document.createElement("button");
      hit.type = "button";
      hit.className = `p3d-fade-hit p3d-fade-${side}`;
      hit.setAttribute("aria-label", step < 0 ? "Previous image" : "Next image");
      hit.addEventListener("click", () => {
        go(step);
        restart();
      });
      return hit;
    };

    p3dSliderTimers.push(() => {
      clearInterval(timer);
      clearTimeout(firstTimer);
      watcher.disconnect();
    });

    box.append(sizer, view, makeHit("prev", -1), makeHit("next", 1), counter);
    showCount();
    return box;
  }
  function p3dStopSliders() {
    p3dSliderTimers.forEach((stop) => stop());
    p3dSliderTimers = [];
  }

  function p3dOpenScroll(card) {
    p3dStopSliders();
    const showNumbers = !p3dPage.hasAttribute("data-no-part-numbers");
    const base = card.dataset.base || "";
    const parts = (card.dataset.sections || "")
      .split(";;")
      .map((chunk) => {
        const [label, list = "", mode = ""] = chunk.split("::");
        // 파일명 끝 표시: * = 크게(좌우 끝까지), # = 평면도(따로 한 줄)
        const names = list.split("|").map((name) => name.trim()).filter(Boolean);
        const marked = (mark) => new Set(names.filter((name) => name.endsWith(mark)).map((name) => base + name.slice(0, -1)));
        return {
          label: label.trim(),
          mode: mode.trim(),
          // "A.jpg>B.jpg" = A(완성)가 보이다가 B(공사 전)로 잠깐 바뀌는 한 칸
          // "---" = 묶음 나눔(예: 라메종드마리 a/b/c동). 화면엔 표시 없이, 다른 묶음끼리 한 줄에 섞이지 않게만 함
          images: names.map((name) => (name === "---" ? name : name.replace(/[*#]$/, "").split(">").map((one) => base + one).join(">"))),
          wide: marked("*"),
          plans: marked("#"),
        };
      })
      .filter((part) => part.images.length);

    p3dScroll.querySelector("[data-p3d-scroll-title]").textContent = card.dataset.title || "";
    p3dScroll.querySelector("[data-p3d-scroll-meta]").textContent = card.dataset.meta || "";

    // 대표 사진: 목록 카드 썸네일의 큰 사본
    const cover = card.querySelector("img")?.getAttribute("src") || parts[0]?.images[0] || "";
    p3dScrollCover.src = cover.replace("/thumb/", "/web/");
    p3dScrollCover.alt = `${card.dataset.title || "Project"} main`;

    const sections = parts.map((part, partIndex) => {
      const section = document.createElement("section");
      const label = document.createElement("div");
      const grid = document.createElement("div");
      const number = pad(partIndex + 1);

      section.className = "p3d-part";
      section.id = `p3d-part-${number}`;
      label.className = "p3d-part-label";
      if (part.label) {
        // INTERIOR(data-no-part-numbers)는 파트 번호(02 등) 없이 이름만
        label.innerHTML = showNumbers ? `<span class="p3d-part-num">${number}</span><h3></h3>` : "<h3></h3>";
        label.querySelector("h3").textContent = part.label;
      } else {
        // 이름 없는 파트(포카벨로 첫 파트 등): 제목 대신 프로젝트 설명(data-description)
        const description = (card.dataset.description || "").trim();
        label.classList.add("is-description");
        if (description) {
          const text = document.createElement("p");
          text.className = "p3d-part-description";
          text.textContent = description;
          label.append(text);
        }
      }

      const makeImage = (path, index) => {
        const image = document.createElement("img");
        // 세로 사진 표시(크게 보이게 CSS에서 높이 제한을 넉넉히)
        image.addEventListener("load", () => {
          const portrait = image.naturalHeight > image.naturalWidth;
          image.classList.toggle("is-portrait", portrait);
          const pair = image.closest(".p3d-pair");
          // 매칭 슬라이드가 들어간 두 장 줄은 세로 사진이 있어도 화면 높이 안으로 (높이를 서로 맞추기 위해)
          pair?.classList.toggle("has-portrait", !pair.querySelector(".p3d-fade") && !!pair.querySelector("img.is-portrait"));
        });
        image.src = path;
        image.alt = `${part.label} ${index + 1}`;
        image.loading = "lazy";
        image.decoding = "async";
        return image;
      };

      if (part.mode === "slide") {
        section.append(label, p3dBuildSlider(part.images.map(makeImage)));
        return section;
      }

      // 줄 배치: 두 장 줄(반씩) / 한 장 줄(왼쪽 또는 오른쪽)을 섞어서.
      // 지정한 큰 사진(*)은 좌우 끝까지, 평면도·도면은 따로 크게. 줄 사이 간격은 들쭉날쭉
      grid.className = "p3d-part-images";
      const rows = [];
      // 사진이 몇 장 안 되는 파트는 크게 넣지 않음: 두 장씩, 남는 한 장도 화면 반 크기
      const normalCount = part.images.filter((path) => path !== "---" && !part.wide.has(path) && !part.plans.has(path) && !isDrawing(path)).length;
      const isFew = normalCount <= 3;
      section.classList.toggle("is-few", isFew);
      const flow = isFew ? ["pair"] : p3dFlows[partIndex % p3dFlows.length];
      let step = partIndex;
      let waiting = [];
      let lastSide = partIndex % 2 ? "single-left" : "single-right";

      const nextSingle = () => {
        lastSide = lastSide === "single-left" ? "single-right" : "single-left";
        return lastSide;
      };
      // 모아둔 사진을 흐름 패턴대로 줄로 나눔 (남은 한 장은 왼쪽/오른쪽 한 장 줄)
      const flushWaiting = () => {
        while (waiting.length) {
          const kind = flow[step % flow.length];
          step += 1;
          if (kind === "pair" && waiting.length >= 2) {
            rows.push({ type: "pair-full", items: waiting.splice(0, 2) });
          } else {
            rows.push({ type: kind === "pair" ? nextSingle() : (lastSide = kind), items: waiting.splice(0, 1) });
          }
        }
      };

      part.images.forEach((path, index) => {
        if (path === "---") {
          flushWaiting();
          return;
        }

        const figure = document.createElement("figure");

        if (path.includes(">")) {
          // 매칭 사진 묶음: 다른 사진처럼 두 장 줄/한 장 줄에 섞여 배치됨
          figure.append(p3dBuildFade(path.split(">").map((one) => makeImage(one, index))));
          waiting.push(figure);
          return;
        }

        figure.append(makeImage(path, index));

        if (part.wide.has(path)) {
          flushWaiting();
          rows.push({ type: "wide", items: [figure] });
        } else if (part.plans.has(path)) {
          // # 표시 평면도(THE MAGU): 따로 한 줄, 크기는 일반 사진과 같게
          flushWaiting();
          rows.push({ type: "plan-normal", items: [figure] });
        } else if (isDrawing(path)) {
          // 도면 시트(시소소): 따로 한 줄, 크게
          flushWaiting();
          rows.push({ type: "plan", items: [figure] });
        } else {
          waiting.push(figure);
        }
      });
      flushWaiting();

      label.classList.add("is-above");
      grid.append(label);

      rows.forEach((row, rowIndex) => {
        const gap = rowIndex === 0 ? 0 : p3dRowGaps[(rowIndex * 3 + partIndex * 5) % p3dRowGaps.length];

        if (row.type === "pair-full") {
          // 두 장 줄: 사진을 자르지 않고 원래 비율 그대로, 높이만 맞춰 나란히
          // (각 사진 폭 = 가로세로 비율만큼, 높이는 화면 안에 들어오게)
          const pairBox = document.createElement("div");
          pairBox.className = "p3d-pair";
          pairBox.style.setProperty("--row-gap", gap);
          const update = () => {
            let sum = 0;
            row.items.forEach((figure) => {
              const image = figure.querySelector("img");
              const ratio = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 1.5;
              figure.style.flexGrow = ratio;
              sum += ratio;
            });
            pairBox.style.setProperty("--ratio-sum", sum);
          };
          row.items.forEach((figure) => {
            figure.className = "p3d-pair-item";
            figure.querySelector("img").addEventListener("load", update);
            pairBox.append(figure);
          });
          update();
          grid.append(pairBox);
          return;
        }

        row.items.forEach((figure, itemIndex) => {
          figure.className = `p3d-row-${row.type} p3d-slot-${itemIndex + 1}`;
          figure.style.setProperty("--row-gap", gap);
          grid.append(figure);
        });
      });
      section.append(grid);
      return section;
    });

    p3dScrollParts.replaceChildren(...sections);
    p3dScrollToc.replaceChildren(...parts.map((part, partIndex) => {
      const item = document.createElement("li");
      const link = document.createElement("button");
      link.type = "button";
      link.className = "p3d-text-button";
      link.textContent = part.label ? (showNumbers ? `${pad(partIndex + 1)} ${part.label}` : part.label) : (card.dataset.title || "");
      link.addEventListener("click", () => sections[partIndex].scrollIntoView({ behavior: "smooth" }));
      item.append(link);
      return item;
    }));

    p3dIndex.hidden = true;
    p3dDetail.hidden = true;
    p3dScroll.hidden = false;
    window.scrollTo(0, 0);
  }

  function p3dOpen(card) {
    // 상세 사진이 아직 없는 프로젝트(메인컷만 올린 것)는 열지 않음
    if (card.hasAttribute("data-pending")) {
      return;
    }

    p3dStop();

    if (card.dataset.layout === "scroll") {
      p3dCard = card;
      p3dOpenScroll(card);
      return;
    }

    p3dScroll.hidden = true;
    p3dCard = card;
    p3dImages = (card.dataset.images || "")
      .split("|")
      .map((path) => path.trim())
      .filter(Boolean);
    p3dTitle.textContent = card.dataset.title || "";
    p3dMeta.textContent = card.dataset.meta || "";

    p3dStrip.replaceChildren(...p3dImages.map((path, index) => {
      const thumb = document.createElement("button");
      const image = document.createElement("img");

      thumb.type = "button";
      thumb.setAttribute("aria-label", `Image ${index + 1}`);
      image.src = toThumbPath(path);
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      thumb.append(image);
      thumb.addEventListener("click", () => {
        p3dShow(index);
        p3dRestart();
      });
      return thumb;
    }));

    p3dIndex.hidden = true;
    p3dDetail.hidden = false;
    window.scrollTo(0, 0);
    p3dMain.removeAttribute("src");
    p3dShow(0);
    p3dRestart();
  }

  function p3dClose() {
    p3dStop();
    p3dStopSliders();
    p3dDetail.hidden = true;
    p3dScroll.hidden = true;
    p3dIndex.hidden = false;
    window.scrollTo(0, 0);
  }

  p3dCards.forEach((card) => card.addEventListener("click", () => p3dOpen(card)));
  p3dPage.querySelector("[data-p3d-back]").addEventListener("click", p3dClose);
  p3dPage.querySelector("[data-p3d-prev]").addEventListener("click", () => p3dGo(-1));
  p3dPage.querySelector("[data-p3d-next]").addEventListener("click", () => p3dGo(1));

  p3dPage.querySelector("[data-p3d-scroll-back]").addEventListener("click", p3dClose);

  document.addEventListener("keydown", (event) => {
    if (!p3dPage.classList.contains("is-active")) {
      return;
    }

    if (!p3dScroll.hidden && event.key === "Escape") {
      p3dClose();
      return;
    }

    if (p3dDetail.hidden) {
      return;
    }

    if (event.key === "ArrowLeft") {
      p3dGo(-1);
    } else if (event.key === "ArrowRight") {
      p3dGo(1);
    } else if (event.key === "Escape") {
      p3dClose();
    }
  });

  // 다른 페이지로 가거나 메뉴에서 3D PROJECT를 다시 누르면 목록으로
  portfolioControllers.set(p3dPage.dataset.page, { closeDetail: p3dClose });
});
