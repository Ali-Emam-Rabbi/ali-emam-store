'use strict';

const CART_KEY = 'ali_emam_cart';
const THEME_KEY = 'ali_emam_theme';
const CURRENCY = '\u09f3';
let revealObserver = null;
window.CURRENCY = CURRENCY;
const REVIEWS = [
  {
    name: 'Hussain Ahammed',
    image: 'Images/Review/Hussain Ahammed.jpg',
    text: 'The shopping experience feels polished from start to finish. Product quality and delivery both exceeded my expectations.'
  },
  {
    name: 'Jinia Jahan',
    image: 'Images/Review/Jinia Jahan.jpg',
    text: 'Clean design, smooth browsing, and the product details were very helpful. I found exactly what I needed quickly.'
  },
  {
    name: 'Sadin Khan',
    image: 'Images/Review/Sadin Khan.jpg',
    text: 'The store looks professional and trustworthy. My order arrived on time and the item looked even better in person.'
  },
  {
    name: 'Sristi Sorower',
    image: 'Images/Review/Sristi Sorower.jpg',
    text: 'I really liked how simple the site is to use on mobile. Everything feels premium without being confusing.'
  },
  {
    name: 'Tasnim Akter Meem',
    image: 'Images/Review/Tasnim Akter Meem.jpg',
    text: 'Very smooth checkout and beautifully presented products. This feels like a modern brand people can trust.'
  },
  {
    name: 'Saif Ahamed',
    image: 'Images/Review/Saif Ahamed.jpg',
    text: 'Everything feels premium without being confusing.The store looks professional and trustworthy.'
  }
];

















/* ================= PRODUCT MODULE ================= */
const Products = (() => {
  let allProducts = [];

  function normalizeProduct(row) {
    if (!row) return null;
    return {
      id: Number(row.id),
      name: row.name,
      category: row.category,
      price: Number(row.price),
      originalPrice: row.originalPrice ?? row.original_price ?? null,
      rating: row.rating ?? null,
      reviews: row.reviews ?? 0,
      badge: row.badge ?? null,
      description: row.description ?? '',
      image: row.image ?? '',
      images: row.images ?? null,
      inStock: row.inStock ?? row.in_stock ?? true,
      featured: row.featured ?? false
    };
  }

  async function fetchFromBackend() {
    try {
      const client = await (window.insforgeReady || Promise.reject(new Error('InsForge not loaded')));
      const { data, error } = await client.database.from('products').select();
      if (error) throw error;
      const normalized = (data || []).map(normalizeProduct).filter(Boolean);
      return normalized;
    } catch (err) {
      console.warn('InsForge products fetch failed, falling back to local JSON.', err);
      return null;
    }
  }

  async function fetchAll() {
    if (allProducts.length) return allProducts;

    try {
      const backend = await fetchFromBackend();
      if (backend && backend.length) {
        allProducts = backend;
        return allProducts;
      }

      const response = await fetch('data/products.json');
      if (!response.ok) throw new Error('Failed to load products');
      allProducts = (await response.json()).map(normalizeProduct).filter(Boolean);
      return allProducts;
    } catch (err) {
      const fallback = Array.isArray(window.__ALI_EMAM_PRODUCTS__)
        ? window.__ALI_EMAM_PRODUCTS__.map(normalizeProduct).filter(Boolean)
        : [];
      if (fallback.length) {
        allProducts = fallback;
        return allProducts;
      }
      console.error('Product load error:', err);
      return [];
    }
  }

  async function getById(id) {
    const products = await fetchAll();
    return products.find(product => product.id === Number(id)) || null;
  }

  function sort(products, by) {
    const arr = [...products];
    const map = {
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      'rating': (a, b) => b.rating - a.rating,
      'newest': (a, b) => b.id - a.id,
      'oldest': (a, b) => a.id - b.id
    };
    return map[by] ? arr.sort(map[by]) : arr;
  }

  return { fetchAll, getById, sort };
})();

/* ================= CART MODULE ================= */
const Cart = (() => {
  function read() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (err) {
      console.error('Cart read error:', err);
      return [];
    }
  }

  function write(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartBadge();
  }

  function add(productId, quantity = 1) {
    const cart = read();
    const existing = cart.find(item => item.id === Number(productId));

    if (existing) {
      existing.quantity += quantity;
    } else {
      cart.push({ id: Number(productId), quantity });
    }

    write(cart);
  }

  function update(productId, quantity) {
    const cart = read()
      .map(item => item.id === Number(productId) ? { ...item, quantity } : item)
      .filter(item => item.quantity > 0);

    write(cart);
  }

  function remove(productId) {
    write(read().filter(item => item.id !== Number(productId)));
  }

  function count() {
    return read().reduce((sum, item) => sum + item.quantity, 0);
  }

  return { read, add, update, remove, count };
})();

