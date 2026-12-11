// --- Supabase Config ---
const supabaseUrl = 'https://xldsprvafaecqqjfyqvi.supabase.co';
const supabaseKey = 'sb_publishable_Bw0aWdSt3vFP2hFjkDkY2g_joYfSPuo';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

let orders = [];
let products = [];
let cancelTargetOrder = null;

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
        .select('*, customers(fullname), orderdetails(quantity, productid, products(itemname))')
        .order('orderdate', { ascending: false });

    if (error) {
        console.error('Load orders error:', error);
        return;
    }

    orders = data || [];
    renderOrders();
}

function renderOrders() {
    colPending.innerHTML = '';
    colPrep.innerHTML = '';
    colOut.innerHTML = '';

    let pending = 0, prep = 0, out = 0, completed = 0, cancelled = 0;

    orders.forEach(o => {
        if (o.orderstatus === 'Completed') { completed++; return; }
        if (o.orderstatus === 'Cancelled') { cancelled++; return; }

        let itemsHtml = '';
        if (o.orderdetails && o.orderdetails.length > 0) {
            o.orderdetails.forEach(d => {
                itemsHtml += `<li><strong>${d.quantity}×</strong> ${d.products ? d.products.itemname : 'Item'}</li>`;
            });
        }

        const card = document.createElement('article');
        card.className = 'order-card';

        let actionButtons = '';
        if (o.orderstatus === 'Pending Delivery') {
            actionButtons = `
                <div class="actions">
                    <button class="btn btn-primary" onclick="updateOrderStatus(${o.orderid}, 'In Preparation')">Start Preparing</button>
                </div>
                <button class="btn btn-out" onclick="openCancelModal(${o.orderid})">Food not available</button>
            `;
            pending++;
        } else if (o.orderstatus === 'In Preparation') {
            actionButtons = `
                <div class="actions">
                    <button class="btn btn-go" onclick="updateOrderStatus(${o.orderid}, 'Out for Delivery')">Hand to Rider</button>
                </div>
            `;
            prep++;
        } else if (o.orderstatus === 'Out for Delivery') {
            actionButtons = `<p class="with-rider">Out with Rider</p>`;
            out++;
        }

        card.innerHTML = `
            <div class="card-top">
                <h3>WX-${1000 + o.orderid}</h3>
            </div>
            <p class="cust">${o.customers?.fullname || 'Customer'}</p>
            <ul class="items">${itemsHtml}</ul>
            ${o.ordernote ? `<p class="note">Note: ${o.ordernote}</p>` : ''}
            ${actionButtons}
        `;

        if (o.orderstatus === 'Pending Delivery') colPending.appendChild(card);
        else if (o.orderstatus === 'In Preparation') colPrep.appendChild(card);
        else if (o.orderstatus === 'Out for Delivery') colOut.appendChild(card);
    });

    activeCount.textContent = pending + prep;
    pendingCountEl.textContent = pending;
    prepCountEl.textContent = prep;
    outCountEl.textContent = out;
    document.getElementById('completedCount').textContent = completed;
    document.getElementById('cancelledCount').textContent = cancelled;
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

// --- Cancel Modal Logic (Food Not Available) ---
function openCancelModal(orderId) {
    cancelTargetOrder = orders.find(o => o.orderid === orderId);
    if (!cancelTargetOrder) return;

    document.getElementById('cancelSub').textContent = `WX-${1000 + cancelTargetOrder.orderid} · ${cancelTargetOrder.customers?.fullname || 'Customer'}`;
    const choicesBox = document.getElementById('cancelChoices');
    choicesBox.innerHTML = '';

    cancelTargetOrder.orderdetails.forEach((d, idx) => {
        const itemId = `cx-${idx}`;
        const itemName = d.products?.itemname || 'Item';

        const label = document.createElement('label');
        label.className = 'check-row';
        label.setAttribute('for', itemId);
        label.innerHTML = `
            <input type="checkbox" id="${itemId}" value="${d.productid}" onchange="updateCancelConfirmState()">
            <span>${d.quantity}× ${itemName}</span>
        `;
        choicesBox.appendChild(label);
    });

    document.getElementById('cancelConfirm').disabled = true;
    document.getElementById('cancelDialog').showModal();
}

function updateCancelConfirmState() {
    const checkedBoxes = document.querySelectorAll('#cancelChoices input:checked');
    document.getElementById('cancelConfirm').disabled = checkedBoxes.length === 0;
}

document.getElementById('cancelBack').addEventListener('click', () => {
    document.getElementById('cancelDialog').close();
    cancelTargetOrder = null;
});

document.getElementById('cancelConfirm').addEventListener('click', async () => {
    if (!cancelTargetOrder) return;

    const checkedBoxes = document.querySelectorAll('#cancelChoices input:checked');
    const selectedProductIds = Array.from(checkedBoxes).map(cb => parseInt(cb.value));

    // Mark selected products as Sold Out (isavailable = false)
    for (let pId of selectedProductIds) {
        await supabaseClient.from('products').update({ isavailable: false }).eq('productid', pId);
    }

    // Cancel the order
    const { error } = await supabaseClient
        .from('deliveryorders')
        .update({ orderstatus: 'Cancelled', cancelreason: 'Food not available' })
        .eq('orderid', cancelTargetOrder.orderid);

    document.getElementById('cancelDialog').close();

    if (error) {
        alert('Error cancelling order: ' + error.message);
    } else {
        showToast(`Order WX-${1000 + cancelTargetOrder.orderid} cancelled. Items marked Sold Out.`);
        loadKitchenOrders();
    }

    cancelTargetOrder = null;
});

function showToast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    setTimeout(() => { t.hidden = true; }, 4000);
}

// --- Load Menu Items for Availability Toggle ---
async function loadMenuItems() {
    const { data, error } = await supabaseClient
        .from('products')
        .select('*')
        .order('category', { ascending: true });

    if (error) { console.error(error); return; }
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
            <div class="menu-name">
                <strong>${p.itemname}</strong>
                <small>₱${Number(p.unitprice).toFixed(2)}</small>
            </div>
            <span class="pill ${p.isavailable ? 'pill-ok' : 'pill-out'}">${p.isavailable ? 'Available' : 'Sold Out'}</span>
            <label class="switch">
                <input type="checkbox" ${p.isavailable ? 'checked' : ''} onchange="toggleAvailability(${p.productid}, ${p.isavailable})">
                <span class="slider"></span>
            </label>
        `;
        container.appendChild(div);
    });
}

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
    const currentStaff = JSON.parse(sessionStorage.getItem('wingmanStaff'));
    if (!currentStaff) {
        window.location.href = 'index.html';
        return;
    }

    loadKitchenOrders();
    setInterval(loadKitchenOrders, 5000);

    // Clear session kapag pinindot ang Logout button sa header
    const logoutBtn = document.querySelector('.logout-link');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            sessionStorage.removeItem('wingmanStaff');
        });
    }

    // Harangin ang accidental Back button
    history.pushState({ page: 'kitchen' }, '', window.location.href);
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
    history.pushState({ page: 'kitchen' }, '', window.location.href);
    showTopConfirmNotif('⚠️ Are you sure you want to go back to the Login Portal?');
});