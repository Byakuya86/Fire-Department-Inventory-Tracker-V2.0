// Equipment Tracker Application
// Supabase-backed storage (shared across users)

const VALID_STATUSES = ['Available', 'In Use', 'Maintenance', 'Out of Service'];
const SUPABASE_URL = window.SUPABASE_URL;
const SUPABASE_ANON_KEY = window.SUPABASE_ANON_KEY;
const supabase = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let refreshTimer = null;

function ensureSupabase() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !supabase) {
        throw new Error('Supabase is not configured. Please set SUPABASE_URL and SUPABASE_ANON_KEY.');
    }
}

function startAutoRefresh() {
    stopAutoRefresh();
    refreshTimer = setInterval(loadEquipment, 600000);
}

function stopAutoRefresh() {
    if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
    }
}

// Add equipment to database
function addEquipment(equipment) {
    const payload = {
        ...equipment,
        timestamp: new Date().toISOString(),
        lastUpdated: new Date().toISOString()
    };
    return supabase.from('equipment').insert(payload);
}

// Get all equipment from database
function getAllEquipment() {
    return supabase
        .from('equipment')
        .select('*')
        .order('timestamp', { ascending: false })
        .then(({ data, error }) => {
            if (error) throw error;
            return data || [];
        });
}

// Update equipment
function updateEquipment(id, updatedData) {
    return supabase
        .from('equipment')
        .update({ ...updatedData, lastUpdated: new Date().toISOString() })
        .eq('id', id);
}

// Delete equipment
function deleteEquipment(id) {
    return supabase.from('equipment').delete().eq('id', id);
}

// Display equipment in the UI
function displayEquipment(equipmentList) {
    const container = document.getElementById('equipmentList');
    
    if (equipmentList.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>No Equipment Found</h3>
                <p>Add your first piece of equipment using the form above.</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = '';
    
    equipmentList.forEach(equipment => {
        const card = document.createElement('div');
        card.className = 'equipment-card';
        
        const statusValue = equipment.status || 'Unknown';
        const statusClass = statusValue.replace(/\s+/g, '-');
        const timestamp = new Date(equipment.timestamp).toLocaleString();
        const lastUpdated = new Date(equipment.lastUpdated).toLocaleString();
        
        card.innerHTML = `
            <h3>${equipment.name}</h3>
            <div class="equipment-info">
                <strong>Type:</strong> ${equipment.type}
            </div>
            <div class="equipment-info">
                <strong>Location:</strong> ${equipment.location}
            </div>
            <div class="equipment-info">
                <strong>Status:</strong> <span class="status-badge status-${statusClass}">${statusValue}</span>
            </div>
            ${equipment.serialNumber ? `
            <div class="equipment-info">
                <strong>Serial #:</strong> ${equipment.serialNumber}
            </div>
            ` : ''}
            ${equipment.notes ? `
            <div class="equipment-info">
                <strong>Notes:</strong> ${equipment.notes}
            </div>
            ` : ''}
            <div class="timestamp">
                Added: ${timestamp}<br>
                Last Updated: ${lastUpdated}
            </div>
            <div class="equipment-actions">
                <button class="btn-edit" onclick="editEquipment('${equipment.id}')">Edit</button>
                <button class="btn-delete" onclick="confirmDelete('${equipment.id}')">Delete</button>
            </div>
        `;
        
        container.appendChild(card);
    });
}

// Update statistics
function updateStats(equipmentList) {
    const total = equipmentList.length;
    const available = equipmentList.filter(e => e.status === 'Available').length;
    const inUse = equipmentList.filter(e => e.status === 'In Use').length;
    const maintenance = equipmentList.filter(e => e.status === 'Maintenance').length;
    
    document.getElementById('totalCount').textContent = total;
    document.getElementById('availableCount').textContent = available;
    document.getElementById('inUseCount').textContent = inUse;
    document.getElementById('maintenanceCount').textContent = maintenance;
}

// Filter and search equipment
function filterEquipment() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const statusFilter = document.getElementById('filterStatus').value;
    const typeFilter = document.getElementById('filterType').value;
    
    getAllEquipment().then(equipment => {
        let filtered = equipment;
        
        // Apply search filter
        if (searchTerm) {
            filtered = filtered.filter(e => 
                e.name.toLowerCase().includes(searchTerm) ||
                e.type.toLowerCase().includes(searchTerm) ||
                e.location.toLowerCase().includes(searchTerm) ||
                (e.serialNumber && e.serialNumber.toLowerCase().includes(searchTerm))
            );
        }
        
        // Apply status filter
        if (statusFilter) {
            filtered = filtered.filter(e => e.status === statusFilter);
        }
        
        // Apply type filter
        if (typeFilter) {
            filtered = filtered.filter(e => e.type === typeFilter);
        }
        
        displayEquipment(filtered);
        updateStats(equipment); // Always show total stats
    });
}

