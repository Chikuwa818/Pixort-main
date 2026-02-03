
document.addEventListener('DOMContentLoaded', () => {
    console.log('Pixort - PHP Integration Active');

    const imageGrid = document.getElementById('image-grid');
    const resultCount = document.getElementById('result-count');
    const searchInput = document.querySelector('input[type="text"]');
    const detailView = document.getElementById('detail-view');

    let currentData = [];
    let currentDetailId = null;

    // --- Helper: XSS Prevention ---
    function escapeHtml(text) {
        if (!text) return '';
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // --- UX: Loading State ---
    function showLoading() {
        if (imageGrid) {
            imageGrid.innerHTML = `
                <div class="col-span-full flex flex-col items-center justify-center py-20 text-gray-400">
                    <svg class="animate-spin h-10 w-10 mb-4 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <p>読み込み中...</p>
                </div>
            `;
        }
    }

    // --- Data Loading (API) ---
    async function fetchImages() {
        showLoading(); // UX Improvement
        try {
            const response = await fetch('api/images.php');
            if (!response.ok) throw new Error('API Error');
            const data = await response.json();
            currentData = data;

            if (imageGrid) {
                filterData();
            }
        } catch (error) {
            console.error('Failed to load images:', error);
            if (imageGrid) {
                imageGrid.innerHTML = '<div class="col-span-full text-center py-10 text-red-500 bg-red-50 rounded-lg">データの読み込みに失敗しました。<br><span class="text-sm text-gray-500">APIサーバーを確認してください。</span></div>';
            }
        }
    }

    // --- Filtering Logic ---
    function filterData() {
        if (!currentData) return;
        const searchVal = document.getElementById('search-input').value.toLowerCase();
        const checkedStatus = Array.from(document.querySelectorAll('.filter-status:checked')).map(cb => cb.value);
        const checkedCategory = Array.from(document.querySelectorAll('.filter-category:checked')).map(cb => cb.value);
        const checkedBooks = Array.from(document.querySelectorAll('.filter-book:checked')).map(cb => cb.value);

        const filtered = currentData.filter(item => {
            const matchKeyword = !searchVal ||
                (item.title && item.title.toLowerCase().includes(searchVal)) ||
                (item.tags && item.tags.some(t => t.toLowerCase().includes(searchVal))) ||
                (item.book && item.book.toLowerCase().includes(searchVal));
            if (!matchKeyword) return false;

            const matchStatus = checkedStatus.length === 0 || checkedStatus.includes(item.status);
            if (!matchStatus) return false;

            const matchCategory = checkedCategory.length === 0 || checkedCategory.includes(item.category);
            if (!matchCategory) return false;

            const matchBook = checkedBooks.length === 0 || checkedBooks.includes(item.book);
            if (!matchBook) return false;

            return true;
        });

        renderGrid(filtered);
    }

    // Attach Listeners
    const searchInputEl = document.getElementById('search-input');
    if (searchInputEl) searchInputEl.addEventListener('input', filterData);

    document.querySelectorAll('.filter-status, .filter-category, .filter-book').forEach(cb => {
        cb.addEventListener('change', filterData);
    });

    const btnClear = document.getElementById('btn-clear-filters');
    if (btnClear) {
        btnClear.addEventListener('click', () => {
            if (searchInputEl) searchInputEl.value = '';
            document.querySelectorAll('.filter-status, .filter-category, .filter-book').forEach(cb => cb.checked = false);
            filterData();
        });
    }

    // --- Dashboard Logic ---
    function renderGrid(data) {
        if (!imageGrid) return;
        imageGrid.innerHTML = '';
        if (data.length === 0) {
            imageGrid.innerHTML = '<div class="col-span-full text-center py-10 text-gray-500">条件に一致する画像は見つかりませんでした。</div>';
            if (resultCount) resultCount.textContent = '0 件';
            return;
        }
        if (resultCount) resultCount.textContent = `全 ${data.length} 件`;

        data.forEach((item) => {
            const card = document.createElement('div');
            card.className = "group bg-white rounded-3xl shadow-sm hover:shadow-lg transition-all duration-300 border border-slate-100 overflow-hidden cursor-pointer transform hover:-translate-y-1";

            // XSS Safe Rendering
            const safeTitle = escapeHtml(item.title);
            const safeCategory = escapeHtml(item.category);
            const safeBook = escapeHtml(item.book);
            const safeStatusLabel = escapeHtml(item.statusLabel || '');
            const tagsHtml = item.tags ? item.tags.map(tag => `<span class="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-600">#${escapeHtml(tag)}</span>`).join('') : '';

            card.innerHTML = `
                <div class="aspect-w-4 aspect-h-3 bg-slate-50 relative overflow-hidden">
                    <img src="${item.img}" alt="${safeTitle}" class="object-cover w-full h-full transition-transform duration-700 group-hover:scale-105" onerror="this.src='https://placehold.co/600x400/f3f4f6/9ca3af?text=No+Image'">
                    <div class="absolute top-3 left-3">
                        <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${item.bg} shadow-sm backdrop-blur-sm bg-opacity-90">${safeStatusLabel}</span>
                    </div>
                </div>
                <div class="p-5">
                    <div class="flex items-center justify-between mb-2">
                        <span class="text-xs font-bold text-primary bg-primary-soft px-2 py-1 rounded-lg">${safeCategory}</span>
                        <span class="text-xs text-slate-400 font-mono">${item.type} • ${item.size}</span>
                    </div>
                    <h3 class="text-lg font-bold text-slate-800 mb-1 truncate group-hover:text-primary transition-colors">${safeTitle}</h3>
                    <p class="text-sm text-slate-500 line-clamp-1 mb-3 text-xs">${safeBook}</p>
                    <div class="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                        ${tagsHtml}
                    </div>
                </div>
            `;
            card.addEventListener('click', () => { window.location.href = `detail.html?id=${item.id}`; });
            imageGrid.appendChild(card);
        });
    }

    // --- Mode Switching (Unified Upload Page) ---
    const tabSingle = document.getElementById('tab-single');
    const tabBatch = document.getElementById('tab-batch');
    const modeSingle = document.getElementById('mode-single');
    const modeBatch = document.getElementById('mode-batch');

    if (tabSingle && tabBatch) {
        tabSingle.addEventListener('click', () => {
            tabSingle.classList.add('border-primary', 'text-primary');
            tabSingle.classList.remove('border-transparent', 'text-gray-500');
            tabBatch.classList.remove('border-primary', 'text-primary');
            tabBatch.classList.add('border-transparent', 'text-gray-500');
            modeSingle.classList.remove('hidden');
            modeBatch.classList.add('hidden');
        });
        tabBatch.addEventListener('click', () => {
            tabBatch.classList.add('border-primary', 'text-primary');
            tabBatch.classList.remove('border-transparent', 'text-gray-500');
            tabSingle.classList.remove('border-primary', 'text-primary');
            tabSingle.classList.add('border-transparent', 'text-gray-500');
            modeBatch.classList.remove('hidden');
            modeSingle.classList.add('hidden');
        });
    }

    // --- Single Upload Logic ---
    const dropZoneSingle = document.getElementById('drop-zone-single');
    const fileInputSingle = document.getElementById('file-input-single');
    const previewImgSingle = document.getElementById('preview-img-single');
    const btnSaveSingle = document.getElementById('btn-save-single');
    const tagInputSingle = document.getElementById('tag-input-single');
    const btnAddTagSingle = document.getElementById('btn-add-tag-single');
    const tagsContainerSingle = document.getElementById('tags-container-single');

    if (dropZoneSingle && fileInputSingle) {
        dropZoneSingle.addEventListener('click', () => fileInputSingle.click());
        dropZoneSingle.addEventListener('dragover', (e) => { e.preventDefault(); dropZoneSingle.classList.add('bg-sky-50'); });
        dropZoneSingle.addEventListener('dragleave', () => { dropZoneSingle.classList.remove('bg-sky-50'); });
        dropZoneSingle.addEventListener('drop', (e) => {
            e.preventDefault(); dropZoneSingle.classList.remove('bg-sky-50');
            if (e.dataTransfer.files[0]) handleSingleFile(e.dataTransfer.files[0]);
        });
        fileInputSingle.addEventListener('change', (e) => {
            if (e.target.files[0]) handleSingleFile(e.target.files[0]);
        });

        function handleSingleFile(file) {
            if (!file.type.startsWith('image/')) { alert('画像ファイルを選択してください'); return; }
            const reader = new FileReader();
            reader.onload = (e) => {
                previewImgSingle.src = e.target.result;
                const safeName = file.name.split('.')[0].replace(/[<>&"']/g, ''); // Simple cleanup for default value
                document.getElementById('input-title-single').value = safeName;
                dropZoneSingle.dataset.base64 = e.target.result;
                dropZoneSingle.dataset.type = file.type.split('/')[1].toUpperCase();
                dropZoneSingle.dataset.size = (file.size / 1024 / 1024).toFixed(1) + ' MB';
            };
            reader.readAsDataURL(file);
        }

        function createTagEl(text, container) {
            const span = document.createElement('span');
            span.className = 'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-white text-blue-800 border border-blue-200 shadow-sm';
            // Escaping here
            span.innerHTML = `${escapeHtml(text)} <button type="button" class="ml-2 text-blue-400 hover:text-blue-600">×</button>`;
            span.querySelector('button').onclick = () => span.remove();
            return span;
        }
        if (btnAddTagSingle) {
            btnAddTagSingle.addEventListener('click', () => {
                const val = tagInputSingle.value.trim();
                if (val) { tagsContainerSingle.appendChild(createTagEl(val, tagsContainerSingle)); tagInputSingle.value = ''; }
            });
            tagInputSingle.addEventListener('keypress', (e) => { if (e.key === 'Enter') btnAddTagSingle.click(); });
        }

        btnSaveSingle.addEventListener('click', () => {
            const base64 = dropZoneSingle.dataset.base64;
            if (!base64) { alert('画像を選択してください'); return; }

            const tags = [];
            tagsContainerSingle.querySelectorAll('span').forEach(s => tags.push(s.innerText.replace('×', '').trim()));
            if (tags.length === 0) tags.push('New');

            const statusEl = document.getElementById('input-status-single');
            const newItem = {
                title: document.getElementById('input-title-single').value || '無題',
                category: document.getElementById('input-category-single').value,
                type: dropZoneSingle.dataset.type,
                size: dropZoneSingle.dataset.size,
                desc: 'アップロード画像',
                book: document.getElementById('input-book-single').value,
                status: statusEl.value,
                statusLabel: statusEl.options[statusEl.selectedIndex].text.split(' ')[0],
                tags: tags,
                img: base64
            };
            uploadImages([newItem]);
        });
    }

    // --- Batch Upload Logic (Restored) ---
    const dropZoneBatch = document.getElementById('drop-zone-batch');
    const fileInputBatch = document.getElementById('file-input-batch');
    const btnToStep2 = document.getElementById('btn-to-step2');
    const btnBackStep1 = document.getElementById('btn-back-step1');
    const btnBackStep2 = document.getElementById('btn-back-step2');
    const btnSaveAll = document.getElementById('btn-save-all');
    let stagedFiles = [];
    let commonMeta = {};

    if (btnToStep2) {
        btnToStep2.addEventListener('click', () => {
            const book = document.getElementById('common-book').value;
            if (!book) { alert('書籍名を入力してください'); return; }
            commonMeta = {
                book: book,
                category: document.getElementById('common-category').value,
                status: document.getElementById('common-status').value,
                statusLabel: document.getElementById('common-status').options[document.getElementById('common-status').selectedIndex].text.split(' ')[0],
                tags: document.getElementById('common-tags').value.split(',').map(t => t.trim()).filter(t => t)
            };
            document.getElementById('step-1').classList.add('hidden');
            document.getElementById('step-2').classList.remove('hidden');
        });
        if (btnBackStep1) btnBackStep1.addEventListener('click', () => { document.getElementById('step-2').classList.add('hidden'); document.getElementById('step-1').classList.remove('hidden'); });
        if (btnBackStep2) btnBackStep2.addEventListener('click', () => { document.getElementById('step-3').classList.add('hidden'); document.getElementById('step-2').classList.remove('hidden'); });

        if (dropZoneBatch) {
            dropZoneBatch.addEventListener('click', () => fileInputBatch.click());
            dropZoneBatch.addEventListener('dragover', (e) => { e.preventDefault(); dropZoneBatch.classList.add('bg-sky-50'); });
            dropZoneBatch.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) handleBatchFiles(Array.from(e.dataTransfer.files)); });
            fileInputBatch.addEventListener('change', (e) => { if (e.target.files.length) handleBatchFiles(Array.from(e.target.files)); });
        }

        function handleBatchFiles(files) {
            const valid = files.filter(f => f.type.startsWith('image/'));
            const readerPromise = valid.map(f => new Promise(resolve => {
                const reader = new FileReader();
                reader.onload = e => resolve({
                    file: f, dataURL: e.target.result, title: f.name.split('.')[0],
                    tags: [...commonMeta.tags || []], category: commonMeta.category,
                    book: commonMeta.book, status: commonMeta.status, statusLabel: commonMeta.statusLabel
                });
                reader.readAsDataURL(f);
            }));
            Promise.all(readerPromise).then(items => {
                stagedFiles = [...stagedFiles, ...items];
                renderBatchList();
                document.getElementById('step-2').classList.add('hidden');
                document.getElementById('step-3').classList.remove('hidden');
            });
        }

        function renderBatchList() {
            const list = document.getElementById('upload-list');
            list.innerHTML = '';
            stagedFiles.forEach((item, idx) => {
                const div = document.createElement('div');
                div.className = "bg-white p-4 rounded-lg shadow border border-gray-200 flex gap-4";
                // XSS Safe rendering
                div.innerHTML = `<img src="${item.dataURL}" class="w-20 h-20 object-cover rounded"><div>${escapeHtml(item.title)}</div>`;
                list.appendChild(div);
            });
        }

        if (btnSaveAll) btnSaveAll.addEventListener('click', () => {
            const items = stagedFiles.map(f => ({
                title: f.title, category: f.category, type: f.file.type.split('/')[1].toUpperCase(),
                size: (f.file.size / 1024 / 1024).toFixed(1) + ' MB', desc: 'Batch',
                book: f.book, status: f.status, statusLabel: f.statusLabel, tags: f.tags, img: f.dataURL
            }));
            uploadImages(items);
        });
    }

    // --- Shared Save Function (API) ---
    async function uploadImages(newItems) {
        try {
            const btn = document.querySelector('button[id^="btn-save"]');
            if (btn) { btn.disabled = true; btn.textContent = '保存中...'; } // UX State
            const response = await fetch('api/images.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newItems) });
            const res = await response.json();
            if (!response.ok) throw new Error(res.error || 'Err');
            if (res.errors && res.errors.length > 0) alert('一部エラー: ' + res.errors.join('\n'));
            else alert('保存しました！');
            window.location.href = 'index.html';
        } catch (e) { alert('Error: ' + e.message); }
        finally { const btn = document.querySelector('button[id^="btn-save"]'); if (btn) { btn.disabled = false; btn.textContent = '登録する'; } }
    }

    // --- Detail View Logic (API) ---
    async function loadDetail() {
        if (!detailView) return;
        const id = new URLSearchParams(window.location.search).get('id');
        if (!id) { alert('不正なアクセス'); window.location.href = 'index.html'; return; }
        currentDetailId = id;

        try {
            const response = await fetch(`api/images.php?id=${id}`);
            if (!response.ok) throw new Error('Not Found');
            const item = await response.json();

            // Populate View (Using textContent for safety automatically)
            document.getElementById('detail-img').src = item.img;
            document.getElementById('detail-title').textContent = item.title;
            document.getElementById('detail-category').textContent = item.category;
            document.getElementById('detail-meta').textContent = `${item.type} • ${item.size}`;
            document.getElementById('detail-desc').textContent = item.desc || '説明はありません。';
            // Keep innerHTML for book icon pattern but escape content
            document.getElementById('detail-book').innerHTML = `<svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg> ${escapeHtml(item.book)}`;

            const statusEl = document.getElementById('detail-status');
            statusEl.textContent = item.statusLabel;
            statusEl.className = `inline-flex items-center px-4 py-1.5 rounded-full text-sm font-bold shadow-sm backdrop-blur-md bg-opacity-90 ${item.bg}`;

            document.getElementById('detail-tags').innerHTML = (item.tags || []).map(tag => `<span class="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-700">#${escapeHtml(tag)}</span>`).join('');

            if (document.getElementById('crumb-title')) document.getElementById('crumb-title').textContent = item.title;

            if (item.created_at) {
                const d = new Date(item.created_at);
                const dateStr = d.toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' });
                document.getElementById('detail-date').textContent = dateStr;
            }

            const btnDownload = document.getElementById('btn-download');
            if (btnDownload) {
                btnDownload.href = item.img;
                btnDownload.setAttribute('download', `${item.title}.${item.type.toLowerCase()}`);
            }

            currentData = [item];
            setTimeout(() => detailView.classList.remove('opacity-0'), 100);

        } catch (error) {
            console.error(error);
            alert('画像が見つかりません。');
            window.location.href = 'index.html';
        }
    }

    // --- Modal Logic ---
    const editModal = document.getElementById('edit-modal');
    if (editModal) {
        const btnEdit = document.getElementById('btn-edit');
        const btnDelete = document.getElementById('btn-delete');
        const btnClose = document.getElementById('btn-modal-close');
        const btnCancel = document.getElementById('btn-modal-cancel');
        const btnSave = document.getElementById('btn-modal-save');
        const backdrop = document.getElementById('modal-backdrop');

        function toggleModal(show) {
            if (show) editModal.classList.remove('hidden');
            else editModal.classList.add('hidden');
        }

        if (btnEdit) {
            btnEdit.addEventListener('click', () => {
                const item = currentData[0];
                if (!item) return;
                document.getElementById('edit-title').value = item.title;
                document.getElementById('edit-category').value = item.category; // Ensure value matches option keys
                document.getElementById('edit-desc').value = item.desc || '';
                document.getElementById('edit-book').value = item.book;
                document.getElementById('edit-status').value = item.status;
                document.getElementById('edit-tags').value = (item.tags || []).join(', ');
                toggleModal(true);
            });
        }

        [btnClose, btnCancel, backdrop].forEach(el => {
            if (el) el.addEventListener('click', () => toggleModal(false));
        });

        if (btnSave) {
            btnSave.addEventListener('click', async () => {
                const updated = {
                    id: currentDetailId,
                    title: document.getElementById('edit-title').value,
                    category: document.getElementById('edit-category').value,
                    desc: document.getElementById('edit-desc').value,
                    book: document.getElementById('edit-book').value,
                    status: document.getElementById('edit-status').value,
                    statusLabel: document.getElementById('edit-status').options[document.getElementById('edit-status').selectedIndex].text.split(' ')[0],
                    tags: document.getElementById('edit-tags').value.split(',').map(t => t.trim()).filter(t => t)
                };

                try {
                    btnSave.disabled = true; btnSave.textContent = '保存中...';
                    const response = await fetch('api/images.php', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(updated)
                    });
                    const res = await response.json();
                    if (!response.ok) throw new Error(res.error || 'Save failed');

                    alert('更新しました');
                    toggleModal(false);
                    loadDetail();
                } catch (e) {
                    alert('エラー: ' + e.message);
                } finally {
                    btnSave.disabled = false; btnSave.textContent = '保存する';
                }
            });
        }

        if (btnDelete) {
            btnDelete.addEventListener('click', async () => {
                if (!confirm('本当に削除しますか？この操作は取り消せません。')) return;
                try {
                    const response = await fetch(`api/images.php?id=${currentDetailId}`, { method: 'DELETE' });
                    const res = await response.json();
                    if (!response.ok) throw new Error(res.error || 'Delete failed');
                    alert('削除しました');
                    window.location.href = 'index.html';
                } catch (e) { alert('エラー: ' + e.message); }
            });
        }
    }

    if (document.getElementById('image-grid')) {
        fetchImages();
    } else if (detailView) {
        loadDetail();
    }
});