/* ================= UI ================= */
const UI = (() => {
  function formatPrice(price) {
    return `${CURRENCY}${Number(price).toLocaleString()}`;
  }

  function badgeClass(badge) {
    const normalized = String(badge || '').toLowerCase();
    if (normalized.includes('sale')) return 'badge-sale';
    if (normalized.includes('new')) return 'badge-new';
    if (normalized.includes('popular')) return 'badge-popular';
    if (normalized.includes('best')) return 'badge-best';
    if (normalized.includes('top')) return 'badge-top';
    return 'badge-eco';
  }

  function ratingStars(rating) {
    const full = Math.round(Number(rating) || 0);
    return '<i class="fa-solid fa-star"></i>'.repeat(Math.max(0, Math.min(5, full))) + '<i class="fa-regular fa-star"></i>'.repeat(Math.max(0, 5 - full));
  }

  function productCardHTML(product) {
    const badge = product.badge
      ? `<span class="product-badge ${badgeClass(product.badge)}">${product.badge}</span>`
      : '';

    return `
      <article class="product-card fade-in" data-product-id="${product.id}">
        <a class="product-img-wrap" href="product-details.html?id=${product.id}" aria-label="View ${product.name}">
          ${badge}
          <img src="${product.image}" alt="${product.name}">
        </a>

        <div class="product-body">
          <span class="product-category">${product.category}</span>
          <h3 class="product-name">
            <a href="product-details.html?id=${product.id}">${product.name}</a>
          </h3>

          <div class="product-rating">
            <span class="stars" aria-hidden="true">${ratingStars(product.rating)}</span>
            <span class="rating-count">(${product.reviews || 0})</span>
          </div>

          <div class="product-footer">
            <div class="product-prices">
              <span class="price-current">${formatPrice(product.price)}</span>
              ${product.originalPrice && product.originalPrice > product.price
                ? `<span class="price-original">${formatPrice(product.originalPrice)}</span>`
                : ''}
            </div>

            ${product.inStock
              ? `<button class="add-to-cart-btn" type="button" data-add-to-cart="${product.id}" aria-label="Add ${product.name} to cart">+</button>`
              : `<span class="out-of-stock-tag">Out of stock</span>`}
          </div>
        </div>
      </article>
    `;
  }

  function toast(message, type = 'success') {
    const iconMap = {
      success: '<i class="fa-solid fa-circle-check" aria-hidden="true"></i>',
      error: '<i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>',
      warning: '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>',
      info: '<i class="fa-solid fa-circle-info" aria-hidden="true"></i>'
    };

    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      container.setAttribute('aria-atomic', 'true');
      document.body.appendChild(container);
    }

    const tone = iconMap[type] ? type : 'info';
    const toastEl = document.createElement('div');
    toastEl.className = `toast ${tone}`;
    toastEl.innerHTML = `
      <span class="toast-icon">${iconMap[tone]}</span>
      <div class="toast-body">
        <span class="toast-message">${message}</span>
      </div>
      <span class="toast-progress"></span>
    `;
    container.appendChild(toastEl);

    const removeToast = () => {
      toastEl.classList.add('fade-out');
      window.setTimeout(() => {
        toastEl.remove();
        if (!container.children.length) container.remove();
      }, 360);
    };

    requestAnimationFrame(() => toastEl.classList.add('show'));
    const autoTimer = window.setTimeout(removeToast, 3600);
    toastEl.addEventListener('mouseenter', () => window.clearTimeout(autoTimer), { once: true });
    toastEl.addEventListener('click', removeToast, { once: true });
  }

  window.showToast = toast;
  return { formatPrice, productCardHTML, ratingStars, toast, badgeClass };
})();

/* ================= HELPERS ================= */
function updateCartBadge() {
  document.querySelectorAll('#cart-badge').forEach(badge => {
    const count = Cart.count();
    badge.textContent = count;
    badge.classList.toggle('hidden', count === 0);
  });
}

function setupGlobalProductActions() {
  document.addEventListener('click', event => {
    const addBtn = event.target.closest('[data-add-to-cart]');
    if (!addBtn) return;

    event.preventDefault();
    const productId = Number(addBtn.getAttribute('data-add-to-cart'));
    Cart.add(productId, 1);
    addBtn.classList.add('added');
    addBtn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
    UI.toast('Added to cart', 'success');

    setTimeout(() => {
      addBtn.classList.remove('added');
      addBtn.textContent = '+';
    }, 1000);
  });
}

