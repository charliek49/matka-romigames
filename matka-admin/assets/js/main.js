// ═══════════════════════════════════════════════════════════
//   MATKA ADMIN PRO — Core JavaScript v2.0
// ═══════════════════════════════════════════════════════════

const APP = {
  currentPage: 'dashboard',
  charts: {},
  betInterval: null,
  counterInterval: null,
};

// ─── SAMPLE DATA ────────────────────────────────────────────
const DATA = {
  games: [
    { id:1, name:'Kalyan', type:'Main', open:'09:30', close:'11:30', status:'open', minBet:10, maxBet:5000, todayBets:1247, todayAmount:284500 },
    { id:2, name:'Milan Day', type:'Day', open:'11:00', close:'13:00', status:'open', minBet:10, maxBet:5000, todayBets:876, todayAmount:175200 },
    { id:3, name:'Rajdhani Day', type:'Day', open:'12:30', close:'14:30', status:'closed', minBet:10, maxBet:10000, todayBets:543, todayAmount:98600 },
    { id:4, name:'Main Mumbai', type:'Night', open:'18:00', close:'20:00', status:'open', minBet:20, maxBet:10000, todayBets:2341, todayAmount:521000 },
    { id:5, name:'Kalyan Night', type:'Night', open:'20:30', close:'22:30', status:'open', minBet:10, maxBet:5000, todayBets:987, todayAmount:198400 },
    { id:6, name:'Time Bazar', type:'Day', open:'10:00', close:'11:30', status:'closed', minBet:10, maxBet:3000, todayBets:432, todayAmount:76800 },
  ],
  users: [
    { id:101, name:'Arjun Kapoor', mobile:'9876543210', wallet:12450, bets:247, status:'active', kyc:'verified', joined:'12 Jan 2024' },
    { id:102, name:'Rahul Singh', mobile:'9988776655', wallet:5800, bets:189, status:'active', kyc:'verified', joined:'05 Feb 2024' },
    { id:103, name:'Meena Verma', mobile:'8877665544', wallet:890, bets:45, status:'suspended', kyc:'pending', joined:'20 Mar 2024' },
    { id:104, name:'Priya Joshi', mobile:'7766554433', wallet:34200, bets:892, status:'active', kyc:'verified', joined:'01 Jan 2024' },
    { id:105, name:'Suresh Kumar', mobile:'9944332211', wallet:2100, bets:76, status:'active', kyc:'rejected', joined:'14 Apr 2024' },
    { id:106, name:'Deepika Nair', mobile:'8833221100', wallet:18750, bets:341, status:'active', kyc:'verified', joined:'03 Mar 2024' },
  ],
  bets: [
    { id:'B1001', user:'Arjun Kapoor', game:'Kalyan', type:'Single', number:'5', amount:500, time:'09:42 AM', status:'pending' },
    { id:'B1002', user:'Priya Joshi', game:'Main Mumbai', type:'Jodi', number:'45', amount:2000, time:'09:44 AM', status:'pending' },
    { id:'B1003', user:'Rahul Singh', game:'Milan Day', type:'Panna', number:'123', amount:300, time:'09:45 AM', status:'pending' },
    { id:'B1004', user:'Deepika Nair', game:'Kalyan', type:'SP', number:'7', amount:1000, time:'09:46 AM', status:'won' },
    { id:'B1005', user:'Suresh Kumar', game:'Kalyan Night', type:'Single', number:'3', amount:200, time:'09:47 AM', status:'lost' },
    { id:'B1006', user:'Arjun Kapoor', game:'Rajdhani Day', type:'Jodi', number:'89', amount:500, time:'09:48 AM', status:'pending' },
    { id:'B1007', user:'Meena Verma', game:'Main Mumbai', type:'Single', number:'6', amount:100, time:'09:50 AM', status:'pending' },
  ],
  transactions: [
    { id:'TXN001', user:'Arjun Kapoor', type:'deposit', amount:5000, method:'UPI', status:'pending', time:'09:30 AM' },
    { id:'TXN002', user:'Priya Joshi', type:'withdrawal', amount:10000, method:'Bank', status:'pending', time:'09:35 AM' },
    { id:'TXN003', user:'Rahul Singh', type:'deposit', amount:2000, method:'UPI', status:'approved', time:'09:15 AM' },
    { id:'TXN004', user:'Deepika Nair', type:'withdrawal', amount:8000, method:'UPI', status:'approved', time:'08:55 AM' },
    { id:'TXN005', user:'Suresh Kumar', type:'deposit', amount:1000, method:'Cash', status:'rejected', time:'08:40 AM' },
  ],
  results: [
    { game:'Kalyan', session:'Open', result:'456-51-890', declared:true },
    { game:'Milan Day', session:'Open', result:null, declared:false },
    { game:'Rajdhani Day', session:'Open', result:'123-69-780', declared:true },
    { game:'Main Mumbai', session:'Open', result:null, declared:false },
    { game:'Kalyan Night', session:'Open', result:null, declared:false },
    { game:'Time Bazar', session:'Open', result:'789-45-234', declared:true },
  ],
};

