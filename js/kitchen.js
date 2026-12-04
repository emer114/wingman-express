// --- Supabase Config ---
const supabaseUrl = 'https://xldsprvafaecqqjfyqvi.supabase.co';
const supabaseKey = 'sb_publishable_Bw0aWdSt3vFP2hFjkDkY2g_joYfSPuo';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

let orders = [];
let products = [];

// --- DOM Elements ---
const tabBtns = document.querySelectorAll('.tab');
const ordersView = document.getElementById('ordersView');
const menuView = document.getElementById('menuView');
const activeCount = document.getElementById('activeCount');
const pendingCountEl = document.getElementById('cntPending');
const prepCountEl = document.getElementById('cntPrep');
const outCountEl = document.getElementById('cntOut');
const colPending = document.getElementById('colPending');
const colPrep = document.getElementById('colPrep');
const colOut = document.getElementById('colOut');

// --- Tab Switching ---
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const view = btn.getAttribute('data-view');
        ordersView.classList.remove('active');
        menuView.classList.remove('active');

        if (view === 'orders') {
            ordersView.classList.add('active');
            loadKitchenOrders();
        } else {
            menuView.classList.add('active');
            loadMenuItems();
        }
    });
});

// --- Load Orders from Supabase ---
async function loadKitchenOrders() {
    const { data, error } = await supabaseClient
        .from('deliveryorders')
        .select('*, customers(fullname), orderdetails(quantity, products(itemname))')
        .order('orderdate', { ascending: false });

    if (error) {
        console.error('Load orders error:', error);
        return;
    }

    orders = (data || []).filter(o => o.orderstatus !== 'Completed' && o.orderstatus !== 'Cancelled');
    renderOrders();
}

function renderOrders() {
    colPending.innerHTML = '';
    colPrep.innerHTML = '';
    colOut.innerHTML = '';

    let pending = 0, prep = 0, out = 0;

    orders.forEach(o => {
        // Build items list properly
        let itemsHtml = '';
        if (o.orderdetails && o.orderdetails.length > 0) {
            o.orderdetails.forEach(d => {
                itemsHtml += `<li>${d.quantity}× ${d.products ? d.products.itemname : 'Item'}</li>`;
            });
        }

        const card = document.createElement('div');
        card.className = 'order-card';

        let actionButtons = '';
        if (o.orderstatus === 'Pending Delivery') {
            actionButtons = `
                <button class="btn-start" onclick="updateOrderStatus(${o.orderid}, 'In Preparation')">Start Preparing</button>
                <button class="btn-cancel" onclick="cancelOrder(${o.orderid})">Cancel Order</button>
            `;
        } else if (o.orderstatus === 'In Preparation') {
            actionButtons = `<button class="btn-go" onclick="updateOrderStatus(${o.orderid}, 'Out for Delivery')">Hand to Rider</button>`;
        } else if (o.orderstatus === 'Out for Delivery') {
            actionButtons = `<span class="with-rider">Out for Delivery</span>`;
        }

        card.innerHTML = `
            <h3>WX-${1000 + o.orderid}</h3>
            <p>${o.customers?.fullname || 'Customer'}</p>
            <ul class="items">${itemsHtml}</ul>
            <p>Status: <strong>${o.orderstatus}</strong></p>
            ${actionButtons}
        `;

        if (o.orderstatus === 'Pending Delivery') {
            colPending.appendChild(card); pending++;
        } else if (o.orderstatus === 'In Preparation') {
            colPrep.appendChild(card); prep++;
        } else if (o.orderstatus === 'Out for Delivery') {
            colOut.appendChild(card); out++;
        }
    });

    activeCount.textContent = pending + prep;
    pendingCountEl.textContent = pending;
    prepCountEl.textContent = prep;
    outCountEl.textContent = out;
}

// --- Update Order Status ---
async function updateOrderStatus(orderId, newStatus) {
    const { error } = await supabaseClient
        .from('deliveryorders')
        .update({ orderstatus: newStatus })
        .eq('orderid', orderId);

    if (error) alert('Error: ' + error.message);
    else loadKitchenOrders();
}

// --- Cancel Order + Mark Food Not Available ---
async function cancelOrder(orderId) {
    const reason = prompt("Ano ang hindi available na pagkain? (e.g., Coleslaw)");
    if (!reason) return;

    const { error } = await supabaseClient
        .from('deliveryorders')
        .update({ orderstatus: 'Cancelled', ordernote: reason })
        .eq('orderid', orderId);

    if (error) {
        alert('Error: ' + error.message);
    } else {
        alert('Order cancelled. Reason: ' + reason);
        loadKitchenOrders();
    }
}

// --- Load Menu Items for Availability Toggle ---
async function loadMenuItems() {
    const { data, error } = await supabaseClient
        .from('products')
        .select('*')
        .order('category', { ascending: true });

    if (error) {
        console.error(error);
        return;
    }
    products = data || [];
    renderMenu();
}

function renderMenu() {
    const container = document.getElementById('menuList');
    if (!container) return;

    container.innerHTML = '';

    products.forEach(p => {
        const div = document.createElement('div');
        div.className = 'menu-row ' + (p.isavailable ? '' : 'is-out');
        div.innerHTML = `
            <div class="menu-info">
                <strong>${p.itemname}</strong> <small>₱${Number(p.unitprice).toFixed(2)}</small>
            </div>
            <label class="switch">
                <input type="checkbox" ${p.isavailable ? 'checked' : ''} onchange="toggleAvailability('${p.productid}', ${p.isavailable})">
                <span class="slider"></span>
            </label>
            <span class="status">${p.isavailable ? 'Available' : 'Sold Out'}</span>
        `;
        container.appendChild(div);
    });
}

// --- Toggle Product Availability ---
async function toggleAvailability(productId, currentAvailable) {
    const newStatus = !currentAvailable;
    const { error } = await supabaseClient
        .from('products')
        .update({ isavailable: newStatus })
        .eq('productid', productId);

    if (error) alert('Error: ' + error.message);
    else loadMenuItems();
}

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
    loadKitchenOrders();
    setInterval(loadKitchenOrders, 5000);
});