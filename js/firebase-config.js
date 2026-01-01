// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyDwSTA4ZVPgGH754nMitoqsHQ5BEb3aoKQ",
    authDomain: "classconnect-da05d.firebaseapp.com",
    projectId: "classconnect-da05d",
    storageBucket: "classconnect-da05d.firebasestorage.app",
    messagingSenderId: "592053289358",
    appId: "1:592053289358:web:2444b31a13a3033cd5e4df"
};

// Global variables for App access
let auth, db;

// 2. CHECK FOR VALID KEYS
const hasValidKeys = firebaseConfig.apiKey && firebaseConfig.apiKey !== "YOUR_API_KEY";

if (hasValidKeys && typeof firebase !== 'undefined') {
    // === REAL FIREBASE MODE ===
    console.log("Starting in REAL FIREBASE Mode...");
    firebase.initializeApp(firebaseConfig);
    auth = firebase.auth();
    db = firebase.firestore();

} else {
    // === MOCK / LOCALSTORAGE MODE ===
    console.warn("⚠️ Firebase keys not found. Starting in DEMO/MOCK Mode using LocalStorage.");
    showDemoModeBanner();

    // Mock Auth Object
    auth = {
        onAuthStateChanged: (callback) => {
            const userJson = localStorage.getItem('mock_user');
            if (userJson) {
                const user = JSON.parse(userJson);
                // Add mock methods
                user.updateProfile = async (updates) => {
                    user.displayName = updates.displayName;
                    localStorage.setItem('mock_user', JSON.stringify(user));
                };
                callback(user);
            } else {
                callback(null);
            }
        },
        signInWithEmailAndPassword: async (email, password) => {
            // Mock login: Accept any email/pass for now or check 'mock_users_db'
            // For simplicity, we just simulate a successful login if the user 'registers'
            // But to simulate real app, we check our mock db
            const users = JSON.parse(localStorage.getItem('mock_users_db') || '[]');
            const user = users.find(u => u.email === email && u.password === password);
            if (user) {
                const sessionUser = {
                    uid: user.uid,
                    email: user.email,
                    displayName: user.displayName,
                    photoURL: null
                };
                localStorage.setItem('mock_user', JSON.stringify(sessionUser));
                // Trigger auth listener manually if needed? 
                // The app usually reloads or the listener fires on storage event.
                // For simpler logic, we just resolve. The app.js reloads page anyway on login.
                return { user: sessionUser };
            } else {
                throw new Error("Invalid email or password (Mock)");
            }
        },
        createUserWithEmailAndPassword: async (email, password) => {
            const users = JSON.parse(localStorage.getItem('mock_users_db') || '[]');
            if (users.find(u => u.email === email)) throw new Error("Email already in use (Mock)");

            const newUser = {
                uid: 'user_' + Date.now(),
                email,
                password,
                displayName: '',
                createdAt: new Date().toISOString()
            };
            users.push(newUser);
            localStorage.setItem('mock_users_db', JSON.stringify(users));

            const sessionUser = { uid: newUser.uid, email, displayName: '' };
            localStorage.setItem('mock_user', JSON.stringify(sessionUser));

            return {
                user: {
                    ...sessionUser,
                    updateProfile: async (updates) => {
                        sessionUser.displayName = updates.displayName;
                        localStorage.setItem('mock_user', JSON.stringify(sessionUser));

                        // Update in db as well
                        const idx = users.findIndex(u => u.uid === newUser.uid);
                        if (idx > -1) {
                            users[idx].displayName = updates.displayName;
                            localStorage.setItem('mock_users_db', JSON.stringify(users));
                        }
                    }
                }
            };
        },
        signOut: async () => {
            localStorage.removeItem('mock_user');
        }
    };

    // Mock Firestore Object
    db = {
        collection: (collectionName) => {
            return {
                doc: (docId) => {
                    return {
                        set: async (data, options) => {
                            const dbData = getMockDb();
                            if (!dbData[collectionName]) dbData[collectionName] = {};

                            if (options && options.merge) {
                                dbData[collectionName][docId] = { ...dbData[collectionName][docId], ...data };
                            } else {
                                dbData[collectionName][docId] = data;
                            }
                            saveMockDb(dbData);
                        },
                        get: async () => {
                            const dbData = getMockDb();
                            const data = dbData[collectionName] ? dbData[collectionName][docId] : null;
                            return {
                                exists: !!data,
                                data: () => data,
                                id: docId
                            };
                        }
                    };
                },
                add: async (data) => {
                    const dbData = getMockDb();
                    if (!dbData[collectionName]) dbData[collectionName] = {};
                    const newId = 'doc_' + Date.now() + Math.random().toString(36).substr(2, 9);
                    dbData[collectionName][newId] = data;
                    saveMockDb(dbData);

                    // Dispatch event for real-time listeners
                    window.dispatchEvent(new Event('mock-storage-update'));
                    return { id: newId };
                },
                where: (field, op, value) => {
                    return {
                        get: async () => {
                            const dbData = getMockDb();
                            const col = dbData[collectionName] || {};
                            const results = [];
                            Object.keys(col).forEach(key => {
                                const item = col[key];
                                // Simple equality check for now
                                if (item[field] === value) {
                                    results.push({ id: key, data: () => item });
                                }
                            });
                            return {
                                forEach: (cb) => results.forEach(cb),
                                empty: results.length === 0
                            };
                        }
                    };
                },
                orderBy: (field, dir) => {
                    // For mock, we ignore sorting in query and just return all
                    // In a real mock we would sort.
                    return {
                        onSnapshot: (callback) => {
                            // Initial call
                            const getData = () => {
                                const dbData = getMockDb();
                                const col = dbData[collectionName] || {};
                                const docs = Object.keys(col).map(key => ({
                                    id: key,
                                    data: () => col[key]
                                }));
                                // Sort simple
                                docs.sort((a, b) => {
                                    const valA = a.data()[field];
                                    const valB = b.data()[field];
                                    // Handle Firestore Timestamps or dates
                                    // Assuming simple comparison
                                    if (valA < valB) return dir === 'asc' ? -1 : 1;
                                    if (valA > valB) return dir === 'asc' ? 1 : -1;
                                    return 0;
                                });

                                return {
                                    empty: docs.length === 0,
                                    forEach: (cb) => docs.forEach(cb)
                                };
                            };

                            callback(getData());

                            // Poll for changes or listen to event
                            const handler = () => callback(getData());
                            window.addEventListener('storage', handler); // Cross-tab
                            window.addEventListener('mock-storage-update', handler); // Same-tab

                            return () => { // Unsubscribe
                                window.removeEventListener('storage', handler);
                                window.removeEventListener('mock-storage-update', handler);
                            }
                        }
                    }
                },
                get: async () => {
                    // Mock fetching ALL docs in collection
                    const dbData = getMockDb();
                    const col = dbData[collectionName] || {};
                    const docs = Object.keys(col).map(key => ({
                        id: key,
                        data: () => col[key]
                    }));
                    return {
                        empty: docs.length === 0,
                        forEach: (cb) => docs.forEach(cb),
                        docs: docs
                    };
                }
            };
        },
        batch: () => {
            return {
                set: (ref, data, options) => {
                    // Hacky access to internal ref details would be needed, 
                    // but in the app logic, we called db.collection().doc() BEFORE passing to batch.
                    // The app code: batch.set(db.collection('attendance').doc(date), ...)
                    // My ref mock above didn't expose the path properly.
                    // I'll cheat: The app only uses batch for Attendance Save.
                    // I will execute the set immediately for this specific mock.
                    ref.set(data, options);
                },
                commit: async () => {
                    return true;
                }
            };
        }
    };

    // Polyfill Firestore Timestamp
    if (typeof firebase === 'undefined') {
        window.firebase = {};
    }
    if (!firebase.firestore) firebase.firestore = {};
    if (!firebase.firestore.FieldValue) firebase.firestore.FieldValue = {};
    firebase.firestore.FieldValue.serverTimestamp = () => new Date().toISOString();

}

// Storage Helpers
function getMockDb() {
    return JSON.parse(localStorage.getItem('mock_firestore_data') || '{}');
}
function saveMockDb(data) {
    localStorage.setItem('mock_firestore_data', JSON.stringify(data));
    window.dispatchEvent(new Event('mock-storage-update'));
}

function showDemoModeBanner() {
    const banner = document.createElement('div');
    banner.style.cssText = "background: #ffcc00; color: #000; text-align: center; padding: 5px; font-weight: bold; position: fixed; top: 0; width: 100%; z-index: 9999;";
    banner.innerHTML = "⚠️ Demo Mode: Running Offline with LocalStorage (No real Firebase)";
    document.body.prepend(banner);
    document.body.style.paddingTop = "30px";
}
