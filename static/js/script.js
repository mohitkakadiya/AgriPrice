let allUsersCache = [];
let allProductsCache = [];
let uploadedImageDataUrl = "";

// --- REALISTIC PRODUCE PHOTO LIBRARY + FALLBACK ---
const CROP_PHOTOS = [
    { keys: ["tomato"], url: "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=80" },
    { keys: ["potato", "aloo"], url: "https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=800&q=80" },
    { keys: ["onion", "pyaz"], url: "https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=800&q=80" },
    { keys: ["wheat", "grain", "gehu"], url: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=800&q=80" },
    { keys: ["rice", "basmati", "paddy"], url: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80" },
    { keys: ["mango", "alphonso", "kesar"], url: "https://images.unsplash.com/photo-1553279768-865429fa0078?auto=format&fit=crop&w=800&q=80" },
    { keys: ["apple"], url: "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=800&q=80" },
    { keys: ["banana"], url: "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=800&q=80" },
    { keys: ["carrot", "gajar"], url: "https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=800&q=80" },
    { keys: ["spinach", "palak", "leaf", "greens"], url: "https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=800&q=80" },
    { keys: ["chilli", "pepper", "capsicum"], url: "https://images.unsplash.com/photo-1588252303782-cb80119abd6d?auto=format&fit=crop&w=800&q=80" },
    { keys: ["corn", "maize"], url: "https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=800&q=80" }
];

const DEFAULT_FARM_PHOTO = "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80";

function getFallbackSvg(cropName) {
    const safeText = encodeURIComponent(cropName || "Fresh Produce");
    return `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='400'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='%231b5e20'/><stop offset='100%' stop-color='%2343a047'/></linearGradient></defs><rect width='600' height='400' fill='url(%23g)'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='white' font-family='sans-serif' font-size='28' font-weight='bold'>${safeText}</text></svg>`;
}

function getCropImage(cropName, customUrl) {
    if (customUrl && customUrl.trim() !== "") return customUrl.trim();
    const lower = (cropName || "").toLowerCase();
    for (const entry of CROP_PHOTOS) {
        if (entry.keys.some(k => lower.includes(k))) return entry.url;
    }
    return DEFAULT_FARM_PHOTO;
}

// --- FARMER PHOTO UPLOAD COMPRESSOR & PREVIEW ---
function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement("canvas");
            const maxW = 640;
            const scale = Math.min(1, maxW / img.width);
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

            uploadedImageDataUrl = canvas.toDataURL("image/jpeg", 0.75);
            const preview = document.getElementById("image-preview");
            if (preview) {
                preview.src = uploadedImageDataUrl;
                preview.style.display = "block";
            }
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function previewImageUrl(url) {
    const preview = document.getElementById("image-preview");
    if (!preview) return;
    if (url.trim()) {
        uploadedImageDataUrl = "";
        preview.src = url.trim();
        preview.style.display = "block";
    } else if (!uploadedImageDataUrl) {
        preview.style.display = "none";
    }
}

function getStatusBadge(status) {
    if (status === "Verified") return `<span class="badge badge-green">✔ Verified Organic</span>`;
    if (status === "Pending") return `<span class="badge badge-amber">⏳ Pending Verification</span>`;
    if (status === "Rejected") return `<span class="badge badge-red">✖ Verification Rejected</span>`;
    return `<span class="badge badge-gray">Conventional</span>`;
}

function getRoleBadge(role) {
    if (role === "farmer") return `<span class="badge badge-green">Farmer</span>`;
    if (role === "customer") return `<span class="badge badge-blue">Customer</span>`;
    return `<span class="badge badge-amber">Admin</span>`;
}

// --- ADMIN: LOAD & FILTER REGISTERED USERS ---
async function loadUsers() {
    const usersTable = document.getElementById("admin-users-table");
    if (!usersTable) return;

    const res = await fetch("/api/admin/users");
    const users = await res.json();
    if (!res.ok) {
        usersTable.innerHTML = `<tr><td colspan="8" style="color:red;">${users.error}</td></tr>`;
        return;
    }
    allUsersCache = users;

    const farmerCount = document.getElementById("stat-admin-farmers");
    const customerCount = document.getElementById("stat-admin-customers");
    if (farmerCount) farmerCount.textContent = users.filter(u => u.role === "farmer").length;
    if (customerCount) customerCount.textContent = users.filter(u => u.role === "customer").length;

    renderUsersTable(users);
}

function filterUsers() {
    const selectedRole = document.getElementById("user-role-filter")?.value || "all";
    const search = (document.getElementById("user-search")?.value || "").toLowerCase();

    const filtered = allUsersCache.filter(u => {
        const matchesRole = selectedRole === "all" || u.role === selectedRole;
        const matchesSearch =
            (u.full_name || "").toLowerCase().includes(search) ||
            (u.city || "").toLowerCase().includes(search) ||
            (u.mobile_no || "").toLowerCase().includes(search) ||
            (u.email || "").toLowerCase().includes(search);
        return matchesRole && matchesSearch;
    });
    renderUsersTable(filtered);
}

function renderUsersTable(users) {
    const usersTable = document.getElementById("admin-users-table");
    if (!usersTable) return;

    if (users.length === 0) {
        usersTable.innerHTML = `<tr><td colspan="8">No matching accounts found.</td></tr>`;
        return;
    }

    usersTable.innerHTML = users.map(u => `
        <tr>
            <td><strong>${u.full_name}</strong></td>
            <td>${getRoleBadge(u.role)}</td>
            <td>${u.mobile_no || "N/A"}</td>
            <td>${u.email}</td>
            <td>${u.address || "N/A"}</td>
            <td>${[u.city, u.state].filter(Boolean).join(", ") || "N/A"}</td>
            <td>${[u.country, u.pincode].filter(Boolean).join(" - ") || "N/A"}</td>
            <td>
                ${u.role !== "admin"
                    ? `<button class="btn-small btn-danger" onclick="deleteUser(${u.id})">Remove</button>`
                    : `<small style="color:#777;">System</small>`}
            </td>
        </tr>
    `).join("");
}

async function deleteUser(id) {
    if (!confirm("Are you sure you want to remove this user account?")) return;
    const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
    if (res.ok) loadUsers();
}

// --- LOAD MARKET PRICES ---
async function loadPrices() {
    const res = await fetch("/api/prices");
    const prices = await res.json();
    if (!res.ok) return;

    const adminMandiCount = document.getElementById("stat-admin-mandi");
    if (adminMandiCount) adminMandiCount.textContent = prices.length;

    const publicTable = document.getElementById("price-table-body");
    if (publicTable) {
        publicTable.innerHTML = prices.length === 0
            ? `<tr><td colspan="3">No mandi rates posted yet.</td></tr>`
            : prices.map(p => `
                <tr>
                    <td><strong>${p.crop_name}</strong></td>
                    <td>${p.mandi_location}</td>
                    <td><strong style="color: var(--primary);">₹${p.price_per_kg} / kg</strong></td>
                </tr>
            `).join("");
    }

    const adminTable = document.getElementById("admin-price-table");
    if (adminTable) {
        adminTable.innerHTML = prices.map(p => `
            <tr>
                <td><strong>${p.crop_name}</strong></td>
                <td>${p.mandi_location}</td>
                <td>₹${p.price_per_kg}/kg</td>
                <td><button class="btn-small btn-danger" onclick="deletePrice(${p.id})">Delete</button></td>
            </tr>
        `).join("");
    }
}

// --- LOAD FARMER PRODUCTS ---
async function loadProducts() {
    const res = await fetch("/api/products");
    const products = await res.json();
    if (!res.ok) return;

    allProductsCache = products;

    // Update Farmer & Admin KPI counters
    const farmerListingsStat = document.getElementById("stat-farmer-listings");
    const farmerOrganicStat = document.getElementById("stat-farmer-organic");
    const farmerStockStat = document.getElementById("stat-farmer-stock");
    if (farmerListingsStat) {
        farmerListingsStat.textContent = products.length;
        farmerOrganicStat.textContent = products.filter(p => p.verification_status === "Verified").length;
        const totalKg = products.reduce((sum, p) => sum + Number(p.quantity_kg || 0), 0);
        farmerStockStat.textContent = `${totalKg} kg`;
    }

    const adminPendingStat = document.getElementById("stat-admin-pending");
    if (adminPendingStat) {
        adminPendingStat.textContent = products.filter(p => p.verification_status === "Pending").length;
    }

    // 1. CUSTOMER VIEW (Visual Produce Cards)
    renderCustomerMarket(products);

    // 2. FARMER VIEW (Visual Produce Cards)
    const farmerBox = document.getElementById("farmer-product-list");
    if (farmerBox) {
        farmerBox.innerHTML = products.length === 0 ? "<p>No listings yet. Publish your first crop above!</p>" : products.map(item => {
            const imgSrc = getCropImage(item.crop_name, item.image_url);
            return `
                <div class="produce-card">
                    <div class="produce-img-wrap">
                        <img src="${imgSrc}" alt="${item.crop_name}" onerror="this.src='${getFallbackSvg(item.crop_name)}'">
                        <div class="produce-badge-overlay">${getStatusBadge(item.verification_status)}</div>
                        <span class="produce-price-tag">₹${item.expected_price}/kg</span>
                    </div>
                    <div class="produce-body">
                        <div>
                            <h3 class="produce-title">${item.crop_name}</h3>
                            <div class="produce-meta">
                                <span>📦 Stock: <strong>${item.quantity_kg} kg</strong></span>
                                <span>👨‍🌾 Grower: ${item.farmer_name} (${item.contact_phone})</span>
                                <span>🪪 Cert ID: ${item.certificate_id}</span>
                            </div>
                        </div>
                        <div class="produce-footer">
                            <button class="btn-small btn-danger btn-full" onclick="deleteProduct(${item.id})">Mark Sold / Remove</button>
                        </div>
                    </div>
                </div>
            `;
        }).join("");
    }

    // 3. ADMIN VIEW (Verification List with Thumbnail)
    const adminBox = document.getElementById("admin-product-list");
    if (adminBox) {
        adminBox.innerHTML = products.length === 0 ? "<p>No farmer submissions yet.</p>" : products.map(item => {
            const imgSrc = getCropImage(item.crop_name, item.image_url);
            return `
                <div class="product-item">
                    <div style="display: flex; align-items: center; gap: 14px;">
                        <img class="admin-thumb" src="${imgSrc}" alt="${item.crop_name}" onerror="this.src='${getFallbackSvg(item.crop_name)}'">
                        <div>
                            <strong>${item.crop_name}</strong> by ${item.farmer_name} (₹${item.expected_price}/kg)
                            ${getStatusBadge(item.verification_status)}<br>
                            <small>Claim: <strong>${item.organic_status}</strong> | Cert ID: <strong>${item.certificate_id}</strong> | Phone: ${item.contact_phone}</small>
                        </div>
                    </div>
                    <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                        <button class="btn-small" onclick="verifyProduct(${item.id}, 'Verified')">Approve</button>
                        <button class="btn-small btn-warn" onclick="verifyProduct(${item.id}, 'Rejected')">Reject</button>
                        <button class="btn-small btn-danger" onclick="deleteProduct(${item.id})">Delete</button>
                    </div>
                </div>
            `;
        }).join("");
    }
}

// --- CUSTOMER SEARCH & FILTER ---
function filterCustomerMarket() {
    renderCustomerMarket(allProductsCache);
}

function renderCustomerMarket(products) {
    const customerBox = document.getElementById("customer-product-list");
    if (!customerBox) return;

    const search = (document.getElementById("market-search")?.value || "").toLowerCase();
    const filter = document.getElementById("market-filter")?.value || "all";

    const visible = products.filter(p => {
        if (p.verification_status === "Rejected") return false;
        const matchesSearch =
            (p.crop_name || "").toLowerCase().includes(search) ||
            (p.farmer_name || "").toLowerCase().includes(search);
        const matchesFilter =
            filter === "all" ||
            (filter === "Verified" && p.verification_status === "Verified") ||
            (filter === "Conventional" && p.organic_status === "Conventional");
        return matchesSearch && matchesFilter;
    });

    if (visible.length === 0) {
        customerBox.innerHTML = "<p>No matching produce listings found.</p>";
        return;
    }

    customerBox.innerHTML = visible.map(item => {
        const imgSrc = getCropImage(item.crop_name, item.image_url);
        return `
            <div class="produce-card">
                <div class="produce-img-wrap">
                    <img src="${imgSrc}" alt="${item.crop_name}" onerror="this.src='${getFallbackSvg(item.crop_name)}'">
                    <div class="produce-badge-overlay">${getStatusBadge(item.verification_status)}</div>
                    <span class="produce-price-tag">₹${item.expected_price}/kg</span>
                </div>
                <div class="produce-body">
                    <div>
                        <h3 class="produce-title">${item.crop_name}</h3>
                        <div class="produce-meta">
                            <span>👨‍🌾 Farmer: <strong>${item.farmer_name}</strong></span>
                            <span>📦 Available: <strong>${item.quantity_kg} kg</strong></span>
                            <span>🪪 Organic Cert: ${item.certificate_id}</span>
                        </div>
                    </div>
                    <div class="produce-footer">
                        <button class="btn-full" onclick="openContactModal(${item.id})">Contact Farmer</button>
                    </div>
                </div>
            </div>
        `;
    }).join("");
}

// --- INTERACTIVE CONTACT MODAL ---
function openContactModal(productId) {
    const item = allProductsCache.find(p => p.id === productId);
    if (!item) return;

    const modal = document.getElementById("contact-modal");
    document.getElementById("modal-crop-img").src = getCropImage(item.crop_name, item.image_url);
    document.getElementById("modal-badge").innerHTML = getStatusBadge(item.verification_status);
    document.getElementById("modal-crop-title").textContent = `${item.crop_name} — ₹${item.expected_price}/kg`;
    document.getElementById("modal-farmer-info").textContent = `Grower: ${item.farmer_name} • Available Stock: ${item.quantity_kg} kg`;
    document.getElementById("modal-phone-text").textContent = item.contact_phone || "Not provided";
    document.getElementById("modal-call-link").href = `tel:${item.contact_phone || ""}`;

    modal.style.display = "flex";
}

function closeContactModal(event) {
    if (event.target.id === "contact-modal") {
        event.target.style.display = "none";
    }
}

// --- FORM SUBMISSIONS ---
const productForm = document.getElementById("product-form");
if (productForm) {
    productForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const urlInput = document.getElementById("product_image_url")?.value.trim() || "";
        const finalImage = uploadedImageDataUrl || urlInput;

        const payload = {
            farmer_name: document.getElementById("farmer_name").value,
            contact_phone: document.getElementById("contact_phone").value,
            crop_name: document.getElementById("crop_name").value,
            quantity_kg: document.getElementById("quantity_kg").value,
            expected_price: document.getElementById("expected_price").value,
            organic_status: document.getElementById("organic_status").value,
            certificate_id: document.getElementById("certificate_id").value,
            image_url: finalImage
        };

        await fetch("/api/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        e.target.reset();
        uploadedImageDataUrl = "";
        const preview = document.getElementById("image-preview");
        if (preview) preview.style.display = "none";
        loadProducts();
    });
}

const priceForm = document.getElementById("price-form");
if (priceForm) {
    priceForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            crop_name: document.getElementById("mandi_crop").value,
            mandi_location: document.getElementById("mandi_location").value,
            price_per_kg: document.getElementById("mandi_price").value
        };
        await fetch("/api/prices", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        e.target.reset();
        loadPrices();
    });
}

async function verifyProduct(id, status) {
    await fetch(`/api/products/${id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verification_status: status })
    });
    loadProducts();
}

async function deleteProduct(id) {
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    loadProducts();
}

async function deletePrice(id) {
    await fetch(`/api/prices/${id}`, { method: "DELETE" });
    loadPrices();
}

loadUsers();
loadPrices();
loadProducts();