const supabaseUrl = 'https://xldsprvafaecqqjfyqvi.supabase.co';
const supabaseKey = 'sb_publishable_Bw0aWdSt3vFP2hFjkDkY2g_joYfSPuo';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

function switchTab(role, clickedBtn) {
    const custLoginForm = document.getElementById('customerLoginForm');
    const custRegForm = document.getElementById('customerRegisterForm');
    const staffForm = document.getElementById('staffForm');
    const buttons = document.querySelectorAll('.tab-btn');

    buttons.forEach(btn => btn.classList.remove('active'));
    if (clickedBtn) clickedBtn.classList.add('active');

    if (role === 'customer') {
        custLoginForm.classList.add('active');
        custRegForm.classList.remove('active');
        staffForm.classList.remove('active');
    } else {
        staffForm.classList.add('active');
        custLoginForm.classList.remove('active');
        custRegForm.classList.remove('active');
    }
}

function toggleCustomerAuth(mode) {
    const custLoginForm = document.getElementById('customerLoginForm');
    const custRegForm = document.getElementById('customerRegisterForm');

    if (mode === 'register') {
        custLoginForm.classList.remove('active');
        custRegForm.classList.add('active');
    } else {
        custRegForm.classList.remove('active');
        custLoginForm.classList.add('active');
    }
}

async function handleCustomerLogin(e) {
    e.preventDefault();
    const phone = document.getElementById('custLoginPhone').value.trim();
    const pass = document.getElementById('custLoginPass').value;

    const phoneCheck = isValidPhoneNumber(phone);
    if (!phoneCheck.valid) {
        alert("⚠️ " + phoneCheck.message);
        return;
    }

    const { data, error } = await supabaseClient
        .from('customers')
        .select('*')
        .eq('phonenumber', phone)
        .eq('passwordhash', pass)
        .limit(1)
        .maybeSingle();

    if (error) {
        alert('Login error: ' + error.message);
        return;
    }

    if (!data) {
        alert('Login failed! Incorrect phone number or password.');
        return;
    }

    sessionStorage.setItem('wingmanCustomer', JSON.stringify(data));
    window.location.href = 'order.html';
}


async function handleCustomerRegister(e) {
    e.preventDefault();
    const name = document.getElementById('custRegName').value.trim();
    const phone = document.getElementById('custRegPhone').value.trim();
    const address = document.getElementById('custRegAddress').value.trim();
    const landmark = document.getElementById('custRegLandmark').value.trim();
    const pass = document.getElementById('custRegPass').value;

    const phoneCheck = isValidPhoneNumber(phone);
    if (!phoneCheck.valid) { alert("⚠️ " + phoneCheck.message); return; }

    const passCheck = isValidPassword(pass);
    if (!passCheck.valid) { alert("⚠️ " + passCheck.message); return; }

    const { error } = await supabaseClient.from('customers').insert({
        fullname: name,
        phonenumber: phone,
        passwordhash: pass,
        deliveryaddress: address,
        landmark: landmark || null
    });

    if (error) {
        alert('Registration failed! ' + error.message);
        return;
    }

    alert("Account registered successfully! Please login.");
    toggleCustomerAuth('login');
}

// Helper para mag-hash ng password sa client side (katugma ng SHA256 sa PostgreSQL)
async function sha256(text) {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function handleStaffLogin(event) {
    event.preventDefault();
    const username = document.getElementById('staffUser').value.trim();
    const password = document.getElementById('staffPass').value.trim();

    // Direct check (no hashing)
    const { data, error } = await supabaseClient
        .from('staffusers')
        .select('*')
        .eq('username', username)
        .eq('passwordhash', password) // Diretsong compare sa plain text
        .maybeSingle();

    if (error || !data) {
        alert('Login failed! Check username/password.');
        return;
    }

    sessionStorage.setItem('wingmanStaff', JSON.stringify(data));

    const role = data.rolename.toLowerCase();
    if (role === 'kitchen') window.location.href = 'kitchen.html';
    else if (role === 'rider') window.location.href = 'dispatch.html';
    else if (role === 'admin') window.location.href = 'admin.html';
    else alert('Role not recognized: ' + role);
}