function hasActiveFilters() {
    const searchTerm = document.getElementById('searchInput').value.trim();
    const statusFilter = document.getElementById('filterStatus').value;
    const typeFilter = document.getElementById('filterType').value;
    return Boolean(searchTerm || statusFilter || typeFilter);
}

// Load and display all equipment
function loadEquipment() {
    // Respect current filters during auto-refresh
    if (hasActiveFilters()) {
        filterEquipment();
        return;
    }

    getAllEquipment().then(equipment => {
        displayEquipment(equipment);
        updateStats(equipment);
    }).catch(error => {
        console.error('Error loading equipment:', error);
    });
}

// Edit equipment
function editEquipment(id) {
    getAllEquipment().then(list => {
        const equipment = list.find(item => item.id === id);
        if (!equipment) {
            alert('Could not find equipment to edit.');
            return;
        }
        
        document.getElementById('equipmentName').value = equipment.name;
        document.getElementById('equipmentType').value = equipment.type;
        document.getElementById('location').value = equipment.location;
        document.getElementById('status').value = equipment.status;
        document.getElementById('serialNumber').value = equipment.serialNumber || '';
        document.getElementById('notes').value = equipment.notes || '';
        
        const form = document.getElementById('equipmentForm');
        form.dataset.editId = id;
        
        form.scrollIntoView({ behavior: 'smooth' });
    });
}

// Confirm delete
function confirmDelete(id) {
    if (confirm('Are you sure you want to delete this equipment?')) {
        deleteEquipment(id).then(({ error }) => {
            if (error) throw error;
            loadEquipment();
        }).catch(error => {
            console.error('Error deleting equipment:', error);
            alert('Failed to delete equipment');
        });
    }
}

// Form submission handler and auth wiring
document.addEventListener('DOMContentLoaded', async () => {
    try {
        ensureSupabase();
    } catch (err) {
        console.error(err);
        alert('Supabase is not configured. Please set SUPABASE_URL and SUPABASE_ANON_KEY.');
        return;
    }
    
    const loginScreen = document.getElementById('loginScreen');
    const appContainer = document.getElementById('appContainer');
    const authBar = document.getElementById('authBar');
    const authUser = document.getElementById('authUser');
    const loginForm = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');
    const logoutButton = document.getElementById('logoutButton');
    const equipmentForm = document.getElementById('equipmentForm');

    function showApp(email) {
        loginScreen.classList.add('hidden');
        appContainer.classList.remove('hidden');
        authBar.classList.remove('hidden');
        authUser.textContent = email ? `Signed in as ${email}` : '';
        loadEquipment();
        startAutoRefresh();
    }
    
    function hideApp() {
        stopAutoRefresh();
        appContainer.classList.add('hidden');
        authBar.classList.add('hidden');
        loginScreen.classList.remove('hidden');
    }
    
    // Listen for auth state changes
    supabase.auth.onAuthStateChange((event, session) => {
        if (session && session.user) {
            showApp(session.user.email || 'Signed in');
        } else {
            hideApp();
        }
    });

    // Check existing session on load
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session?.user) {
        showApp(sessionData.session.user.email || 'Signed in');
    } else {
        hideApp();
    }

    // Login handler
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            loginError.classList.add('hidden');
            const email = document.getElementById('loginEmail').value.trim();
            const password = document.getElementById('loginPassword').value;
            const { error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) {
                loginError.textContent = error.message || 'Login failed';
                loginError.classList.remove('hidden');
                return;
            }
            loginForm.reset();
        });
    }

    // Logout handler
    if (logoutButton) {
        logoutButton.addEventListener('click', async () => {
            await supabase.auth.signOut();
        });
    }

    // Equipment form submission
    if (equipmentForm) {
        equipmentForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const equipment = {
                name: document.getElementById('equipmentName').value,
                type: document.getElementById('equipmentType').value,
                location: document.getElementById('location').value,
                status: document.getElementById('status').value,
                serialNumber: document.getElementById('serialNumber').value,
                notes: document.getElementById('notes').value
            };
            
            if (equipmentForm.dataset.editId) {
                const id = equipmentForm.dataset.editId;
                updateEquipment(id, equipment).then(({ error }) => {
                    if (error) throw error;
                    loadEquipment();
                    equipmentForm.reset();
                    delete equipmentForm.dataset.editId;
                    alert('Equipment updated successfully!');
                }).catch(error => {
                    console.error('Error updating equipment:', error);
                    alert('Failed to update equipment');
                });
            } else {
                addEquipment(equipment).then(({ error }) => {
                    if (error) throw error;
                    loadEquipment();
                    equipmentForm.reset();
                    alert('Equipment added successfully!');
                }).catch(error => {
                    console.error('Error adding equipment:', error);
                    alert('Failed to add equipment');
                });
            }
        });
    }
    
    // Search and filter event listeners
    document.getElementById('searchInput').addEventListener('input', filterEquipment);
    document.getElementById('filterStatus').addEventListener('change', filterEquipment);
    document.getElementById('filterType').addEventListener('change', filterEquipment);
    document.getElementById('searchButton').addEventListener('click', (e) => {
        e.preventDefault();
        filterEquipment();
    });
    
    // Bulk import listeners
    document.getElementById('importButton').addEventListener('click', handleImportClick);
    document.getElementById('downloadTemplate').addEventListener('click', downloadTemplateCSV);
});

