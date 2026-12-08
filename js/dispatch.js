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
    
    // 📢 DITO ANG FIX: Auto-refresh every 5 seconds (5000ms)
    setInterval(loadOrders, 5000);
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
    // Kinukuha na natin ang orders KASAMA ang items (orderdetails + products)
    const { data, error } = await supabaseClient
        .from('deliveryorders')
        .select('*, customers(fullname), orderdetails(quantity, products(itemname))')
        .in('orderstatus', ['Out for Delivery', 'Pending Delivery', 'In Preparation']); 

    if (error) { console.error(error); return; }

    const orders = data || [];
    
    // I-filter ang orders para sa rider na ito
    const myOrder = orders.find(o => o.assignedriderid === currentStaff.staffid && o.orderstatus !== 'Completed' && o.orderstatus !== 'Cancelled');
    const available = orders.filter(o => o.orderstatus === 'Pending Delivery' && o.assignedriderid === null);

    renderActive(myOrder);
    renderAvailable(available);
    
    // Para sa History, kailangan din natin kunin ang order details
    const { data: history } = await supabaseClient
        .from('deliveryorders')
        .select('*, orderdetails(quantity, products(itemname))')
        .eq('assignedriderid', currentStaff.staffid)
        .in('orderstatus', ['Completed', 'Cancelled'])
        .order('updatedat', { ascending: false });

    renderHistory(history || []);
}

// --- Render Active Delivery (FIXED) ---
function renderActive(order) {
    const container = document.getElementById('activeContainer');
    if (!order) {
        container.innerHTML = '<p style="color:#888;">No active delivery right now.</p>';
        return;
    }

    // Listahan ng pagkain (hindi na hiwalay)
    let itemsHtml = '';
    if (order.orderdetails) {
        order.orderdetails.forEach(d => {
            itemsHtml += `<li>${d.quantity}× ${d.products?.itemname || 'Item'}</li>`;
        });
    }

    container.innerHTML = `
        <div class="delivery-card">
            <div class="card-header">
                <strong>Order #WX-${1000 + order.orderid}</strong>
                <span class="info-label" style="text-align:right;">₱${Number(order.totalamount).toFixed(2)}</span>
            </div>
            <div class="info-row"><span class="info-label">Customer:</span> ${escapeHtml(order.customers?.fullname || 'Customer')}</div>
            <div class="info-row"><span class="info-label">Address:</span> ${escapeHtml(order.deliveryaddress)}</div>
            <div class="info-row"><span class="info-label">Items:</span> <ul>${itemsHtml}</ul></div>
            
            <div class="btn-group">
                <button class="btn-dispatch btn-delivered" onclick="completeDelivery(${order.orderid})">Mark as Delivered</button>
                <button class="btn-dispatch btn-failed" onclick="cancelDelivery(${order.orderid})">Cancel / Failed</button>
            </div>
        </div>
    `;
}

// --- Render Active Delivery ---
function renderActive(order) {
    const container = document.getElementById('activeContainer');
    if (!order) {
        container.innerHTML = '<p style="color:#888;">No active delivery right now.</p>';
        return;
    }

    container.innerHTML = `
        <div class="delivery-card">
            <div class="card-header">
                <strong>Order #${order.orderid}</strong>
                <span class="info-label" style="text-align:right;">₱${Number(order.totalamount).toFixed(2)}</span>
            </div>
            <div class="info-row"><span class="info-label">Customer:</span> ${escapeHtml(order.ordernote || 'Customer')}</div>
            <div class="info-row"><span class="info-label">Address:</span> ${escapeHtml(order.deliveryaddress)}</div>
            <div class="info-row"><span class="info-label">Landmark:</span> ${escapeHtml(order.landmark || 'None')}</div>
            
            <div class="btn-group">
                <button class="btn-dispatch btn-delivered" onclick="completeDelivery(${order.orderid})">Mark as Delivered</button>
                <button class="btn-dispatch btn-failed" onclick="cancelDelivery(${order.orderid})">Cancel / Failed</button>
            </div>
        </div>
    `;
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