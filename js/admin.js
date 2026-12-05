const supabaseUrl = 'https://xldsprvafaecqqjfyqvi.supabase.co';
const supabaseKey = 'sb_publishable_Bw0aWdSt3vFP2hFjkDkY2g_joYfSPuo';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

function showView(viewId) {
    document.querySelectorAll('.admin-view').forEach(v => v.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');
    if (viewId === 'ordersView') loadOrders();
    if (viewId === 'menuView') loadProducts();
    if (viewId === 'historyView') loadHistory();
}

async function loadOrders() {
    const { data } = await supabaseClient.from('deliveryorders').select('*, customers(fullname), staffusers(username)');
    document.getElementById('adminOrders').innerHTML = data.map(o => `
        <div class="card">
            <p><strong>WX-${1000+o.orderid}</strong> | ${o.orderstatus} | Customer: ${o.customers?.fullname}</p>
            <p>Total: ₱${o.totalamount}</p>
        </div>
    `).join('');
}

async function loadProducts() {
    const { data } = await supabaseClient.from('products').select('*');
    document.getElementById('adminMenu').innerHTML = data.map(p => `
        <div class="card">
            <span>${p.itemname} - ₱${p.unitprice}</span>
            <button onclick="toggleProduct(${p.productid}, ${p.isavailable})">
                ${p.isavailable ? 'Set Sold Out' : 'Set Available'}
            </button>
        </div>
    `).join('');
}

async function toggleProduct(id, current) {
    await supabaseClient.from('products').update({ isavailable: !current }).eq('productid', id);
    loadProducts();
}

// Initial load
loadOrders();