function setupMobileNav() {
  const nav = document.getElementById('mobile-nav');
  const toggle = document.getElementById('menu-toggle');
  const closeBtn = document.getElementById('mobile-close');
  const overlay = document.getElementById('mobile-overlay');

  if (!nav || !toggle || !closeBtn || !overlay) return;

  const close = () => {
    nav.classList.remove('open');
    document.body.classList.remove('mobile-nav-open');
    toggle.setAttribute('aria-expanded', 'false');
  };

  const open = () => {
    nav.classList.add('open');
    document.body.classList.add('mobile-nav-open');
    toggle.setAttribute('aria-expanded', 'true');
  };

  const toggleNav = () => {
    if (nav.classList.contains('open')) {
      close();
    } else {
      open();
    }
  };

  toggle.addEventListener('click', toggleNav);
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', close);
  nav.querySelectorAll('.mobile-nav-links a').forEach(link => {
    link.addEventListener('click', close);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      close();
    }
  });
}

function setupAccountIcons() {
  document.querySelectorAll('.nav-icon-btn[aria-label="Account"]').forEach(link => {
    link.innerHTML = '<i class="fa-regular fa-user"></i>';
  });
}

function setupCartIcons() {
  document.querySelectorAll('.nav-icon-btn[aria-label="Shopping cart"]').forEach(link => {
    const badge = link.querySelector('.cart-badge');
    link.innerHTML = '<i class="fa-solid fa-cart-shopping"></i>';
    if (badge) link.appendChild(badge);
  });

  document.querySelectorAll('.mobile-nav-links a[href="cart.html"]').forEach(link => {
    link.innerHTML = '<i class="fa-solid fa-cart-shopping"></i> Cart';
  });
}

function ensureAboutLinks() {
  const desktopLists = document.querySelectorAll('.nav-links');
  const mobileLists = document.querySelectorAll('.mobile-nav-links');
  const current = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();

  desktopLists.forEach(list => {
    const hasAbout = [...list.querySelectorAll('a')].some(anchor => anchor.getAttribute('href') === 'about.html');
    if (hasAbout) return;

    const contactItem = [...list.children].find(item => item.querySelector('a[href="contact.html"]'));
    const li = document.createElement('li');
    li.innerHTML = '<a href="about.html">About</a>';
    if (contactItem) {
      list.insertBefore(li, contactItem);
    } else {
      list.appendChild(li);
    }
  });

  mobileLists.forEach(list => {
    const hasAbout = [...list.querySelectorAll('a')].some(anchor => anchor.getAttribute('href') === 'about.html');
    if (hasAbout) return;

    const contactItem = [...list.children].find(item => item.querySelector('a[href="contact.html"]'));
    const li = document.createElement('li');
    li.innerHTML = '<a href="about.html">About</a>';
    if (contactItem) {
      list.insertBefore(li, contactItem);
    } else {
      list.appendChild(li);
    }
  });

  document.querySelectorAll('.nav-links a, .mobile-nav-links a').forEach(anchor => {
    const href = (anchor.getAttribute('href') || '').toLowerCase();
    if (href === current || (current === '' && href === 'index.html')) {
      anchor.classList.add('active');
    }
  });
}

function setupCategoryIcons() {
  const iconMap = {
    'Electronics': 'Images/Electronics.png',
    'Accessories': 'Images/Accessories.png',
    'Clothing': 'Images/Clothing.png',
    'Kitchen': 'Images/kitchen.png'
  };

  document.querySelectorAll('.category-card').forEach(card => {
    const name = card.querySelector('.cat-name')?.textContent?.trim();
    const iconWrap = card.querySelector('.cat-icon');
    const src = name ? iconMap[name] : null;
    if (!iconWrap || !src) return;

    iconWrap.innerHTML = `<img src="${src}" alt="" class="cat-icon-img">`;
  });
}

function updateCategoryCounts(products) {
  const counts = products.reduce((map, product) => {
    map[product.category] = (map[product.category] || 0) + 1;
    return map;
  }, {});

  document.querySelectorAll('.filter-item').forEach(item => {
    const checkbox = item.querySelector('.cat-filter');
    const countEl = item.querySelector('.filter-count');
    if (!checkbox || !countEl) return;
    countEl.textContent = counts[checkbox.value] || 0;
  });

  document.querySelectorAll('.category-card').forEach(card => {
    const name = card.querySelector('.cat-name')?.textContent?.trim();
    const countEl = card.querySelector('.cat-count');
    if (!name || !countEl) return;
    const count = counts[name] || 0;
    countEl.textContent = `${count} item${count === 1 ? '' : 's'}`;
  });
}

