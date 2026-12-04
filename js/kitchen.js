const supabaseUrl = 'https://xldsprvafaecqqjfyqvi.supabase.co';
const supabaseKey = 'sb_publishable_Bw0aWdSt3vFP2hFjkDkY2g_joYfSPuo';
const supabase = supabase.createClient(supabaseUrl, supabaseKey);

const ordersContainer = document.getElementById('ordersContainer'); // kung may container ka
const statusBtns = document.querySelectorAll('.btn-status'); // kung may status buttons

let orders = [];

async function loadOrders() {
    const { data, error } = await supabase
        .from('deliveryorders')
        .select('*, orderdetails(*), customers(*)')
        .order('orderdate', { ascending: false });

    if (error) {
        console.error('Load error:', error);
        return;
    }
    orders = data || [];
    renderOrders(orders);
}

function renderOrders(orderList) {
    if (!ordersContainer) return;
    ordersContainer.innerHTML = '';
    
    orderList.forEach(o => {
        const card = document.createElement('div');
        card.className = 'order-card';
        card.innerHTML = `
            <h3>#${o.orderid}</h3>
            <p>${o.customers?.fullname}</p>
            <p>₱${Number(o.totalamount).toFixed(2)}</p>
            <p>Status: ${o.orderstatus}</p>
            <button onclick="updateStatus('${o.orderid}', 'In Preparation')">Start Prep</button>
            <button onclick="updateStatus('${o.orderid}', 'Out for Delivery')">Out for Delivery</button>
            <button onclick="updateStatus('${o.orderid}', 'Completed')">Completed</button>
        `;
        ordersContainer.appendChild(card);
    });
}

async function updateStatus(orderId, newStatus) {
    const { error } = await supabase
        .from('deliveryorders')
        .update({ orderstatus: newStatus })
        .eq('orderid', orderId);

    if (!error) loadOrders();
}

document.addEventListener('DOMContentLoaded', loadOrders);