(() => {
    const limit = 6;
    const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

    function setupHistory() {
        const key = document.body.dataset.historyKey;
        const host = document.getElementById('projectHistory');
        if (!key || !host) return;
        const items = host.querySelector('.project-history-items');
        const clear = host.querySelector('[data-clear-history]');
        const docks = [...document.querySelectorAll('[data-history-input]')];

        const read = () => {
            const history = JSON.parse(localStorage.getItem(key) || '[]');
            const recent = history.filter(entry => docks.some(dock => (dock.dataset.historyScope || '') === entry.scope)).slice(0, limit);
            if (recent.length === history.length) return history;
            localStorage.setItem(key, JSON.stringify(recent));
            return recent;
        };

        const activate = tab => {
            if (!tab) return;
            const button = document.querySelector(`[data-tab="${tab}"], [data-view="${tab}"]`);
            if (button) button.click();
        };

        const remember = dock => {
            const input = dock.querySelector(dock.dataset.historyInput);
            const query = input?.value.trim();
            if (!query) return;
            const scope = dock.dataset.historyScope || '';
            const entries = read().filter(entry => entry.q !== query || entry.scope !== scope);
            entries.unshift({ q: query, scope, label: dock.dataset.historyLabel || '', tab: dock.dataset.historyTab || '' });
            localStorage.setItem(key, JSON.stringify(entries.slice(0, limit)));
            render();
        };

        const render = () => {
            const entries = read();
            host.hidden = !entries.length;
            items.innerHTML = entries.map((entry, index) => `<button type="button" data-history-index="${index}">${escape(entry.label ? `${entry.label}: ` : '')}${escape(entry.q)}</button>`).join('');
            items.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
                const entry = entries[Number(button.dataset.historyIndex)];
                const dock = docks.find(item => (item.dataset.historyScope || '') === entry.scope);
                if (!dock) return;
                activate(entry.tab);
                const input = dock.querySelector(dock.dataset.historyInput);
                if (!input) return;
                input.value = entry.q;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                const action = dock.querySelector('[data-search-action]');
                if (action) action.click();
                remember(dock);
                input.focus();
            }));
        };

        docks.forEach(dock => {
            const input = dock.querySelector(dock.dataset.historyInput);
            if (!input) return;
            const action = dock.querySelector('[data-search-action]');
            if (!action) input.addEventListener('blur', event => {
                if (event.relatedTarget?.closest('.project-search-filter')) return;
                remember(dock);
            });
            input.addEventListener('keydown', event => { if (event.key === 'Enter') remember(dock); });
            action?.addEventListener('click', () => remember(dock));
            dock.querySelector('.project-search-filter')?.addEventListener('click', event => {
                if (event.target.closest('button')) remember(dock);
            });
        });
        clear?.addEventListener('click', () => {
            localStorage.removeItem(key);
            render();
        });
        window.addEventListener('storage', event => { if (event.key === key || event.key === null) render(); });
        render();
    }

    function setupViews() {
        const groups = [...document.querySelectorAll('[data-results-view]')];
        const apply = (group, value, remember = false) => {
            const view = value === 'list' ? 'list' : 'cards';
            const targets = [...document.querySelectorAll(group.dataset.resultsView)];
            targets.forEach(target => { target.dataset.layout = view; });
            group.querySelectorAll('[data-layout-choice]').forEach(button => {
                const active = button.dataset.layoutChoice === view;
                button.classList.toggle('active', active);
                button.setAttribute('aria-pressed', String(active));
            });
            if (remember) localStorage.setItem(group.dataset.viewKey, view);
        };

        groups.forEach(group => {
            group.innerHTML = '<div class="project-view-toggle" role="group" aria-label="Results view"><button type="button" data-layout-choice="cards" aria-pressed="false"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="2.5" y="2.5" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="11.5" y="2.5" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="2.5" y="11.5" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/><rect x="11.5" y="11.5" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.5"/></svg>Cards</button><button type="button" data-layout-choice="list" aria-pressed="false"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7 5h10M7 10h10M7 15h10M3 5h.1M3 10h.1M3 15h.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>List</button></div>';
            const saved = localStorage.getItem(group.dataset.viewKey);
            apply(group, saved === 'cards' || saved === 'list' ? saved : group.dataset.viewDefault);
            group.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
                groups.filter(other => other.dataset.viewKey === group.dataset.viewKey).forEach(other => apply(other, button.dataset.layoutChoice));
                apply(group, button.dataset.layoutChoice, true);
            }));
        });

        window.addEventListener('storage', event => {
            if (event.key === null) groups.forEach(group => apply(group, group.dataset.viewDefault));
            else groups.filter(group => group.dataset.viewKey === event.key).forEach(group => apply(group, event.newValue));
        });
    }

    function setupFilters() {
        document.querySelectorAll('[data-project-tab]').forEach(button => button.addEventListener('click', () => {
            const target = document.querySelector(`[data-tab="${button.dataset.projectTab}"], [data-view="${button.dataset.projectTab}"]`);
            if (target) target.click();
        }));
    }

    function setupSearchFields() {
        document.querySelectorAll('.project-search-field').forEach(field => {
            if (field.querySelector('svg')) return;
            field.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/><path d="m20 20-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>');
        });
    }

    function setupStickySearch() {
        const docks = [...document.querySelectorAll('.project-search-dock')].map(dock => {
            const placeholder = document.createElement('div');
            placeholder.className = 'project-dock-placeholder';
            dock.before(placeholder);
            const style = getComputedStyle(dock);
            return { dock, placeholder, marginTop: parseFloat(style.marginTop) || 0, marginBottom: parseFloat(style.marginBottom) || 0 };
        });
        let scheduled = false;

        const update = () => {
            scheduled = false;
            docks.forEach(({ dock, placeholder, marginTop, marginBottom }) => {
                if (!dock.getClientRects().length) {
                    dock.classList.remove('is-floating');
                    placeholder.style.height = '0px';
                    return;
                }
                const style = getComputedStyle(dock);
                const top = parseFloat(style.top);
                const anchor = placeholder.getBoundingClientRect();
                const floating = dock.classList.contains('is-floating');
                const shouldFloat = floating ? anchor.top + marginTop <= top : dock.getBoundingClientRect().top <= top;
                if (shouldFloat) {
                    if (!floating) {
                        const height = dock.getBoundingClientRect().height + marginTop + marginBottom;
                        placeholder.style.height = `${height}px`;
                        dock.style.setProperty('--dock-left', `${anchor.left}px`);
                        dock.style.setProperty('--dock-width', `${anchor.width}px`);
                        dock.classList.add('is-floating');
                    } else {
                        dock.style.setProperty('--dock-left', `${anchor.left}px`);
                        dock.style.setProperty('--dock-width', `${anchor.width}px`);
                        placeholder.style.height = `${dock.getBoundingClientRect().height + marginTop + marginBottom}px`;
                    }
                } else if (floating) {
                    dock.classList.remove('is-floating');
                    placeholder.style.height = '0px';
                }
            });
        };

        const schedule = () => {
            if (scheduled) return;
            scheduled = true;
            requestAnimationFrame(update);
        };

        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        document.addEventListener('click', schedule);
        document.addEventListener('keydown', schedule);
        update();
    }

    document.addEventListener('DOMContentLoaded', () => {
        setupSearchFields();
        setupHistory();
        setupViews();
        setupFilters();
        setupStickySearch();
    });
})();