function setupShopSearch() {
  const toolbar = document.querySelector('.products-toolbar');
  if (!toolbar || document.getElementById('product-search')) return;

  const actions = document.createElement('div');
  actions.className = 'products-toolbar-actions';
  actions.innerHTML = `
    <label for="product-search" class="sr-only">Search products</label>
    <div class="shop-search">
      <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
      <input type="search" id="product-search" class="shop-search-input" placeholder="Search by product name" aria-label="Search products by name">
    </div>
  `;

  const sortSelect = toolbar.querySelector('#sort-select');
  const sortLabel = toolbar.querySelector('label[for="sort-select"]');
  if (sortLabel) actions.appendChild(sortLabel);
  if (sortSelect) actions.appendChild(sortSelect);
  toolbar.appendChild(actions);
}

function setupReviewsSection() {
  const homeProductsSection = document.querySelector('#featured-grid')?.closest('.products-section');
  if (!homeProductsSection || document.getElementById('reviews-section')) return;

  const section = document.createElement('section');
  section.className = 'reviews-section';
  section.id = 'reviews-section';
  section.setAttribute('aria-labelledby', 'reviews-title');
  section.innerHTML = `
    <div class="section-header">
      <span class="section-label">Trusted By</span>
      <h2 class="section-title" id="reviews-title">Customer Reviews</h2>
      <p class="section-subtitle">Real feedback from customers who enjoyed the quality, presentation, and overall experience.</p>
    </div>
    <div class="reviews-grid">
      ${REVIEWS.map(review => `
        <article class="review-card">
          <div class="review-head">
            <img src="${review.image}" alt="${review.name}" class="review-avatar">
            <div>
              <h3 class="review-name">${review.name}</h3>
              <div class="review-stars" aria-hidden="true"><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i></div>
            </div>
          </div>
          <p class="review-text">${review.text}</p>
        </article>
      `).join('')}
    </div>
  `;

  homeProductsSection.insertAdjacentElement('afterend', section);
}

function setupSocialComingSoon() {
  const loginForm = document.getElementById('login-form');
  if (!loginForm) return;

  const googleBtn = document.querySelector('.social-auth-btn');
  if (!googleBtn) return;

  googleBtn.addEventListener('click', event => {
    event.preventDefault();
    UI.toast('Coming Soon', 'warning');
  });
}

function setupPasswordToggles() {
  document.querySelectorAll('[data-password-toggle]').forEach(toggle => {
    toggle.addEventListener('click', () => {
      const targetId = toggle.getAttribute('data-password-toggle');
      const input = document.getElementById(targetId);
      const icon = toggle.querySelector('i');
      if (!input || !icon) return;

      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      toggle.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
      toggle.setAttribute('aria-pressed', String(isPassword));
      icon.className = isPassword ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
    });
  });
}

function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.setAttribute('data-theme', 'dark');
  } else {
    root.removeAttribute('data-theme');
  }

  root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';

  document.querySelectorAll('.theme-toggle').forEach(toggle => {
    const icon = toggle.querySelector('i');
    const label = toggle.querySelector('.theme-toggle-label');
    const isDark = theme === 'dark';
    toggle.setAttribute('aria-pressed', String(isDark));
    toggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    if (icon) icon.className = isDark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    if (label) label.textContent = isDark ? 'Light' : 'Dark';
  });
}

function setupThemeToggle() {
  const navActionsList = document.querySelectorAll('.nav-actions');
  navActionsList.forEach(actions => {
    if (actions.querySelector('.theme-toggle')) return;

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'nav-icon-btn theme-toggle';
    toggle.setAttribute('aria-label', 'Switch to dark mode');
    toggle.setAttribute('aria-pressed', 'false');
    toggle.innerHTML = '<i class="fa-solid fa-moon" aria-hidden="true"></i><span class="theme-toggle-label">Dark</span>';

    const menuBtn = actions.querySelector('.menu-toggle');
    if (menuBtn) {
      actions.insertBefore(toggle, menuBtn);
    } else {
      actions.appendChild(toggle);
    }

    toggle.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
    });
  });

  const saved = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(saved);
}

