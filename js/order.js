// --- Supabase Config ---
const supabaseUrl = 'https://xldsprvafaecqqjfyqvi.supabase.co';
const supabaseKey = 'sb_publishable_Bw0aWdSt3vFP2hFjkDkY2g_joYfSPuo';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

// --- State ---
let cart = [];
let currentCategory = 'All';
let products = [];
let categories = [];
let currentUser = JSON.parse(sessionStorage.getItem('wingmanCustomer')); // Get user from login

// --- DOM Elements ---
const categoryListEl = document.getElementById('categoryList');
const productGridEl = document.getElementById('productGrid');
const categoryTitleEl = document.getElementById('categoryTitle');
const cartItemsEl = document.getElementById('cartItems');
const cartCountEl = document.getElementById('cartCount');
const cartSubtotalEl = document.getElementById('cartSubtotal');
const cartTotalEl = document.getElementById('cartTotal');
const checkoutBtn = document.getElementById('checkoutBtn');
const checkoutModal = document.getElementById('checkoutModal');
const cancelCheckout = document.getElementById('cancelCheckout');
const confirmCheckout = document.getElementById('confirmCheckout');

// --- Init ---
document.addEventListener('DOMContentLoaded', async () => {
    if (!currentUser) { window.location.href = 'index.html'; return; }
    document.getElementById('userDisplay').textContent = currentUser.fullname;
    
    await loadProducts();
    renderCategories();
    renderProducts();
    renderCart();
    loadCustomerOrders(); // <--- Idagdag ito
});

async function loadProducts() {
    const { data, error } = await supabaseClient
        .from('products')
        .select('*')
        .eq('isavailable', true)
        .order('category', { ascending: true });

    if (error) { console.error('Error:', error); return; }
    products = data || [];
    const catSet = new Set();
    products.forEach(p => catSet.add(p.category));
    categories = Array.from(catSet).sort();
}