// ─── TOAST ──────────────────────────────────────────────────
function toast(msg, type='info') {
  const icons = { success:'✅', error:'❌', info:'ℹ️', warning:'⚠️' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span class="toast-ico">${icons[type]}</span><span class="toast-msg">${msg}</span><span class="toast-close" onclick="this.parentElement.remove()">×</span>`;
  const container = document.getElementById('toastContainer');
  if (container) {
    container.prepend(el);
    setTimeout(() => el.remove(), 4000);
  }
}

// ─── MODAL ──────────────────────────────────────────────────
function openModal(id) {
  const el = document.getElementById(id);
  if (el) { el.classList.add('open'); document.body.style.overflow='hidden'; }
}
function closeModal(id) {
  const el = document.getElementById(id);
  if (el) { el.classList.remove('open'); document.body.style.overflow=''; }
}
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
    document.body.style.overflow = '';
  }
});

// ─── SIDEBAR NAV ─────────────────────────────────────────────
function initNav() {
  const items = document.querySelectorAll('.nav-item[data-page]');
  items.forEach(item => {
    item.addEventListener('click', () => {
      const page = item.dataset.page;
      navigateTo(page);
      // close mobile sidebar
      document.querySelector('.sidebar')?.classList.remove('open');
      document.getElementById('sidebarOverlay')?.classList.remove('open');
    });
  });
  // hamburger
  document.getElementById('hamburger')?.addEventListener('click', () => {
    document.querySelector('.sidebar')?.classList.toggle('open');
    document.getElementById('sidebarOverlay')?.classList.toggle('open');
  });
  document.getElementById('sidebarOverlay')?.addEventListener('click', () => {
    document.querySelector('.sidebar')?.classList.remove('open');
    document.getElementById('sidebarOverlay')?.classList.remove('open');
  });
}

function navigateTo(page) {
  APP.currentPage = page;
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  document.querySelector(`.nav-item[data-page="${page}"]`)?.classList.add('active');
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
  const section = document.getElementById(`page-${page}`);
  if (section) {
    section.classList.add('active');
    section.style.display = 'block';
  }
  document.querySelectorAll('.page-section:not(.active)').forEach(s => {
    if (!s.classList.contains('active')) s.style.display = 'none';
  });
  document.querySelector('.header-title').innerHTML = getPageTitle(page);
  renderPage(page);
}

function getPageTitle(page) {
  const titles = {
    dashboard: '📊 <span>Dashboard</span>',
    games: '🎮 Game <span>Management</span>',
    users: '👥 User <span>Management</span>',
    bets: '💰 Bet <span>Management</span>',
    results: '🏆 Result <span>Declaration</span>',
    finance: '💳 Finance <span>Panel</span>',
    analytics: '📈 <span>Analytics</span>',
    settings: '⚙️ <span>Settings</span>',
  };
  return titles[page] || `<span>${page}</span>`;
}

function renderPage(page) {
  const fn = {
    dashboard: renderDashboard,
    games: renderGames,
    users: renderUsers,
    bets: renderBets,
    results: renderResults,
    finance: renderFinance,
    analytics: renderAnalytics,
    settings: renderSettings,
  };
  if (fn[page]) setTimeout(fn[page], 50);
}

// ─── COUNTER ANIMATION ──────────────────────────────────────
function animateCounter(el, target, prefix='', suffix='') {
  const duration = 1200;
  const start = performance.now();
  const from = 0;
  const update = (now) => {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.floor(from + (target - from) * eased);
    el.textContent = prefix + current.toLocaleString('en-IN') + suffix;
    if (progress < 1) requestAnimationFrame(update);
  };
  requestAnimationFrame(update);
}

// ─── DASHBOARD ──────────────────────────────────────────────
function renderDashboard() {
  const statsData = [
    { id:'s1', val:8426, prefix:'', suffix:'' },
    { id:'s2', val:2847, prefix:'', suffix:'' },
    { id:'s3', val:1856400, prefix:'₹', suffix:'' },
    { id:'s4', val:284, prefix:'', suffix:'' },
    { id:'s5', val:45, prefix:'', suffix:'%' },
  ];
  statsData.forEach(s => {
    const el = document.getElementById(s.id);
    if (el) animateCounter(el, s.val, s.prefix, s.suffix);
  });

  // Revenue chart
  const revenueCtx = document.getElementById('revenueChart');
  if (revenueCtx && !APP.charts.revenue) {
    APP.charts.revenue = new Chart(revenueCtx, {
      type: 'line',
      data: {
        labels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
        datasets: [{
          label: 'Revenue (₹)',
          data: [142000, 187000, 165000, 220000, 198000, 265000, 185640],
          borderColor: '#FFB800',
          backgroundColor: 'rgba(255,184,0,0.08)',
          borderWidth: 2.5,
          pointBackgroundColor: '#FFB800',
          pointRadius: 4,
          pointHoverRadius: 7,
          fill: true,
          tension: 0.4,
        },{
          label: 'Payouts (₹)',
          data: [88000, 110000, 95000, 135000, 120000, 160000, 112000],
          borderColor: '#FF3C64',
          backgroundColor: 'rgba(255,60,100,0.05)',
          borderWidth: 2,
          pointBackgroundColor: '#FF3C64',
          pointRadius: 3,
          fill: true,
          tension: 0.4,
        }]
      },
      options: chartOptions('Revenue vs Payouts')
    });
  }

  // Game bets chart
  const gameCtx = document.getElementById('gameBetsChart');
  if (gameCtx && !APP.charts.gameBets) {
    APP.charts.gameBets = new Chart(gameCtx, {
      type: 'doughnut',
      data: {
        labels: DATA.games.map(g => g.name),
        datasets: [{
          data: DATA.games.map(g => g.todayBets),
          backgroundColor: ['#FFB800','#8B5CF6','#00D4B0','#FF3C64','#10B981','#F59E0B'],
          borderColor: '#130E30',
          borderWidth: 3,
          hoverOffset: 8,
        }]
      },
      options: {
        ...chartOptionsBase(),
        plugins: { legend: { position:'right', labels:{ color:'#C4B5FD', font:{size:11}, padding:14, usePointStyle:true }}}
      }
    });
  }

  // Start live bet feed
  startLiveFeed();
}

function startLiveFeed() {
  const feed = document.getElementById('liveBetFeed');
  if (!feed) return;
  const names = ['Arjun K','Priya J','Rahul S','Deepika N','Suresh K','Meena V','Vikas R','Sunita M'];
  const games = ['Kalyan','Milan Day','Main Mumbai','Kalyan Night'];
  const types = ['Single','Jodi','Panna','SP'];
  const avatarColors = ['#8B5CF6','#FF3C64','#00D4B0','#FFB800','#10B981'];

  function addBet() {
    if (!document.getElementById('liveBetFeed')) return;
    const name = names[Math.floor(Math.random()*names.length)];
    const game = games[Math.floor(Math.random()*games.length)];
    const type = types[Math.floor(Math.random()*types.length)];
    const amount = (Math.floor(Math.random()*50)+1)*100;
    const initials = name.split(' ').map(n=>n[0]).join('');
    const color = avatarColors[Math.floor(Math.random()*avatarColors.length)];

    const item = document.createElement('div');
    item.className = 'feed-item';
    item.innerHTML = `
      <div class="feed-avatar" style="background:${color}">${initials}</div>
      <div class="feed-info">
        <div class="feed-name">${name}</div>
        <div class="feed-detail">${game} → ${type}</div>
      </div>
      <div class="feed-amount">₹${amount.toLocaleString('en-IN')}</div>
      <div class="feed-time">Just now</div>
    `;
    feed.prepend(item);
    if (feed.children.length > 12) feed.lastElementChild?.remove();
  }

  // Initial population
  for(let i=0;i<6;i++) setTimeout(()=>addBet(), i*200);
  // Live updates
  if (APP.betInterval) clearInterval(APP.betInterval);
  APP.betInterval = setInterval(addBet, 3000);
}

// ─── GAMES ──────────────────────────────────────────────────
function renderGames() {
  const grid = document.getElementById('gamesGrid');
  if (!grid) return;
  grid.innerHTML = DATA.games.map(g => `
    <div class="game-card">
      <div class="game-card-top">
        <div>
          <div class="game-name">🎯 ${g.name}</div>
          <div class="game-type">${g.type} Market</div>
        </div>
        <span class="game-status-badge ${g.status}">${g.status === 'open' ? '🟢 Open' : '🔴 Closed'}</span>
      </div>
      <div class="game-card-body">
        <div class="game-times">
          <div class="time-box"><div class="tl">Open</div><div class="tv">${g.open}</div></div>
          <div class="time-box"><div class="tl">Close</div><div class="tv">${g.close}</div></div>
        </div>
        <div class="game-stat-row"><span class="lbl">Today's Bets</span><span class="val">${g.todayBets.toLocaleString('en-IN')}</span></div>
        <div class="game-stat-row"><span class="lbl">Total Amount</span><span class="val" style="color:var(--gold)">₹${g.todayAmount.toLocaleString('en-IN')}</span></div>
        <div class="game-stat-row"><span class="lbl">Min / Max Bet</span><span class="val">₹${g.minBet} / ₹${g.maxBet.toLocaleString('en-IN')}</span></div>
        <div class="game-actions">
          <button class="btn btn-outline btn-sm" onclick="editGame(${g.id})">✏️ Edit</button>
          <button class="btn ${g.status==='open'?'btn-danger':'btn-success'} btn-sm" onclick="toggleGame(${g.id})">${g.status==='open'?'⏹ Close':'▶ Open'}</button>
          <button class="btn btn-purple btn-sm" onclick="viewGameStats(${g.id})">📊</button>
        </div>
      </div>
    </div>
  `).join('');
}

function toggleGame(id) {
  const g = DATA.games.find(x=>x.id===id);
  if (g) {
    g.status = g.status === 'open' ? 'closed' : 'open';
    renderGames();
    toast(`${g.name} is now ${g.status}`, g.status==='open'?'success':'warning');
  }
}
function editGame(id) { toast('Edit game panel coming soon', 'info'); openModal('addGameModal'); }
function viewGameStats(id) { toast('Loading game analytics...', 'info'); }

// ─── USERS ──────────────────────────────────────────────────
function renderUsers() {
  const tbody = document.getElementById('usersTableBody');
  if (!tbody) return;
  tbody.innerHTML = DATA.users.map(u => `
    <tr>
      <td>
        <div style="display:flex;align-items:center;gap:10px">
          <div class="feed-avatar" style="width:34px;height:34px;font-size:12px;background:linear-gradient(135deg,#8B5CF6,#6D28D9)">${u.name.split(' ').map(n=>n[0]).join('')}</div>
          <div><div style="font-weight:600;color:var(--text-primary)">${u.name}</div><div style="font-size:11px;color:var(--text-dim)">ID: #${u.id}</div></div>
        </div>
      </td>
      <td style="color:var(--text-muted)">${u.mobile}</td>
      <td><span style="font-family:'Orbitron',monospace;color:var(--gold)">₹${u.wallet.toLocaleString('en-IN')}</span></td>
      <td>${u.bets}</td>
      <td><span class="badge ${u.kyc==='verified'?'badge-green':u.kyc==='pending'?'badge-gold':'badge-red'}">${u.kyc}</span></td>
      <td><span class="badge ${u.status==='active'?'badge-green':'badge-red'}">${u.status}</span></td>
      <td style="color:var(--text-dim);font-size:11px">${u.joined}</td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn btn-outline btn-sm btn-icon" onclick="viewUser(${u.id})" data-tip="View Profile">👁</button>
          <button class="btn btn-outline btn-sm btn-icon" onclick="editWallet(${u.id})" data-tip="Edit Wallet">💰</button>
          <button class="btn ${u.status==='active'?'btn-danger':'btn-success'} btn-sm" onclick="toggleUser(${u.id})">${u.status==='active'?'Block':'Unblock'}</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function toggleUser(id) {
  const u = DATA.users.find(x=>x.id===id);
  if (u) {
    u.status = u.status==='active'?'suspended':'active';
    renderUsers();
    toast(`User ${u.name} ${u.status}`, u.status==='active'?'success':'warning');
  }
}
function viewUser(id) { toast('Loading user profile...','info') }
function editWallet(id) { const u = DATA.users.find(x=>x.id===id); if(u) toast(`Wallet editor for ${u.name}`,'info') }

// ─── BETS ───────────────────────────────────────────────────
function renderBets() {
  const tbody = document.getElementById('betsTableBody');
  if (!tbody) return;
  tbody.innerHTML = DATA.bets.map(b => `
    <tr>
      <td><span style="font-family:'Orbitron',monospace;font-size:11px;color:var(--cyan)">${b.id}</span></td>
      <td style="font-weight:600;color:var(--text-primary)">${b.user}</td>
      <td>${b.game}</td>
      <td><span class="badge badge-purple">${b.type}</span></td>
      <td><span style="font-family:'Orbitron',monospace;font-size:16px;color:var(--gold);font-weight:900">${b.number}</span></td>
      <td><span style="font-family:'Orbitron',monospace;color:var(--text-primary)">₹${b.amount.toLocaleString('en-IN')}</span></td>
      <td style="color:var(--text-dim);font-size:11px">${b.time}</td>
      <td><span class="badge ${b.status==='pending'?'badge-gold':b.status==='won'?'badge-green':'badge-red'}">${b.status}</span></td>
      <td>
        <button class="btn btn-danger btn-sm" onclick="voidBet('${b.id}')">Void</button>
      </td>
    </tr>
  `).join('');
}

function voidBet(id) {
  if (confirm(`Void bet ${id}? This cannot be undone.`)) {
    DATA.bets = DATA.bets.filter(b=>b.id!==id);
    renderBets();
    toast(`Bet ${id} voided`,'warning');
  }
}

// ─── RESULTS ────────────────────────────────────────────────
function renderResults() {
  const board = document.getElementById('resultBoard');
  if (!board) return;
  board.innerHTML = DATA.results.map((r,i) => `
    <div class="result-slot">
      <div class="rs-game">${r.game}</div>
      <div class="rs-time">${r.session} Session</div>
      ${r.declared
        ? `<div class="rs-num">${r.result.split('-')[1]}</div>
           <div style="font-size:10px;color:var(--text-dim);margin-top:4px">${r.result}</div>
           <button class="btn btn-outline btn-sm rs-btn" style="font-size:11px" onclick="redeclare(${i})">✏️ Edit</button>`
        : `<div class="rs-num pending">Not Declared</div>
           <button class="btn btn-primary btn-sm rs-btn" onclick="declareResult(${i})">Declare</button>`
      }
    </div>
  `).join('');
}

function declareResult(i) {
  const r = DATA.results[i];
  const num = prompt(`Enter result for ${r.game} ${r.session}:\nFormat: Open Panna - Jodi - Close Panna\nExample: 456-51-890`);
  if (num && /^\d{3}-\d{2}-\d{3}$/.test(num)) {
    DATA.results[i].result = num;
    DATA.results[i].declared = true;
    renderResults();
    toast(`Result declared for ${r.game}: ${num}`,'success');
  } else if (num) {
    toast('Invalid format. Use: 456-51-890','error');
  }
}
function redeclare(i) { DATA.results[i].declared=false; renderResults(); }

// ─── FINANCE ────────────────────────────────────────────────
function renderFinance() {
  const tbody = document.getElementById('txnTableBody');
  if (!tbody) return;
  tbody.innerHTML = DATA.transactions.map(t => `
    <tr>
      <td><span style="font-family:'Orbitron',monospace;font-size:11px;color:var(--cyan)">${t.id}</span></td>
      <td style="font-weight:600;color:var(--text-primary)">${t.user}</td>
      <td><span class="badge ${t.type==='deposit'?'badge-green':'badge-red'}">${t.type}</span></td>
      <td><span style="font-family:'Orbitron',monospace;color:var(--gold)">₹${t.amount.toLocaleString('en-IN')}</span></td>
      <td>${t.method}</td>
      <td style="color:var(--text-dim);font-size:11px">${t.time}</td>
      <td><span class="badge ${t.status==='approved'?'badge-green':t.status==='pending'?'badge-gold':'badge-red'}">${t.status}</span></td>
      <td>
        ${t.status==='pending' ? `
          <button class="btn btn-success btn-sm" onclick="approveTxn('${t.id}')">✓ Approve</button>
          <button class="btn btn-danger btn-sm" onclick="rejectTxn('${t.id}')">✗ Reject</button>
        ` : '<span style="color:var(--text-dim);font-size:11px">Processed</span>'}
      </td>
    </tr>
  `).join('');
}

function approveTxn(id) {
  const t = DATA.transactions.find(x=>x.id===id);
  if(t){ t.status='approved'; renderFinance(); toast(`Transaction ${id} approved`,'success'); }
}
function rejectTxn(id) {
  const t = DATA.transactions.find(x=>x.id===id);
  if(t){ t.status='rejected'; renderFinance(); toast(`Transaction ${id} rejected`,'warning'); }
}

// ─── ANALYTICS ──────────────────────────────────────────────
function renderAnalytics() {
  // Weekly revenue
  const w = document.getElementById('weeklyChart');
  if (w && !APP.charts.weekly) {
    APP.charts.weekly = new Chart(w, {
      type: 'bar',
      data: {
        labels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
        datasets: [{
          label: 'Revenue',
          data: [142000,187000,165000,220000,198000,265000,185640],
          backgroundColor: ['rgba(255,184,0,0.7)','rgba(255,184,0,0.7)','rgba(255,184,0,0.7)','rgba(255,184,0,0.85)','rgba(255,184,0,0.7)','rgba(255,184,0,1)','rgba(255,184,0,0.7)'],
          borderRadius: 6,
          borderSkipped: false,
        }]
      },
      options: chartOptions('Weekly Revenue')
    });
  }
  // User growth
  const u = document.getElementById('userGrowthChart');
  if (u && !APP.charts.userGrowth) {
    APP.charts.userGrowth = new Chart(u, {
      type: 'line',
      data: {
        labels: ['Jan','Feb','Mar','Apr','May','Jun'],
        datasets: [{
          label: 'New Users',
          data: [120,185,240,310,280,420],
          borderColor: '#8B5CF6',
          backgroundColor: 'rgba(139,92,246,0.1)',
          fill: true, tension: 0.4,
          pointBackgroundColor: '#8B5CF6',
        }]
      },
      options: chartOptions('User Growth')
    });
  }
}

// ─── SETTINGS ───────────────────────────────────────────────
function renderSettings() {
  // Settings are already in HTML, just add interactivity
  document.querySelectorAll('.toggle').forEach(t => {
    t.addEventListener('click', function() {
      this.classList.toggle('on');
      toast(this.classList.contains('on') ? '✅ Feature enabled' : '⚠️ Feature disabled',
            this.classList.contains('on') ? 'success' : 'warning');
    });
  });
}

// ─── CHART HELPERS ───────────────────────────────────────────
function chartOptionsBase() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 1200, easing: 'easeOutQuart' },
    plugins: {
      legend: { labels: { color: '#C4B5FD', font: { size: 12 }, padding: 20, usePointStyle: true }},
      tooltip: {
        backgroundColor: '#130E30',
        borderColor: 'rgba(139,92,246,0.4)',
        borderWidth: 1,
        titleColor: '#FFB800',
        bodyColor: '#C4B5FD',
        padding: 12,
        callbacks: {
          label: ctx => ` ₹${ctx.parsed.y?.toLocaleString('en-IN') || ctx.parsed}`
        }
      }
    },
  };
}
function chartOptions(title) {
  return {
    ...chartOptionsBase(),
    scales: {
      x: { grid: { color: 'rgba(139,92,246,0.08)' }, ticks: { color: '#7C6FA0', font:{size:11} }},
      y: { grid: { color: 'rgba(139,92,246,0.08)' }, ticks: { color: '#7C6FA0', font:{size:11}, callback: v => '₹'+v.toLocaleString('en-IN') }},
    }
  };
}

// ─── TABS ───────────────────────────────────────────────────
function initTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      const tabGroup = this.closest('.tab-group');
      if (!tabGroup) return;
      tabGroup.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      const target = this.dataset.tab;
      tabGroup.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      document.getElementById(target)?.classList.add('active');
    });
  });
}

// ─── SAVE SETTINGS ──────────────────────────────────────────
function saveSettings() {
  toast('Settings saved successfully!', 'success');
}

// ─── INIT ────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initTabs();
  navigateTo('dashboard');

  // Clock
  function updateClock() {
    const el = document.getElementById('liveClock');
    if (el) el.textContent = new Date().toLocaleTimeString('en-IN', {hour:'2-digit',minute:'2-digit',second:'2-digit'});
  }
  updateClock();
  setInterval(updateClock, 1000);

  // Refresh button
  document.getElementById('refreshBtn')?.addEventListener('click', () => {
    toast('Data refreshed!', 'success');
    renderPage(APP.currentPage);
  });
});