function setupRevealAnimations(scope = document) {
  const targets = scope.querySelectorAll('.hero, .categories-section, .products-section, .promo-banner, .page-hero, .product-detail, .cart-page, .contact-page, .about-page, .reviews-section, .footer, .sidebar-widget, .product-card');
  if (!targets.length) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) {
    targets.forEach(item => item.classList.add('is-visible'));
    return;
  }

  if (!('IntersectionObserver' in window)) {
    targets.forEach(item => {
      item.classList.add('reveal-section', 'is-visible');
    });
    return;
  }

  if (!revealObserver) {
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        entry.target.classList.toggle('is-visible', entry.isIntersecting);
      });
    }, {
      threshold: 0.08,
      rootMargin: '0px 0px -4% 0px'
    });
  }

  targets.forEach(item => {
    if (!item.classList.contains('reveal-section')) item.classList.add('reveal-section');
    revealObserver.observe(item);
  });
}

function fixBrokenIconsAndText() {
  document.querySelectorAll('.cart-empty-icon').forEach(icon => {
    icon.innerHTML = '<i class="fa-solid fa-cart-shopping" aria-hidden="true"></i>';
  });

  document.querySelectorAll('.nav-icon-btn[aria-label="Shopping cart"]').forEach(link => {
    const badge = link.querySelector('.cart-badge');
    link.innerHTML = '<i class="fa-solid fa-cart-shopping"></i>';
    if (badge) link.appendChild(badge);
  });

  document.querySelectorAll('.nav-icon-btn[aria-label="Account"]').forEach(link => {
    link.innerHTML = '<i class="fa-regular fa-user"></i>';
  });

  document.querySelectorAll('.mobile-nav-links a[href="cart.html"]').forEach(link => {
    link.innerHTML = '<i class="fa-solid fa-cart-shopping"></i> Cart';
  });

  document.querySelectorAll('#checkout-btn').forEach(btn => {
    btn.innerHTML = '<i class="fa-solid fa-lock" aria-hidden="true"></i> Proceed to Checkout';
  });

  document.querySelectorAll('.trust-badge-icon').forEach((icon, index) => {
    const icons = [
      '<i class="fa-solid fa-lock"></i>',
      '<i class="fa-solid fa-rotate-left"></i>',
      '<i class="fa-solid fa-truck-fast"></i>'
    ];
    if (icons[index]) icon.innerHTML = icons[index];
  });
}

/* ================= HOME PAGE ================= */
async function initHomePage() {
  const featuredGrid = document.getElementById('featured-grid');
  if (!featuredGrid) return;

  const products = await Products.fetchAll();
  updateCategoryCounts(products);
  setupReviewsSection();
  const tabs = [...document.querySelectorAll('.filter-tab')];
  let current = 'All';

  function getFiltered() {
    const featured = products.filter(product => product.featured);
    if (current === 'All') return featured;
    const target = current === 'Tech' ? 'Electronics' : current;
    return featured.filter(product => product.category === target);
  }

  function render() {
    featuredGrid.innerHTML = getFiltered().map(UI.productCardHTML).join('');
    setupRevealAnimations(document);
  }

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(item => {
        item.classList.remove('active');
        item.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      current = tab.dataset.filter || 'All';
      render();
    });
  });

  render();
}