// ==================== REPORTING FUNCTIONS ====================

// Generate Equipment Status Report
async function generateStatusReport() {
    const equipment = await getAllEquipment();
    const reportOutput = document.getElementById('reportOutput');
    
    const statusCounts = {
        'Available': 0,
        'In Use': 0,
        'Maintenance': 0,
        'Out of Service': 0
    };
    
    equipment.forEach(item => {
        statusCounts[item.status]++;
    });
    
    let html = `
        <div class="report-header">
            <h3>Equipment Status Report</h3>
            <p class="report-date">Generated: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="report-summary">
            <h4>Summary</h4>
            <div class="summary-grid">
                <div class="summary-item">
                    <div class="label">Total Equipment</div>
                    <div class="value">${equipment.length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Available</div>
                    <div class="value" style="color: #2ecc71;">${statusCounts['Available']}</div>
                </div>
                <div class="summary-item">
                    <div class="label">In Use</div>
                    <div class="value" style="color: #3498db;">${statusCounts['In Use']}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Maintenance</div>
                    <div class="value" style="color: #f39c12;">${statusCounts['Maintenance']}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Out of Service</div>
                    <div class="value" style="color: #e74c3c;">${statusCounts['Out of Service']}</div>
                </div>
            </div>
        </div>
        
        <div class="report-section">
            <h4>Detailed Equipment List</h4>
            <table class="report-table">
                <thead>
                    <tr>
                        <th>Equipment Name</th>
                        <th>Type</th>
                        <th>Location</th>
                        <th>Status</th>
                        <th>Serial Number</th>
                    </tr>
                </thead>
                <tbody>
    `;
    
    equipment.forEach(item => {
        html += `
            <tr>
                <td>${item.name}</td>
                <td>${item.type}</td>
                <td>${item.location}</td>
                <td><span class="status-badge status-${item.status.replace(' ', '-')}">${item.status}</span></td>
                <td>${item.serialNumber || 'N/A'}</td>
            </tr>
        `;
    });
    
    html += `
                </tbody>
            </table>
        </div>
    `;
    
    reportOutput.innerHTML = html;
}

