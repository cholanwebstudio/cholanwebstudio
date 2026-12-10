const filters = document.querySelector('.filters');
const projects = [...document.querySelectorAll('.project')];
const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');


filters.hidden = false;
filters.addEventListener('click', (event) => {
  const selected = event.target.closest('button[data-filter]');
  if (!selected) return;

  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button === selected));
  }

  let count = 0;
  for (const project of projects) {
    const visible = selected.dataset.filter === 'all' || project.dataset.category === selected.dataset.filter;
    if (visible && project.hidden && motion.matches) {
      project.classList.remove('reveal');
      requestAnimationFrame(() => project.classList.add('reveal'));
    }
    project.hidden = !visible;
    if (visible) count++;
  }

  document.querySelector('#results').textContent = `${count} ${count === 1 ? 'project' : 'projects'} shown`;
});

if ('IntersectionObserver' in window && motion.matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('reveal');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.16 });

  for (const project of projects) observer.observe(project);
}

const catalogue = new Map([
  ['sparklers', { name: 'Sparklers', price: 75 }],
  ['flower-pots', { name: 'Flower Pots', price: 120 }],
  ['gift-box', { name: 'Festive Gift Box', price: 450 }],
]);
const bill = new Map();
const flashForm = document.querySelector('#flash-form');
const flashItem = document.querySelector('#flash-item');
const quantityField = document.querySelector('#flash-quantity');
const receipt = document.querySelector('#receipt-items');
const clearBill = document.querySelector('#clear-bill');
const billStatus = document.querySelector('#bill-status');
const discountField = document.querySelector('#discount-percent');
const gstEnabled = document.querySelector('#gst-enabled');
const gstRate = document.querySelector('#gst-rate');
const previewReceipt = document.querySelector('#preview-receipt');
const receiptDialog = document.querySelector('#receipt-preview');
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = paise => currency.format(paise / 100);
document.querySelector('.flash-demo').hidden = false;

// Round each adjustment to paise. GST is calculated after the discount.
function calculateDemoBill(subtotal, discountPercent, taxRate) {
  if (!Number.isSafeInteger(subtotal) || subtotal < 0 ||
      !Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100 ||
      ![0, 5, 18].includes(taxRate)) throw new RangeError('Invalid bill adjustment');
  const discountBasisPoints = Math.round(discountPercent * 100);
  const discount = Math.round(subtotal * discountBasisPoints / 10000);
  const taxable = subtotal - discount;
  const gst = Math.round(taxable * taxRate / 100);
  return { subtotal, discount, taxable, gst, total: taxable + gst };
}
function billSummary() {
  if (!discountField.checkValidity() || !Number.isFinite(Number(discountField.value))) return null;
  const discountPercent = Number(discountField.value);
  const rate = gstEnabled.checked ? Number(gstRate.value) : 0;
  let subtotal = 0;
  for (const [sku, quantity] of bill) subtotal += catalogue.get(sku).price * 100 * quantity;
  return { ...calculateDemoBill(subtotal, discountPercent, rate), discountPercent, rate };
}
function renderBill(message = 'Bill updated.') {
  receipt.replaceChildren();
  for (const [sku, quantity] of bill) {
    const product = catalogue.get(sku);
    const row = document.createElement('li');
    const description = document.createElement('div');
    const name = document.createElement('strong');
    const detail = document.createElement('span');
    const value = document.createElement('strong');
    const remove = document.createElement('button');
    name.textContent = product.name;
    detail.textContent = quantity + ' × ' + money(product.price * 100);
    description.append(name, detail);
    value.textContent = money(product.price * 100 * quantity);
    remove.type = 'button';
    remove.className = 'remove-bill-item';
    remove.dataset.remove = sku;
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Remove ' + product.name + ' from bill');
    row.append(description, value, remove);
    receipt.append(row);
  }
  gstRate.disabled = !gstEnabled.checked;
  const totals = billSummary();
  const valid = Boolean(totals);
  document.querySelector('#discount-error').hidden = valid;
  discountField.setAttribute('aria-invalid', String(!valid));
  document.querySelector('#receipt-empty').hidden = bill.size > 0;
  const values = {
    'bill-subtotal': totals?.subtotal, 'bill-discount': totals?.discount,
    'bill-taxable': totals?.taxable, 'bill-gst': totals?.gst, 'receipt-total': totals?.total
  };
  for (const [id, value] of Object.entries(values)) document.getElementById(id).textContent = valid ? money(value) : '—';
  document.querySelector('#discount-label').textContent = valid ? 'Discount (' + totals.discountPercent + '%)' : 'Discount';
  document.querySelector('#gst-label').textContent = gstEnabled.checked ? 'GST (' + gstRate.value + '%)' : 'GST (not added)';
  clearBill.disabled = bill.size === 0;
  previewReceipt.disabled = !valid || bill.size === 0;
  billStatus.textContent = valid ? message + ' Total ' + money(totals.total) + '.' : 'Enter a discount from 0 to 100%.';
}
flashForm.addEventListener('submit', event => {
  event.preventDefault();
  const sku = flashItem.value;
  const quantity = quantityField.valueAsNumber;
  if (!catalogue.has(sku) || !quantityField.checkValidity()) return;
  bill.set(sku, (bill.get(sku) ?? 0) + quantity);
  renderBill('Item added.');
});
document.querySelector('#flash-adjustments').addEventListener('submit', event => event.preventDefault());
document.querySelector('#flash-adjustments').addEventListener('input', () => renderBill());
document.querySelector('#flash-adjustments').addEventListener('change', () => renderBill());
receipt.addEventListener('click', event => {
  const remove = event.target.closest('button[data-remove]');
  if (!remove) return;
  bill.delete(remove.dataset.remove);
  renderBill('Item removed.');
  flashItem.focus();
});
clearBill.addEventListener('click', () => {
  bill.clear();
  renderBill('Bill cleared.');
  flashItem.focus();
});
previewReceipt.addEventListener('click', () => {
  const totals = billSummary();
  if (!totals || bill.size === 0) return;
  const rows = document.querySelector('#thermal-items');
  rows.replaceChildren();
  for (const [sku, quantity] of bill) {
    const product = catalogue.get(sku);
    const row = document.createElement('tr');
    for (const text of [product.name, String(quantity), money(product.price * 100 * quantity)]) {
      const cell = document.createElement('td');
      cell.textContent = text;
      row.append(cell);
    }
    rows.append(row);
  }
  for (const key of ['subtotal', 'discount', 'taxable', 'gst', 'total']) {
    document.getElementById('thermal-' + key).textContent = money(totals[key]);
  }
  document.querySelector('#thermal-discount-label').textContent = 'Discount (' + totals.discountPercent + '%)';
  document.querySelector('#thermal-gst-label').textContent = totals.rate ? 'GST (' + totals.rate + '%)' : 'GST (not added)';
  document.querySelector('#thermal-date').textContent = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date());
  receiptDialog.showModal();
});
document.querySelector('#close-receipt').addEventListener('click', () => receiptDialog.close());
document.querySelector('#print-receipt').addEventListener('click', () => {
  if (receiptDialog.open) window.print();
});
renderBill();

