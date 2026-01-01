// DOM Elements - Auth
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const authMessage = document.getElementById('authMessage');

// DOM Elements - Dashboard
const userDisplay = document.getElementById('userDisplay');
const logoutBtn = document.getElementById('logoutBtn');


// Chat Elements
const chatContainer = document.getElementById('chatContainer');
const chatForm = document.getElementById('chatForm');
const messageInput = document.getElementById('messageInput');



// Notice Elements
const noticesList = document.getElementById('noticesList');
const inlineNoticeForm = document.getElementById('inlineNoticeForm');
const noticeTitle = document.getElementById('noticeTitle');
const noticeContent = document.getElementById('noticeContent');
const noticeFile = document.getElementById('noticeFile');

// State
let currentUser = null;
let currentUserData = null; // Store full profile data
let userRole = null; // 'teacher' or 'student'
let isLogin = true; // Initial state for auth form

function getCurrentUserName() {
    if (currentUserData && currentUserData.name) return currentUserData.name;
    if (currentUser && currentUser.displayName) return currentUser.displayName;
    return 'User';
}

function toggleAuth(showLogin) {
    isLogin = showLogin;
    const subTitle = document.querySelector('.text-muted');
    if (isLogin) {
        loginForm.classList.remove('d-none');
        registerForm.classList.add('d-none');
        if (formTitle) formTitle.textContent = 'Login'; // NOTE: auth.html uses static h2, might change if we want
        if (subTitle) subTitle.textContent = 'Welcome back!';
        if (authContainer) authContainer.style.borderTop = '5px solid #0d6efd';

        // Manage Required Attributes
        if (document.getElementById('loginEmail')) document.getElementById('loginEmail').setAttribute('required', '');
        if (document.getElementById('loginPassword')) document.getElementById('loginPassword').setAttribute('required', '');
        document.querySelectorAll('#registerForm input[required]').forEach(el => el.removeAttribute('required'));
        document.querySelectorAll('#loginForm input').forEach(el => el.setAttribute('required', ''));

    } else {
        loginForm.classList.add('d-none');
        registerForm.classList.remove('d-none');
        if (formTitle) formTitle.textContent = 'Register';
        if (subTitle) subTitle.textContent = 'Create an account';
        if (authContainer) authContainer.style.borderTop = '5px solid #198754';

        document.querySelectorAll('#loginForm input[required]').forEach(el => el.removeAttribute('required'));
        // Re-add required to register inputs manually or smartly
        document.getElementById('regName').setAttribute('required', '');
        document.getElementById('regEmail').setAttribute('required', '');
        document.getElementById('regPassword').setAttribute('required', '');
    }
}


// ==========================================
// AUTHENTICATION LOGIC
// ==========================================

// Register
// Register
if (registerForm) {
    // Toggle Course Name Input based on Role
    const roleInputs = document.querySelectorAll('input[name="role"]');
    const courseContainer = document.getElementById('regCourseNameContainer');

    roleInputs.forEach(input => {
        input.addEventListener('change', (e) => {
            if (e.target.value === 'teacher') {
                courseContainer.classList.remove('d-none');
                document.getElementById('regCourseName').required = true;
            } else {
                courseContainer.classList.add('d-none');
                document.getElementById('regCourseName').required = false;
            }
        });
    });


    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('regName').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        const role = document.querySelector('input[name="role"]:checked').value;
        const courseName = document.getElementById('regCourseName').value.trim();


        // Validation


        try {
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            const user = userCredential.user;

            const profileData = {
                name: name,
                email: email,
                role: role,
                courseName: (role === 'teacher') ? courseName : null,
                createdAt: new Date().toISOString() // Use string for local storage safety
            };

            // 1. Save to LocalStorage (Critical First Step - Fail Safe)
            // Use UID-namespaced key to avoid collisions
            try {
                const storageKey = `userProfile_${user.uid}`;
                localStorage.setItem(storageKey, JSON.stringify(profileData));
                console.log(`Profile saved to LocalStorage [${storageKey}]`);
            } catch (e) {
                console.error("LocalStorage Save Failed:", e);
            }

            // 2. Save user profile to Firestore (Might fail due to permissions)
            try {
                await db.collection('users').doc(user.uid).set({
                    ...profileData,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (firestoreError) {
                console.error("Firestore Write Failed:", firestoreError);
                // Continue! We have LocalStorage.
            }

            // 3. Update display name
            await user.updateProfile({ displayName: name });

            // Redirect
            window.location.href = 'dashboard.html';
        } catch (error) {
            console.error("Registration Error:", error);
            alert("Registration Failed: " + error.message);
            showAuthError(error.message);
        }
    });
}

// Login
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;

        try {
            // We don't have the full profile on login yet, but loadUserProfile will fetch it.
            // OPTIONAL: We could fetch it here and wait, but dashboard does it.
            // Let's rely on dashboard logic but maybe clear old cache
            localStorage.removeItem('userProfile');

            await auth.signInWithEmailAndPassword(email, password);
            window.location.href = 'dashboard.html';
        } catch (error) {
            showAuthError(error.message);
        }
    });
}

