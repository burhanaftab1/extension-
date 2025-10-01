// VoiceDraft Popup Script
class VoiceDraftPopup {
    constructor() {
        this.isRecording = false;
        this.recordingStartTime = null;
        this.timerInterval = null;
        
        this.init();
    }

    init() {
        this.setupElements();
        this.setupEventListeners();
        this.loadRecentDrafts();
        this.updateStatus();
        
        console.log('VoiceDraft popup initialized');
    }

    setupElements() {
        // Main controls
        this.recordBtn = document.getElementById('record-btn');
        this.timer = document.getElementById('timer');
        this.statusDot = document.getElementById('status-dot');
        this.statusText = document.getElementById('status-text');
        
        // Error handling
        this.errorMessage = document.getElementById('error-message');
        
        // Recent drafts
        this.recentDrafts = document.getElementById('recent-drafts');
        
        // Footer buttons
        this.optionsBtn = document.getElementById('options-btn');
        this.helpBtn = document.getElementById('help-btn');
    }

    setupEventListeners() {
        // Record button
        this.recordBtn.addEventListener('click', () => {
            this.handleRecordClick();
        });

        // Options button
        this.optionsBtn.addEventListener('click', () => {
            chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
            window.close();
        });

        // Help button
        this.helpBtn.addEventListener('click', () => {
            this.showHelp();
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.code === 'KeyM') {
                e.preventDefault();
                this.handleRecordClick();
            }
            
            if (e.code === 'Escape') {
                if (this.isRecording) {
                    this.stopRecording();
                }
            }
        });
    }

    async updateStatus() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (tab) {
                try {
                    await chrome.tabs.sendMessage(tab.id, { type: 'PING' });
                    this.setStatus('ready', 'Ready for voice input');
                } catch (error) {
                    this.setStatus('warning', 'Content script loading...');
                    
                    try {
                        await chrome.scripting.executeScript({
                            target: { tabId: tab.id },
                            files: ['content.js']
                        });
                        
                        await chrome.scripting.insertCSS({
                            target: { tabId: tab.id },
                            files: ['content.css']
                        });
                        
                        setTimeout(() => this.updateStatus(), 1000);
                    } catch (injectionError) {
                        console.error('Failed to inject content script:', injectionError);
                        this.setStatus('error', 'Cannot access this page');
                    }
                }
            } else {
                this.setStatus('error', 'No active tab');
            }
        } catch (error) {
            console.error('Error updating status:', error);
            this.setStatus('error', 'Extension error');
        }
    }

    setStatus(type, message) {
        this.statusText.textContent = message;
        
        this.statusDot.style.background = {
            'ready': '#10b981',
            'warning': '#f59e0b', 
            'error': '#dc2626',
            'recording': '#dc2626'
        }[type] || '#6b7280';
    }

    async handleRecordClick() {
        try {
            // Send message to active tab to trigger recording
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (tab) {
                await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_RECORD' });
                this.setStatus('ready', 'Recording triggered - check the webpage');
            } else {
                this.showError('No active tab found');
            }
        } catch (error) {
            console.error('Failed to trigger recording:', error);
            this.showError('Failed to start recording: ' + error.message);
        }
    }

    async loadRecentDrafts() {
        try {
            const { drafts = [] } = await chrome.storage.local.get(['drafts']);
            
            if (drafts.length === 0) {
                this.recentDrafts.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-icon">📝</div>
                        <div class="empty-text">No drafts yet.<br>Start by recording your voice!</div>
                    </div>
                `;
                return;
            }
            
            const recentHTML = drafts.slice(0, 5).map(draft => {
                const timeAgo = this.getTimeAgo(draft.timestamp);
                const draftText = draft.drafts?.primary || draft.draft || 'Draft text';
                return `
                    <div class="recent-item" data-draft-id="${draft.id}">
                        <div class="recent-question">${this.escapeHtml(draft.question || 'Text field')}</div>
                        <div class="recent-preview">${this.escapeHtml(draftText)}</div>
                        <div class="recent-time">${timeAgo}</div>
                    </div>
                `;
            }).join('');
            
            this.recentDrafts.innerHTML = recentHTML;
            
            // Add click handlers
            this.recentDrafts.querySelectorAll('.recent-item').forEach(item => {
                item.addEventListener('click', () => {
                    const draftId = item.dataset.draftId;
                    this.openDraft(draftId);
                });
            });
            
        } catch (error) {
            console.error('Failed to load recent drafts:', error);
        }
    }

    openDraft(draftId) {
        console.log('Opening draft:', draftId);
        window.close();
    }

    showError(message) {
        this.errorMessage.textContent = message;
        this.errorMessage.classList.add('active');
        
        setTimeout(() => {
            this.hideError();
        }, 5000);
    }

    hideError() {
        this.errorMessage.classList.remove('active');
    }

    showHelp() {
        const helpText = `VoiceDraft Help

How to use:
1. Focus on any text field on a webpage
2. Press Cmd+Shift+M (Mac) or Ctrl+Shift+M (Windows)
3. Speak for up to 45 seconds
4. AI will generate polished text drafts
5. Choose and insert your preferred version

Setup:
• Add your OpenAI API key in Options
• Configure voice and text preferences
• Manage personal context snippets

Tips:
• Speak clearly and at moderate pace
• Pause briefly between sentences
• The extension learns your writing style over time`;

        alert(helpText);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    getTimeAgo(timestamp) {
        const now = Date.now();
        const diff = now - timestamp;
        const seconds = Math.floor(diff / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);
        
        if (days > 0) return `${days}d ago`;
        if (hours > 0) return `${hours}h ago`;
        if (minutes > 0) return `${minutes}m ago`;
        return 'Just now';
    }
}

// Initialize popup when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new VoiceDraftPopup());
} else {
    new VoiceDraftPopup();
}