const brandVideo = document.querySelector('.hero-video');
const filmFrame = document.querySelector('.film-frame');
const portraitFilm = window.matchMedia('(max-width:740px) and (orientation:portrait)');
function revealBrandFilm() {
  filmFrame.classList.add('video-ready');
}
function showBrandPoster() {
  filmFrame.classList.remove('video-ready');
}
// Keep the uploaded 1080p film on every connection; use the poster while it loads.
function configureBrandFilm() {
  showBrandPoster();
  brandVideo.muted = true;
  brandVideo.autoplay = motion.matches;
  if (!motion.matches) {
    brandVideo.pause();
    return;
  }
  const source = portraitFilm.matches ? brandVideo.dataset.mobileSrc : brandVideo.dataset.desktopSrc;
  if (brandVideo.getAttribute('src') !== source) {
    brandVideo.src = source;
    brandVideo.load();
  }
  const playback = brandVideo.play();
  if (playback) playback.catch(showBrandPoster);
}
brandVideo.addEventListener('playing', revealBrandFilm);
brandVideo.addEventListener('error', showBrandPoster);
portraitFilm.addEventListener('change', configureBrandFilm);
motion.addEventListener('change', configureBrandFilm);
configureBrandFilm();
const header = document.querySelector('.header');
const menuButton = document.querySelector('.menu-toggle');
const primaryNav = document.querySelector('#primary-nav');
header.classList.add('nav-enhanced');
menuButton.hidden = false;
function closeMenu() {
  header.classList.remove('menu-open');
  menuButton.setAttribute('aria-expanded', 'false');
}
menuButton.addEventListener('click', () => {
  const open = header.classList.toggle('menu-open');
  menuButton.setAttribute('aria-expanded', String(open));
});
primaryNav.addEventListener('click', (event) => {
  if (event.target.closest('a')) closeMenu();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && header.classList.contains('menu-open')) {
    closeMenu();
    menuButton.focus();
  }
});
document.addEventListener('click', (event) => {
  if (!header.contains(event.target)) closeMenu();
});
window.matchMedia('(max-width:640px)').addEventListener('change', closeMenu);

