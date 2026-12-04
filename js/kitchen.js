// --- Supabase Config ---
const supabaseUrl = 'https://xldsprvafaecqqjfyqvi.supabase.co';
const supabaseKey = 'sb_publishable_Bw0aWdSt3vFP2hFjkDkY2g_joYfSPuo';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

let orders = [];
let menuItems = [];

document.addEventListener('DOMContentLoaded', async () => {
    // Check kung nakapag-login ang kitchen staff
    const staff = JSON.parse(sessionStorage.getItem('wingmanStaff'));
    if (!staff || staff.rolename !== 'Kitchen') {
        // Para sa madaling testing, pwedeng i-comment out muna ito kung ayaw mong mahirapan mag-login
        // window.location.href = 'index.html'; 
    }

    await loadKitchenOrders();
    setInterval(loadKitchenOrders, 5000); // Auto-refresh every 5 seconds para makita ang bagong order!
});

async function loadKitchenOrders() {
    // 1. Load Orders mula sa Supabase
    const { data: orderData, error: orderError } = await supabaseClient
        .from('deliveryorders')
        .select('*')
        .order('orderdate', { ascending: false });

    if (orderError) {
        console.error('Error loading orders:', orderError);
        return;
    }

    // Para sa bawat order, kunin ang order details (items) at customer info
    orders = [];
    for (let ord of (orderData || [])) {
        const { data: details } = await supabaseClient
            .from('orderdetails')
            .select('*, products(itemname)')
            .eq('orderid', ord.orderid);

        const { data: cust } = await supabaseClient
            .from('customers')
            .select('fullname')
            .eq('customerid', ord.customerid)
            .single();

        orders.push({
            orderId: 'WX-' + (1000 + ord.orderid), // Format para maging mukhang WX-1001
            dbId: ord.orderid,
            customerName: cust ? cust.fullname : 'Customer',
            status: ord.orderstatus,
            note: ord.ordernote || '',
            placedAt: new Date(ord.orderdate).getTime(),
            items: (details || []).map(d => ({
                qty: d.quantity,
                name: d.products ? d.products.itemname : 'Product'
            }))
        });
    }

    renderOrders();
}

function renderOrders() {
    const colPending = document.getElementById('colPending');
    const colPrep = document.getElementById('colPrep');
    const colOut = document.getElementById('colOut');

    if (!colPending || !colPrep || !colOut) return;

    colPending.innerHTML = '';
    colPrep.innerHTML = '';
    colOut.innerHTML = '';

    let pendingCount = 0;
    let prepCount = 0;
    let outCount = 0;
    let completedCount = 0;
    let cancelledCount = 0;

    orders.forEach(o => {
        if (o.status === 'Completed') { completedCount++; return; }
        if (o.status === 'Cancelled') { cancelledCount++; return; }

        const card = document.createElement('article');
        card.className = 'order-card';
        
        let itemsHtml = o.items.map(i => `<li><strong>${i.qty}×</strong> ${i.name}</li>`).join('');
        
        let actionsHtml = '';
        if (o.status === 'Pending Delivery') {
            actionsHtml = `<button class="btn btn-primary" onclick="updateOrderStatus(${o.dbId}, 'In Preparation')">Start Preparing</button>`;
            pendingCount++;
        } else if (o.status === 'In Preparation') {
            actionsHtml = `<button class="btn btn-go" onclick="updateOrderStatus(${o.dbId}, 'Out for Delivery')">Hand to Rider</button>`;
            prepCount++;
        } else if (o.status === 'Out for Delivery') {
            actionsHtml = `<span class="with-rider">Out with Rider</span>`;
            outCount++;
        }

        card.innerHTML = `
            <div class="card-top">
                <h3>${o.orderId}</h3>
            </div>
            <p class="cust">${o.customerName}</p>
            <ul class="items">${itemsHtml}</ul>
            ${o.note ? `<p class="note">Note: ${o.note}</p>` : ''}
            <div class="actions">${actionsHtml}</div>
        `;

        if (o.status === 'Pending Delivery') colPending.appendChild(card);
        else if (o.status === 'In Preparation') colPrep.appendChild(card);
        else if (o.status === 'Out for Delivery') colOut.appendChild(card);
    });

    document.getElementById('cntPending').textContent = pendingCount;
    document.getElementById('cntPrep').textContent = prepCount;
    document.getElementById('cntOut').textContent = outCount;
    document.getElementById('completedCount').textContent = completedCount;
    document.getElementById('cancelledCount').textContent = cancelledCount;
    document.getElementById('activeCount').textContent = pendingCount + prepCount;
}

async function updateOrderStatus(dbId, newStatus) {
    const { error } = await supabaseClient
        .from('deliveryorders')
        .update({ orderstatus: newStatus })
        .eq('orderid', dbId);

    if (error) {
        alert('Failed to update status: ' + error.message);
        return;
    }

    loadKitchenOrders(); // Refresh screen
}

// 1. Toggle Menu Availability (Function para sa Menu Tab)
async function toggleProductAvailability(productId, currentStatus) {
    const { error } = await supabaseClient
        .from('products')
        .update({ isavailable: !currentStatus })
        .eq('productid', productId);

    if (error) alert('Error: ' + error.message);
    else loadKitchenData(); // Refresh UI
}

// 2. Cancel Order + Tag as Sold Out (Function para sa 'Food not available' modal)
async function cancelOrderAndMarkSoldOut(orderId, productIdsToSoldOut) {
    // A. Update products as unavailable
    for (let pId of productIdsToSoldOut) {
        await supabaseClient.from('products').update({ isavailable: false }).eq('productid', pId);
    }

    // B. Update Order Status
    await supabaseClient
        .from('deliveryorders')
        .update({ orderstatus: 'Cancelled', cancelreason: 'Food not available' })
        .eq('orderid', orderId);

    loadKitchenData(); // Refresh orders at menu
}