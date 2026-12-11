// --- Supabase Config ---
const supabaseUrl = 'https://xldsprvafaecqqjfyqvi.supabase.co';
const supabaseKey = 'sb_publishable_Bw0aWdSt3vFP2hFjkDkY2g_joYfSPuo';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

const currentStaff = JSON.parse(sessionStorage.getItem('wingmanStaff'));

// --- DOM Elements ---
const menuToggleBtn = document.getElementById('menuToggleBtn');
const dispatchSidebar = document.getElementById('dispatchSidebar');
const mainContent = document.getElementById('mainContent');

// --- Sidebar Toggle Logic ---
menuToggleBtn.addEventListener('click', () => {
    dispatchSidebar.classList.toggle('open');
});

// Close sidebar when clicking outside on main content
mainContent.addEventListener('click', () => {
    dispatchSidebar.classList.remove('open');
});

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
    if (!currentStaff) {
        window.location.href = 'index.html';
        return;
    }
    document.getElementById('riderName').textContent = currentStaff.username;
    
    // Load agad pagbukas
    loadOrders(); 
    
    // Auto-refresh every 5 seconds (5000ms)
    setInterval(loadOrders, 5000);

    // Clear session kapag pinindot ang Logout link sa sidebar
    const logoutLink = document.querySelector('a[href="index.html"]');
    if (logoutLink) {
        logoutLink.addEventListener('click', () => {
            sessionStorage.removeItem('wingmanStaff');
        });
    }

    // Harangin ang accidental Back button
    history.pushState({ page: 'dispatch' }, '', window.location.href);
});

// --- Top Confirmation Notification (Pag nag-Back papuntang Login Portal) ---
function showTopConfirmNotif(message) {
    let banner = document.getElementById('topBackNotif');
    if (!banner) {
        banner = document.createElement('div');
        banner.id = 'topBackNotif';
        banner.style.cssText = `
            position: fixed;
            top: 14px;
            left: 50%;
            transform: translateX(-50%);
            background: #1f2937;
            color: #ffffff;
            padding: 12px 18px;
            border-radius: 10px;
            font-size: 13px;
            font-weight: 600;
            box-shadow: 0 6px 20px rgba(0,0,0,0.25);
            z-index: 999999;
            display: flex;
            align-items: center;
            gap: 12px;
            opacity: 0;
            transition: opacity 0.25s ease;
        `;
        document.body.appendChild(banner);
    }

    banner.innerHTML = `
        <span>${message}</span>
        <button id="confirmBackBtn" style="background:#e74c3c; color:#fff; border:none; padding:5px 10px; border-radius:6px; font-weight:bold; cursor:pointer; font-size:12px;">Yes, Logout</button>
        <button id="cancelBackBtn" style="background:#e5a93b; color:#111; border:none; padding:5px 10px; border-radius:6px; font-weight:bold; cursor:pointer; font-size:12px;">Stay</button>
    `;

    document.getElementById('confirmBackBtn').onclick = () => {
        sessionStorage.removeItem('wingmanStaff');
        window.location.href = 'index.html';
    };

    document.getElementById('cancelBackBtn').onclick = () => {
        banner.style.opacity = '0';
        setTimeout(() => { banner.style.display = 'none'; }, 250);
    };

    banner.style.display = 'flex';
    requestAnimationFrame(() => {
        banner.style.opacity = '1';
    });
}

window.addEventListener('popstate', () => {
    history.pushState({ page: 'dispatch' }, '', window.location.href);
    showTopConfirmNotif('⚠️ Are you sure you want to go back to the Login Portal?');
});

// --- View Switcher ---
function switchView(viewName) {
    document.querySelectorAll('.dispatch-view').forEach(v => v.style.display = 'none');
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

    document.getElementById(viewName + 'Section').style.display = 'block';
    
    // Auto-close sidebar on view select
    dispatchSidebar.classList.remove('open');
    
    loadOrders();
}

// --- Load Orders Data from Supabase ---
// --- Load Orders Data from Supabase ---
async function loadOrders() {
    const { data, error } = await supabaseClient
        .from('deliveryorders')
        .select('*, customers(fullname), orderdetails(quantity, products(itemname))')
        .in('orderstatus', ['Out for Delivery', 'Pending Delivery', 'In Preparation', 'Completed', 'Cancelled']);

    if (error) { 
        console.error("Supabase Error:", error);
        alert("Database Error: " + error.message); // Dito natin makikita ang totoong error
        return; 
    }

    const orders = data || [];

    // 1. Render Active
    const myOrders = orders.filter(o => o.assignedriderid === currentStaff.staffid && o.orderstatus !== 'Completed' && o.orderstatus !== 'Cancelled');
renderActive(myOrders);

    // 2. Render Available (Status: Pending Delivery, assignedriderid IS NULL)
    const available = orders.filter(o => (o.orderstatus === 'Pending Delivery' || o.orderstatus === 'In Preparation' || o.orderstatus === 'Out for Delivery') && o.assignedriderid === null);
    renderAvailable(available);
    
    // 3. History
    const history = orders.filter(o => o.assignedriderid === currentStaff.staffid && (o.orderstatus === 'Completed' || o.orderstatus === 'Cancelled'));
    renderHistory(history);
}