// Logout
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        auth.signOut().then(() => {
            window.location.href = 'index.html';
        });
    });
}

// Toggle Auth Screens
const showRegisterBtn = document.getElementById('showRegister');
const showLoginBtn = document.getElementById('showLogin');

if (showRegisterBtn) {
    showRegisterBtn.addEventListener('click', (e) => {
        e.preventDefault();
        toggleAuth(false);
    });
}

if (showLoginBtn) {
    showLoginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        toggleAuth(true);
    });
}

function showAuthError(msg) {
    if (authMessage) authMessage.textContent = msg;
    console.error(msg);
}

// ==========================================
// DASHBOARD LOGIC
// ==========================================

// Auth State Listener
auth.onAuthStateChanged(async (user) => {
    if (user) {
        currentUser = user;

        // If we are on init page, go to dashboard
        if (window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/')) {
            window.location.href = 'dashboard.html';
            return;
        }

        // If we are on auth page, go to dashboard
        if (window.location.pathname.endsWith('auth.html')) {
            window.location.href = 'dashboard.html';
            return;
        }

        // Load User Role if on Dashboard
        if (window.location.pathname.endsWith('dashboard.html')) {
            loadUserProfile(user.uid);
        }

    } else {
        // No user is signed in.
        if (window.location.pathname.endsWith('dashboard.html')) {
            window.location.href = 'auth.html';
        }
    }
});

async function loadUserProfile(uid, retryCount = 0) {
    const storageKey = `userProfile_${uid}`;
    console.log(`Loading profile for ${uid}. Checking Key: ${storageKey}`);

    try {
        // Try Firestore first
        const doc = await db.collection('users').doc(uid).get();
        if (doc.exists) {
            const data = doc.data();
            console.log("Profile loaded from Firestore:", data);
            localStorage.setItem(storageKey, JSON.stringify(data)); // Sync
            applyUserProfile(data);
            return;
        }
        console.warn("Profile missing in Firestore.");
    } catch (error) {
        console.error("Error fetching user profile from Firestore:", error);
    }

    // Fallback to LocalStorage
    console.log("Attempting LocalStorage fallback...");
    const cachedProfile = localStorage.getItem(storageKey);
    if (cachedProfile) {
        try {
            const data = JSON.parse(cachedProfile);
            console.log("Profile loaded from LocalStorage:", data);
            applyUserProfile(data);
            return;
        } catch (parseErr) {
            console.error("Error parsing LocalStorage data:", parseErr);
        }
    } else {
        console.error(`No profile found in LocalStorage for key: ${storageKey}`);
        // DEBUG: dump all keys
        for (let i = 0; i < localStorage.length; i++) {
            console.log(`LS Key: ${localStorage.key(i)}`);
        }
    }

    // If we're here, we failed.
    if (retryCount < 3) {
        console.log(`Retrying profile load (${retryCount + 1}/3)...`);
        setTimeout(() => loadUserProfile(uid, retryCount + 1), 1000);
    } else {
        userDisplay.textContent = `Hello, ${currentUser.displayName || currentUser.email}`;
        alert("Warning: User profile not found. Some features (like adding notices) might be limited.");
        // Initialize features anyway so chat/notices still work
        initDashboardFeatures();
    }
}