function renderCategories() {
    categoryListEl.innerHTML = '';
    const allBtn = document.createElement('button');
    allBtn.className = 'cat-nav-btn active';
    allBtn.textContent = 'All Categories';
    allBtn.addEventListener('click', () => {
        currentCategory = 'All';
        categoryTitleEl.textContent = 'Menu';
        document.querySelectorAll('.cat-nav-btn').forEach(b => b.classList.remove('active'));
        allBtn.classList.add('active');
        renderProducts();
    });
    categoryListEl.appendChild(allBtn);

    categories.forEach(cat => {
        const btn = document.createElement('button');
        btn.className = 'cat-nav-btn';
        btn.textContent = cat;
        btn.addEventListener('click', () => {
            currentCategory = cat;
            categoryTitleEl.textContent = cat;
            document.querySelectorAll('.cat-nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderProducts();
        });
        categoryListEl.appendChild(btn);
    });
}

function renderProducts() {
    productGridEl.innerHTML = '';
    const filtered = currentCategory === 'All' ? products : products.filter(p => p.category === currentCategory);
    
    filtered.forEach(p => {
        const card = document.createElement('div');
        card.className = 'menu-card';
        card.onclick = () => addToCart(p);
        const imgPath = `image/orderlist/${p.itemcode}`;
        card.innerHTML = `
            <div class="card-img-box">
                <img src="${imgPath}.webp" onerror="this.onerror=null; this.src='${imgPath}.jpg';" alt="${escapeHtml(p.itemname)}" style="width:100%; height:100%; object-fit:cover;">
            </div>
            <div class="card-details">
                <h4>${escapeHtml(p.itemname)}</h4>
                <div class="card-price">₱${Number(p.unitprice).toFixed(2)}</div>
            </div>`;
        productGridEl.appendChild(card);
    });
}

function addToCart(product) {
    const existing = cart.find(i => i.productId === product.productid);
    if (existing) existing.qty += 1;
    else cart.push({ productId: product.productid, name: product.itemname, price: Number(product.unitprice), qty: 1 });
    renderCart();
}

function renderCart() {
    cartItemsEl.innerHTML = '';
    cartCountEl.textContent = cart.reduce((sum, i) => sum + i.qty, 0);
    let subtotal = 0;
    cart.forEach(item => {
        subtotal += (item.price * item.qty);
        cartItemsEl.innerHTML += `<div class="tray-item-row">
            <div class="tray-item-info"><strong>${item.name}</strong><small>${item.qty} × ₱${item.price.toFixed(2)}</small></div>
            <button class="btn-remove" onclick="removeFromCart(${item.productId})">×</button>
        </div>`;
    });
    cartSubtotalEl.textContent = '₱' + subtotal.toFixed(2);
    cartTotalEl.textContent = '₱' + subtotal.toFixed(2);
    checkoutBtn.disabled = cart.length === 0;
}

function removeFromCart(productId) {
    cart = cart.filter(i => i.productId !== productId);
    renderCart();
}

// --- Checkout Modal Logic ---
checkoutBtn.addEventListener('click', () => {
    document.getElementById('confName').textContent = currentUser.fullname;
    document.getElementById('confPhone').textContent = currentUser.phonenumber;
    document.getElementById('confAddress').textContent = currentUser.deliveryaddress;
    document.getElementById('confLandmark').textContent = currentUser.landmark || 'None';
    
    document.getElementById('newAddress').value = currentUser.deliveryaddress;
    document.getElementById('newLandmark').value = currentUser.landmark || '';
    
    checkoutModal.style.display = 'flex';
});

function toggleEditInfo() {
    const form = document.getElementById('editInfoForm');
    form.style.display = form.style.display === 'none' ? 'block' : 'none';
}

confirmCheckout.addEventListener('click', async () => {
    const finalAddress = document.getElementById('newAddress').value.trim();
    const finalLandmark = document.getElementById('newLandmark').value.trim();
    const total = cart.reduce((sum, i) => sum + (i.price * i.qty), 0);

    const { data: orderData, error: orderError } = await supabaseClient.from('deliveryorders').insert({
        customerid: currentUser.customerid,
        totalamount: total,
        orderstatus: 'Pending Delivery',
        deliveryaddress: finalAddress,
        landmark: finalLandmark || null
    }).select().single();

    if (orderError) { alert('Error: ' + orderError.message); return; }

    const orderItems = cart.map(item => ({ orderid: orderData.orderid, productid: item.productId, quantity: item.qty, subtotal: item.price * item.qty }));
    await supabaseClient.from('orderdetails').insert(orderItems);

    alert('Order placed successfully!');
    cart = [];
    renderCart();
    checkoutModal.style.display = 'none';
});

cancelCheckout.addEventListener('click', () => checkoutModal.style.display = 'none');
function escapeHtml(str) { const div = document.createElement('div'); div.textContent = str; return div.innerHTML; }

async function cancelCustomerOrder(orderId) {
    if (!confirm("Are you sure you want to cancel this order?")) return;

    // I-update sa database bilang Cancelled
    const { error } = await supabaseClient
        .from('deliveryorders')
        .update({ 
            orderstatus: 'Cancelled', 
            cancelreason: 'Cancelled by Customer' 
        })
        .eq('orderid', orderId);

    if (error) {
        alert('Failed to cancel order: ' + error.message);
    } else {
        alert('Order cancelled successfully.');
        loadCustomerOrders(); // Refresh list
    }
}

// Function para ipakita ang orders ng customer
async function loadCustomerOrders() {
    const { data, error } = await supabaseClient
        .from('deliveryorders')
        .select('*')
        .eq('customerid', currentUser.customerid)
        .order('orderdate', { ascending: false });

    if (error) return;

    const container = document.getElementById('myOrdersContainer');
    container.innerHTML = data.map(o => `
        <div class="order-item-card">
            <p><strong>Order #:</strong> ${o.orderid} - <strong>Status:</strong> ${o.orderstatus}</p>
            ${o.orderstatus === 'Pending Delivery' ? 
                `<button onclick="cancelCustomerOrder(${o.orderid})" class="btn-cancel">Cancel Order</button>` 
                : ''}
        </div>
    `).join('');
}

// --- Notification Dropdown Toggle ---
function toggleNotifDropdown() {
    const dropdown = document.getElementById('notifDropdown');
    dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
}

// Close dropdown when clicking outside
window.addEventListener('click', function(e) {
    if (!e.target.closest('.notif-wrapper')) {
        document.getElementById('notifDropdown').style.display = 'none';
    }
});

// --- Load Customer Orders into Notification & Status ---
async function loadCustomerOrders() {
    const { data, error } = await supabaseClient
        .from('deliveryorders')
        .select('*')
        .eq('customerid', currentUser.customerid)
        .order('orderdate', { ascending: false });

    if (error) return;

    const notifContent = document.getElementById('notifContent');
    const notifBadge = document.getElementById('notifBadge');
    
    if (!data || data.length === 0) {
        notifContent.innerHTML = `<p style="font-size: 13px; color: #777; text-align: center;">No active orders</p>`;
        notifBadge.style.display = 'none';
        return;
    }

    // Bilangin kung ilan ang active/pending para sa badge alert
    const activeOrders = data.filter(o => o.orderstatus !== 'Completed' && o.orderstatus !== 'Cancelled');
    if (activeOrders.length > 0) {
        notifBadge.textContent = activeOrders.length;
        notifBadge.style.display = 'inline-block';
    } else {
        notifBadge.style.display = 'none';
    }

    // Render notifications list inside dropdown
    notifContent.innerHTML = data.map(o => {
        let statusColor = '#f39c12'; // Pending
        if (o.orderstatus === 'In Preparation') statusColor = '#3498db';
        if (o.orderstatus === 'Out for Delivery') statusColor = '#9b59b6';
        if (o.orderstatus === 'Completed') statusColor = '#2ecc71';
        if (o.orderstatus === 'Cancelled') statusColor = '#e74c3c';

        return `
            <div style="border-bottom: 1px solid #f1f1f1; padding: 8px 0; font-size: 13px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <strong>Order #${o.orderid}</strong>
                    <span style="background: ${statusColor}; color: white; padding: 2px 6px; border-radius: 4px; font-size: 11px;">${o.orderstatus}</span>
                </div>
                <p style="margin: 4px 0; color: #555;">Total: ₱${Number(o.totalamount).toFixed(2)}</p>
                ${o.orderstatus === 'Pending Delivery' ? 
                    `<button onclick="cancelCustomerOrder(${o.orderid})" style="background: #e74c3c; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 11px; margin-top: 4px;">Cancel Order</button>` 
                    : ''}
            </div>
        `;
    }).join('');
}

// Function para i-update ang badge at listahan
function updateCartUI() {
    const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
    document.getElementById('cartCountBadge').innerText = totalItems;
    document.getElementById('trayItemCount').innerText = totalItems;
    
    // Tawagan ang existing function mo na nagre-render ng items sa cart
    renderCart(); 
}

// Toggle logic
document.getElementById('cartToggle').addEventListener('click', () => {
    const tray = document.getElementById('floatingTray');
    tray.style.display = (tray.style.display === 'none') ? 'flex' : 'none';
});

// Siguraduhin na sa 'addToCart' function mo, tinatawag mo ang updateCartUI()