// Generate Maintenance Schedule Report
async function generateMaintenanceReport() {
    const equipment = await getAllEquipment();
    const reportOutput = document.getElementById('reportOutput');
    
    const maintenanceItems = equipment.filter(item => item.status === 'Maintenance');
    const needsAttention = equipment.filter(item => item.status === 'Out of Service');
    
    let html = `
        <div class="report-header">
            <h3>Maintenance Schedule Report</h3>
            <p class="report-date">Generated: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="report-summary">
            <h4>Maintenance Overview</h4>
            <div class="summary-grid">
                <div class="summary-item">
                    <div class="label">Currently in Maintenance</div>
                    <div class="value" style="color: #f39c12;">${maintenanceItems.length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Out of Service</div>
                    <div class="value" style="color: #e74c3c;">${needsAttention.length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Total Requiring Attention</div>
                    <div class="value">${maintenanceItems.length + needsAttention.length}</div>
                </div>
            </div>
        </div>
    `;
    
    if (maintenanceItems.length > 0) {
        html += `
            <div class="report-section">
                <h4>Equipment Currently in Maintenance</h4>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>Equipment Name</th>
                            <th>Type</th>
                            <th>Location</th>
                            <th>Serial Number</th>
                            <th>Notes</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        maintenanceItems.forEach(item => {
            html += `
                <tr>
                    <td>${item.name}</td>
                    <td>${item.type}</td>
                    <td>${item.location}</td>
                    <td>${item.serialNumber || 'N/A'}</td>
                    <td>${item.notes || 'No notes'}</td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    }
    
    if (needsAttention.length > 0) {
        html += `
            <div class="alert-box critical">
                <h5>Critical: Equipment Out of Service</h5>
                <p>${needsAttention.length} item(s) are currently out of service and require immediate attention.</p>
            </div>
            
            <div class="report-section">
                <h4>Out of Service Equipment</h4>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>Equipment Name</th>
                            <th>Type</th>
                            <th>Location</th>
                            <th>Serial Number</th>
                            <th>Notes</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        needsAttention.forEach(item => {
            html += `
                <tr>
                    <td>${item.name}</td>
                    <td>${item.type}</td>
                    <td>${item.location}</td>
                    <td>${item.serialNumber || 'N/A'}</td>
                    <td>${item.notes || 'No notes'}</td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    }
    
    if (maintenanceItems.length === 0 && needsAttention.length === 0) {
        html += `
            <div class="alert-box">
                <h5>All Clear</h5>
                <p>No equipment currently requires maintenance or is out of service.</p>
            </div>
        `;
    }
    
    reportOutput.innerHTML = html;
}

// Generate Equipment by Location Report
async function generateLocationReport() {
    const equipment = await getAllEquipment();
    const reportOutput = document.getElementById('reportOutput');
    
    const locationGroups = {};
    equipment.forEach(item => {
        if (!locationGroups[item.location]) {
            locationGroups[item.location] = [];
        }
        locationGroups[item.location].push(item);
    });
    
    let html = `
        <div class="report-header">
            <h3>Equipment by Location Report</h3>
            <p class="report-date">Generated: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="report-summary">
            <h4>Location Overview</h4>
            <div class="summary-grid">
                <div class="summary-item">
                    <div class="label">Total Locations</div>
                    <div class="value">${Object.keys(locationGroups).length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Total Equipment</div>
                    <div class="value">${equipment.length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Avg per Location</div>
                    <div class="value">${(equipment.length / Object.keys(locationGroups).length).toFixed(1)}</div>
                </div>
            </div>
        </div>
    `;
    
    Object.keys(locationGroups).sort().forEach(location => {
        const items = locationGroups[location];
        const available = items.filter(i => i.status === 'Available').length;
        
        html += `
            <div class="report-section">
                <h4>${location} (${items.length} items, ${available} available)</h4>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>Equipment Name</th>
                            <th>Type</th>
                            <th>Status</th>
                            <th>Serial Number</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        items.forEach(item => {
            html += `
                <tr>
                    <td>${item.name}</td>
                    <td>${item.type}</td>
                    <td><span class="status-badge status-${item.status.replace(' ', '-')}">${item.status}</span></td>
                    <td>${item.serialNumber || 'N/A'}</td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    });
    
    reportOutput.innerHTML = html;
}

