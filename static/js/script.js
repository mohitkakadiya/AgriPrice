let allUsersCache = [];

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
    renderUsersTable(users);
}

function filterUsers() {
    const selectedRole = document.getElementById("user-role-filter").value;
    if (selectedRole === "all") {
        renderUsersTable(allUsersCache);
    } else {
        renderUsersTable(allUsersCache.filter(u => u.role === selectedRole));
    }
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

    const publicTable = document.getElementById("price-table-body");
    if (publicTable) {
        publicTable.innerHTML = prices.map(p => `
            <tr>
                <td>${p.crop_name}</td>
                <td>${p.mandi_location}</td>
                <td>₹${p.price_per_kg}</td>
            </tr>
        `).join("");
    }

    const adminTable = document.getElementById("admin-price-table");
    if (adminTable) {
        adminTable.innerHTML = prices.map(p => `
            <tr>
                <td>${p.crop_name}</td>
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

    const customerBox = document.getElementById("customer-product-list");
    if (customerBox) {
        const visible = products.filter(p => p.verification_status !== "Rejected");
        customerBox.innerHTML = visible.length === 0 ? "<p>No produce listed yet.</p>" : visible.map(item => `
            <div class="product-item">
                <div>
                    <strong>${item.crop_name}</strong> — ₹${item.expected_price}/kg (${item.quantity_kg} kg available)
                    ${getStatusBadge(item.verification_status)}<br>
                    <small>Farmer: ${item.farmer_name} | Claim: ${item.organic_status} | Cert ID: ${item.certificate_id}</small>
                </div>
                <button class="btn-small" onclick="alert('Contact Farmer ${item.farmer_name} at: ${item.contact_phone}')">Contact Farmer</button>
            </div>
        `).join("");
    }

    const farmerBox = document.getElementById("farmer-product-list");
    if (farmerBox) {
        farmerBox.innerHTML = products.length === 0 ? "<p>No listings yet.</p>" : products.map(item => `
            <div class="product-item">
                <div>
                    <strong>${item.crop_name}</strong> — ₹${item.expected_price}/kg (${item.quantity_kg} kg)
                    ${getStatusBadge(item.verification_status)}<br>
                    <small>Farmer: ${item.farmer_name} | Phone: ${item.contact_phone} | Cert ID: ${item.certificate_id}</small>
                </div>
                <button class="btn-small btn-danger" onclick="deleteProduct(${item.id})">Mark Sold / Remove</button>
            </div>
        `).join("");
    }

    const adminBox = document.getElementById("admin-product-list");
    if (adminBox) {
        adminBox.innerHTML = products.length === 0 ? "<p>No farmer submissions yet.</p>" : products.map(item => `
            <div class="product-item">
                <div>
                    <strong>${item.crop_name}</strong> by ${item.farmer_name} (₹${item.expected_price}/kg)
                    ${getStatusBadge(item.verification_status)}<br>
                    <small>Claim: <strong>${item.organic_status}</strong> | Cert ID: <strong>${item.certificate_id}</strong> | Phone: ${item.contact_phone}</small>
                </div>
                <div>
                    <button class="btn-small" onclick="verifyProduct(${item.id}, 'Verified')">Approve</button>
                    <button class="btn-small btn-warn" onclick="verifyProduct(${item.id}, 'Rejected')">Reject</button>
                    <button class="btn-small btn-danger" onclick="deleteProduct(${item.id})">Delete</button>
                </div>
            </div>
        `).join("");
    }
}

const productForm = document.getElementById("product-form");
if (productForm) {
    productForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            farmer_name: document.getElementById("farmer_name").value,
            contact_phone: document.getElementById("contact_phone").value,
            crop_name: document.getElementById("crop_name").value,
            quantity_kg: document.getElementById("quantity_kg").value,
            expected_price: document.getElementById("expected_price").value,
            organic_status: document.getElementById("organic_status").value,
            certificate_id: document.getElementById("certificate_id").value
        };

        await fetch("/api/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        e.target.reset();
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