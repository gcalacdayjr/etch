// ==========================================
// SECURITY: password hashing + signed session tokens (Web Crypto, no dependencies)
// Secrets (Worker environment): SESSION_SECRET (required), FINANCE_API_KEY (for the external finance feed)
// ==========================================
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // sliding: getSession issues a fresh token
const PBKDF2_ITERATIONS = 100000;           // Cloudflare Workers' maximum
const MIN_PASSWORD_LENGTH = 6;
const PUBLIC_ACTIONS = new Set(['login', 'updateCredentials', 'getSession', 'ProfessionalFinanceDashboard']);
const LEDGER_TYPES = ['Sales', 'Payment', 'Expense', 'Deduction', 'Abono'];
const PROJECT_STATUSES = ['In Progress', 'Delivered', 'Completed'];
const QUOTATION_STATUSES = ['Sent', 'Approved', 'Rejected'];
const NOT_AUTHORIZED = { success: false, message: "Not authorized." };

const textEncoder = new TextEncoder();

function toB64(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); }
function fromB64(str) { return Uint8Array.from(atob(str), c => c.charCodeAt(0)); }
function toB64Url(bytes) { return toB64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function fromB64Url(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return fromB64(s);
}

// Compares two strings without stopping at the first difference.
function safeEqual(a, b) {
  const x = textEncoder.encode(String(a)), y = textEncoder.encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

async function derivePbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', textEncoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  return new Uint8Array(bits);
}

// Stored format: pbkdf2$<iterations>$<salt b64>$<hash b64>
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePbkdf2(String(password), salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(hash)}`;
}

// Returns { ok, legacy }. legacy=true means the stored value is an old plaintext password (upgrade it after login).
async function verifyPassword(stored, input) {
  const candidate = input == null ? '' : String(input);
  if (typeof stored === 'string' && stored.startsWith('pbkdf2$')) {
    const [, iterations, salt, hash] = stored.split('$');
    try {
      const derived = await derivePbkdf2(candidate, fromB64(salt), Number(iterations));
      return { ok: safeEqual(toB64(derived), hash), legacy: false };
    } catch (e) { return { ok: false, legacy: false }; }
  }
  return { ok: stored != null && stored !== '' && safeEqual(stored, candidate), legacy: true };
}

async function verifyAccountPassword(db, userId, pass) {
  const user = await db.prepare("SELECT * FROM accounts WHERE id = ?").bind(userId).first();
  if (!user) return null;
  const v = await verifyPassword(user.password, pass);
  return v.ok ? user : null;
}

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', textEncoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function signToken(env, claims) {
  if (!env.SESSION_SECRET) throw new Error('SESSION_SECRET is not configured');
  const payload = { ...claims, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS };
  const body = toB64Url(textEncoder.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(env.SESSION_SECRET), textEncoder.encode(body)));
  return body + '.' + toB64Url(sig);
}

// Returns the claims { uid, role, name, exp } or null. Never throws.
async function verifyToken(env, token) {
  try {
    if (!env.SESSION_SECRET || typeof token !== 'string') return null;
    const [body, sig] = token.split('.');
    if (!body || !sig) return null;
    const valid = await crypto.subtle.verify('HMAC', await hmacKey(env.SESSION_SECRET), fromB64Url(sig), textEncoder.encode(body));
    if (!valid) return null;
    const claims = JSON.parse(new TextDecoder().decode(fromB64Url(body)));
    if (!claims.uid || !claims.exp || claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch (e) { return null; }
}

function jsonResponse(obj) {
  return new Response(JSON.stringify(obj), { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } });
}

function canAccessProject(proj, auth) {
  return auth.role === 'Superuser' || proj.main_agent_id === auth.uid || proj.co_agent_id === auth.uid;
}

// Who a ledger record is booked to: Agents always themselves; a Superuser may pick one of the project's agents.
function resolveRecordOwner(proj, data, auth) {
  if (auth.role === 'Superuser' && data.agentId && (data.agentId === proj.main_agent_id || data.agentId === proj.co_agent_id)) {
    return { agentId: data.agentId, agentName: data.agentName || auth.name };
  }
  return { agentId: auth.uid, agentName: auth.name };
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" } });
    }
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });

    try {
      const payload = await request.json();
      const action = payload.action;
      const data = (payload.data && typeof payload.data === 'object') ? payload.data : {};

      // Default deny: every action except the PUBLIC_ACTIONS needs a valid signed token.
      // Identity (user id, role, name) comes from the token, never from the request body.
      let auth = null;
      if (!PUBLIC_ACTIONS.has(action)) {
        auth = await verifyToken(env, payload.token);
        if (!auth) return jsonResponse({ success: false, authError: true, message: "Session expired. Please sign in again." });
      }
      return jsonResponse(await routeAction(action, data, payload, auth, env));
    } catch (e) {
      console.error("Worker error:", e);
      return jsonResponse({ success: false, message: "Server error. Please try again." });
    }
  }
};

async function routeAction(action, data, payload, auth, env) {
  const db = env.DB;
  const isSuper = !!auth && auth.role === 'Superuser';

  switch (action) {
    // --- PUBLIC ---
    case 'login': return handleLogin(db, env, data);
    case 'getSession': return handleGetSession(db, env, payload.token);
    case 'updateCredentials': return handleUpdateCredentials(db, data);
    case 'ProfessionalFinanceDashboard': {
      // External feed: a Superuser token or the FINANCE_API_KEY secret.
      let allowed = !!env.FINANCE_API_KEY && typeof data.apiKey === 'string' && safeEqual(data.apiKey, env.FINANCE_API_KEY);
      if (!allowed) { const a = await verifyToken(env, payload.token); allowed = !!a && a.role === 'Superuser'; }
      return allowed ? handleProfessionalFinanceDashboard(db, data) : NOT_AUTHORIZED;
    }

    // --- ACCOUNT (self only) ---
    case 'updateProfileDetails': return handleUpdateProfile(db, env, { ...data, userId: auth.uid });
    case 'updateAccountPassword': return handleUpdatePassword(db, { ...data, userId: auth.uid });
    case 'uploadSignature': return handleUploadSignature(db, env, { ...data, userId: auth.uid });
    case 'uploadAvatar': return handleUploadAvatar(db, env, { ...data, userId: auth.uid });
    case 'uploadLogo': return isSuper ? handleUploadLogo(db, env, data) : NOT_AUTHORIZED;

    // --- DASHBOARDS & FIXED COSTS ---
    case 'getDashboardData': return handleGetDashboardData(db, { ...data, agentId: auth.uid, role: auth.role });
    case 'addFixedCost': return isSuper ? handleAddFixedCost(db, { ...data, agentId: auth.uid, agentName: auth.name }) : NOT_AUTHORIZED;
    case 'getStatementOfAccount': return handleGetSOA(db, data, auth);

    // --- PROJECTS & LEDGER ---
    case 'getProjectList': return handleGetProjects(db, { ...data, agentId: auth.uid, role: auth.role });
    case 'createProject': return handleCreateProject(db, data, auth);
    case 'getProjectLedger': return handleGetProjectLedger(db, data, auth);
    case 'addExpense': return handleAddExpense(db, env, data, auth);
    case 'addLedgerEntries': return handleAddLedgerEntries(db, env, data, auth);
    case 'updateProjectStatus': return handleUpdateProjectStatus(db, data, auth);
    case 'updateProjectCustomer': return isSuper ? handleUpdateProjectCustomer(db, data) : NOT_AUTHORIZED;
    case 'toggleProjectTax': return handleToggleTax(db, data, auth);
    case 'updateThumbnail': return handleUpdateThumbnail(db, env, data, auth);

    // --- QUOTATIONS ---
    case 'getUserQuotations': return handleGetUserQuotations(db, { ...data, agentId: auth.uid, role: auth.role, showDeleted: isSuper && !!data.showDeleted });
    case 'deleteQuotation': return handleDeleteQuotation(db, data, auth);
    case 'restoreQuotation': return isSuper ? handleRestoreQuotation(db, { ...data, userId: auth.uid }) : NOT_AUTHORIZED;
    case 'updateQuotationStatus': return handleUpdateQuotationStatus(db, data, auth);
    case 'getQuotationDetail': return handleGetQuotationDetail(db, data, auth);
    case 'processForm': return handleProcessForm(db, { ...data, preparedBy: auth.name, preparedById: auth.uid, callerRole: auth.role });
    case 'editQuotation': return handleEditQuotation(db, { ...data, userId: auth.uid });

    // --- WEBSITE INQUIRIES (any signed-in user; the handlers apply the role rules) ---
    case 'getInquiries': return handleGetInquiries(db, data, auth);
    case 'getInquiryCounts': return handleGetInquiryCounts(db, auth);
    case 'claimInquiry': return handleClaimInquiry(db, data, auth);
    case 'updateInquiry': return handleUpdateInquiry(db, data, auth);

    // --- WEBSITE CONTENT (Superuser only) ---
    case 'listSiteProducts': return isSuper ? handleListSiteProducts(db) : NOT_AUTHORIZED;
    case 'saveSiteProduct': return isSuper ? handleSaveSiteProduct(db, env, data, auth) : NOT_AUTHORIZED;
    case 'deleteSiteProduct': return isSuper ? handleDeleteSiteProduct(db, env, data) : NOT_AUTHORIZED;
    case 'reorderSiteProducts': return isSuper ? handleReorderSiteProducts(db, data) : NOT_AUTHORIZED;
    case 'getSiteSettings': return isSuper ? handleGetSiteSettings(db) : NOT_AUTHORIZED;
    case 'saveSiteSettings': return isSuper ? handleSaveSiteSettings(db, env, data, auth) : NOT_AUTHORIZED;
    case 'uploadSiteMedia': return isSuper ? handleUploadSiteMedia(env, data) : NOT_AUTHORIZED;

    // --- CUSTOMERS ---
    case 'getCustomers': return handleGetCustomers(db, data);
    case 'saveCustomer': return handleSaveCustomer(db, { ...data, userId: auth.uid });
    case 'deleteDbCustomer': return isSuper ? handleDeleteDbCustomer(db, { ...data, userId: auth.uid }) : NOT_AUTHORIZED;

    default: return { success: false, message: "Invalid action." };
  }
}

// ==========================================
// ACCOUNT & AUTH LOGIC
// ==========================================
async function buildSessionResponse(db, user, token) {
  const allAgents = await db.prepare("SELECT id, username, name FROM accounts WHERE role = 'Agent'").all();

  const cfg = await db.prepare("SELECT key, value FROM app_config WHERE key IN ('logo1_url','logo2_url','fallback_thumb_url')").all();
  const cfgMap = {};
  (cfg.results || []).forEach(r => { cfgMap[r.key] = r.value; });

  return {
    success: true,
    token: token || null,
    status: (user.status === 'New' || user.status === 'FORCE_CHANGE') ? 'FORCE_CHANGE' : 'ACTIVE',
    userId: user.id,
    username: user.username,
    name: user.name || user.username,
    displayName: user.display_name || user.name || user.username,
    email: user.email,
    contact: user.contact,
    role: user.role,
    hasSignature: !!user.signature_url,
    signatureUrl: user.signature_url || null,
    avatarUrl: user.avatar_url || null,
    agents: (allAgents.results || []).map(a => ({ id: a.id, username: a.username, name: a.name || a.username })),
    logo1Url:         cfgMap['logo1_url']          || null,
    logo2Url:         cfgMap['logo2_url']          || null,
    fallbackThumbUrl: cfgMap['fallback_thumb_url'] || null
  };
}

async function handleLogin(db, env, data) {
  const invalid = { success: false, message: "Invalid Credentials" };
  const ident = String(data.username || '').trim();
  const pass = data.password == null ? '' : String(data.password);
  if (!ident || !pass) return invalid;
  if (!env.SESSION_SECRET) return { success: false, message: "Server is not configured (SESSION_SECRET missing)." };

  const { results } = await db.prepare("SELECT * FROM accounts WHERE username = ? OR email = ? OR contact = ?").bind(ident, ident, ident).all();
  let user = null, legacy = false;
  for (const u of (results || [])) {
    const v = await verifyPassword(u.password, pass);
    if (v.ok) { user = u; legacy = v.legacy; break; }
  }
  if (!user) return invalid; // same answer whether the account exists or not

  // Upgrade an old plaintext password to a hash the first time its owner logs in.
  if (legacy) {
    await db.prepare("UPDATE accounts SET password = ? WHERE id = ?").bind(await hashPassword(pass), user.id).run();
  }

  // A user who must change their password first gets no session token until they do.
  const mustChange = (user.status === 'New' || user.status === 'FORCE_CHANGE');
  const token = mustChange ? null : await signToken(env, { uid: user.id, role: user.role, name: user.name || user.username });
  return buildSessionResponse(db, user, token);
}

async function handleGetSession(db, env, token) {
  const claims = await verifyToken(env, token);
  const expired = { success: false, authError: true, message: "Session expired. Please sign in again." };
  if (!claims) return expired;
  const user = await db.prepare("SELECT * FROM accounts WHERE id = ?").bind(claims.uid).first();
  if (!user || user.status === 'New' || user.status === 'FORCE_CHANGE') return expired;
  // Re-read role and name from the database so changes take effect, and issue a fresh token.
  const fresh = await signToken(env, { uid: user.id, role: user.role, name: user.name || user.username });
  return buildSessionResponse(db, user, fresh);
}

async function handleUpdateCredentials(db, data) {
  const newPass = data.newPass == null ? '' : String(data.newPass);
  if (newPass.length < MIN_PASSWORD_LENGTH) return { success: false, message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };

  const { results } = await db.prepare("SELECT * FROM accounts WHERE username = ?").bind(data.oldUser).all();
  let user = null;
  for (const u of (results || [])) {
    const v = await verifyPassword(u.password, data.oldPass);
    if (v.ok) { user = u; break; }
  }
  if (!user) return { success: false, message: "Credentials mismatch." };

  if (data.oldUser !== data.newUser) {
    const existing = await db.prepare("SELECT id FROM accounts WHERE username = ? AND id != ?").bind(data.newUser, user.id).first();
    if (existing) return { success: false, message: "Username taken." };
  }
  await db.prepare("UPDATE accounts SET username = ?, password = ?, email = ?, contact = ?, status = 'Active' WHERE id = ?")
    .bind(data.newUser, await hashPassword(newPass), data.newEmail, data.newContact, user.id).run();
  return { success: true, message: "Account setup complete! Please login." };
}

async function handleUpdateProfile(db, env, data) {
  const user = await verifyAccountPassword(db, data.userId, data.pass);
  if (!user) return { success: false, message: "Incorrect password." };

  if (data.newUsername && data.newUsername !== user.username) {
    const existing = await db.prepare("SELECT id FROM accounts WHERE username = ? AND id != ?").bind(data.newUsername, data.userId).first();
    if (existing) return { success: false, message: "Username already taken." };
  }

  const newUsername    = data.newUsername    || user.username;
  const newDisplayName = data.newDisplayName || user.display_name || user.name || user.username;
  const newEmail       = data.newEmail       || user.email;
  const newContact     = data.newContact     || user.contact;

  await db.prepare(
    "UPDATE accounts SET username = ?, display_name = ?, email = ?, contact = ? WHERE id = ?"
  ).bind(newUsername, newDisplayName, newEmail, newContact, data.userId).run();

  return {
    success: true,
    newUsername,
    displayName: newDisplayName,
    email: newEmail,
    contact: newContact,
    usernameChanged: newUsername !== user.username
  };
}

async function handleUpdatePassword(db, data) {
  const newPass = data.newPass == null ? '' : String(data.newPass);
  if (newPass.length < MIN_PASSWORD_LENGTH) return { success: false, message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  const user = await verifyAccountPassword(db, data.userId, data.oldPass);
  if (!user) return { success: false, message: "Incorrect current password." };
  await db.prepare("UPDATE accounts SET password = ? WHERE id = ?").bind(await hashPassword(newPass), user.id).run();
  return { success: true };
}

async function handleUploadSignature(db, env, data) {
  const user = await verifyAccountPassword(db, data.userId, data.pass);
  if (!user) return { success: false, message: "Authentication failed." };
  if (env.GAS_URL) {
    const gasRes = await proxyToGAS(env, { action: 'uploadFile', data: { base64: data.image, fileName: user.username + "_Signature", subFolder: "Signatures" } });
    if (gasRes && gasRes.fileUrl) {
      await db.prepare("UPDATE accounts SET signature_url = ? WHERE id = ?").bind(gasRes.fileUrl, user.id).run();
      return { success: true };
    }
  }
  return { success: false, message: "Upload failed at GAS." };
}

async function handleUploadAvatar(db, env, data) {
  const user = await verifyAccountPassword(db, data.userId, data.pass);
  if (!user) return { success: false, message: "Authentication failed." };
  if (!env.GAS_URL) return { success: false, message: "GAS_URL not configured." };

  const gasRes = await proxyToGAS(env, {
    action: 'uploadFile',
    data: { base64: data.image, fileName: user.username + "_Avatar", subFolder: "Avatars" }
  });

  if (gasRes && gasRes.fileUrl) {
    await db.prepare("UPDATE accounts SET avatar_url = ? WHERE id = ?").bind(gasRes.fileUrl, data.userId).run();
    return { success: true, avatarUrl: gasRes.fileUrl };
  }
  return { success: false, message: "Upload failed at GAS." };
}

// Superuser only (checked in routeAction).
async function handleUploadLogo(db, env, data) {
  const allowedKeys = ['logo1_url', 'logo2_url'];
  if (!allowedKeys.includes(data.key)) return { success: false, message: "Invalid config key." };
  if (!env.GAS_URL) return { success: false, message: "GAS_URL not configured." };

  const fileName = data.key === 'logo1_url' ? 'Company_Logo1' : 'Company_Logo2';
  const gasRes = await proxyToGAS(env, {
    action: 'uploadFile',
    data: { base64: data.image, fileName: fileName, subFolder: "Logos" }
  });

  if (gasRes && gasRes.fileUrl) {
    await db.prepare(`
      INSERT INTO app_config (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `).bind(data.key, gasRes.fileUrl).run();
    return { success: true, fileUrl: gasRes.fileUrl };
  }
  return { success: false, message: "Upload failed at GAS." };
}

// ==========================================
// DASHBOARDS & FIXED COSTS
// ==========================================
async function handleGetDashboardData(db, data) {
  try {
    const { agentId, role } = data;
    
    // Fetch Projects
    let projectsRes = role === 'Superuser'
      ? await db.prepare("SELECT * FROM projects").all()
      : await db.prepare("SELECT * FROM projects WHERE main_agent_id = ? OR co_agent_id = ?").bind(agentId, agentId).all();
    let projects = projectsRes.results || [];
    
    // Fetch Customers and map to projects for display
    const custRes = await db.prepare("SELECT id, name FROM customers").all();
    const customers = custRes.results || [];
    const custMap = {};
    customers.forEach(c => { custMap[c.id] = c.name; });

    // Fetch Ledgers
    const ledgerRes = await db.prepare("SELECT * FROM project_ledger").all();
    const allLedgers = ledgerRes.results || [];
    
    projects = projects.map(p => { 
        p.transactions = allLedgers.filter(l => l.project_id === p.id); 
        p.customer_name = custMap[p.customer_id] || 'No Customer Linked';
        return p; 
    });
    
    // Fixed costs are company-wide figures: only Superusers receive them.
    const fixedCosts = role === 'Superuser'
      ? allLedgers.filter(l => l.project_id === 'GLOBAL' && l.type === 'FixedCost')
      : [];
    
    return { success: true, data: { projects, fixedCosts, customers } };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleAddFixedCost(db, data) {
  try {
    const globalExists = await db.prepare("SELECT id FROM projects WHERE id = 'GLOBAL'").first();
    if (!globalExists) {
      await db.prepare("INSERT INTO projects (id, name, main_agent, main_agent_id, status, created_at) VALUES ('GLOBAL', 'Global Fixed Costs', 'SYSTEM', 'SYSTEM', 'System', datetime('now'))").run();
    }
    const id = crypto.randomUUID();
    const dateStr = data.date ? `${data.date} 00:00:00` : new Date().toISOString().replace('T', ' ').substring(0, 19);
    await db.prepare(`INSERT INTO project_ledger (id, project_id, type, description, amount, agent_name, agent_id, created_at) VALUES (?, 'GLOBAL', 'FixedCost', ?, ?, ?, ?, ?)`)
      .bind(id, data.description, Number(data.amount), data.agentName, data.agentId, dateStr).run();
    return { success: true };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleGetSOA(db, data, auth) {
    try {
        const query = `
            SELECT p.id as project_id, p.name as project_name, p.invoice_number, p.invoice_date, p.due_date, p.customer_id, p.main_agent_id, p.co_agent_id,
                   q.quotation_number, c.name as customer_name, c.tin as customer_tin, c.address as customer_address
            FROM projects p
            LEFT JOIN quotations q ON q.project_id = p.id
            LEFT JOIN customers c ON p.customer_id = c.id
            WHERE p.status = 'Delivered'
        `;
        const { results: deliveredProjects } = await db.prepare(query).all();

        const { results: ledgers } = await db.prepare("SELECT project_id, type, amount FROM project_ledger WHERE type IN ('Sales', 'Payment')").all();

        const soaList = [];
        for (const dp of deliveredProjects) {
            if (!canAccessProject(dp, auth)) continue; // Agents only see their own projects
            const projTxs = ledgers.filter(l => l.project_id === dp.project_id);
            let totalSales = 0;
            let totalPaid = 0;
            for (const tx of projTxs) {
                if (tx.type === 'Sales') totalSales += Number(tx.amount);
                if (tx.type === 'Payment') totalPaid += Number(tx.amount);
            }
            const balance = totalSales - totalPaid;
            if (balance > 0) {
                soaList.push({
                    ...dp,
                    totalSales,
                    totalPaid,
                    balance,
                    isOverdue: new Date(dp.due_date) < new Date()
                });
            }
        }
        return { success: true, data: soaList };
    } catch (e) { return { success: false, message: e.toString() }; }
}

// ==========================================
// SYSTEM & PROJECT LOGIC
// ==========================================
async function handleGetProjects(db, data) {
  let query = "SELECT * FROM projects";
  let params = [];
  if (data.role !== 'Superuser') {
    query += " WHERE main_agent_id = ? OR co_agent_id = ?";
    params = [data.agentId, data.agentId];
  }
  const { results } = await db.prepare(query).bind(...params).all();
  const thirtyDaysAgo = new Date(); thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const filtered = results.filter(p => {
    if (data.recentOnly && p.status === 'Completed' && new Date(p.created_at) < thirtyDaysAgo) return false;
    return true;
  });
  return { success: true, data: filtered };
}

async function handleCreateProject(db, data, auth) {
  const name = String(data.projectName || '').trim();
  if (!name) return { success: false, message: "Project name is required." };
  const existing = await db.prepare("SELECT id FROM projects WHERE name = ?").bind(name).first();
  if (existing) return { success: false, message: "Project name already exists." };

  // An Agent can only create projects as themselves; a Superuser may assign any main agent.
  const mainAgentId = auth.role === 'Superuser' ? (data.mainAgentId || auth.uid) : auth.uid;
  const mainAgent = auth.role === 'Superuser' ? (data.mainAgent || auth.name) : auth.name;

  const projectId = crypto.randomUUID();
  await db.prepare("INSERT INTO projects (id, name, main_agent, main_agent_id, co_agent, co_agent_id, status, is_taxable, customer_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, datetime('now'))")
    .bind(projectId, name, mainAgent, mainAgentId, data.coAgent || null, data.coAgentId || null, 'In Progress', data.customerId || null).run();

  if (data.quotationNumber) {
    // Only link a quotation the caller is allowed to use.
    await db.prepare("UPDATE quotations SET project_id = ? WHERE quotation_number = ? AND (prepared_by_id = ? OR ? = 'Superuser')")
      .bind(projectId, data.quotationNumber, auth.uid, auth.role).run();
  }
  return { success: true };
}

async function handleGetProjectLedger(db, data, auth) {
  try {
    const proj = await db.prepare("SELECT * FROM projects WHERE name = ?").bind(data.projectName).first();
    if (!proj) return { success: false, message: "Project not found" };
    if (!canAccessProject(proj, auth)) return NOT_AUTHORIZED;
    const { results } = await db.prepare("SELECT * FROM project_ledger WHERE project_id = ? ORDER BY created_at ASC").bind(proj.id).all();
    return {
      success: true,
      data: {
        id: proj.id,
        name: proj.name,
        mainAgent: proj.main_agent,
        mainAgentId: proj.main_agent_id,
        coAgent: proj.co_agent,
        coAgentId: proj.co_agent_id,
        status: proj.status,
        thumbnail_url: proj.thumbnail_url,
        is_taxable: proj.is_taxable,
        transactions: results
      }
    };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleAddExpense(db, env, data, auth) {
  try {
    const proj = await db.prepare("SELECT id, main_agent_id, co_agent_id FROM projects WHERE id = ?").bind(data.projectId).first();
    if (!proj) return { success: false, message: "Project not found." };
    if (!canAccessProject(proj, auth)) return NOT_AUTHORIZED;
    const owner = resolveRecordOwner(proj, data, auth);

    const amount = Number(data.amount);
    if (!LEDGER_TYPES.includes(data.type)) return { success: false, message: "Invalid record type." };
    if (!Number.isFinite(amount)) return { success: false, message: "Invalid amount." };

    let receiptUrl = null;
    if (data.image) {
      const gasRes = await proxyToGAS(env, { action: 'uploadFile', data: { base64: data.image, fileName: `Receipt_${Date.now()}`, subFolder: data.projectName } });
      if (gasRes && gasRes.fileUrl) receiptUrl = gasRes.fileUrl;
    }
    const insertSql = `INSERT INTO project_ledger (id, project_id, type, description, amount, agent_name, agent_id, receipt_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`;
    const stmts = [
      db.prepare(insertSql).bind(crypto.randomUUID(), proj.id, data.type, data.description, amount, owner.agentName, owner.agentId, receiptUrl)
    ];
    if (data.type === 'Expense' && data.isAbono && data.abonoAmount) {
      stmts.push(db.prepare(insertSql).bind(crypto.randomUUID(), proj.id, 'Abono', data.description + " (Abono)", Number(data.abonoAmount), owner.agentName, owner.agentId, null));
    }
    // batch() runs the statements atomically: the expense and its abono are saved together or not at all.
    await db.batch(stmts);
    return { success: true };
  } catch (e) { return { success: false, message: e.toString() }; }
}

// Saves several ledger entries (and their optional abonos) in one atomic batch.
// Saves several ledger entries (and their optional abonos) in one atomic batch.
async function handleAddLedgerEntries(db, env, data, auth) {
  try {
    const proj = await db.prepare("SELECT id, main_agent_id, co_agent_id FROM projects WHERE id = ?").bind(data.projectId).first();
    if (!proj) return { success: false, message: "Project not found." };
    if (!canAccessProject(proj, auth)) return NOT_AUTHORIZED;
    const owner = resolveRecordOwner(proj, data, auth);

    const entries = Array.isArray(data.entries) ? data.entries : [];
    if (entries.length === 0) return { success: false, message: "No entries to save." };
    if (entries.length > 50) return { success: false, message: "Too many entries in one save (max 50)." };

    const insertSql = `INSERT INTO project_ledger (id, project_id, type, description, amount, agent_name, agent_id, receipt_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`;
    const stmts = [];

    // Validate everything and upload receipts BEFORE touching the database.
    for (const [i, e] of entries.entries()) {
      const amount = Number(e.amount);
      if (!LEDGER_TYPES.includes(e.type)) return { success: false, message: `Entry ${i + 1}: invalid record type.` };
      if (!e.description || !String(e.description).trim()) return { success: false, message: `Entry ${i + 1}: description is required.` };
      if (!Number.isFinite(amount)) return { success: false, message: `Entry ${i + 1}: invalid amount.` };

      let receiptUrl = null;
      if (e.image) {
        const gasRes = await proxyToGAS(env, { action: 'uploadFile', data: { base64: e.image, fileName: `Receipt_${Date.now()}_${i}`, subFolder: data.projectName } });
        if (gasRes && gasRes.fileUrl) receiptUrl = gasRes.fileUrl;
      }

      stmts.push(db.prepare(insertSql).bind(crypto.randomUUID(), proj.id, e.type, e.description, amount, owner.agentName, owner.agentId, receiptUrl));

      if (e.type === 'Expense' && e.isAbono && e.abonoAmount) {
        const abonoAmount = Number(e.abonoAmount);
        if (!Number.isFinite(abonoAmount)) return { success: false, message: `Entry ${i + 1}: invalid abono amount.` };
        stmts.push(db.prepare(insertSql).bind(crypto.randomUUID(), proj.id, 'Abono', e.description + " (Abono)", abonoAmount, owner.agentName, owner.agentId, null));
      }
    }

    await db.batch(stmts); // all rows are saved together or not at all
    return { success: true, saved: entries.length };
  } catch (err) { return { success: false, message: err.toString() }; }
}

async function handleUpdateProjectStatus(db, data, auth) {
  if (!PROJECT_STATUSES.includes(data.status)) return { success: false, message: "Invalid status." };
  const proj = await db.prepare("SELECT id, main_agent_id, co_agent_id FROM projects WHERE name = ?").bind(data.projectName).first();
  if (!proj) return { success: false, message: "Project not found." };
  if (!canAccessProject(proj, auth)) return NOT_AUTHORIZED;

  if (data.status === 'Delivered') {
      await db.prepare("UPDATE projects SET status = ?, invoice_number = ?, invoice_date = ?, due_date = ? WHERE id = ?")
        .bind(data.status, data.invoiceNumber, data.invoiceDate, data.dueDate, proj.id).run();
  } else {
      await db.prepare("UPDATE projects SET status = ? WHERE id = ?").bind(data.status, proj.id).run();
  }
  return { success: true };
}

async function handleUpdateProjectCustomer(db, data) {
  try {
    await db.prepare("UPDATE projects SET customer_id = ? WHERE id = ?").bind(data.customerId, data.projectId).run();
    return { success: true };
  } catch(e) { return { success: false, message: e.toString() }; }
}

async function handleToggleTax(db, data, auth) {
  try {
    const proj = await db.prepare("SELECT id, main_agent_id, co_agent_id FROM projects WHERE name = ?").bind(data.projectName).first();
    if (!proj) return { success: false, message: "Project not found." };
    if (!canAccessProject(proj, auth)) return NOT_AUTHORIZED;
    await db.prepare("UPDATE projects SET is_taxable = ? WHERE id = ?").bind(data.isTaxable ? 1 : 0, proj.id).run();
    return { success: true };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleUpdateThumbnail(db, env, data, auth) {
  if (!env.GAS_URL) return { success: false, message: "GAS_URL not configured." };
  const proj = await db.prepare(`SELECT main_agent_id, co_agent_id FROM projects WHERE name = ?`).bind(data.projectName).first();
  if (!proj) return { success: false, message: "Project not found." };
  if (!canAccessProject(proj, auth)) return NOT_AUTHORIZED;
  const gasRes = await proxyToGAS(env, { action: 'uploadFile', data: { base64: data.fileData, fileName: "Thumb_" + data.projectName, subFolder: "Project Thumbnails" } });
  if (gasRes && gasRes.fileUrl) {
    await db.prepare(`UPDATE projects SET thumbnail_url = ? WHERE name = ?`).bind(gasRes.fileUrl, data.projectName).run();
    return { success: true, thumbnailUrl: gasRes.fileUrl };
  }
  return { success: false, message: "Thumbnail upload failed at GAS." };
}

// ==========================================
// QUOTATIONS
// ==========================================

async function handleGetUserQuotations(db, data) {
  try {
    const totalSubquery = `(
      SELECT COALESCE(SUM(qi.quantity * qi.unit_cost), 0)
      FROM quotation_items qi
      WHERE qi.quotation_id = q.id
    ) AS total_amount`;

    let activeResults = [], deletedResults = [];

    if (data.role === 'Superuser') {
      const activeRes = await db.prepare(
        `SELECT q.*, ${totalSubquery} FROM quotations q WHERE q.is_deleted = 0 ORDER BY q.created_at DESC`
      ).all();
      activeResults = activeRes.results || [];

      if (data.showDeleted) {
        const delRes = await db.prepare(
          `SELECT q.*, ${totalSubquery} FROM quotations q WHERE q.is_deleted = 1 ORDER BY q.created_at DESC`
        ).all();
        deletedResults = delRes.results || [];
      }
    } else {
      const activeRes = await db.prepare(
        `SELECT q.*, ${totalSubquery} FROM quotations q WHERE q.prepared_by_id = ? AND q.is_deleted = 0 ORDER BY q.created_at DESC`
      ).bind(data.agentId).all();
      activeResults = activeRes.results || [];
    }

    return { success: true, data: activeResults, deletedData: deletedResults };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleGetQuotationDetail(db, data, auth) {
  try {
    const q = await db.prepare("SELECT * FROM quotations WHERE quotation_number = ?").bind(data.qNumber).first();
    if (!q) return { success: false, message: "Quotation not found." };
    if (auth.role !== 'Superuser' && q.prepared_by_id !== auth.uid) return NOT_AUTHORIZED;

    const itemsRes = await db.prepare("SELECT * FROM quotation_items WHERE quotation_id = ?").bind(q.id).all();

    const agent = await db.prepare("SELECT signature_url, contact FROM accounts WHERE id = ?").bind(q.prepared_by_id).first();
    const signatureUrl      = agent ? (agent.signature_url || null) : null;
    const preparedByContact = agent ? agent.contact : (q.prepared_by_contact || '');

    return {
      success: true,
      data: {
        quotationNumber:    q.quotation_number,
        customerName:       q.customer_name,
        customerTIN:        q.customer_tin || '',
        customerAddress:    q.customer_address || '',
        paymentTerms:       q.payment_terms || '',
        preparedBy:         q.prepared_by,
        preparedById:       q.prepared_by_id,
        preparedByContact:  preparedByContact,
        status:             q.status,
        createdAt:          q.created_at,
        items: (itemsRes.results || []).map(i => ({
          description: i.description,
          quantity:    i.quantity,
          unitCost:    i.unit_cost
        })),
        signatureUrl: signatureUrl
      }
    };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleUpdateQuotationStatus(db, data, auth) {
  if (!QUOTATION_STATUSES.includes(data.status)) return { success: false, message: "Invalid status." };
  const q = await db.prepare("SELECT id, status, prepared_by_id FROM quotations WHERE quotation_number = ?").bind(data.qNumber).first();
  if (!q) return { success: false, message: "Quotation not found." };
  if (auth.role !== 'Superuser') {
    if (q.prepared_by_id !== auth.uid) return NOT_AUTHORIZED;
    if (q.status === 'Approved') return { success: false, message: "Approved quotations can only be changed by a Superuser." };
  }
  await db.prepare("UPDATE quotations SET status = ? WHERE id = ?").bind(data.status, q.id).run();
  return { success: true };
}

async function handleDeleteQuotation(db, data, auth) {
  const q = await db.prepare("SELECT id, prepared_by_id FROM quotations WHERE quotation_number = ?").bind(data.qNumber).first();
  if (!q) return { success: false, message: "Quotation not found." };
  if (auth.role !== 'Superuser' && q.prepared_by_id !== auth.uid) return NOT_AUTHORIZED;
  if (!(await verifyAccountPassword(db, auth.uid, data.pass))) return { success: false, message: "Incorrect Password." };
  await db.prepare("UPDATE quotations SET is_deleted = 1 WHERE id = ?").bind(q.id).run();
  return { success: true };
}

// Superuser only (checked in routeAction); still asks for the password.
async function handleRestoreQuotation(db, data) {
  if (!(await verifyAccountPassword(db, data.userId, data.pass))) return { success: false, message: "Incorrect Password." };
  await db.prepare("UPDATE quotations SET is_deleted = 0 WHERE quotation_number = ?").bind(data.qNumber).run();
  return { success: true };
}

async function handleProcessForm(db, data) {
  try {
    let cust = await db.prepare("SELECT id FROM customers WHERE LOWER(name) = LOWER(?)").bind(data.customerName.trim()).first();
    let customerId = cust ? cust.id : crypto.randomUUID();
    if (!cust) {
        await db.prepare("INSERT INTO customers (id, name, tin, address, created_at) VALUES (?, ?, ?, ?, datetime('now'))")
            .bind(customerId, data.customerName.trim(), data.customerTIN||'', data.customerAddress||'').run();
    }

    // Quotation made from a website inquiry: the inquiry is linked and moves to Quoted in the same batch.
    const inquiryId = data.inquiryId ? String(data.inquiryId) : '';
    if (inquiryId) {
      const inq = await db.prepare("SELECT id, assigned_agent_id FROM inquiries WHERE id = ?").bind(inquiryId).first();
      if (!inq) return { success: false, message: "Inquiry not found." };
      if (data.callerRole !== 'Superuser' && inq.assigned_agent_id && inq.assigned_agent_id !== data.preparedById) return NOT_AUTHORIZED;
    }

    const quoteId = crypto.randomUUID();
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const items = data.itemDescription || [];

    // The quotation and all its items are saved in one atomic batch. If two people save at the
    // same moment and the number collides (needs the unique index in worker/migrations), retry with the next number.
    let qNumber = '';
    let saved = false;
    let lastErr = null;
    for (let attempt = 0; attempt < 5 && !saved; attempt++) {
      const countRes = await db.prepare("SELECT COUNT(*) as cnt FROM quotations WHERE quotation_number LIKE ?").bind(`Q${today}%`).first();
      const seq = String((countRes ? countRes.cnt : 0) + 1 + attempt).padStart(4, '0');
      qNumber = `Q${today}${seq}`;

      const stmts = [
        db.prepare(`
          INSERT INTO quotations (id, quotation_number, customer_name, customer_tin, customer_address, prepared_by, prepared_by_id, status, is_deleted, created_at, payment_terms, customer_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'Sent', 0, datetime('now'), ?, ?)
        `).bind(
          quoteId, qNumber,
          data.customerName,
          data.customerTIN || '',
          data.customerAddress || '',
          data.preparedBy,
          data.preparedById,
          data.paymentTerms || '',
          customerId
        )
      ];
      for (let i = 0; i < items.length; i++) {
        stmts.push(db.prepare(`
          INSERT INTO quotation_items (id, quotation_id, description, quantity, unit_cost)
          VALUES (?, ?, ?, ?, ?)
        `).bind(
          crypto.randomUUID(), quoteId,
          items[i],
          Number(data.quantity[i]) || 1,
          Number(data.unitCost[i]) || 0
        ));
      }

      if (inquiryId) {
        stmts.push(db.prepare("UPDATE inquiries SET quotation_number = ?, status = CASE WHEN status IN ('New', 'Contacted') THEN 'Quoted' ELSE status END, assigned_agent_id = COALESCE(NULLIF(assigned_agent_id, ''), ?), updated_at = datetime('now') WHERE id = ?")
          .bind(qNumber, data.preparedById, inquiryId));
      }

      try {
        await db.batch(stmts);
        saved = true;
      } catch (err) {
        lastErr = err;
        if (!/UNIQUE|constraint/i.test(String(err))) throw err;
      }
    }
    if (!saved) throw lastErr || new Error("Could not allocate a quotation number.");

    return { success: true, quotationNumber: qNumber };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleEditQuotation(db, data) {
  try {
    const q = await db.prepare("SELECT * FROM quotations WHERE quotation_number = ?").bind(data.qNumber).first();
    if (!q) return { success: false, message: "Quotation not found." };

    const caller = await db.prepare("SELECT role FROM accounts WHERE id = ?").bind(data.userId).first();
    if (!caller) return { success: false, message: "Unauthorized." };

    if (caller.role !== 'Superuser' && q.prepared_by_id !== data.userId) return NOT_AUTHORIZED;

    if (q.status === 'Approved' && caller.role !== 'Superuser') {
      return { success: false, message: "Cannot edit an Approved quotation." };
    }

    const items = data.itemDescription || [];
    // Header update, item delete and item re-insert run as one atomic batch, so a failure can't wipe the items.
    const stmts = [
      db.prepare(`
        UPDATE quotations
        SET customer_name = ?, customer_tin = ?, customer_address = ?, payment_terms = ?
        WHERE quotation_number = ?
      `).bind(
        data.customerName,
        data.customerTIN || '',
        data.customerAddress || '',
        data.paymentTerms || '',
        data.qNumber
      ),
      db.prepare("DELETE FROM quotation_items WHERE quotation_id = ?").bind(q.id)
    ];
    for (let i = 0; i < items.length; i++) {
      stmts.push(db.prepare(`
        INSERT INTO quotation_items (id, quotation_id, description, quantity, unit_cost)
        VALUES (?, ?, ?, ?, ?)
      `).bind(
        crypto.randomUUID(), q.id,
        items[i],
        Number(data.quantity[i]) || 1,
        Number(data.unitCost[i]) || 0
      ));
    }
    await db.batch(stmts);

    return { success: true };
  } catch (e) { return { success: false, message: e.toString() }; }
}

// ==========================================
// CUSTOMERS
// ==========================================

async function handleGetCustomers(db, data) {
  try {
    const { results } = await db.prepare(
      "SELECT * FROM customers ORDER BY name ASC"
    ).all();
    return { success: true, data: results || [] };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleSaveCustomer(db, data) {
  try {
    const { name, tin, address, userId } = data;
    if (!name || !address) return { success: false, message: "Name and address are required." };

    const existing = await db.prepare("SELECT id FROM customers WHERE LOWER(name) = LOWER(?)").bind(name.trim()).first();

    if (existing) {
      await db.prepare(
        "UPDATE customers SET tin = ?, address = ? WHERE id = ?"
      ).bind((tin || '').trim(), address.trim(), existing.id).run();
      return { success: true, id: existing.id, updated: true };
    } else {
      const id = crypto.randomUUID();
      await db.prepare(
        "INSERT INTO customers (id, name, tin, address, created_by_id, created_at) VALUES (?, ?, ?, ?, ?, datetime('now'))"
      ).bind(id, name.trim(), (tin || '').trim(), address.trim(), userId || null).run();
      return { success: true, id, updated: false };
    }
  } catch (e) { return { success: false, message: e.toString() }; }
}

// Superuser only (checked in routeAction); still asks for the password.
async function handleDeleteDbCustomer(db, data) {
  try {
    const { id, userId, pass } = data;
    if (!(await verifyAccountPassword(db, userId, pass))) return { success: false, message: "Incorrect password." };
    await db.prepare("DELETE FROM customers WHERE id = ?").bind(id).run();
    return { success: true };
  } catch (e) { return { success: false, message: e.toString() }; }
}

// ==========================================
// WEBSITE INQUIRIES: quote requests saved by the public website Worker (www/worker/inquiry-api.js)
// Rules: a Superuser sees all. An Agent sees inquiries assigned to them plus unassigned ones (which they can claim).
// ==========================================
const INQUIRY_STATUSES = ['New', 'Contacted', 'Quoted', 'Won', 'Lost', 'Spam'];
const INQUIRY_COLUMNS = `i.id, i.name, i.email, i.contact, i.referred_by, i.company, i.position, i.address, i.product, i.material, i.quantity, i.delivery_date, i.notes, i.image_url, i.status, i.assigned_agent_id, i.referred_agent_id, i.internal_notes, i.quotation_number, i.created_at, i.updated_at, COALESCE(a.display_name, a.name, a.username) AS assigned_name`;
const NOT_SET_UP = { success: false, message: "Inquiries are not set up yet (run the website database migrations)." };

function inquiryScope(auth) {
  return auth.role === 'Superuser' ? { sql: '1 = 1', args: [] } : { sql: "(i.assigned_agent_id = ? OR i.assigned_agent_id IS NULL OR i.assigned_agent_id = '')", args: [auth.uid] };
}

function toInquiry(r) {
  return { ...r, ref: 'INQ-' + String(r.id).slice(0, 8).toUpperCase() };
}

async function handleGetInquiries(db, data, auth) {
  try {
    const limit = Math.min(100, Math.max(1, Number(data.limit) || 50));
    const offset = Math.max(0, Number(data.offset) || 0);
    const scope = inquiryScope(auth);
    const where = [scope.sql], args = [...scope.args];
    if (data.tab === 'new') where.push("i.status = 'New'");
    else if (data.tab === 'mine') { where.push("i.assigned_agent_id = ?", "i.status NOT IN ('Won', 'Lost', 'Spam')"); args.push(auth.uid); }
    else if (data.tab === 'closed') where.push("i.status IN ('Won', 'Lost', 'Spam')");
    const term = String(data.q || '').replace(/[\u0000-\u001F]/g, '').trim().slice(0, 60);
    if (term) {
      const esc = (t) => t.replace(/[\\%_]/g, m => '\\' + m);
      const like = '%' + esc(term) + '%';
      const idLike = '%' + esc(term.replace(/^inq-/i, '').toLowerCase()) + '%';
      where.push("(i.name LIKE ? ESCAPE '\\' OR i.company LIKE ? ESCAPE '\\' OR i.email LIKE ? ESCAPE '\\' OR i.contact LIKE ? ESCAPE '\\' OR i.product LIKE ? ESCAPE '\\' OR i.id LIKE ? ESCAPE '\\')");
      args.push(like, like, like, like, like, idLike);
    }
    const { results } = await db.prepare(`SELECT ${INQUIRY_COLUMNS} FROM inquiries i LEFT JOIN accounts a ON a.id = i.assigned_agent_id WHERE ${where.join(' AND ')} ORDER BY i.created_at DESC LIMIT ? OFFSET ?`)
      .bind(...args, limit + 1, offset).all();
    const rows = results || [];
    return { success: true, data: { inquiries: rows.slice(0, limit).map(toInquiry), hasMore: rows.length > limit } };
  } catch (e) { return /no such table/i.test(String(e)) ? NOT_SET_UP : { success: false, message: e.toString() }; }
}

async function handleGetInquiryCounts(db, auth) {
  try {
    const scope = inquiryScope(auth);
    const row = await db.prepare(`SELECT COUNT(*) AS n FROM inquiries i WHERE i.status = 'New' AND ${scope.sql}`).bind(...scope.args).first();
    return { success: true, data: { new: Number(row && row.n) || 0 } };
  } catch (e) { return { success: true, data: { new: 0 } }; } // before the migrations: nothing to show, nothing to break
}

async function handleClaimInquiry(db, data, auth) {
  try {
    const res = await db.prepare("UPDATE inquiries SET assigned_agent_id = ?, updated_at = datetime('now') WHERE id = ? AND (assigned_agent_id IS NULL OR assigned_agent_id = '')")
      .bind(auth.uid, String(data.id || '')).run();
    if (res && res.meta && res.meta.changes > 0) return { success: true };
    const row = await db.prepare("SELECT assigned_agent_id FROM inquiries WHERE id = ?").bind(String(data.id || '')).first();
    if (row && row.assigned_agent_id === auth.uid) return { success: true }; // already yours
    return { success: false, message: row ? "Someone else already took this inquiry." : "Inquiry not found." };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleUpdateInquiry(db, data, auth) {
  try {
    const row = await db.prepare("SELECT id, assigned_agent_id FROM inquiries WHERE id = ?").bind(String(data.id || '')).first();
    if (!row) return { success: false, message: "Inquiry not found." };
    if (auth.role !== 'Superuser' && row.assigned_agent_id !== auth.uid) return NOT_AUTHORIZED; // Agents work on their own; claim first

    const sets = [], args = [];
    if (data.status !== undefined) {
      if (!INQUIRY_STATUSES.includes(data.status)) return { success: false, message: "Invalid status." };
      sets.push('status = ?'); args.push(data.status);
    }
    if (data.notes !== undefined) {
      sets.push('internal_notes = ?'); args.push(String(data.notes).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, 2000));
    }
    if (data.assignedAgentId !== undefined) {
      if (auth.role !== 'Superuser') return NOT_AUTHORIZED; // only a Superuser hands an inquiry to someone else
      const target = String(data.assignedAgentId || '');
      if (target) {
        const agent = await db.prepare("SELECT id FROM accounts WHERE id = ? AND status = 'Active'").bind(target).first();
        if (!agent) return { success: false, message: "That person is not an active user." };
      }
      sets.push('assigned_agent_id = ?'); args.push(target || null);
    }
    if (!sets.length) return { success: false, message: "Nothing to update." };
    await db.prepare(`UPDATE inquiries SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`).bind(...args, row.id).run();
    return { success: true };
  } catch (e) { return { success: false, message: e.toString() }; }
}

// ==========================================
// WEBSITE CONTENT (Superuser): the products, photos and contact details shown on www.
// The public site reads them through GET /catalog in www/worker/inquiry-api.js. Changes are live at once
// (browsers may keep the old list for up to 10 minutes).
// ==========================================
const SITE_TYPES = ['letters', 'marker', 'signboard', 'sticker']; // keep equal to ETCH_TYPES in www/data/catalog.js (a test checks)
const SITE_SETTING_KEYS = ['hero_image_url', 'about_image_url', 'contact_phone', 'contact_email', 'contact_messenger', 'contact_facebook'];
const NOT_SET_UP_SITE = { success: false, message: "Website content is not set up yet (run the website database migrations 002 and 004)." };

const cleanText = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
const isHttpsUrl = (u) => typeof u === 'string' && /^https:\/\/\S+$/i.test(u.trim());

function cleanList(v, maxItems, maxLen) {
  const out = [];
  for (const item of (Array.isArray(v) ? v : [])) {
    const t = cleanText(item, maxLen);
    if (t && !out.includes(t) && out.length < maxItems) out.push(t);
  }
  return out;
}

function validateSiteProduct(i) {
  const errors = {}, clean = {};
  clean.name = cleanText(i.name, 120);
  if (clean.name.length < 2) errors.name = 'Please enter a product name.';
  clean.type = cleanText(i.type, 30);
  if (!SITE_TYPES.includes(clean.type)) errors.type = 'Please choose a type.';
  clean.materials = cleanList(i.materials, 5, 60).filter(m => m.length >= 2);
  if (!clean.materials.length) errors.materials = 'Add at least one material.';
  clean.summary = cleanText(i.summary, 300);
  if (clean.summary.length < 5) errors.summary = 'Write a short summary (shown on the product card).';
  clean.description = cleanText(i.description, 2000);
  clean.sizes = cleanText(i.sizes, 300);
  clean.details = cleanList(i.details, 12, 200);
  clean.keywords = cleanList(i.keywords, 30, 40);
  clean.featured = i.featured === true ? 1 : 0;
  clean.published = i.published === false ? 0 : 1;
  clean.imageUrl = cleanText(i.imageUrl, 600);
  if (clean.imageUrl && !isHttpsUrl(clean.imageUrl)) errors.imageUrl = 'The picture address must start with https://.';
  return { ok: Object.keys(errors).length === 0, errors, clean };
}

function parseJsonList(v) { try { const a = JSON.parse(v); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; } }

function toSiteProduct(r) {
  return { id: r.id, slug: r.slug, name: r.name, type: r.type, materials: parseJsonList(r.materials), summary: r.summary || '', description: r.description || '',
    sizes: r.sizes || '', details: parseJsonList(r.details), keywords: parseJsonList(r.keywords), featured: !!r.featured, published: !!r.published,
    image_url: r.image_url || '', sort_order: r.sort_order, updated_at: r.updated_at, updated_by: r.updated_by };
}

async function uniqueSiteSlug(db, name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'product';
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await db.prepare("SELECT id FROM site_products WHERE slug = ?").bind(slug).first())) return slug;
  }
  return `${base}-${crypto.randomUUID().slice(0, 6)}`;
}

// Best effort: move a replaced or deleted picture to the Drive trash (the file service refuses anything outside our folder)
async function trashDriveFile(env, url) {
  const m = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(String(url || '')) || /lh3\.googleusercontent\.com\/d\/([\w-]+)/.exec(String(url || ''));
  if (m && env.GAS_URL) await proxyToGAS(env, { action: 'deleteFile', data: { fileId: m[1] } });
}

async function handleListSiteProducts(db) {
  try {
    const { results } = await db.prepare("SELECT * FROM site_products ORDER BY sort_order ASC, name ASC").all();
    return { success: true, data: { products: (results || []).map(toSiteProduct) } };
  } catch (e) { return /no such table/i.test(String(e)) ? NOT_SET_UP_SITE : { success: false, message: e.toString() }; }
}

async function handleSaveSiteProduct(db, env, data, auth) {
  try {
    const v = validateSiteProduct(data);
    if (!v.ok) return { success: false, message: "Please fix the highlighted fields.", errors: v.errors };
    const c = v.clean;
    let id = String(data.id || '');
    if (id) {
      const old = await db.prepare("SELECT id, image_url FROM site_products WHERE id = ?").bind(id).first();
      if (!old) return { success: false, message: "Product not found." };
      await db.prepare("UPDATE site_products SET name = ?, type = ?, materials = ?, summary = ?, description = ?, sizes = ?, details = ?, keywords = ?, featured = ?, published = ?, image_url = ?, updated_at = datetime('now'), updated_by = ? WHERE id = ?")
        .bind(c.name, c.type, JSON.stringify(c.materials), c.summary, c.description, c.sizes, JSON.stringify(c.details), JSON.stringify(c.keywords), c.featured, c.published, c.imageUrl || null, auth.name, id).run();
      if (old.image_url && old.image_url !== c.imageUrl) await trashDriveFile(env, old.image_url);
    } else {
      id = crypto.randomUUID();
      const slug = await uniqueSiteSlug(db, c.name);
      const top = await db.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM site_products").first();
      await db.prepare("INSERT INTO site_products (id, slug, name, type, materials, summary, description, sizes, details, keywords, featured, published, image_url, sort_order, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, slug, c.name, c.type, JSON.stringify(c.materials), c.summary, c.description, c.sizes, JSON.stringify(c.details), JSON.stringify(c.keywords), c.featured, c.published, c.imageUrl || null, (Number(top && top.m) || 0) + 10, auth.name).run();
    }
    const row = await db.prepare("SELECT * FROM site_products WHERE id = ?").bind(id).first();
    return { success: true, data: { product: toSiteProduct(row) } };
  } catch (e) { return /no such table/i.test(String(e)) ? NOT_SET_UP_SITE : { success: false, message: e.toString() }; }
}

async function handleDeleteSiteProduct(db, env, data) {
  try {
    const row = await db.prepare("SELECT id, image_url FROM site_products WHERE id = ?").bind(String(data.id || '')).first();
    if (!row) return { success: false, message: "Product not found." };
    await db.prepare("DELETE FROM site_products WHERE id = ?").bind(row.id).run();
    if (row.image_url) await trashDriveFile(env, row.image_url);
    return { success: true };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleReorderSiteProducts(db, data) {
  try {
    const ids = Array.isArray(data.ids) ? data.ids.map(String).slice(0, 200) : null;
    if (!ids || !ids.length) return { success: false, message: "Nothing to reorder." };
    await db.batch(ids.map((id, i) => db.prepare("UPDATE site_products SET sort_order = ?, updated_at = datetime('now') WHERE id = ?").bind((i + 1) * 10, id)));
    return { success: true };
  } catch (e) { return { success: false, message: e.toString() }; }
}

async function handleGetSiteSettings(db) {
  try {
    const { results } = await db.prepare("SELECT key, value FROM site_settings").all();
    const settings = {};
    for (const r of (results || [])) if (SITE_SETTING_KEYS.includes(r.key)) settings[r.key] = r.value || '';
    return { success: true, data: { settings } };
  } catch (e) { return /no such table/i.test(String(e)) ? NOT_SET_UP_SITE : { success: false, message: e.toString() }; }
}

async function handleSaveSiteSettings(db, env, data, auth) {
  try {
    const input = (data.values && typeof data.values === 'object') ? data.values : {};
    const errors = {}, clean = {};
    for (const key of SITE_SETTING_KEYS) {
      if (input[key] === undefined) continue;
      const raw = cleanText(input[key], 600);
      if (key === 'contact_phone') clean[key] = raw.replace(/[^0-9+()\-\s]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30);
      else if (key === 'contact_email') { if (raw && !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(raw)) errors[key] = 'Please enter a valid email address.'; clean[key] = raw; }
      else { if (raw && !isHttpsUrl(raw)) errors[key] = 'The address must start with https://.'; clean[key] = raw; }
    }
    if (Object.keys(errors).length) return { success: false, message: "Please fix the highlighted fields.", errors };
    const keys = Object.keys(clean);
    if (!keys.length) return { success: false, message: "Nothing to save." };
    const before = {};
    for (const r of ((await db.prepare("SELECT key, value FROM site_settings").all()).results || [])) before[r.key] = r.value;
    await db.batch(keys.map(k => db.prepare("INSERT INTO site_settings (key, value, updated_at, updated_by) VALUES (?, ?, datetime('now'), ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(k, clean[k], auth.name)));
    for (const k of ['hero_image_url', 'about_image_url']) if (clean[k] !== undefined && before[k] && before[k] !== clean[k]) await trashDriveFile(env, before[k]);
    return { success: true, data: { saved: keys } };
  } catch (e) { return /no such table/i.test(String(e)) ? NOT_SET_UP_SITE : { success: false, message: e.toString() }; }
}

// Stores a picture for the website through the shared file service and returns its link (nothing is attached yet)
async function handleUploadSiteMedia(env, data) {
  if (!['product', 'photo'].includes(data.kind)) return { success: false, message: "Unknown picture type." };
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(data.image || ''));
  if (!m) return { success: false, message: "Please choose a PNG, JPG or WebP picture." };
  const bytes = Math.floor(m[2].length * 3 / 4) - (m[2].endsWith('==') ? 2 : m[2].endsWith('=') ? 1 : 0);
  if (bytes > 5 * 1024 * 1024) return { success: false, message: "That picture is too large (5 MB limit)." };
  if (!env.GAS_URL) return { success: false, message: "The file service is not configured (GAS_URL)." };
  const res = await proxyToGAS(env, { action: 'uploadFile', data: { base64: data.image, fileName: `${data.kind}_${Date.now()}`, folderPath: ['www', data.kind === 'photo' ? 'photos' : 'products'] } });
  return res && res.fileUrl ? { success: true, data: { url: res.fileUrl } } : { success: false, message: "The upload did not work. Please try again." };
}

// Calls the shared Apps Script file service (shared/gas/code.gs). Sends the shared secret when GAS_SECRET is set.
async function proxyToGAS(env, originalPayload) {
  try {
    const body = env.GAS_SECRET ? { ...originalPayload, secret: env.GAS_SECRET } : originalPayload;
    const response = await fetch(env.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return await response.json();
  } catch (e) { return null; }
}

// ==========================================
// FINANCIAL DASHBOARD API
// ==========================================
async function handleProfessionalFinanceDashboard(db, data) {
  try {
    const transactions = [];

    const fixedCostsRes = await db.prepare("SELECT * FROM project_ledger WHERE project_id = 'GLOBAL' AND type = 'FixedCost'").all();
    const fixedCosts = fixedCostsRes.results || [];
    
    for (const fc of fixedCosts) {
      const dateStr = fc.created_at ? fc.created_at.substring(0, 10) : new Date().toISOString().split('T')[0];
      
      transactions.push({
        id: fc.id || crypto.randomUUID(),
        date: dateStr,
        type: "Expense",
        description: fc.description || "Global Fixed Cost",
        amount: Number(Math.abs(Number(fc.amount)).toFixed(2)),
        project_name: "Etch Signage"
      });
    }

    const projectsRes = await db.prepare("SELECT * FROM projects WHERE status = 'Completed'").all();
    const projects = projectsRes.results || [];
    
    if (projects.length > 0) {
      const ledgerRes = await db.prepare("SELECT * FROM project_ledger WHERE project_id != 'GLOBAL'").all();
      const allLedgers = ledgerRes.results || [];
      
      for (const p of projects) {
        const txs = allLedgers.filter(l => l.project_id === p.id);
        
        let pSales = 0;
        let pExp = 0;
        
        let lastTxDateStr = p.created_at ? p.created_at.substring(0, 10) : new Date().toISOString().split('T')[0];
        let lastTxTime = p.created_at ? new Date(p.created_at).getTime() : Date.now();
        
        for (const t of txs) {
          const amt = Number(t.amount);
          if (t.type === 'Sales') pSales += amt;
          else if (t.type === 'Expense') pExp += amt;
          
          const tTime = new Date(t.created_at).getTime();
          if (tTime > lastTxTime) {
            lastTxTime = tTime;
            lastTxDateStr = t.created_at.substring(0, 10);
          }
        }
        
        const isTaxable = (p.is_taxable !== 0);
        const taxAmt = isTaxable ? (pSales * 0.08) : 0;
        pExp += taxAmt;
        
        const netBeforeShares = pSales - pExp;
        const hasCo = p.co_agent && p.co_agent.trim() !== "";
        const shareRatio = hasCo ? (1 / 3) : 0.5;
        const totalAgentGrossShares = netBeforeShares * shareRatio * (hasCo ? 2 : 1);
        const pNetToCompany = netBeforeShares - totalAgentGrossShares;
        
        transactions.push({
          id: p.id || crypto.randomUUID(),
          date: lastTxDateStr,
          type: "Income",
          description: p.name,
          amount: Number(Math.abs(pNetToCompany).toFixed(2)),
          project_name: "Etch Signage"
        });
      }
    }

    return { success: true, data: { transactions } };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}