// Generate Equipment by Type Report
async function generateTypeReport() {
    const equipment = await getAllEquipment();
    const reportOutput = document.getElementById('reportOutput');
    
    const typeGroups = {};
    equipment.forEach(item => {
        if (!typeGroups[item.type]) {
            typeGroups[item.type] = [];
        }
        typeGroups[item.type].push(item);
    });
    
    let html = `
        <div class="report-header">
            <h3>Equipment by Type Report</h3>
            <p class="report-date">Generated: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="report-summary">
            <h4>Type Overview</h4>
            <div class="summary-grid">
    `;
    
    Object.keys(typeGroups).sort().forEach(type => {
        const count = typeGroups[type].length;
        html += `
            <div class="summary-item">
                <div class="label">${type}</div>
                <div class="value">${count}</div>
            </div>
        `;
    });
    
    html += `
            </div>
        </div>
    `;
    
    Object.keys(typeGroups).sort().forEach(type => {
        const items = typeGroups[type];
        const available = items.filter(i => i.status === 'Available').length;
        
        html += `
            <div class="report-section">
                <h4>${type} (${items.length} total, ${available} available)</h4>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>Equipment Name</th>
                            <th>Location</th>
                            <th>Status</th>
                            <th>Serial Number</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        items.forEach(item => {
            html += `
                <tr>
                    <td>${item.name}</td>
                    <td>${item.location}</td>
                    <td><span class="status-badge status-${item.status.replace(' ', '-')}">${item.status}</span></td>
                    <td>${item.serialNumber || 'N/A'}</td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    });
    
    reportOutput.innerHTML = html;
}

// Generate Out of Service Report
async function generateOutOfServiceReport() {
    const equipment = await getAllEquipment();
    const reportOutput = document.getElementById('reportOutput');
    
    const outOfService = equipment.filter(item => item.status === 'Out of Service');
    const maintenance = equipment.filter(item => item.status === 'Maintenance');
    
    let html = `
        <div class="report-header">
            <h3>Out of Service Report</h3>
            <p class="report-date">Generated: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="report-summary">
            <h4>Critical Status Overview</h4>
            <div class="summary-grid">
                <div class="summary-item">
                    <div class="label">Out of Service</div>
                    <div class="value" style="color: #e74c3c;">${outOfService.length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">In Maintenance</div>
                    <div class="value" style="color: #f39c12;">${maintenance.length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Total Unavailable</div>
                    <div class="value">${outOfService.length + maintenance.length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">% of Fleet</div>
                    <div class="value">${((outOfService.length + maintenance.length) / equipment.length * 100).toFixed(1)}%</div>
                </div>
            </div>
        </div>
    `;
    
    if (outOfService.length > 0) {
        html += `
            <div class="alert-box critical">
                <h5>Critical Alert</h5>
                <p>${outOfService.length} equipment item(s) are currently out of service and unavailable for use.</p>
            </div>
            
            <div class="report-section">
                <h4>Out of Service Equipment</h4>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>Equipment Name</th>
                            <th>Type</th>
                            <th>Location</th>
                            <th>Serial Number</th>
                            <th>Notes</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        outOfService.forEach(item => {
            html += `
                <tr>
                    <td><strong>${item.name}</strong></td>
                    <td>${item.type}</td>
                    <td>${item.location}</td>
                    <td>${item.serialNumber || 'N/A'}</td>
                    <td>${item.notes || 'No notes provided'}</td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    } else {
        html += `
            <div class="alert-box">
                <h5>Good News</h5>
                <p>No equipment is currently out of service.</p>
            </div>
        `;
    }
    
    reportOutput.innerHTML = html;
}

