// --- Supabase Config ---
const supabaseUrl = 'https://xldsprvafaecqqjfyqvi.supabase.co';
const supabaseKey = 'sb_publishable_Bw0aWdSt3vFP2hFjkDkY2g_joYfSPuo';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

const currentAdmin = JSON.parse(sessionStorage.getItem('wingmanStaff'));
let allProducts = []; 

// --- Sidebar Toggle ---
const menuToggleBtn = document.getElementById('menuToggleBtn');
const adminSidebar = document.getElementById('adminSidebar');
const mainContent = document.getElementById('mainContent');

menuToggleBtn.addEventListener('click', () => adminSidebar.classList.toggle('open'));
mainContent.addEventListener('click', () => adminSidebar.classList.remove('open'));

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
    if (!currentAdmin || currentAdmin.rolename !== 'Admin') {
        alert('Unauthorized access!');
        window.location.href = 'index.html';
        return;
    }
    document.getElementById('adminName').textContent = currentAdmin.username;
    loadDashboardStats();
});

// --- View Switcher ---
function switchAdminView(viewName) {
    document.querySelectorAll('.admin-section').forEach(s => {
        s.style.display = 'none';
        s.classList.remove('active');
    });
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));

    const targetSection = document.getElementById(viewName + 'Section');
    if (targetSection) {
        targetSection.style.display = 'block';
        targetSection.classList.add('active');
    }
    adminSidebar.classList.remove('open');

    // FORCE LOAD NG DATA PER VIEW
    if (viewName === 'dashboard') loadDashboardStats();
    if (viewName === 'menu') {
        console.log("Loading admin menu..."); // Pwede mong makita sa F12 Console kung gumagana
        loadAdminMenu();
    }
    if (viewName === 'orders') loadAdminOrders();
}

// --- 1. Dashboard Stats ---
async function loadDashboardStats() {
    const { data: orders, error } = await supabaseClient.from('deliveryorders').select('orderstatus');
    if (error) return;

    document.getElementById('statTotalOrders').textContent = orders ? orders.length : 0;
    document.getElementById('statCompleted').textContent = orders ? orders.filter(o => o.orderstatus === 'Completed').length : 0;
    document.getElementById('statCancelled').textContent = orders ? orders.filter(o => o.orderstatus === 'Cancelled').length : 0;
}

// --- 2. Menu CRUD ---
async function loadAdminMenu() {
    
const { data, error } = await supabaseClient.from('products').select('*').order('itemname');
    if (error) {
        alert('Error loading menu: ' + error.message);
        return;
    }
    allProducts = data || [];
    renderMenuBody(allProducts);
}

function renderMenuBody(productsToRender) {
    const tbody = document.getElementById('menuTableBody');
    if (!tbody) return;
    
    if (!productsToRender || productsToRender.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#888;">No products found</td></tr>';
        return;
    }

    tbody.innerHTML = productsToRender.map(p => `
        <tr>
            <td>${p.itemcode}</td>
            <td>${p.itemname}</td>
            <td>${p.category}</td>
            <td>₱${Number(p.unitprice).toFixed(2)}</td>
            <td>${p.isavailable ? '<span style="color:green;">Available</span>' : '<span style="color:red;">Sold Out</span>'}</td>
            <td>
                <button class="btn-action btn-edit" onclick="editProduct(${p.productid}, '${p.itemcode}', '${p.itemname}', '${p.category}', ${p.unitprice})">Edit</button>
                <button class="btn-action btn-delete" onclick="deleteProduct(${p.productid})">Delete</button>
            </td>
        </tr>
    `).join('');
}

function filterMenu() {
    const query = document.getElementById('menuSearch').value.toLowerCase();
    const filtered = allProducts.filter(p => 
        p.itemname.toLowerCase().includes(query) || 
        p.category.toLowerCase().includes(query) ||
        p.itemcode.toLowerCase().includes(query)
    );
    renderMenuBody(filtered);
}

function sortMenu() {
    const sortBy = document.getElementById('menuSort').value;
    const sorted = [...allProducts].sort((a, b) => {
        if (typeof a[sortBy] === 'string') return a[sortBy].localeCompare(b[sortBy]);
        return a[sortBy] - b[sortBy];
    });
    renderMenuBody(sorted);
}

function openProductModal(isEdit = false) {
    document.getElementById('modalTitle').textContent = isEdit ? 'Edit Product' : 'Add New Product';
    if (!isEdit) {
        document.getElementById('editProductId').value = '';
        document.getElementById('productForm').reset();
    }
    document.getElementById('productModal').showModal();
}

function editProduct(id, code, name, cat, price) {
    document.getElementById('editProductId').value = id;
    document.getElementById('pCode').value = code;
    document.getElementById('pName').value = name;
    document.getElementById('pCategory').value = cat;
    document.getElementById('pPrice').value = price;
    openProductModal(true);
}

async function saveProduct(e) {
    e.preventDefault();
    const id = document.getElementById('editProductId').value;
    const itemcode = document.getElementById('pCode').value.trim();
    const itemname = document.getElementById('pName').value.trim();
    const category = document.getElementById('pCategory').value.trim();
    const unitprice = parseFloat(document.getElementById('pPrice').value);

    if (id) {
        const { error } = await supabaseClient.from('products').update({ itemcode, itemname, category, unitprice }).eq('productid', id);
        if (error) alert('Error updating: ' + error.message);
        else alert('Product updated successfully!');
    } else {
        const { error } = await supabaseClient.from('products').insert([{ itemcode, itemname, category, unitprice, isavailable: true }]);
        if (error) alert('Error creating: ' + error.message);
        else alert('Product added successfully!');
    }

    document.getElementById('productModal').close();
    loadAdminMenu();
}

async function deleteProduct(id) {
    if (!confirm('Are you sure you want to delete this product?')) return;
    const { error } = await supabaseClient.from('products').delete().eq('productid', id);
    if (error) alert('Error deleting: ' + error.message);
    else loadAdminMenu();
}

// --- 3. All Orders View ---
async function loadAdminOrders() {
    const { data, error } = await supabaseClient
        .from('deliveryorders')
        .select('*, customers(fullname)')
        .order('orderdate', { ascending: false });

    if (error) return;

    const tbody = document.getElementById('ordersTableBody');
    if (!tbody) return;

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#888;">No orders found</td></tr>';
        return;
    }

    tbody.innerHTML = data.map(o => `
        <tr>
            <td>WX-${1000 + o.orderid}</td>
            <td>${o.customers?.fullname || 'Customer'}</td>
            <td>₱${Number(o.totalamount).toFixed(2)}</td>
            <td><strong>${o.orderstatus}</strong></td>
            <td>${new Date(o.orderdate).toLocaleString()}</td>
        </tr>
    `).join('');
}

async function loadAdminMenu() {
    console.log("Fetching products from Supabase...");
    const { data, error } = await supabaseClient.from('products').select('*').order('itemname');
    
    if (error) {
        console.error('Supabase error:', error);
        alert('Error loading menu: ' + error.message);
        return;
    }
    
    console.log("Products received:", data);
    allProducts = data || [];
    renderMenuBody(allProducts);
}