const filmToggle = document.querySelector('#film-toggle');
function updateFilmToggle() {
  filmToggle.hidden = !motion.matches || Boolean(brandVideo.error);
  filmToggle.textContent = brandVideo.paused ? 'Play film' : 'Pause film';
}
filmToggle.addEventListener('click', () => {
  if (brandVideo.paused) brandVideo.play().catch(showBrandPoster);
  else brandVideo.pause();
});
for (const event of ['playing','pause','error']) brandVideo.addEventListener(event, updateFilmToggle);
motion.addEventListener('change', updateFilmToggle);
updateFilmToggle();

// Render one visible client homepage at a time at a scaled browser viewport.
const featuredImage = document.querySelector('.desktop-preview img');
const featuredScreen = document.createElement('div');
featuredScreen.className = 'featured-screen';
featuredImage.replaceWith(featuredScreen);
featuredScreen.append(featuredImage);
const screens = [featuredScreen, ...document.querySelectorAll('.project-preview')];
const ratios = new Map();
let activeScreen;
let liveFrame;
let automatic = motion.matches && !navigator.connection?.saveData && !['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType);

function fitLiveFrame() {
  if (!(liveFrame instanceof HTMLIFrameElement)) return;
  const width = activeScreen.clientWidth;
  const viewport = 1100;
  const scale = width / viewport;
  liveFrame.style.width = viewport + 'px';
  liveFrame.style.height = Math.ceil(activeScreen.clientHeight / scale) + 'px';
  liveFrame.style.transform = 'scale(' + scale + ')';
}
const screenResize = new ResizeObserver(fitLiveFrame);
const phonePreview = matchMedia('(max-width:640px)');
phonePreview.addEventListener('change', () => {
  const screen = activeScreen;
  showLive(null);
  if (screen) showLive(screen);
});
function showLive(screen) {
  if (screen === activeScreen) return;
  if (activeScreen) {
    screenResize.unobserve(activeScreen);
    liveFrame.remove();
  }
  activeScreen = screen;
  liveFrame = null;
  if (!screen) return;
  const project = screen.closest('article');
  const link = project.querySelector('a[href^="https:"]');
  if (phonePreview.matches && project.dataset.previewFilm) {
    const video = document.createElement('video');
    liveFrame = video;
    video.className = 'project-film';
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('aria-hidden', 'true');
    video.addEventListener('playing', () => video.classList.add('playing'));
    const fallback = () => { if (liveFrame === video) showLive(null); };
    video.addEventListener('error', fallback);
    video.src = project.dataset.previewFilm;
    screen.append(video);
    video.play().catch(fallback);
  } else {
    liveFrame = document.createElement('iframe');
    liveFrame.className = 'live-site-frame';
    liveFrame.title = project.querySelector('h3').textContent + ' live preview';
    liveFrame.tabIndex = -1;
    liveFrame.setAttribute('aria-hidden', 'true');
    liveFrame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    liveFrame.allow = 'autoplay';
    liveFrame.src = link.href;
    fitLiveFrame();
    screen.append(liveFrame);
    screenResize.observe(screen);
  }
}
const liveObserver = new IntersectionObserver(entries => {
  for (const entry of entries) ratios.set(entry.target, entry.intersectionRatio);
  if (activeScreen && !ratios.get(activeScreen)) showLive(null);
  if (!automatic) return;
  const best = screens.filter(screen => ratios.get(screen) >= 0.45)
    .sort((a,b) => ratios.get(b) - ratios.get(a))[0];
  if (best) showLive(best);
}, {threshold:[0,0.45,0.7,0.95,1]});
for (const screen of screens) liveObserver.observe(screen);
motion.addEventListener('change', () => {
  automatic = motion.matches && !navigator.connection?.saveData && !['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType);
  if (!automatic) showLive(null);
});

const enquiryForm = document.querySelector('#enquiry-form');
enquiryForm.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(enquiryForm);
  const message = [
    'Hi Cholan Web Studio, I have a project enquiry.',
    'Name: ' + fields.get('client').trim(),
    fields.get('package') && 'Package: ' + fields.get('package'),
    fields.get('business').trim() && 'Business: ' + fields.get('business').trim(),
    'Service: ' + fields.get('service'),
    'Project details: ' + fields.get('details').trim()
  ].filter(Boolean).join('\n');
  const destination = new URL(document.querySelector('.whatsapp-float').href);
  destination.searchParams.set('text', message);
  window.location.assign(destination.href);
});
enquiryForm.hidden = false;

for (const link of document.querySelectorAll('[data-package]')) {
  link.addEventListener('click', () => {
    enquiryForm.elements.package.value = link.dataset.package;
    enquiryForm.elements.service.value = link.dataset.service;
    const interest = document.querySelector('#package-interest');
    interest.textContent = 'Selected package: ' + link.dataset.package;
    interest.hidden = false;
    if (!enquiryForm.elements.details.value.trim()) {
      enquiryForm.elements.details.value = 'I am interested in the ' + link.dataset.package + ' package.';
    }
  });
}