function applyUserProfile(data) {
    currentUserData = data;
    userRole = data.role;
    if (userDisplay) userDisplay.textContent = `Hello, ${data.name} (${data.role})`;

    // Remove Debug if successful
    const debugEl = document.getElementById('debugParams');
    if (debugEl) debugEl.style.display = 'none';

    setupUIForRole(userRole);
    initDashboardFeatures();
}

function setupUIForRole(role) {
    const composer = document.getElementById('teacherNoticeComposer');

    if (role === 'teacher') {
        if (composer) {
            composer.classList.remove('d-none');
            console.log("Teacher role detected: Showing Inline Composer");
        }
    } else {
        if (composer) composer.classList.add('d-none');
    }

    // DEBUG PANEL
    const debugDiv = document.createElement('div');
    debugDiv.style.position = 'fixed';
    debugDiv.style.bottom = '10px';
    debugDiv.style.right = '10px';
    debugDiv.style.background = 'rgba(0,0,0,0.7)';
    debugDiv.style.color = 'white';
    debugDiv.style.padding = '5px';
    debugDiv.style.fontSize = '10px';
    debugDiv.style.zIndex = '9999';
    debugDiv.innerHTML = `Role: ${role} | Name: ${getCurrentUserName()} | UID: ${currentUser ? currentUser.uid.substring(0, 5) : 'N/A'}`;
    document.body.appendChild(debugDiv);
}


function initDashboardFeatures() {
    initChat();
    initNotices();
}

// ==========================================
// FEATURE: CHAT
// ==========================================

function initChat() {
    let firstLoad = true;

    // Add loading spinner initially
    chatContainer.innerHTML = `
        <div id="chatLoading" class="text-center mt-5">
            <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Loading...</span>
            </div>
            <p class="text-muted mt-2">Loading conversation...</p>
        </div>`;

    // Load messages
    db.collection('messages').orderBy('createdAt', 'asc').onSnapshot((snapshot) => {
        const loadingEl = document.getElementById('chatLoading');
        if (loadingEl) loadingEl.remove();

        const noMsgEl = document.getElementById('chatNoMessages');

        if (snapshot.empty) {
            if (!noMsgEl && chatContainer.children.length === 0) {
                chatContainer.innerHTML = '<div id="chatNoMessages" class="text-center text-muted mt-5">No messages yet. Start the conversation!</div>';
            }
            return;
        } else {
            if (noMsgEl) noMsgEl.remove();
        }

        // Smart Render: Only append NEW messages
        // accurate scroll tracking
        const wasAtBottom = chatContainer.scrollHeight - chatContainer.scrollTop === chatContainer.clientHeight;

        snapshot.forEach((doc) => {
            // Check if message already exists
            if (document.getElementById(`msg-${doc.id}`)) {
                return; // Skip existing
            }

            const msg = doc.data();
            const isMe = currentUser && msg.uid === currentUser.uid;

            const wrapper = document.createElement('div');
            wrapper.id = `msg-${doc.id}`; // Add ID for tracking
            wrapper.className = `message-wrapper ${isMe ? 'wrapper-sent' : 'wrapper-received'} fade-in`; // Add fade-in animation

            const div = document.createElement('div');
            div.className = `message-bubble ${isMe ? 'message-sent' : 'message-received'}`;
            // Escape HTML to prevent XSS
            const safeText = msg.text ? msg.text.replace(/</g, "&lt;").replace(/>/g, "&gt;") : '';
            div.innerHTML = `<div>${safeText}</div>`;

            const meta = document.createElement('div');
            meta.className = 'message-meta-outside';
            // Fallback for missing name
            const displayName = msg.userName || 'Anonymous';
            meta.innerHTML = `<small class="text-secondary">Sent by: <strong>${displayName}</strong></small> <span class="text-muted ms-1" style="font-size:0.75em">${formatDate(msg.createdAt)}</span>`;

            wrapper.appendChild(div);
            wrapper.appendChild(meta);
            chatContainer.appendChild(wrapper);
        });

        // Auto-scroll on first load or if user was already at bottom
        if (firstLoad || wasAtBottom) {
            chatContainer.scrollTop = chatContainer.scrollHeight;
        }
        firstLoad = false;

    }, (error) => {
        console.error("Chat Error:", error);
        chatContainer.innerHTML = `<div class="alert alert-danger m-3">Error loading chat: ${error.message}<br><small>If you see "Missing or insufficient permissions", check your Firestore Rules.</small></div>`;
    });

    // Send Message
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = messageInput.value.trim();
        if (!text) return;

        // Optimistic UI: Clear input immediately
        messageInput.value = '';
        messageInput.focus();

        try {
            await db.collection('messages').add({
                text: text,
                uid: currentUser.uid,
                userName: getCurrentUserName(),
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            // Success! The snapshot listener will handle the display.
        } catch (error) {
            console.error("Error sending message:", error);
            alert("Failed to send message: " + error.message);
            // Optional: Restore input if failed
            messageInput.value = text;
        }
    });
}


