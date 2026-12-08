// --- Supabase Config ---
const supabaseUrl = 'https://xldsprvafaecqqjfyqvi.supabase.co';
const supabaseKey = 'sb_publishable_Bw0aWdSt3vFP2hFjkDkY2g_joYfSPuo';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

// --- State ---
let cart = [];
let currentCategory = 'All';
let products = [];
let categories = [];
let currentUser = JSON.parse(sessionStorage.getItem('wingmanCustomer'));

// --- DOM Elements ---
const categoryListEl = document.getElementById('categoryList');
const productGridEl = document.getElementById('productGrid');
const categoryTitleEl = document.getElementById('categoryTitle');
const cartItemsEl = document.getElementById('cartItems');
const cartCountBadge = document.getElementById('cartCountBadge');
const trayItemCount = document.getElementById('trayItemCount');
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
    loadCustomerOrders();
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
    const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
    
    // Update both badges (floating button and tray header)
    if (cartCountBadge) cartCountBadge.textContent = totalItems;
    if (trayItemCount) trayItemCount.textContent = totalItems;

    if (cart.length === 0) {
        cartItemsEl.innerHTML = `<div class="empty-tray">Your tray is empty.<br>Browse the menu and click items to add them.</div>`;
    }

    let subtotal = 0;
    cart.forEach(item => {
        subtotal += (item.price * item.qty);
        cartItemsEl.innerHTML += `
            <div class="tray-item-row">
                <div class="tray-item-info">
                    <strong>${item.name}</strong>
                    <small>${item.qty} × ₱${item.price.toFixed(2)}</small>
                </div>
                <button class="btn-remove" onclick="removeFromCart(${item.productId})">×</button>
            </div>`;
    });

    if (cartSubtotalEl) cartSubtotalEl.textContent = '₱' + subtotal.toFixed(2);
    if (cartTotalEl) cartTotalEl.textContent = '₱' + subtotal.toFixed(2);
    if (checkoutBtn) checkoutBtn.disabled = cart.length === 0;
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
    loadCustomerOrders();
});

cancelCheckout.addEventListener('click', () => checkoutModal.style.display = 'none');

async function cancelCustomerOrder(orderId) {
    if (!confirm("Are you sure you want to cancel this order?")) return;

    const { error } = await supabaseClient
        .from('deliveryorders')
        .update({ orderstatus: 'Cancelled', cancelreason: 'Cancelled by Customer' })
        .eq('orderid', orderId);

    if (error) {
        alert('Failed to cancel order: ' + error.message);
    } else {
        alert('Order cancelled successfully.');
        loadCustomerOrders();
    }
}

// --- Notification Dropdown Toggle ---
function toggleNotifDropdown() {
    const dropdown = document.getElementById('notifDropdown');
    dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
}