/* ================= PRODUCTS PAGE ================= */
async function initProductsPage() {
  const grid = document.getElementById('products-grid');
  if (!grid) return;

  document.querySelector('.products-page')?.classList.add('is-visible');
  document.querySelectorAll('.products-page .sidebar-widget').forEach(widget => {
    widget.classList.add('is-visible');
  });

  setupShopSearch();
  const products = await Products.fetchAll();
  updateCategoryCounts(products);
  const priceSlider = document.getElementById('price-range');
  const priceVal = document.getElementById('price-value');
  const sortSelect = document.getElementById('sort-select');
  const searchInput = document.getElementById('product-search');
  const resultsCount = document.getElementById('results-count');
  const categoryQuery = new URLSearchParams(window.location.search).get('cat');
  let filtered = categoryQuery
    ? products.filter(product => product.category === categoryQuery)
    : [...products];

  function render(list) {
    grid.innerHTML = list.length
      ? list.map(UI.productCardHTML).join('')
      : '<p>No products found</p>';

    if (resultsCount) {
      resultsCount.textContent = `${list.length} product${list.length === 1 ? '' : 's'} found`;
    }

    setupRevealAnimations(document);
    grid.querySelectorAll('.product-card').forEach(card => {
      card.classList.add('is-visible');
    });
  }

  function applySortAndPrice(list) {
    let result = [...list];
    const searchTerm = searchInput ? searchInput.value.trim().toLowerCase() : '';

    if (searchTerm) {
      result = result.filter(product => product.name.toLowerCase().includes(searchTerm));
    }

    if (priceSlider) {
      result = result.filter(product => product.price <= Number(priceSlider.value));
    }

    if (sortSelect && sortSelect.value) {
      result = Products.sort(result, sortSelect.value);
    }

    return result;
  }

  document.querySelectorAll('.cat-filter').forEach(checkbox => {
    if (categoryQuery && checkbox.value === categoryQuery) checkbox.checked = true;
    checkbox.addEventListener('change', () => {
      const checked = [...document.querySelectorAll('.cat-filter:checked')].map(item => item.value);
      filtered = checked.length
        ? products.filter(product => checked.includes(product.category))
        : [...products];
      render(applySortAndPrice(filtered));
    });
  });

  if (priceSlider) {
    priceSlider.addEventListener('input', () => {
      if (priceVal) priceVal.textContent = `${CURRENCY}${Number(priceSlider.value).toLocaleString()}`;
      render(applySortAndPrice(filtered));
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener('change', () => render(applySortAndPrice(filtered)));
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => render(applySortAndPrice(filtered)));
  }

  render(applySortAndPrice(filtered));
}

/* ================= PRODUCT DETAIL PAGE ================= */
async function initProductDetailPage() {
  const root = document.getElementById('product-detail-root');
  if (!root) return;

  const params = new URLSearchParams(window.location.search);
  const product = await Products.getById(params.get('id') || 1);
  if (!product) return;

  const mainImg = document.getElementById('main-product-img');
  const thumbGrid = document.getElementById('thumb-grid');
  const addBtn = document.getElementById('detail-add-to-cart');
  const qtyDisplay = document.getElementById('qty-display');
  let quantity = 1;

  document.getElementById('detail-category').textContent = product.category;
  document.getElementById('detail-name').textContent = product.name;
  document.getElementById('detail-rating').innerHTML = UI.ratingStars(product.rating);
  document.getElementById('detail-reviews').textContent = `${product.rating} (${product.reviews} reviews)`;
  document.getElementById('detail-price').textContent = UI.formatPrice(product.price);
  document.getElementById('detail-desc').textContent = product.description;

  const originalPrice = document.getElementById('detail-original-price');
  const save = document.getElementById('detail-save');
  const badge = document.getElementById('detail-badge');

  if (product.originalPrice && product.originalPrice > product.price) {
    originalPrice.textContent = UI.formatPrice(product.originalPrice);
    save.textContent = `Save ${UI.formatPrice(product.originalPrice - product.price)}`;
  } else {
    originalPrice.textContent = '';
    save.textContent = '';
  }

  if (product.badge) {
    badge.textContent = product.badge;
    badge.className = `product-badge ${UI.badgeClass(product.badge)}`;
  } else {
    badge.style.display = 'none';
  }

  const images = product.images && product.images.length ? product.images : [product.image];
  mainImg.src = images[0];
  mainImg.alt = product.name;
  thumbGrid.innerHTML = images.map((image, index) => `
    <button class="thumb-btn ${index === 0 ? 'active' : ''}" type="button" data-thumb="${image}" aria-label="View image ${index + 1}">
      <img src="${image}" alt="${product.name} thumbnail ${index + 1}">
    </button>
  `).join('');

  thumbGrid.addEventListener('click', event => {
    const btn = event.target.closest('[data-thumb]');
    if (!btn) return;
    mainImg.src = btn.getAttribute('data-thumb');
    thumbGrid.querySelectorAll('.thumb-btn').forEach(item => item.classList.remove('active'));
    btn.classList.add('active');
  });

  document.getElementById('qty-inc')?.addEventListener('click', () => {
    quantity += 1;
    qtyDisplay.textContent = quantity;
  });

  document.getElementById('qty-dec')?.addEventListener('click', () => {
    quantity = Math.max(1, quantity - 1);
    qtyDisplay.textContent = quantity;
  });

  addBtn?.addEventListener('click', () => {
    Cart.add(product.id, quantity);
    UI.toast('Added to cart', 'success');
  });

  const relatedGrid = document.getElementById('related-grid');
  if (relatedGrid) {
    const all = await Products.fetchAll();
    relatedGrid.innerHTML = all
      .filter(item => item.id !== product.id && item.category === product.category)
      .slice(0, 4)
      .map(UI.productCardHTML)
      .join('');
  }
}

/* ================= CART PAGE ================= */
async function initCartPage() {
  const container = document.getElementById('cart-items-container');
  if (!container) return;

  const products = await Products.fetchAll();
  const emptyState = document.getElementById('cart-empty');
  const main = document.getElementById('cart-main');
  const countEl = document.getElementById('cart-item-count');

  function getCartProducts() {
    return Cart.read().map(item => {
      const product = products.find(entry => entry.id === item.id);
      return product ? { ...product, quantity: item.quantity } : null;
    }).filter(Boolean);
  }

  function render() {
    const items = getCartProducts();
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

    if (countEl) countEl.textContent = itemCount ? `(${itemCount} items)` : '';

    if (!items.length) {
      emptyState.style.display = 'block';
      main.style.display = 'none';
      return;
    }

    emptyState.style.display = 'none';
    main.style.display = 'grid';

    container.innerHTML = items.map(item => `
      <article class="cart-item" data-cart-id="${item.id}">
        <a class="cart-item-img" href="product-details.html?id=${item.id}">
          <img src="${item.image}" alt="${item.name}">
        </a>
        <div class="cart-item-info">
          <div class="cart-item-category">${item.category}</div>
          <h3 class="cart-item-name"><a href="product-details.html?id=${item.id}">${item.name}</a></h3>
          <div class="cart-item-price">${UI.formatPrice(item.price)}</div>
        </div>
        <div class="cart-item-controls">
          <button class="qty-btn" type="button" data-qty-dec="${item.id}">-</button>
          <span class="qty-display">${item.quantity}</span>
          <button class="qty-btn" type="button" data-qty-inc="${item.id}">+</button>
        </div>
        <div class="cart-item-total">${UI.formatPrice(item.price * item.quantity)}</div>
        <button class="remove-item-btn" type="button" data-remove-item="${item.id}" aria-label="Remove ${item.name}">✕</button>
      </article>
    `).join('');

    const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shipping = subtotal >= 75 ? 0 : 10;
    const tax = subtotal * 0.08;
    const total = subtotal + shipping + tax;

    document.getElementById('summary-subtotal').textContent = UI.formatPrice(subtotal);
    document.getElementById('summary-shipping').textContent = shipping === 0 ? 'Free' : UI.formatPrice(shipping);
    document.getElementById('summary-tax').textContent = UI.formatPrice(tax);
    document.getElementById('summary-total').textContent = UI.formatPrice(total);
  }

  container.addEventListener('click', event => {
    const inc = event.target.closest('[data-qty-inc]');
    const dec = event.target.closest('[data-qty-dec]');
    const remove = event.target.closest('[data-remove-item]');

    if (inc) {
      const id = Number(inc.getAttribute('data-qty-inc'));
      const item = Cart.read().find(entry => entry.id === id);
      if (item) Cart.update(id, item.quantity + 1);
      render();
      return;
    }

    if (dec) {
      const id = Number(dec.getAttribute('data-qty-dec'));
      const item = Cart.read().find(entry => entry.id === id);
      if (item) Cart.update(id, item.quantity - 1);
      render();
      return;
    }

    if (remove) {
      Cart.remove(Number(remove.getAttribute('data-remove-item')));
      render();
    }
  });

  document.getElementById('checkout-btn')?.addEventListener('click', () => {
    window.location.href = 'checkout.html';
  });

  document.getElementById('apply-coupon')?.addEventListener('click', () => {
    UI.toast('Coupon applied', 'success');
  });

  render();
}

/* ================= CHECKOUT PAGE ================= */
async function initCheckoutPage() {
  const form = document.getElementById('checkout-form');
  if (!form) return;

  const itemsWrap = document.getElementById('checkout-items');
  const products = await Products.fetchAll();

  function getCartProducts() {
    return Cart.read().map(item => {
      const product = products.find(entry => entry.id === item.id);
      return product ? { ...product, quantity: item.quantity } : null;
    }).filter(Boolean);
  }

  function calcTotals(items) {
    const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shipping = subtotal >= 75 ? 0 : (items.length ? 10 : 0);
    const tax = subtotal * 0.08;
    const total = subtotal + shipping + tax;
    return { subtotal, shipping, tax, total };
  }

  function render() {
    const items = getCartProducts();
    if (!items.length) {
      UI.toast('Your cart is empty', 'warning');
      window.location.href = 'cart.html';
      return;
    }

    if (itemsWrap) {
      itemsWrap.innerHTML = items.map(item => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:var(--space-md)">
          <div style="display:flex;align-items:center;gap:var(--space-md);min-width:0">
            <img src="${item.image}" alt="${item.name}" style="width:44px;height:44px;object-fit:cover;border-radius:10px;border:1px solid var(--clr-border)">
            <div style="min-width:0">
              <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${item.name}</div>
              <div style="font-size:0.85rem;color:var(--clr-text-muted)">Qty: ${item.quantity}</div>
            </div>
          </div>
          <div style="font-family:var(--font-mono)">${UI.formatPrice(item.price * item.quantity)}</div>
        </div>
      `).join('');
    }

    const totals = calcTotals(items);
    document.getElementById('co-subtotal').textContent = UI.formatPrice(totals.subtotal);
    document.getElementById('co-shipping').textContent = totals.shipping === 0 ? 'Free' : UI.formatPrice(totals.shipping);
    document.getElementById('co-tax').textContent = UI.formatPrice(totals.tax);
    document.getElementById('co-total').textContent = UI.formatPrice(totals.total);
  }

  function setFieldError(id, message) {
    const el = document.getElementById(id);
    if (el) el.textContent = message || '';
  }

  if (window.AliEmamFirebaseReady) {
    try {
      const firebaseApi = await window.AliEmamFirebaseReady;
      const user = firebaseApi.auth.currentUser;
      if (user) {
        const profile = await firebaseApi.getUserProfile(user.uid);
        const nameInput = document.getElementById('co-name');
        const emailInput = document.getElementById('co-email');
        const phoneInput = document.getElementById('co-phone');
        const addressInput = document.getElementById('co-address');

        if (nameInput && !nameInput.value) nameInput.value = profile?.name || user.displayName || '';
        if (emailInput && !emailInput.value) emailInput.value = user.email || profile?.email || '';
        if (phoneInput && !phoneInput.value) phoneInput.value = profile?.phone || '';
        if (addressInput && !addressInput.value) addressInput.value = profile?.address || '';
      }
    } catch (error) {
      console.warn('Checkout prefill skipped:', error);
    }
  }

  render();

  form.addEventListener('submit', async event => {
    event.preventDefault();

    const items = getCartProducts();
    if (!items.length) {
      UI.toast('Your cart is empty', 'warning');
      window.location.href = 'cart.html';
      return;
    }

    const name = String(document.getElementById('co-name')?.value || '').trim();
    const email = String(document.getElementById('co-email')?.value || '').trim();
    const phone = String(document.getElementById('co-phone')?.value || '').trim();
    const address = String(document.getElementById('co-address')?.value || '').trim();

    setFieldError('co-name-error', '');
    setFieldError('co-email-error', '');
    setFieldError('co-phone-error', '');
    setFieldError('co-address-error', '');

    let hasError = false;
    if (!name) { setFieldError('co-name-error', 'Name is required'); hasError = true; }
    if (!email || !email.includes('@')) { setFieldError('co-email-error', 'Valid email is required'); hasError = true; }
    if (!address) { setFieldError('co-address-error', 'Address is required'); hasError = true; }
    if (hasError) return;

    const btn = document.getElementById('place-order-btn');
    const prevText = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Processing...';
    }

    try {
      const firebaseApi = await (window.AliEmamFirebaseReady || Promise.reject(new Error('Firebase is not ready')));
      const { subtotal, shipping, tax, total } = calcTotals(items);

      const payload = {
        name,
        email,
        phone: phone || null,
        address,
        products: items.map(item => ({
          id: item.id,
          name: item.name,
          price: item.price,
          quantity: item.quantity
        })),
        subtotal,
        shipping,
        tax,
        total
      };

      const savedOrder = await firebaseApi.saveOrder(payload, firebaseApi.auth.currentUser);

      Cart.write([]);
      UI.toast(`Order placed successfully! ID: ${savedOrder.orderId}`, 'success');
      setTimeout(() => { window.location.href = 'products.html'; }, 900);
    } catch (err) {
      console.error('Order submit failed:', err);
      UI.toast('Order failed. Please try again.', 'warning');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prevText;
      }
    }
  });
}

/* ================= INIT ================= */
document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  setupThemeToggle();
  fixBrokenIconsAndText();
  setupGlobalProductActions();
  setupMobileNav();
  setupAccountIcons();
  setupCartIcons();
  ensureAboutLinks();
  setupCategoryIcons();
  setupSocialComingSoon();
  setupPasswordToggles();
  setupRevealAnimations();
  initHomePage();
  initProductsPage();
  initProductDetailPage();
  initCartPage();
  initCheckoutPage();
});
