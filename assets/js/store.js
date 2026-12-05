/* ==========================================================================
   ALHEZ Medical Supplies — E-Commerce Store Engine
   Cart state, product rendering, quick-view modal, Email & WhatsApp checkout
   ========================================================================== */

(function () {
  const CART_KEY = "alhez_cart_v1";
  const WHATSAPP_NUMBER = "255757382236";

  function formatTZS(amount) {
    return "TZS " + Number(amount || 0).toLocaleString("en-TZ");
  }

  function getCatalog() {
    return Array.isArray(window.ALHEZ_CATALOG) ? window.ALHEZ_CATALOG : [];
  }

  function getCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (e) {}
    updateBagUI();
  }

  function findProduct(id) {
    return getCatalog().find((p) => p.id === id);
  }

  function addToCart(productId, qty) {
    const product = findProduct(productId);
    if (!product) return;
    const addQty = Math.max(1, Number(qty) || 1);
    const cart = getCart();
    const existing = cart.find((item) => item.id === productId);
    if (existing) {
      existing.qty += addQty;
    } else {
      cart.push({ id: productId, qty: addQty });
    }
    saveCart(cart);
    showToast(`Added "${product.name}" to your bag`);
  }

  function updateQty(productId, delta) {
    let cart = getCart();
    cart = cart
      .map((item) => (item.id === productId ? { ...item, qty: item.qty + delta } : item))
      .filter((item) => item.qty > 0);
    saveCart(cart);
  }

  function removeFromCart(productId) {
    const cart = getCart().filter((item) => item.id !== productId);
    saveCart(cart);
  }

  function clearCart() {
    saveCart([]);
  }

  function getCartDetails() {
    const cart = getCart();
    const items = [];
    let totalCount = 0;
    let subtotal = 0;
    cart.forEach((entry) => {
      const product = findProduct(entry.id);
      if (product) {
        const lineTotal = product.priceTZS * entry.qty;
        items.push({ product, qty: entry.qty, lineTotal });
        totalCount += entry.qty;
        subtotal += lineTotal;
      }
    });
    return { items, totalCount, subtotal };
  }

  function showToast(message) {
    let toast = document.getElementById("alhez-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "alhez-toast";
      toast.className = "store-toast";
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function injectSharedOverlays() {
    if (document.getElementById("alhez-bag-drawer")) return;

    const html = `
      <div class="search-flyout" id="alhez-search-flyout" role="search" aria-label="Search ALHEZ">
        <div class="search-flyout-inner">
          <div class="search-flyout-bar">
            <i class="fas fa-search" style="color:#86868b;font-size:18px;"></i>
            <input type="search" id="alhez-global-search-input" placeholder="Search ALHEZ Store..." autocomplete="off">
            <button type="button" class="icon-close-btn" id="alhez-search-close" aria-label="Close search">&times;</button>
          </div>
          <ul class="search-flyout-results" id="alhez-global-search-results"></ul>
        </div>
      </div>

      <div class="drawer-backdrop" id="alhez-drawer-backdrop"></div>
      <aside class="bag-drawer" id="alhez-bag-drawer" aria-label="Shopping Bag">
        <div class="bag-header">
          <h2>Shopping Bag</h2>
          <button type="button" class="icon-close-btn" id="alhez-bag-close" aria-label="Close bag">&times;</button>
        </div>
        <div class="bag-body" id="alhez-bag-body"></div>
        <div class="bag-footer" id="alhez-bag-footer" style="display:none;">
          <div class="bag-subtotal-row">
            <span>Estimated Subtotal</span>
            <span id="alhez-bag-subtotal">TZS 0</span>
          </div>
          <div class="bag-checkout-actions">
            <button type="button" class="pill-btn pill-btn-primary" id="alhez-open-checkout">Checkout via Email Order</button>
            <button type="button" class="pill-btn pill-btn-whatsapp" id="alhez-whatsapp-checkout">Order via WhatsApp</button>
          </div>
        </div>
      </aside>

      <div class="apple-modal" id="alhez-product-modal" role="dialog" aria-modal="true" aria-label="Product Details">
        <div class="apple-modal-dialog">
          <button type="button" class="icon-close-btn modal-close-abs" data-close-modal="alhez-product-modal" aria-label="Close">&times;</button>
          <div id="alhez-product-modal-content"></div>
        </div>
      </div>

      <div class="apple-modal" id="alhez-checkout-modal" role="dialog" aria-modal="true" aria-label="Complete Order">
        <div class="apple-modal-dialog">
          <button type="button" class="icon-close-btn modal-close-abs" data-close-modal="alhez-checkout-modal" aria-label="Close">&times;</button>
          <h2 style="margin:0 0 6px;font-size:26px;letter-spacing:-0.02em;">Complete Your Order</h2>
          <p style="margin:0 0 20px;color:#6e6e73;font-size:14px;">Submit your bag directly to ALHEZ Medical Supplies. Our team will confirm availability, proforma invoice, and delivery across Tanzania.</p>
          <div id="alhez-checkout-summary" style="background:#f5f5f7;border-radius:14px;padding:14px 16px;margin-bottom:20px;font-size:13px;"></div>
          <form id="alhez-order-form" action="assets/mail/contact.php" method="POST">
            <input type="hidden" name="form_type" value="order">
            <input type="text" name="website" value="" style="display:none;" tabindex="-1" autocomplete="off">
            <input type="hidden" name="comments" id="alhez-order-comments" value="">
            <div class="form-grid-2">
              <div class="apple-field">
                <label for="ord-name">Full Name *</label>
                <input id="ord-name" name="name" type="text" required placeholder="Dr. Amina Hassan">
              </div>
              <div class="apple-field">
                <label for="ord-email">Email Address *</label>
                <input id="ord-email" name="email" type="email" required placeholder="amina@hospital.co.tz">
              </div>
            </div>
            <div class="form-grid-2">
              <div class="apple-field">
                <label for="ord-phone">Phone / WhatsApp *</label>
                <input id="ord-phone" name="phone" type="tel" required placeholder="+255 7XX XXX XXX">
              </div>
              <div class="apple-field">
                <label for="ord-org">Institution / Organization *</label>
                <input id="ord-org" name="organization" type="text" required placeholder="Hospital, Clinic, Lab, or School">
              </div>
            </div>
            <div class="apple-field">
              <label for="ord-location">Delivery City / Region *</label>
              <input id="ord-location" name="location" type="text" required placeholder="Dar es Salaam, Arusha, Mwanza, Dodoma...">
            </div>
            <div class="apple-field">
              <label for="ord-notes">Additional Notes (Optional)</label>
              <textarea id="ord-notes" rows="2" placeholder="LPO details, preferred delivery date, or bulk pricing request..."></textarea>
            </div>
            <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px;">
              <button type="submit" class="pill-btn pill-btn-primary" id="alhez-order-submit">Submit Order Request</button>
              <button type="button" class="pill-btn pill-btn-whatsapp" id="alhez-modal-whatsapp">Send on WhatsApp Instead</button>
            </div>
            <div class="form-status" id="alhez-order-status" role="status"></div>
          </form>
        </div>
      </div>
    `;

    const wrapper = document.createElement("div");
    wrapper.innerHTML = html;
    document.body.appendChild(wrapper);

    document.getElementById("alhez-bag-close").addEventListener("click", closeBag);
    document.getElementById("alhez-drawer-backdrop").addEventListener("click", closeBag);
    document.getElementById("alhez-open-checkout").addEventListener("click", openCheckoutModal);
    document.getElementById("alhez-whatsapp-checkout").addEventListener("click", sendWhatsAppOrder);
    document.getElementById("alhez-modal-whatsapp").addEventListener("click", sendWhatsAppOrder);

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });
    document.querySelectorAll(".apple-modal").forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) modal.classList.remove("open");
      });
    });

    const orderForm = document.getElementById("alhez-order-form");
    orderForm.addEventListener("submit", handleOrderSubmit);
  }

  function openBag() {
    updateBagUI();
    document.getElementById("alhez-drawer-backdrop").classList.add("open");
    document.getElementById("alhez-bag-drawer").classList.add("open");
  }

  function closeBag() {
    const backdrop = document.getElementById("alhez-drawer-backdrop");
    const drawer = document.getElementById("alhez-bag-drawer");
    if (backdrop) backdrop.classList.remove("open");
    if (drawer) drawer.classList.remove("open");
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add("open");
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("open");
  }

  function updateBagUI() {
    const { items, totalCount, subtotal } = getCartDetails();

    document.querySelectorAll(".bag-badge").forEach((badge) => {
      badge.textContent = totalCount;
      badge.classList.toggle("visible", totalCount > 0);
    });

    const body = document.getElementById("alhez-bag-body");
    const footer = document.getElementById("alhez-bag-footer");
    const subtotalEl = document.getElementById("alhez-bag-subtotal");
    if (!body || !footer) return;

    if (items.length === 0) {
      footer.style.display = "none";
      body.innerHTML = `
        <div class="bag-empty">
          <p style="font-size:17px;font-weight:600;color:#1d1d1f;margin-bottom:8px;">Your bag is empty.</p>
          <p style="font-size:14px;margin-bottom:20px;">Browse medical, laboratory, surgical, and diagnostic supplies to add items.</p>
          <a href="products.html" class="pill-btn pill-btn-primary pill-btn-sm">Explore Store</a>
        </div>
      `;
      return;
    }

    footer.style.display = "block";
    subtotalEl.textContent = formatTZS(subtotal);
    body.innerHTML = items
      .map(
        ({ product, qty, lineTotal }) => `
        <div class="bag-item">
          <img src="${product.image}" alt="${product.name}">
          <div class="bag-item-info">
            <p class="bag-item-title">${product.name}</p>
            <p class="bag-item-price">${formatTZS(product.priceTZS)} &times; ${qty} = <strong>${formatTZS(lineTotal)}</strong></p>
            <div class="bag-qty-row">
              <div class="qty-stepper">
                <button type="button" data-qty-minus="${product.id}" aria-label="Decrease quantity">&minus;</button>
                <span>${qty}</span>
                <button type="button" data-qty-plus="${product.id}" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" class="bag-remove-btn" data-qty-remove="${product.id}">Remove</button>
            </div>
          </div>
        </div>
      `
      )
      .join("");

    body.querySelectorAll("[data-qty-minus]").forEach((btn) =>
      btn.addEventListener("click", () => updateQty(btn.getAttribute("data-qty-minus"), -1))
    );
    body.querySelectorAll("[data-qty-plus]").forEach((btn) =>
      btn.addEventListener("click", () => updateQty(btn.getAttribute("data-qty-plus"), 1))
    );
    body.querySelectorAll("[data-qty-remove]").forEach((btn) =>
      btn.addEventListener("click", () => removeFromCart(btn.getAttribute("data-qty-remove")))
    );
  }

  function openProductModal(productId) {
    const product = findProduct(productId);
    if (!product) return;
    const container = document.getElementById("alhez-product-modal-content");
    container.innerHTML = `
      <div class="modal-product-grid">
        <img class="modal-product-img" src="${product.image}" alt="${product.name}">
        <div>
          ${product.badge ? `<div class="product-eyebrow">${product.badge}</div>` : ""}
          <h2 style="margin:0 0 8px;font-size:26px;letter-spacing:-0.02em;">${product.name}</h2>
          <p style="margin:0 0 12px;font-size:18px;font-weight:700;color:#1d1d1f;">${formatTZS(product.priceTZS)} <span style="font-size:13px;font-weight:400;color:#6e6e73;">${product.unit}</span></p>
          <p style="margin:0 0 12px;font-size:14px;color:#6e6e73;">${product.description}</p>
          <ul class="spec-list">
            ${product.specs.map((s) => `<li>&bull; ${s}</li>`).join("")}
          </ul>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="pill-btn pill-btn-primary" id="modal-add-btn">Add to Bag</button>
            <a href="quote.html?product=${encodeURIComponent(product.name)}" class="pill-btn pill-btn-outline">Request Bulk Quote</a>
          </div>
        </div>
      </div>
    `;
    document.getElementById("modal-add-btn").addEventListener("click", () => {
      addToCart(product.id, 1);
      closeModal("alhez-product-modal");
      openBag();
    });
    openModal("alhez-product-modal");
  }

  function buildOrderSummaryText(extraNotes) {
    const { items, subtotal } = getCartDetails();
    const lines = items.map(
      ({ product, qty, lineTotal }) =>
        `- ${product.name} (${qty} x ${formatTZS(product.priceTZS)}) = ${formatTZS(lineTotal)}`
    );
    lines.push(`\nEstimated Total: ${formatTZS(subtotal)}`);
    if (extraNotes) {
      lines.push(`\nNotes: ${extraNotes}`);
    }
    return lines.join("\n");
  }

  function openCheckoutModal() {
    const { items, subtotal } = getCartDetails();
    if (!items.length) return;
    closeBag();
    const summaryEl = document.getElementById("alhez-checkout-summary");
    summaryEl.innerHTML =
      items
        .map(
          ({ product, qty, lineTotal }) =>
            `<div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span>${product.name} &times; ${qty}</span><strong>${formatTZS(lineTotal)}</strong></div>`
        )
        .join("") +
      `<div style="display:flex;justify-content:space-between;border-top:1px solid rgba(0,0,0,0.1);padding-top:8px;margin-top:8px;font-weight:700;"><span>Estimated Total</span><span>${formatTZS(subtotal)}</span></div>`;
    document.getElementById("alhez-order-status").textContent = "";
    openModal("alhez-checkout-modal");
  }

  function sendWhatsAppOrder() {
    const { items } = getCartDetails();
    if (!items.length) return;
    const notes = document.getElementById("ord-notes") ? document.getElementById("ord-notes").value.trim() : "";
    const text = "Hello ALHEZ Medical Supplies, I would like to order:\n\n" + buildOrderSummaryText(notes);
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  async function handleOrderSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const status = document.getElementById("alhez-order-status");
    const submitBtn = document.getElementById("alhez-order-submit");
    const notes = document.getElementById("ord-notes").value.trim();
    document.getElementById("alhez-order-comments").value = buildOrderSummaryText(notes);

    submitBtn.disabled = true;
    status.className = "form-status";
    status.textContent = "Submitting your order...";

    try {
      const res = await fetch(form.action, {
        method: "POST",
        headers: { "X-Requested-With": "XMLHttpRequest" },
        body: new FormData(form)
      });
      const text = await res.text();
      if (res.ok) {
        status.className = "form-status success";
        status.textContent = "Order received! ALHEZ will contact you shortly with your proforma invoice and delivery timeline.";
        clearCart();
        form.reset();
      } else {
        status.className = "form-status error";
        status.textContent = text || "Unable to submit right now. Please try WhatsApp or email contact@alhez.co.tz.";
      }
    } catch (err) {
      status.className = "form-status error";
      status.textContent = "Network error. You can send your order instantly via WhatsApp instead.";
    } finally {
      submitBtn.disabled = false;
    }
  }

  function renderProductCard(product) {
    return `
      <article class="product-card" data-category="${product.category}">
        <div class="product-img-tile" style="cursor:pointer;" data-view-product="${product.id}">
          <img src="${product.image}" alt="${product.name}" loading="lazy">
          <span class="quick-view-pill">Quick View</span>
        </div>
        <div class="swatch-dots" aria-hidden="true">
          <span class="swatch-dot" style="background:#f5f5f7;"></span>
          <span class="swatch-dot" style="background:#d2d2d7;"></span>
          <span class="swatch-dot" style="background:#1d1d1f;"></span>
        </div>
        <div class="product-eyebrow">${product.badge || ""}</div>
        <h3 class="product-title">${product.name}</h3>
        <p class="product-tagline">${product.tagline}</p>
        <div class="product-price">${formatTZS(product.priceTZS)} <span>${product.unit}</span></div>
        <div class="product-actions">
          <a href="product.html?id=${encodeURIComponent(product.id)}" class="pill-btn pill-btn-primary pill-btn-sm">Learn more</a>
          <button type="button" class="link-arrow" style="border:none;background:transparent;padding:0;" data-add-cart="${product.id}">Buy &rsaquo;</button>
        </div>
      </article>
    `;
  }

  function bindProductButtons(root) {
    (root || document).querySelectorAll("[data-add-cart]").forEach((btn) => {
      btn.addEventListener("click", () => addToCart(btn.getAttribute("data-add-cart"), 1));
    });
    (root || document).querySelectorAll("[data-view-product]").forEach((btn) => {
      btn.addEventListener("click", () => openProductModal(btn.getAttribute("data-view-product")));
    });
  }

  function initHomeLineup() {
    const grid = document.getElementById("alhez-home-lineup");
    if (!grid) return;

    function renderHome(filter) {
      const all = getCatalog();
      const list =
        filter === "featured"
          ? all.filter((p) => p.featured).slice(0, 6)
          : all.filter((p) => p.category === filter);
      grid.innerHTML = list.map(renderProductCard).join("");
      grid.scrollTo({ left: 0, behavior: "smooth" });
      bindProductButtons(grid);
    }

    const tabs = document.querySelectorAll("#alhez-home-tabs .seg-btn");
    tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        tabs.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderHome(btn.getAttribute("data-home-cat"));
      });
    });

    renderHome("featured");
  }

  function initShopPage() {
    const grid = document.getElementById("alhez-shop-grid");
    if (!grid) return;

    const params = new URLSearchParams(window.location.search);
    let activeCategory = params.get("category") || "all";
    let searchTerm = "";

    const searchInput = document.getElementById("alhez-shop-search");
    const filterButtons = document.querySelectorAll("[data-filter-cat]");

    function render() {
      const list = getCatalog().filter((p) => {
        const matchCat = activeCategory === "all" || p.category === activeCategory;
        const q = searchTerm.toLowerCase();
        const matchSearch =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.tagline.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q);
        return matchCat && matchSearch;
      });

      if (!list.length) {
        grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px 0;color:#6e6e73;">No products matched your filter. <a href="quote.html">Request a custom quote &rsaquo;</a></div>`;
        return;
      }
      grid.innerHTML = list.map(renderProductCard).join("");
      bindProductButtons(grid);
    }

    filterButtons.forEach((btn) => {
      const cat = btn.getAttribute("data-filter-cat");
      if (cat === activeCategory) btn.classList.add("active");
      btn.addEventListener("click", () => {
        activeCategory = cat;
        filterButtons.forEach((b) => b.classList.toggle("active", b.getAttribute("data-filter-cat") === cat));
        render();
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        searchTerm = e.target.value.trim();
        render();
      });
    }

    render();
  }

  function initNavigation() {
    document.querySelectorAll("[data-open-bag]").forEach((btn) => {
      btn.addEventListener("click", openBag);
    });

    const toggle = document.getElementById("alhez-nav-toggle");
    const links = document.getElementById("alhez-nav-links");
    if (toggle && links) {
      toggle.addEventListener("click", () => links.classList.toggle("open"));
    }
  }

  function initStandardForms() {
    document.querySelectorAll("form[data-alhez-ajax]").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const status = form.querySelector(".form-status");
        const btn = form.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        if (status) {
          status.className = "form-status";
          status.textContent = "Sending...";
        }
        try {
          const res = await fetch(form.action, {
            method: "POST",
            headers: { "X-Requested-With": "XMLHttpRequest" },
            body: new FormData(form)
          });
          const text = await res.text();
          if (res.ok) {
            if (status) {
              status.className = "form-status success";
              status.textContent = "Thank you! Your request has been sent to ALHEZ.";
            }
            form.reset();
          } else if (status) {
            status.className = "form-status error";
            status.textContent = text || "Please check all required fields and try again.";
          }
        } catch (err) {
          if (status) {
            status.className = "form-status error";
            status.textContent = "Unable to send right now. Please email contact@alhez.co.tz or call +255 757 382 236.";
          }
        } finally {
          if (btn) btn.disabled = false;
        }
      });
    });
  }

  function initHeroCarousel() {
    const wrap = document.getElementById("alhez-hero-carousel");
    if (!wrap) return;
    const slides = wrap.querySelectorAll(".hero-slide");
    const dots = wrap.querySelectorAll(".hero-dot");
    const toggleBtn = document.getElementById("alhez-hero-toggle");
    if (slides.length < 2) return;

    let current = 0;
    let playing = true;
    let timer = null;

    function goTo(idx) {
      current = (idx + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle("active", i === current));
      dots.forEach((d, i) => d.classList.toggle("active", i === current));
    }

    function start() {
      stop();
      timer = setInterval(() => goTo(current + 1), 6500);
    }

    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
    }

    dots.forEach((dot) => {
      dot.addEventListener("click", () => {
        goTo(Number(dot.getAttribute("data-dot")));
        if (playing) start();
      });
    });

    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        playing = !playing;
        toggleBtn.innerHTML = playing ? '<i class="fas fa-pause"></i>' : '<i class="fas fa-play"></i>';
        toggleBtn.setAttribute("aria-label", playing ? "Pause hero gallery" : "Play hero gallery");
        if (playing) start();
        else stop();
      });
    }

    // Touch swipe support for mobile/tablet
    let touchStartX = 0;
    wrap.addEventListener("touchstart", (e) => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });
    wrap.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].screenX - touchStartX;
      if (Math.abs(dx) > 45) {
        goTo(dx < 0 ? current + 1 : current - 1);
        if (playing) start();
      }
    }, { passive: true });

    start();
  }

  function initFacilityAccordion() {
    const acc = document.getElementById("alhez-facility-accordion");
    if (!acc) return;
    const items = acc.querySelectorAll(".accordion-item");
    const preview = document.getElementById("alhez-acc-preview-img");
    items.forEach((item) => {
      const btn = item.querySelector(".accordion-trigger");
      if (!btn) return;
      btn.addEventListener("click", () => {
        items.forEach((other) => other.classList.remove("open"));
        item.classList.add("open");
        const imgSrc = item.getAttribute("data-acc-img");
        if (preview && imgSrc) preview.src = imgSrc;
      });
    });
  }

  function initLineupPaddles() {
    const track = document.getElementById("alhez-home-lineup");
    const prev = document.getElementById("lineup-prev");
    const next = document.getElementById("lineup-next");
    if (!track || !prev || !next) return;
    prev.addEventListener("click", () => track.scrollBy({ left: -370, behavior: "smooth" }));
    next.addEventListener("click", () => track.scrollBy({ left: 370, behavior: "smooth" }));
  }

  function initScrollReveal() {
    const els = document.querySelectorAll(".reveal-up");
    if (!els.length || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    els.forEach((el) => io.observe(el));
  }

  function initGlobalSearch() {
    const flyout = document.getElementById("alhez-search-flyout");
    const input = document.getElementById("alhez-global-search-input");
    const results = document.getElementById("alhez-global-search-results");
    const closeBtn = document.getElementById("alhez-search-close");
    if (!flyout || !input || !results) return;

    function renderResults(query) {
      const q = (query || "").trim().toLowerCase();
      if (!q) {
        results.innerHTML = `
          <li><a href="product.html?id=mindray-umec12-monitor"><span>Mindray uMEC12 Patient Monitor</span><span style="color:#6e6e73;font-size:12px;">TZS 3,850,000</span></a></li>
          <li><a href="product.html?id=mindray-bc30s-hematology"><span>Mindray BC-30s Auto Hematology Analyzer</span><span style="color:#6e6e73;font-size:12px;">TZS 11,500,000</span></a></li>
          <li><a href="compare.html"><span>Compare All Models</span><span style="color:#0071e3;font-size:12px;">Compare &rsaquo;</span></a></li>
          <li><a href="quote.html"><span>Request Bulk Quote</span><span style="color:#0071e3;font-size:12px;">Quote &rsaquo;</span></a></li>
        `;
        return;
      }
      const matches = getCatalog()
        .filter((p) => p.name.toLowerCase().includes(q) || p.categoryLabel.toLowerCase().includes(q) || p.tagline.toLowerCase().includes(q))
        .slice(0, 6);
      results.innerHTML = matches.length
        ? matches.map((p) => `<li><a href="product.html?id=${encodeURIComponent(p.id)}"><span>${p.name}</span><span style="color:#6e6e73;font-size:12px;">${formatTZS(p.priceTZS)}</span></a></li>`).join("")
        : `<li style="padding:10px;color:#6e6e73;font-size:14px;">No matches found. <a href="quote.html">Request a custom quote &rsaquo;</a></li>`;
    }

    function openSearch(e) {
      if (e) e.preventDefault();
      flyout.classList.add("open");
      renderResults(input.value);
      setTimeout(() => input.focus(), 60);
    }

    function closeSearch() {
      flyout.classList.remove("open");
    }

    document.querySelectorAll("[data-open-search]").forEach((btn) => btn.addEventListener("click", openSearch));
    if (closeBtn) closeBtn.addEventListener("click", closeSearch);
    input.addEventListener("input", () => renderResults(input.value));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeSearch();
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    injectSharedOverlays();
    initNavigation();
    initGlobalSearch();
    updateBagUI();
    initHeroCarousel();
    initFacilityAccordion();
    initHomeLineup();
    initLineupPaddles();
    initScrollReveal();
    initShopPage();
    initStandardForms();

    // Pre-fill quote product if passed via URL
    const quoteService = document.getElementById("quote-service");
    const productParam = new URLSearchParams(window.location.search).get("product");
    if (quoteService && productParam) {
      quoteService.value = productParam;
    }
  });

  window.ALHEZ_STORE = { addToCart, openBag, openProductModal };
})();