window.addEventListener('click', function(e) {
    if (!e.target.closest('.notif-wrapper')) {
        const dropdown = document.getElementById('notifDropdown');
        if (dropdown) dropdown.style.display = 'none';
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
        if (notifContent) notifContent.innerHTML = `<p style="font-size: 13px; color: #777; text-align: center;">No active orders</p>`;
        if (notifBadge) notifBadge.style.display = 'none';
        return;
    }

    const activeOrders = data.filter(o => o.orderstatus !== 'Completed' && o.orderstatus !== 'Cancelled');
    if (activeOrders.length > 0) {
        notifBadge.textContent = activeOrders.length;
        notifBadge.style.display = 'inline-block';
    } else {
        notifBadge.style.display = 'none';
    }

    if (notifContent) {
        notifContent.innerHTML = data.map(o => {
            let statusColor = '#f39c12';
            if (o.orderstatus === 'In Preparation') statusColor = '#3498db';
            if (o.orderstatus === 'Out for Delivery') statusColor = '#9b59b6';
            if (o.orderstatus === 'Completed') statusColor = '#2ecc71';
            if (o.orderstatus === 'Cancelled') statusColor = '#e74c3c';

            return `
                <div style="border-bottom: 1px solid #f1f1f1; padding: 8px 0; font-size: 13px;">
                    <div style="display: flex; justify-content: space-width; justify-content: space-between; align-items: center;">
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
}

// Toggle floating tray list visibility
const cartToggleBtn = document.getElementById('cartToggle');
if (cartToggleBtn) {
    cartToggleBtn.addEventListener('click', () => {
        const tray = document.getElementById('floatingTray');
        if (tray) {
            tray.style.display = (tray.style.display === 'none' || tray.style.display === '') ? 'flex' : 'none';
        }
    });
}

function escapeHtml(str) { 
    if (!str) return '';
    const div = document.createElement('div'); 
    div.textContent = str; 
    return div.innerHTML; 
}

// --- Right Sidebar & View Switching Logic ---
// --- Smooth Rider-Style Sidebar & Cart Control ---
const menuToggleBtn = document.getElementById('menuToggleBtn');
const customerSidebar = document.getElementById('customerSidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const cartToggleBtn = document.getElementById('cartToggle');

if (menuToggleBtn) {
    menuToggleBtn.addEventListener('click', () => {
        const isOpen = customerSidebar.classList.contains('open');
        if (isOpen) {
            closeCustomerSidebar();
        } else {
            openCustomerSidebar();
        }
    });
}

if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeCustomerSidebar);
}

function openCustomerSidebar() {
    customerSidebar.classList.add('open');
    sidebarOverlay.style.display = 'block';
    setTimeout(() => sidebarOverlay.classList.add('show'), 10);
    // Itago ang cart button para hindi masapawan
    if (cartToggleBtn) cartToggleBtn.classList.add('hidden-cart');
}

function closeCustomerSidebar() {
    customerSidebar.classList.remove('open');
    sidebarOverlay.classList.remove('show');
    setTimeout(() => {
        if (!customerSidebar.classList.contains('open')) {
            sidebarOverlay.style.display = 'none';
        }
    }, 300);
    
    // Ibalik ang cart button LUNAS KUNG nasa Menu view ka lang
    const menuView = document.getElementById('menuViewSection');
    if (cartToggleBtn && menuView && menuView.style.display !== 'none') {
        cartToggleBtn.classList.remove('hidden-cart');
    }
}

function switchCustomerView(viewType) {
    closeCustomerSidebar();
    
    const menuView = document.getElementById('menuViewSection');
    const historySection = document.getElementById('historySection');

    // Alisin ang active highlight sa lahat
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));

    if (viewType === 'menu') {
        document.getElementById('navMenu').classList.add('active');
        if (menuView) menuView.style.setProperty('display', 'flex', 'important');
        if (historySection) historySection.style.setProperty('display', 'none', 'important');
        // Ipakita ang cart button dahil nasa menu ka
        if (cartToggleBtn) cartToggleBtn.classList.remove('hidden-cart');
    } else if (viewType === 'history') {
        document.getElementById('navHistory').classList.add('active');
        if (menuView) menuView.style.setProperty('display', 'none', 'important'); // Itago ang menu nang tuluyan
        if (historySection) historySection.style.setProperty('display', 'block', 'important');
        // ITAGO ang cart button dahil nasa Notifications/History ka
        if (cartToggleBtn) cartToggleBtn.classList.add('hidden-cart');
        loadCustomerHistoryView();
    }
}

async function loadCustomerHistoryView() {
    const container = document.getElementById('customerHistoryContainer');
    if (!container) return;

    container.innerHTML = '<p style="color:#888;">Loading order history...</p>';

    const { data, error } = await supabaseClient
        .from('deliveryorders')
        .select('*, orderdetails(quantity, subtotal, products(itemname))')
        .eq('customerid', currentUser.customerid)
        .order('orderdate', { ascending: false });

    if (error) {
        container.innerHTML = `<p style="color:red;">Error loading history: ${error.message}</p>`;
        return;
    }

    if (!data || data.length === 0) {
        container.innerHTML = '<p style="color:#888;">You have no past or active orders yet.</p>';
        return;
    }

    container.innerHTML = data.map(o => {
        let statusColor = '#f39c12';
        if (o.orderstatus === 'In Preparation') statusColor = '#3498db';
        if (o.orderstatus === 'Out for Delivery') statusColor = '#9b59b6';
        if (o.orderstatus === 'Completed') statusColor = '#2ecc71';
        if (o.orderstatus === 'Cancelled') statusColor = '#e74c3c';

        let itemsList = '';
        if (o.orderdetails) {
            o.orderdetails.forEach(d => {
                itemsList += `<li style="font-size:13px; color:#555;">${d.quantity}× ${d.products?.itemname || 'Item'} (₱${Number(d.subtotal).toFixed(2)})</li>`;
            });
        }

        return `
            <div style="background:white; border:1px solid #ddd; border-radius:10px; padding:15px; margin-bottom:12px; box-shadow:0 2px 5px rgba(0,0,0,0.03);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <strong>Order #${o.orderid}</strong>
                    <span style="background:${statusColor}; color:white; padding:3px 8px; border-radius:5px; font-size:11px; font-weight:bold;">${o.orderstatus}</span>
                </div>
                <p style="margin:4px 0; font-size:13px; color:#666;">Delivery Address: ${escapeHtml(o.deliveryaddress)}</p>
                <ul style="margin:5px 0 10px 20px; padding:0;">${itemsList}</ul>
                <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid #f1f1f1; padding-top:8px;">
                    <span style="font-weight:bold; color:#e5a93b;">Total: ₱${Number(o.totalamount).toFixed(2)}</span>
                    ${o.orderstatus === 'Pending Delivery' ? 
                        `<button onclick="cancelCustomerOrder(${o.orderid}); setTimeout(loadCustomerHistoryView, 1000);" style="background:#e74c3c; color:white; border:none; padding:6px 12px; border-radius:5px; cursor:pointer; font-size:12px;">Cancel Order</button>` 
                        : ''}
                </div>
            </div>
        `;
    }).join('');
}

// --- Updated Sidebar Logic ---
function toggleCustomerSidebar(show) {
    const sidebar = document.getElementById('customerSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const cartBtn = document.getElementById('cartToggle'); // Floating Cart Button

    if (show) {
        sidebar.classList.add('open');
        overlay.style.display = 'block';
        if (cartBtn) cartBtn.style.display = 'none'; // Tago ang cart button
    } else {
        sidebar.classList.remove('open');
        overlay.style.display = 'none';
        if (cartBtn) cartBtn.style.display = 'flex'; // Balik ang cart button
    }
}

// Event Listeners for Open/Close
document.getElementById('menuToggleBtn').addEventListener('click', () => toggleCustomerSidebar(true));
document.getElementById('sidebarOverlay').addEventListener('click', () => toggleCustomerSidebar(false));

function switchCustomerView(viewType) {
    toggleCustomerSidebar(false); // Isara ang slider pagka-click
    
    const menuView = document.getElementById('menuViewSection');
    const historySection = document.getElementById('historySection');

    // Remove active highlight sa sidebar items
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));

    if (viewType === 'menu') {
        document.getElementById('navMenu').classList.add('active');
        menuView.style.display = 'flex'; // Ipakita Menu
        historySection.style.display = 'none'; // Itago Notifications
    } else if (viewType === 'history') {
        document.getElementById('navHistory').classList.add('active');
        menuView.style.display = 'none'; // ITAGO ANG MENU (IMPORTANT!)
        historySection.style.display = 'block'; // Ipakita Notifications
        loadCustomerHistoryView();
    }
}

// Function para itago ang Cart Button kapag bukas ang slider
function toggleCustomerSidebar(show) {
    const sidebar = document.getElementById('customerSidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const cartBtn = document.getElementById('cartToggle');

    if (show) {
        sidebar.classList.add('open');
        overlay.style.display = 'block';
        if (cartBtn) cartBtn.style.display = 'none'; // Itago ang floating cart
    } else {
        sidebar.classList.remove('open');
        overlay.style.display = 'none';
        if (cartBtn) cartBtn.style.display = 'flex'; // Ipakita ulit ang floating cart
    }
}

// I-update ang Notification Badge sa Sidebar (Gawin mo ito sa loob ng loadCustomerHistoryView o loadCustomerOrders)
async function updateSidebarNotifCount() {
    const { data } = await supabaseClient
        .from('deliveryorders')
        .select('orderid')
        .eq('customerid', currentUser.customerid)
        .neq('orderstatus', 'Completed')
        .neq('orderstatus', 'Cancelled');

    const badge = document.getElementById('sidebarNotifBadge');
    if (data && data.length > 0) {
        badge.textContent = data.length;
        badge.style.display = 'block';
    } else {
        badge.style.display = 'none';
    }
}

// Tawagin ito sa Init
updateSidebarNotifCount();
setInterval(updateSidebarNotifCount, 10000); // Auto update every 10s