document.addEventListener('DOMContentLoaded', () => {

    // ── State ──────────────────────────────────────────────────────
    let currentUser = JSON.parse(localStorage.getItem('lumina_user'));
    let allBooks = [];      // cache for search filtering

    // ── Global fetch wrapper — auto-logout on 401 ─────────────────
    async function apiFetch(url, options = {}) {
        const res = await fetch(url, options);
        if (res.status === 401) {
            localStorage.removeItem('lumina_user');
            window.location.href = 'index.html';
            return null;
        }
        return res;
    }

    // ── DOM Refs ───────────────────────────────────────────────────
    const loginForm             = document.getElementById('login-form');
    const registerForm          = document.getElementById('register-form');
    const logoutBtn             = document.getElementById('logout-btn');
    const navItems              = document.querySelectorAll('.nav-item');
    const viewSections          = document.querySelectorAll('.view-section');
    const adminNav              = document.getElementById('admin-nav');

    // ── Route ──────────────────────────────────────────────────────
    if (document.body.classList.contains('landing-page')) {
        if (currentUser) { window.location.href = 'dashboard.html'; return; }
        initLandingPage();
    } else if (document.body.classList.contains('dashboard-page')) {
        if (!currentUser) { window.location.href = 'index.html'; return; }
        initDashboard();
    }

    // ══════════════════════════════════════════════════════════════
    // LANDING PAGE (AUTH)
    // ══════════════════════════════════════════════════════════════
    function initLandingPage() {
        loginForm?.addEventListener('submit', handleLogin);
        registerForm?.addEventListener('submit', handleRegister);
        
        // Form switcher is handled via inline onclick in index.html to decouple layout from logic 
    }

    // ══════════════════════════════════════════════════════════════
    // DASHBOARD PAGE
    // ══════════════════════════════════════════════════════════════
    function initDashboard() {
        // Populate user chip
        const username = currentUser.username;
        const isAdmin  = currentUser.roles.includes('ROLE_ADMIN');
        const role     = isAdmin ? 'Admin' : 'User';

        document.getElementById('current-username').textContent = username;
        document.getElementById('current-role').textContent     = role;
        document.getElementById('user-avatar').src =
            `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=6366f1&color=fff&bold=true`;

        if (isAdmin) adminNav?.classList.remove('hidden');

        // Logout
        logoutBtn?.addEventListener('click', handleLogout);

        // Navigation
        navItems.forEach(item => {
            item.addEventListener('click', e => {
                e.preventDefault();
                const targetId = item.getAttribute('data-target');
                switchView(targetId);
                navItems.forEach(n => n.classList.remove('active'));
                item.classList.add('active');
            });
        });

        // Admin add-book form
        document.getElementById('add-book-form')?.addEventListener('submit', handleAddBook);

        // Live search (debounced)
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.addEventListener('input', debounce(() => {
                const q = searchInput.value.trim().toLowerCase();
                renderBooks(q ? allBooks.filter(b =>
                    b.title.toLowerCase().includes(q) ||
                    b.author.toLowerCase().includes(q) ||
                    b.isbn.toLowerCase().includes(q)) : allBooks);
            }, 250));
        }

        // Setup filter chips
        const chips = document.querySelectorAll('.chip');
        chips.forEach(chip => {
            chip.addEventListener('click', () => {
                chips.forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                
                // Simulate category filtering without backend tagging for now
                const cName = chip.textContent;
                if (cName === 'All Books') renderBooks(allBooks);
                else {
                    // Simple deterministic pseudo-filtering based on string length
                    renderBooks(allBooks.filter(b => (b.title.length + b.author.length) % 3 === (cName === 'Fiction' ? 0 : cName === 'Non-Fiction' ? 1 : 2)));
                }
            });
        });

        // Initial load
        loadCatalog();
    }

    function switchView(targetId) {
        const titles = {
            'catalog-view'      : 'Library Catalog',
            'loans-view'        : 'My Reading List',
            'all-loans-view'    : 'Global Ledger'
        };
        document.getElementById('page-title').textContent = titles[targetId] || 'Dashboard';

        viewSections.forEach(s => {
            s.classList.remove('active');
            s.classList.add('hidden');
        });
        const target = document.getElementById(targetId);
        if (target) {
            target.classList.remove('hidden');
            // Trigger data load
            if (targetId === 'catalog-view')      loadCatalog();
            if (targetId === 'loans-view')        loadMyLoans();
            if (targetId === 'all-loans-view')    loadAllLoans();
            // Small rAF so the hidden→active flip triggers animations cleanly
            requestAnimationFrame(() => target.classList.add('active'));
        }
    }

    // ══════════════════════════════════════════════════════════════
    // AUTH HANDLERS
    // ══════════════════════════════════════════════════════════════
    async function handleLogin(e) {
        e.preventDefault();
        const btn      = document.getElementById('login-btn');
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;

        setLoading(btn, true);
        const form = new URLSearchParams({ username, password });
        try {
            const res = await fetch('/api/auth/login', {
                method : 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body   : form
            });
            if (res.ok) {
                const data = await res.json();
                localStorage.setItem('lumina_user', JSON.stringify(data));
                showToast('Welcome back, ' + data.username + '!', 'success');
                setTimeout(() => window.location.href = 'dashboard.html', 900);
            } else {
                showToast('Invalid username or password', 'error');
                setLoading(btn, false);
            }
        } catch { showToast('Server error — is the backend running?', 'error'); setLoading(btn, false); }
    }

    async function handleRegister(e) {
        e.preventDefault();
        const btn      = document.getElementById('reg-btn');
        const username = document.getElementById('reg-username').value;
        const password = document.getElementById('reg-password').value;
        const role     = document.querySelector('input[name="role"]:checked')?.value || 'user';

        setLoading(btn, true);
        try {
            const res = await fetch('/api/auth/register', {
                method : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify({ username, password, role: [role] })
            });
            const data = await res.json();
            if (res.ok) {
                showToast('Account created! Please sign in.', 'success');
                setTimeout(() => goToLoginBtn.click(), 800);
            } else {
                showToast(data.message || 'Registration failed', 'error');
            }
        } catch { showToast('Server error', 'error'); }
        finally  { setLoading(btn, false); }
    }

    async function handleLogout() {
        await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
        localStorage.removeItem('lumina_user');
        window.location.href = 'index.html';
    }

    // ══════════════════════════════════════════════════════════════
    // CATALOG
    // ══════════════════════════════════════════════════════════════
    async function loadCatalog() {
        const grid = document.getElementById('catalog-grid');
        showSkeletonBooks(grid, 6);
        try {
            const res = await apiFetch('/api/books');
            if (!res) return;
            allBooks = await res.json();
            renderBooks(allBooks);
            updateStats(allBooks);
        } catch { grid.innerHTML = emptyState('Unable to load catalog', 'fa-circle-exclamation'); }
    }

    function updateStats(books) {
        const total     = books.length;
        const available = books.filter(b => b.availableCopies > 0).length;
        const copies    = books.reduce((s, b) => s + b.availableCopies, 0);
        const borrowed  = books.reduce((s, b) => s + (b.totalCopies !== undefined ? b.totalCopies - b.availableCopies : 0), 0);
        const animNum = (el, val) => {
            if (!el) return;
            let start = 0; const step = Math.ceil(val / 20);
            const t = setInterval(() => { start = Math.min(start + step, val); el.textContent = start; if (start >= val) clearInterval(t); }, 40);
        };
        animNum(document.getElementById('stat-total'), total);
        animNum(document.getElementById('stat-available'), available);
        animNum(document.getElementById('stat-copies'), copies);
        animNum(document.getElementById('stat-borrowed'), total - available);
    }

    function renderBooks(books) {
        const grid    = document.getElementById('catalog-grid');
        const isAdmin = currentUser.roles.includes('ROLE_ADMIN');

        if (!books.length) {
            grid.innerHTML = emptyState('No books found', 'fa-book-open');
            return;
        }

        // Build HTML in one pass → single innerHTML update (fast)
        const covers = ['#6366f1,#8b5cf6','#ec4899,#f43f5e','#06b6d4,#6366f1',
                        '#10b981,#06b6d4','#f59e0b,#f97316','#8b5cf6,#ec4899'];

        grid.innerHTML = books.map((book, i) => {
            const available = book.availableCopies > 0;
            const grad      = covers[i % covers.length];
            const catColors = ['#6366f1', '#ec4899', '#06b6d4', '#10b981', '#f59e0b'];
            const catColor  = catColors[(book.title.length + book.author.length) % catColors.length];
            const category  = ['Fiction', 'Non-Fiction', 'Science & Tech', 'Biography', 'History'][(book.title.length) % 5];
            
            const action    = isAdmin
                ? `<button class="btn danger-btn sm-btn" onclick="window.deleteBook(${book.id})" style="width:100%"><i class="fa-solid fa-trash-can"></i> Remove Book</button>`
                : available
                    ? `<button class="btn primary-btn sm-btn" onclick="window.borrowBook(${book.id})" style="width:100%"><i class="fa-solid fa-hand-holding-hand"></i> Borrow Now</button>`
                    : `<button class="btn secondary-btn sm-btn" disabled style="width:100%"><i class="fa-solid fa-clock"></i> Currently Unavailable</button>`;

            return `
            <div class="glass-card book-card animate-fade-in delay-${(i % 5) + 1}">
                <div class="book-cover" style="background:linear-gradient(135deg,rgba(${hexToRgb(grad.split(',')[0])},0.35),rgba(${hexToRgb(grad.split(',')[1])},0.35))">
                    <span style="position:absolute; top:12px; right:12px; background:rgba(0,0,0,0.5); padding:4px 10px; border-radius:12px; font-size:0.7rem; font-weight:700; border:1px solid rgba(255,255,255,0.1); color:${catColor}; backdrop-filter:blur(4px);"><i class="fa-solid fa-tag"></i> ${category}</span>
                    <i class="fa-solid fa-book-journal-whills" style="font-size:3.5rem; filter:drop-shadow(0 4px 6px rgba(0,0,0,0.4))"></i>
                </div>
                <div class="book-info">
                    <h3 title="${esc(book.title)}">${esc(book.title)}</h3>
                    <p class="author" style="color:var(--text-muted); font-size:0.9rem; margin-bottom:8px;"><i class="fa-solid fa-pen-nib"></i> ${esc(book.author)}</p>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
                        <p class="isbn" style="margin:0;"><i class="fa-solid fa-barcode"></i> ${esc(book.isbn.substring(0,13))}</p>
                        <span class="badge ${available ? 'available' : 'unavailable'}">
                            ${book.availableCopies} available
                        </span>
                    </div>
                </div>
                <div class="book-actions" style="margin-top:auto">
                    ${action}
                </div>
            </div>`;
        }).join('');
    }

    // ══════════════════════════════════════════════════════════════
    // MY LOANS
    // ══════════════════════════════════════════════════════════════
    async function loadMyLoans() {
        const tbody = document.getElementById('my-loans-tbody');
        tbody.innerHTML = skeletonRows(5, 5);
        try {
            const res = await apiFetch('/api/loans');
            if (!res) return;
            const loans = await res.json();
            if (!loans.length) { tbody.innerHTML = `<tr><td colspan="5">${emptyState('No loans yet', 'fa-bookmark')}</td></tr>`; return; }

            tbody.innerHTML = loans.map((loan, i) => {
                const returned = loan.returnDate !== null;
                const status   = returned
                    ? `<span class="badge available"><i class="fa-solid fa-circle-check"></i> Returned ${loan.returnDate}</span>`
                    : `<span class="badge unavailable"><i class="fa-solid fa-clock"></i> Borrowed</span>`;
                const action   = returned ? '—' :
                    `<button class="btn primary-btn sm-btn" onclick="window.returnBook(${loan.id})"><i class="fa-solid fa-rotate-left"></i> Return</button>`;
                return `<tr class="animate-fade-in delay-${(i % 5)+1}">
                    <td><strong>${esc(loan.book.title)}</strong></td>
                    <td>${esc(loan.book.author)}</td>
                    <td>${loan.borrowDate}</td>
                    <td>${status}</td>
                    <td>${action}</td>
                </tr>`;
            }).join('');
        } catch { tbody.innerHTML = `<tr><td colspan="5">Failed to load loans</td></tr>`; }
    }

    // ══════════════════════════════════════════════════════════════
    // ALL LOANS (Admin)
    // ══════════════════════════════════════════════════════════════
    async function loadAllLoans() {
        const tbody = document.getElementById('all-loans-tbody');
        tbody.innerHTML = skeletonRows(6, 5);
        try {
            const res = await apiFetch('/api/loans');
            if (!res) return;
            const loans = await res.json();
            if (!loans.length) { tbody.innerHTML = `<tr><td colspan="5">${emptyState('No loans yet', 'fa-users')}</td></tr>`; return; }

            tbody.innerHTML = loans.map((loan, i) => {
                const returned = loan.returnDate !== null;
                const status   = returned
                    ? `<span class="badge available">Returned</span>`
                    : `<span class="badge unavailable">Active</span>`;
                return `<tr class="animate-fade-in delay-${(i % 5)+1}">
                    <td>#${loan.id}</td>
                    <td><strong>${esc(loan.user.username)}</strong></td>
                    <td>${esc(loan.book.title)}</td>
                    <td>${loan.borrowDate}</td>
                    <td>${status} ${loan.returnDate || ''}</td>
                </tr>`;
            }).join('');
        } catch { tbody.innerHTML = `<tr><td colspan="5">Failed to load loans</td></tr>`; }
    }

    // ══════════════════════════════════════════════════════════════
    // ADD BOOK (Admin)
    // ══════════════════════════════════════════════════════════════
    async function handleAddBook(e) {
        e.preventDefault();
        const btn  = e.submitter || document.querySelector('#add-book-form [type=submit]');
        const body = {
            title           : document.getElementById('book-title').value,
            author          : document.getElementById('book-author').value,
            isbn            : document.getElementById('book-isbn').value,
            availableCopies : parseInt(document.getElementById('book-copies').value)
        };
        setLoading(btn, true);
        try {
            const res = await apiFetch('/api/books', {
                method : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body   : JSON.stringify(body)
            });
            if (!res) return;
            if (res.ok) {
                showToast('Book added successfully!', 'success');
                document.getElementById('add-book-form').reset();
                if (typeof closeAddBookModal === 'function') closeAddBookModal(true);
                switchView('catalog-view');
            } else {
                const err = await res.json();
                showToast(err.message || 'Failed to add book', 'error');
            }
        } catch { showToast('Server error', 'error'); }
        finally   { setLoading(btn, false); }
    }

    // ══════════════════════════════════════════════════════════════
    // GLOBAL window FUNCTIONS (inline onclick)
    // ══════════════════════════════════════════════════════════════
    window.borrowBook = async (bookId) => {
        try {
            const res = await apiFetch(`/api/loans/borrow/${bookId}`, { method: 'POST' });
            if (!res) return;
            if (res.ok) { showToast('Borrowed! Enjoy your reading 📖', 'success'); loadCatalog(); }
            else { const e = await res.json(); showToast(e.message || 'Could not borrow', 'error'); }
        } catch { showToast('Server error', 'error'); }
    };

    window.returnBook = async (loanId) => {
        try {
            const res = await apiFetch(`/api/loans/return/${loanId}`, { method: 'POST' });
            if (!res) return;
            if (res.ok) { showToast('Book returned successfully!', 'success'); loadMyLoans(); loadCatalog(); }
            else { const e = await res.json(); showToast(e.message || 'Could not return', 'error'); }
        } catch { showToast('Server error', 'error'); }
    };

    window.deleteBook = async (bookId) => {
        if (!confirm('Delete this book permanently?')) return;
        try {
            const res = await apiFetch(`/api/books/${bookId}`, { method: 'DELETE' });
            if (!res) return;
            if (res.ok) { showToast('Book deleted', 'success'); loadCatalog(); }
            else { showToast('Failed to delete book', 'error'); }
        } catch { showToast('Server error', 'error'); }
    };

    // ══════════════════════════════════════════════════════════════
    // HELPERS
    // ══════════════════════════════════════════════════════════════

    /* Skeleton cards */
    function showSkeletonBooks(grid, count) {
        grid.innerHTML = Array.from({ length: count }, () => `
            <div class="glass-card book-card skeleton-card">
                <div class="skeleton" style="height:160px;border-radius:12px;margin-bottom:16px;"></div>
                <div class="skeleton" style="height:20px;width:70%;margin-bottom:10px;"></div>
                <div class="skeleton" style="height:14px;width:50%;margin-bottom:8px;"></div>
                <div class="skeleton" style="height:14px;width:40%;"></div>
            </div>`).join('');
    }

    /* Skeleton table rows */
    function skeletonRows(rows, cols) {
        return Array.from({ length: rows }, () =>
            `<tr>${Array.from({ length: cols }, () =>
                `<td><div class="skeleton" style="height:16px;border-radius:4px;"></div></td>`).join('')}</tr>`
        ).join('');
    }

    /* Empty state block */
    function emptyState(msg, icon) {
        return `<div class="empty-state animate-fade-in"><i class="fa-solid ${icon}"></i><p>${msg}</p></div>`;
    }

    /* Button loading state */
    function setLoading(btn, loading) {
        if (!btn) return;
        if (loading) {
            btn.dataset.originalText = btn.innerHTML;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Please wait…';
            btn.disabled = true;
        } else {
            btn.innerHTML = btn.dataset.originalText || btn.innerHTML;
            btn.disabled = false;
        }
    }

    /* Toast */
    function showToast(message, type) {
        const toast = document.getElementById('toast');
        toast.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-circle-check' : 'fa-circle-xmark'}"></i> ${message}`;
        toast.className = `toast show ${type}`;
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => { toast.className = 'toast hidden'; }, 3200);
    }

    /* Debounce */
    function debounce(fn, delay) {
        let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
    }

    /* HTML escape */
    function esc(str) {
        return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    /* Extract hex color → RGB values for inline gradients */
    function hexToRgb(hex) {
        const h = hex.trim().replace('#','');
        const r = parseInt(h.substring(0,2),16);
        const g = parseInt(h.substring(2,4),16);
        const b = parseInt(h.substring(4,6),16);
        return `${r},${g},${b}`;
    }
});