// ==========================================
// FEATURE: NOTICES
// ==========================================

function initNotices() {
    // Load Notices
    db.collection('notices').orderBy('createdAt', 'desc').onSnapshot((snapshot) => {
        noticesList.innerHTML = '';
        if (snapshot.empty) {
            noticesList.innerHTML = '<p class="text-center text-muted">No notices posted.</p>';
        }

        snapshot.forEach(doc => {
            const notice = doc.data();
            const noticeId = doc.id;
            const replies = notice.replies || [];

            const div = document.createElement('div');
            div.className = 'notice-item shadow-sm mb-4 p-3 border rounded bg-white';

            // Author Info Line
            const noticeAuthor = notice.author || 'Anonymous';
            const authorInfo = notice.courseName
                ? `${noticeAuthor} • <span class="badge bg-primary bg-opacity-10 text-primary">${notice.courseName}</span>`
                : noticeAuthor;

            // Build Replies HTML
            let repliesHtml = '';
            if (replies.length > 0) {
                repliesHtml = '<div class="mt-3 ps-3 border-start border-3 border-light"><h6 class="text-secondary small fw-bold">Replies</h6>';
                replies.forEach(reply => {
                    repliesHtml += `
                        <div class="mb-2">
                            <span class="fw-bold small text-dark">${reply.author}</span>
                            <span class="text-muted smaller ms-2" style="font-size: 0.8em;">${formatDate(reply.createdAt)}</span>
                            <p class="mb-0 small text-secondary">${reply.content}</p>
                        </div>
                    `;
                });
                repliesHtml += '</div>';
            }

            // Reply Form HTML - TEACHER ONLY
            let replyFormHtml = '';
            if (userRole === 'teacher') {
                replyFormHtml = `
                    <div class="mt-3 pt-2 border-top">
                        <form onsubmit="sendReply(event, '${noticeId}')" class="d-flex gap-2">
                            <input type="text" class="form-control form-control-sm" placeholder="Write a reply..." required>
                            <button type="submit" class="btn btn-sm btn-outline-primary">Reply</button>
                        </form>
                    </div>
                `;
            }

            div.innerHTML = `
                <h5 class="fw-bold text-primary mb-1">${notice.title}</h5>
                <p class="text-muted small mb-3">Posted by ${authorInfo} on ${formatDate(notice.createdAt, true)}</p>
                <div class="mb-3">${notice.content}</div>
                ${notice.fileData ? `
                    <div class="mb-3 p-2 border rounded bg-light d-flex align-items-center">
                        <i class="bi bi-file-earmark-pdf-fill text-danger fs-3 me-3"></i>
                        <div class="flex-grow-1">
                            <div class="fw-bold small">${notice.fileName || 'Document.pdf'}</div>
                            <div class="text-muted" style="font-size: 0.75rem;">PDF Attachment</div>
                        </div>
                        <a href="${notice.fileData}" download="${notice.fileName || 'document.pdf'}" class="btn btn-sm btn-primary">
                            <i class="bi bi-download me-1"></i> Download
                        </a>
                    </div>` : ''}
                ${repliesHtml}
                ${replyFormHtml}
            `;
            noticesList.appendChild(div);
        });
    }, (error) => {
        console.error("Notices Error:", error);
        noticesList.innerHTML = `<div class="alert alert-danger">Error loading notices: ${error.message}</div>`;
    });

    // Post Notice (Teacher) - Inline Form
    if (inlineNoticeForm) {
        inlineNoticeForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            // SECURITY CHECK
            if (userRole !== 'teacher') {
                alert("Unauthorized: Only teachers can post notices.");
                return;
            }

            // Fallback: If name is "User", try to reload profile once before posting
            if (getCurrentUserName() === 'User') {
                console.log("Name is generic, attempting to reload profile...");
                await loadUserProfile(currentUser.uid);
            }

            // Double check name
            if (getCurrentUserName() === 'User') {
                if (!confirm("Your name is showing as 'User'. Do you want to post anyway?")) {
                    return;
                }
            }

            const title = noticeTitle.value;
            const content = noticeContent.value;
            const file = noticeFile.files[0];

            let fileData = null;
            let fileName = null;

            if (file) {
                if (file.size > 0.5 * 1024 * 1024) { // 0.5MB limit
                    alert("File is too large. Max 0.5MB allowed to prevent database issues.");
                    return;
                }
                try {
                    fileData = await readFileAsBase64(file);
                    fileName = file.name;
                } catch (err) {
                    console.error("Error reading file", err);
                    alert("Error processing file.");
                    return;
                }
            }

            try {
                await db.collection('notices').add({
                    title: title,
                    content: content,
                    author: getCurrentUserName(),
                    courseName: currentUserData ? currentUserData.courseName : null,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    fileData: fileData,
                    fileName: fileName
                });

                // Clear form
                inlineNoticeForm.reset();
                alert("Notice Posted Successfully!");
            } catch (e) {
                console.error(e);
                alert('Error posting notice: ' + e.message);
            }
        });
    }
}

