// Wait until HTML is parsed (guaranteed by `defer`, but good practice)
document.addEventListener('DOMContentLoaded', () => {

    /* =================================================
       1. MOBILE NAVIGATION TOGGLE
       ================================================= */
    const menuToggle = document.querySelector('.menu-toggle');
    const nav = document.querySelector('#primary-navigation');

    if (menuToggle && nav) {
        menuToggle.addEventListener('click', () => {
            const isExpanded = menuToggle.getAttribute('aria-expanded') === 'true';
            menuToggle.setAttribute('aria-expanded', String(!isExpanded));
            nav.classList.toggle('active');
        });
    }

    /* =================================================
       2. LIVE ONLINE / OFFLINE CONNECTION DETECTOR
       ================================================= */
    const networkStatus = document.querySelector('#network-status');
    const statusText = document.querySelector('#network-status .status-text');

    function updateNetworkStatus() {
        if (!networkStatus || !statusText) return;

        if (navigator.onLine) {
            networkStatus.classList.remove('offline');
            networkStatus.classList.add('online');
            statusText.textContent = 'Online • Ready to Download';
        } else {
            networkStatus.classList.remove('online');
            networkStatus.classList.add('offline');
            statusText.textContent = 'Offline Mode • Viewing Saved Modules';
        }
    }

    // Check immediately on load, then listen for connection changes
    updateNetworkStatus();
    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);

    /* =================================================
       3. DYNAMIC SEARCH & SUBJECT FILTERING
       ================================================= */
    const searchForm = document.querySelector('.repository-controls');
    const searchInput = document.querySelector('#module-search');
    const subjectFilter = document.querySelector('#subject-filter');
    const moduleGrid = document.querySelector('.module-grid');
    const moduleCards = document.querySelectorAll('.module-card');

    // Map visible badge text to <select> option values
    const subjectMap = {
        'Mathematics': 'math',
        'Science & Agriculture': 'science',
        'English & Literacy': 'literacy',
        'Digital Literacy': 'ict'
    };

    // Create a reusable "No results" message
    const noResultsMsg = document.createElement('p');
    noResultsMsg.className = 'empty-state';
    noResultsMsg.textContent = 'No learning modules match your search.';
    noResultsMsg.hidden = true;
    if (moduleGrid) moduleGrid.appendChild(noResultsMsg);

    function filterModules() {
        const query = searchInput.value.trim().toLowerCase();
        const selectedSubject = subjectFilter.value;
        let visibleCount = 0;

        moduleCards.forEach(card => {
            // Grab text from the card's title, description, and subject tag
            const title = card.querySelector('h3').textContent.toLowerCase();
            const description = card.querySelector('p').textContent.toLowerCase();
            const subjectLabel = card.querySelector('.tag-subject').textContent.trim();
            const cardSubjectKey = subjectMap[subjectLabel] || '';

            // Check if card matches BOTH the search query AND the dropdown filter
            const matchesSearch = title.includes(query) || description.includes(query) || subjectLabel.toLowerCase().includes(query);
            const matchesSubject = (selectedSubject === 'all') || (cardSubjectKey === selectedSubject);

            if (matchesSearch && matchesSubject) {
                card.style.display = ''; // Show card
                visibleCount++;
            } else {
                card.style.display = 'none'; // Hide card
            }
        });

        // Show message if 0 cards matched
        noResultsMsg.hidden = visibleCount > 0;
    }

    if (searchForm) {
        // Prevent page reload if user presses Enter inside the search box
        searchForm.addEventListener('submit', (e) => e.preventDefault());
    }
    if (searchInput && subjectFilter) {
        searchInput.addEventListener('input', filterModules);   // Runs on every keystroke
        subjectFilter.addEventListener('change', filterModules); // Runs when dropdown changes
    }

    /* =================================================
       4. SAVE OFFLINE & STORAGE MANAGER (localStorage)
       ================================================= */
    const STORAGE_KEY = 'edureach_saved_modules';
    const MAX_STORAGE_MB = 100; // Visual quota for the progress bar

    const downloadButtons = document.querySelectorAll('.btn-download');
    const storageMeter = document.querySelector('#storage-meter');
    const storageText = document.querySelector('#storage-text');
    const savedListContainer = document.querySelector('#saved-modules-list');
    const clearCacheBtn = document.querySelector('#clear-cache-btn');
    const syncProgressBtn = document.querySelector('#sync-progress-btn');

    // Load previously saved module IDs from browser storage
    function getSavedModules() {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    }

    function saveModulesList(list) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    }

    function renderOfflineLibrary() {
        const savedIds = getSavedModules();
        let totalMB = 0;

        // Clear current list safely
        savedListContainer.innerHTML = '';

        // Update each module card's button state
        downloadButtons.forEach(btn => {
            const id = btn.dataset.id;
            const isSaved = savedIds.includes(id);

            btn.setAttribute('aria-pressed', String(isSaved));
            btn.textContent = isSaved ? 'Saved Offline ✓' : 'Save Offline';
            btn.classList.toggle('saved', isSaved);
        });

        if (savedIds.length === 0) {
            const emptyMsg = document.createElement('p');
            emptyMsg.className = 'empty-state';
            emptyMsg.innerHTML = 'No modules saved yet. Click <strong>Save Offline</strong> on any module above while connected.';
            savedListContainer.appendChild(emptyMsg);
        } else {
            const ul = document.createElement('ul');
            ul.className = 'saved-items-ul';

            savedIds.forEach(id => {
                const card = document.querySelector(`.module-card[data-module-id="${id}"]`);
                if (!card) return;

                const title = card.querySelector('h3').textContent;
                const sizeMB = parseFloat(card.dataset.sizeMb) || 0;
                totalMB += sizeMB;

                const li = document.createElement('li');
                li.textContent = `${title} (${sizeMB.toFixed(1)} MB) `;

                // Allow removing a single module
                const removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.textContent = 'Remove';
                removeBtn.className = 'btn-remove-small';
                removeBtn.addEventListener('click', () => toggleSaveModule(id));

                li.appendChild(removeBtn);
                ul.appendChild(li);
            });

            savedListContainer.appendChild(ul);
        }

        // Update <progress> bar and text
        if (storageMeter && storageText) {
            storageMeter.max = MAX_STORAGE_MB;
            storageMeter.value = Math.min(totalMB, MAX_STORAGE_MB);
            storageText.textContent = `${totalMB.toFixed(1)} MB cached (${savedIds.length} module${savedIds.length === 1 ? '' : 's'} saved)`;
        }
    }

    function toggleSaveModule(moduleId) {
        let savedIds = getSavedModules();

        if (savedIds.includes(moduleId)) {
            // Remove from offline library
            savedIds = savedIds.filter(id => id !== moduleId);
        } else {
            // Prevent downloading new modules if completely offline
            if (!navigator.onLine) {
                alert('You are currently offline. Connect briefly to download new modules.');
                return;
            }
            savedIds.push(moduleId);
        }

        saveModulesList(savedIds);
        renderOfflineLibrary();
    }

    downloadButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            toggleSaveModule(btn.dataset.id);
        });
    });

    if (clearCacheBtn) {
        clearCacheBtn.addEventListener('click', () => {
            if (getSavedModules().length === 0) return;
            localStorage.removeItem(STORAGE_KEY);
            renderOfflineLibrary();
        });
    }

    if (syncProgressBtn) {
        syncProgressBtn.addEventListener('click', () => {
            if (!navigator.onLine) {
                alert('Cannot sync right now—you are offline. Your quiz scores remain safely stored on this device.');
            } else {
                alert('All offline quiz progress has been synced!');
            }
        });
    }

    // Render saved library immediately on page load
    renderOfflineLibrary();

    /* =================================================
       5. OFFLINE MODULE REQUEST QUEUE (FORM HANDLING)
       ================================================= */
    const requestForm = document.querySelector('#module-request-form');
    const topicInput = document.querySelector('#topic-input');
    const gradeSelect = document.querySelector('#grade-select');

    if (requestForm) {
        requestForm.addEventListener('submit', (e) => {
            e.preventDefault(); // Stop page from refreshing

            const topic = topicInput.value.trim();
            const level = gradeSelect.value;
            if (!topic) return;

            if (navigator.onLine) {
                alert(`Request submitted for "${topic}" (${level}). Thank you!`);
            } else {
                // Save request locally until the student is back online
                const queued = JSON.parse(localStorage.getItem('edureach_queued_requests')) || [];
                queued.push({ topic, level, date: new Date().toISOString() });
                localStorage.setItem('edureach_queued_requests', JSON.stringify(queued));

                alert(`You are offline. Your request for "${topic}" has been queued and will send when connected.`);
            }

            requestForm.reset();
        });
    }

    /* =================================================
       6. PWA INSTALL BUTTON ("Add to Home Screen")
       ================================================= */
    let deferredPrompt;
    const installBtn = document.querySelector('#install-pwa-btn');

    window.addEventListener('beforeinstallprompt', (e) => {
        // Prevent the default mini-infobar on mobile
        e.preventDefault();
        deferredPrompt = e;
        if (installBtn) installBtn.hidden = false; // Show our custom Install App button
    });

    if (installBtn) {
        installBtn.addEventListener('click', async () => {
            if (!deferredPrompt) return;
            deferredPrompt.prompt();
            await deferredPrompt.userChoice;
            deferredPrompt = null;
            installBtn.hidden = true;
        });
    }
});