// --- Render Active Delivery (FIXED) ---
function renderActive(orders) {
    const container = document.getElementById('activeContainer');
    if (!orders || orders.length === 0) {
        container.innerHTML = '<p style="color:#888;">No active delivery right now.</p>';
        return;
    }

    container.innerHTML = orders.map(order => {
        let itemsHtml = '';
        if (order.orderdetails) {
            order.orderdetails.forEach(d => {
                itemsHtml += `<li>${d.quantity}× ${d.products?.itemname || 'Item'}</li>`;
            });
        }

        return `
        <div class="delivery-card">
            <div class="card-header">
                <strong>Order #WX-${1000 + order.orderid}</strong>
                <span class="info-label" style="text-align:right;">₱${Number(order.totalamount).toFixed(2)}</span>
            </div>
            <div class="info-row"><span class="info-label">Customer:</span> ${escapeHtml(order.customers?.fullname || 'Customer')}</div>
            <div class="info-row"><span class="info-label">Address:</span> ${escapeHtml(order.deliveryaddress)}</div>
            <div class="info-row"><span class="info-label">Landmark:</span> ${escapeHtml(order.landmark || 'None')}</div>
            <div class="info-row"><span class="info-label">Items:</span><ul>${itemsHtml}</ul></div>
            <div class="btn-group">
                <button class="btn-dispatch btn-delivered" onclick="completeDelivery(${order.orderid})">Mark as Delivered</button>
                <button class="btn-dispatch btn-failed" onclick="cancelDelivery(${order.orderid})">Cancel / Failed</button>
            </div>
        </div>`;
    }).join('');
}

// --- Render Available Orders ---
function renderAvailable(orders) {
    const container = document.getElementById('availableContainer');
    if (!orders || orders.length === 0) {
        container.innerHTML = '<p style="color:#888;">No orders available for pickup right now.</p>';
        return;
    }

    container.innerHTML = orders.map(o => `
        <div class="delivery-card">
            <div class="card-header">
                <strong>Order #${o.orderid}</strong>
                <span>₱${Number(o.totalamount).toFixed(2)}</span>
            </div>
            <div class="info-row"><span class="info-label">Address:</span> ${escapeHtml(o.deliveryaddress)}</div>
            <div class="btn-group">
                <button class="btn-dispatch btn-accept" onclick="acceptOrder(${o.orderid})">Accept Delivery</button>
            </div>
        </div>
    `).join('');
}

// --- Render History ---
function renderHistory(orders) {
    const container = document.getElementById('historyContainer');
    if (!orders || orders.length === 0) {
        container.innerHTML = '<p style="color:#888;">No delivery history yet.</p>';
        return;
    }

    container.innerHTML = orders.map(o => {
        const isCancelled = o.orderstatus === 'Cancelled';
        const cardColor = isCancelled ? '#dc3545' : '#28a745'; // Red for Cancelled, Green for Completed

        return `
            <div class="delivery-card" style="border-left: 5px solid ${cardColor};">
                <div class="card-header">
                    <strong>Order #${o.orderid}</strong>
                    <span style="font-weight:bold; color:${cardColor};">${o.orderstatus}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">Address:</span> ${escapeHtml(o.deliveryaddress)}
                </div>
                <div class="info-row">
                    <span class="info-label">Total:</span> ₱${Number(o.totalamount).toFixed(2)}
                </div>
                ${isCancelled ? `<div class="info-row" style="color: #dc3545;"><span class="info-label">Reason:</span> ${o.cancelreason || 'N/A'}</div>` : ''}
            </div>
        `;
    }).join('');
}

// --- Actions ---
async function acceptOrder(orderId) {
    const { error } = await supabaseClient
        .from('deliveryorders')
        .update({ assignedriderid: currentStaff.staffid })
        .eq('orderid', orderId);

    if (error) alert('Error: ' + error.message);
    else {
        alert('Order accepted!');
        switchView('active');
    }
}

async function completeDelivery(orderId) {
    const { error } = await supabaseClient
        .from('deliveryorders')
        .update({ orderstatus: 'Completed' })
        .eq('orderid', orderId);

    if (error) alert('Error: ' + error.message);
    else {
        alert('Delivery Completed!');
        loadOrders();
    }
}

async function cancelDelivery(orderId) {
    const reason = prompt('Please enter reason for failed delivery:');
    if (!reason) return;

    const { error } = await supabaseClient
        .from('deliveryorders')
        .update({ orderstatus: 'Cancelled', cancelreason: reason })
        .eq('orderid', orderId);

    if (error) alert('Error: ' + error.message);
    else {
        alert('Order cancelled.');
        loadOrders();
    }
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}