// Helper to handle both Firebase Timestamps and ISO Strings (for Mock mode)
function formatDate(timestamp, dateOnly = false) {
    if (!timestamp) return 'Just now';
    let date;

    // Check if it's a Firebase Timestamp (has toDate method)
    if (timestamp && typeof timestamp.toDate === 'function') {
        date = timestamp.toDate();
    } else {
        // Assume it's a string or Date object
        date = new Date(timestamp);
    }

    // Check for invalid date
    if (isNaN(date.getTime())) return 'Unknown Date';

    if (dateOnly) {
        return date.toLocaleDateString();
    }
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
        reader.readAsDataURL(file);
    });
}

// Global function for Reply submission (needs to be global to be called from inline HTML)
window.sendReply = async function (event, noticeId) {
    event.preventDefault();
    const input = event.target.querySelector('input');
    const content = input.value.trim();
    if (!content) return;

    try {
        // We need to fetch the existing document first to get current replies
        // In a real optimized Firestore app, we would use 'arrayUnion', 
        // but for compatibility with our Mock Mode (which does simple merges), we read-modify-write.

        const docRef = db.collection('notices').doc(noticeId);
        const doc = await docRef.get();
        if (doc.exists) {
            const data = doc.data();
            const replies = data.replies || [];

            replies.push({
                author: getCurrentUserName(),
                content: content,
                createdAt: new Date().toISOString() // Use ISO string for simplicity in array
            });

            await docRef.set({ replies: replies }, { merge: true });
            // Input clears automatically on re-render, but visual feedback is good
            input.value = '';
        }
    } catch (e) {
        console.error("Error sending reply:", e);
        alert("Failed to send reply.");
    }
};

// Removed old calculateAttendanceStats in favor of calculateCourseAttendanceStats inside logic