// Generate Compliance Report
async function generateComplianceReport() {
    const equipment = await getAllEquipment();
    const reportOutput = document.getElementById('reportOutput');
    
    const missingSerialNumbers = equipment.filter(item => !item.serialNumber || item.serialNumber.trim() === '');
    const outOfService = equipment.filter(item => item.status === 'Out of Service');
    const maintenance = equipment.filter(item => item.status === 'Maintenance');
    const available = equipment.filter(item => item.status === 'Available');
    
    const complianceScore = ((equipment.length - missingSerialNumbers.length - outOfService.length) / equipment.length * 100).toFixed(1);
    
    let html = `
        <div class="report-header">
            <h3>Compliance & Readiness Report</h3>
            <p class="report-date">Generated: ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="report-summary">
            <h4>Compliance Score: ${complianceScore}%</h4>
            <div class="summary-grid">
                <div class="summary-item">
                    <div class="label">Total Equipment</div>
                    <div class="value">${equipment.length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Operational Ready</div>
                    <div class="value" style="color: #2ecc71;">${available.length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Missing Serial Numbers</div>
                    <div class="value" style="color: #e74c3c;">${missingSerialNumbers.length}</div>
                </div>
                <div class="summary-item">
                    <div class="label">Needs Attention</div>
                    <div class="value" style="color: #f39c12;">${outOfService.length + maintenance.length}</div>
                </div>
            </div>
        </div>
    `;
    
    if (missingSerialNumbers.length > 0) {
        html += `
            <div class="alert-box">
                <h5>Documentation Issues</h5>
                <p>${missingSerialNumbers.length} equipment item(s) are missing serial numbers. This may affect compliance and tracking.</p>
            </div>
            
            <div class="report-section">
                <h4>Equipment Missing Serial Numbers</h4>
                <table class="report-table">
                    <thead>
                        <tr>
                            <th>Equipment Name</th>
                            <th>Type</th>
                            <th>Location</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        missingSerialNumbers.forEach(item => {
            html += `
                <tr>
                    <td>${item.name}</td>
                    <td>${item.type}</td>
                    <td>${item.location}</td>
                    <td><span class="status-badge status-${item.status.replace(' ', '-')}">${item.status}</span></td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    }
    
    html += `
        <div class="report-section">
            <h4>Readiness Summary</h4>
            <table class="report-table">
                <thead>
                    <tr>
                        <th>Category</th>
                        <th>Count</th>
                        <th>Percentage</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Available for Use</td>
                        <td>${available.length}</td>
                        <td>${(available.length / equipment.length * 100).toFixed(1)}%</td>
                        <td><span class="status-badge status-Available">Ready</span></td>
                    </tr>
                    <tr>
                        <td>In Maintenance</td>
                        <td>${maintenance.length}</td>
                        <td>${(maintenance.length / equipment.length * 100).toFixed(1)}%</td>
                        <td><span class="status-badge status-Maintenance">Scheduled</span></td>
                    </tr>
                    <tr>
                        <td>Out of Service</td>
                        <td>${outOfService.length}</td>
                        <td>${(outOfService.length / equipment.length * 100).toFixed(1)}%</td>
                        <td><span class="status-badge status-Out-of-Service">Critical</span></td>
                    </tr>
                </tbody>
            </table>
        </div>
    `;
    
    reportOutput.innerHTML = html;
}

// Export to CSV
async function exportToCSV() {
    const equipment = await getAllEquipment();
    
    if (equipment.length === 0) {
        alert('No equipment data to export');
        return;
    }
    
    let csv = 'Equipment Name,Type,Location,Status,Serial Number,Notes,Added Date,Last Updated\n';
    
    equipment.forEach(item => {
        const row = [
            item.name,
            item.type,
            item.location,
            item.status,
            item.serialNumber || '',
            (item.notes || '').replace(/,/g, ';'),
            new Date(item.timestamp).toLocaleDateString(),
            new Date(item.lastUpdated).toLocaleDateString()
        ];
        csv += row.map(field => `"${field}"`).join(',') + '\n';
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fire-dept-equipment-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

// Print Report
function printReport() {
    openPrintableReport('Fire Dept Equipment Report');
}

// Export to PDF (only the report area)
function exportToPDF() {
    openPrintableReport('Fire Dept Equipment Report');
}

// Helper: open a clean window with just the current report and trigger print
function openPrintableReport(title) {
    const reportOutput = document.getElementById('reportOutput');
    const content = reportOutput ? reportOutput.innerHTML.trim() : '';
    const hasReport = content && !content.includes('report-placeholder');
    
    if (!hasReport) {
        alert('Please generate a report before printing or exporting.');
        return;
    }
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        alert('Popup blocked. Please allow popups for this site to print/export.');
        return;
    }
    
    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>${title}</title>
            <link rel="stylesheet" href="styles.css">
            <style>
                body {
                    background: white;
                    padding: 20px;
                }
                .report-output {
                    border: none;
                    box-shadow: none;
                    min-height: auto;
                }
                .print-controls {
                    display: flex;
                    gap: 10px;
                    margin-bottom: 15px;
                }
                .print-controls button {
                    padding: 10px 14px;
                    border: 1px solid #ccc;
                    border-radius: 6px;
                    background: #f0f0f0;
                    cursor: pointer;
                    font-weight: 600;
                }
                .print-controls button:hover {
                    background: #e6e6e6;
                }
                @media print {
                    .print-controls {
                        display: none;
                    }
                    body {
                        padding: 0;
                    }
                }
            </style>
        </head>
        <body>
            <div class="print-controls">
                <button onclick="window.print()">Download as PDF</button>
                <button onclick="window.close()">Close</button>
            </div>
            <div class="report-output">
                ${content}
            </div>
            <script>
                window.addEventListener('load', function() {
                    // Auto-open print dialog so the user can save as PDF
                    window.print();
                });
            <\\/script>
        </body>
        </html>
    `);
    printWindow.document.close();
}

// ==================== BULK IMPORT (CSV) ====================

function splitCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++; // skip escaped quote
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            result.push(current);
            current = '';
        } else {
            current += ch;
        }
    }
    
    result.push(current);
    return result;
}

function parseCSVText(text) {
    const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
    if (!lines.length) return { headers: [], rows: [] };
    
    const headers = splitCSVLine(lines.shift()).map(h => h.trim().toLowerCase());
    const rows = lines.map(line => splitCSVLine(line));
    return { headers, rows };
}

function findHeaderIndex(headers, aliases) {
    for (const alias of aliases) {
        const idx = headers.indexOf(alias);
        if (idx !== -1) return idx;
    }
    return -1;
}

function normalizeStatus(value) {
    const clean = (value || '').trim().toLowerCase();
    const match = VALID_STATUSES.find(s => s.toLowerCase() === clean);
    return match || null;
}

async function handleImportClick() {
    const fileInput = document.getElementById('importFile');
    const file = fileInput.files[0];
    
    if (!file) {
        alert('Please choose a CSV file to import.');
        return;
    }
    
    try {
        const text = await file.text();
        const { headers, rows } = parseCSVText(text);
        
        if (!headers.length) {
            alert('The selected file appears to be empty.');
            return;
        }
        
        // Map expected headers (allowing common variations)
        const headerMap = {
            name: findHeaderIndex(headers, ['equipment name', 'name']),
            type: findHeaderIndex(headers, ['type']),
            location: findHeaderIndex(headers, ['location', 'station']),
            status: findHeaderIndex(headers, ['status']),
            serialNumber: findHeaderIndex(headers, ['serial number', 'serial', 'sn']),
            notes: findHeaderIndex(headers, ['notes', 'note'])
        };
        
        const missingRequired = ['name', 'type', 'location', 'status'].filter(key => headerMap[key] === -1);
        if (missingRequired.length) {
            alert(`Missing required columns: ${missingRequired.join(', ')}`);
            return;
        }
        
        let imported = 0;
        let skipped = 0;
        const errors = [];
        
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            
            const getVal = (key) => {
                const idx = headerMap[key];
                if (idx === -1) return '';
                return (row[idx] || '').trim();
            };
            
            const status = normalizeStatus(getVal('status'));
            if (!status) {
                skipped++;
                errors.push(`Row ${i + 2}: invalid status`);
                continue;
            }
            
            const equipment = {
                name: getVal('name'),
                type: getVal('type'),
                location: getVal('location'),
                status,
                serialNumber: getVal('serialNumber'),
                notes: getVal('notes')
            };
            
            // Basic required checks
            if (!equipment.name || !equipment.type || !equipment.location) {
                skipped++;
                errors.push(`Row ${i + 2}: missing required fields`);
                continue;
            }
            
            try {
                await addEquipment(equipment);
                imported++;
            } catch (e) {
                skipped++;
                errors.push(`Row ${i + 2}: ${e.message || 'failed to save'}`);
            }
        }
        
        loadEquipment();
        
        let message = `Import completed. Added ${imported} item(s).`;
        if (skipped) {
            message += ` Skipped ${skipped} row(s).`;
        }
        alert(message);
        
        if (errors.length) {
            console.warn('Import warnings:', errors);
        }
    } catch (err) {
        console.error('Import failed:', err);
        alert('Failed to import file. Please ensure it is a valid CSV exported from Excel.');
    } finally {
        // Reset the file input so the same file can be re-selected if needed
        fileInput.value = '';
    }
}

function downloadTemplateCSV() {
    const csv = [
        'Equipment Name,Type,Location,Status,Serial Number,Notes',
        'Engine 1,Vehicle,Station 1,Available,ENG-001,Frontline pumper',
        'Ladder 2,Vehicle,Station 2,Maintenance,LAD-002,Aerial inspection scheduled',
        'Rescue Saw,Tool,Station 1,In Use,RS-010,On truck E1',
        'SCBA Pack 5,Breathing Apparatus,Station 3,Available,SCBA-005,Full cylinder',
        'Spare Hose 2,Hose,Station 2,Out of Service,HOSE-102,Coupling damaged'
    ].join('\r\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'equipment-import-template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}
